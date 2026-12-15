import hashlib
import secrets
from datetime import datetime, timedelta, timezone
from uuid import uuid4

import jwt
from flask import Blueprint, jsonify, make_response, request
from sqlalchemy import select, update

from backend.auth.models import RefreshToken, User
from backend.auth.tokens import jwt_required, secret_key
from backend.extensions import db

auth_bp = Blueprint("auth", __name__, url_prefix="/api")


# Login
@auth_bp.route('/login', methods=["POST"])
def login():
    # Check fields
    data = request.get_json() or {}
    email = data.get("email")
    password = data.get("password")
    if not data or not email or not password:
        return jsonify({"error" : "missing required field"}), 400

    stmt = select(User).where(User.email == email)
    user = db.session.scalar(stmt)
    if not user:
        return jsonify({"error" : "Invalid credentials"}), 401
    if not user.check_password(password):
        return jsonify({"error" : "Invalid credentials"}), 401

    #  Create access token
    payload = {
        "sub" : user.id,
        "exp" : datetime.now(timezone.utc) + timedelta(minutes=30)
    }

    # Create refresh token
    refresh_token = secrets.token_urlsafe(32)
    new_refresh_token = RefreshToken(
        user_id = user.id,
        token_hash = hashlib.sha256(refresh_token.encode()).hexdigest(),
        expires_at = datetime.now(timezone.utc) + timedelta(days=7),
        revoked_at = None,
        family_id = str(uuid4())
    )

    # Save refresh token to DB
    try:
        db.session.add(new_refresh_token)
        db.session.commit()
    except Exception as e:
        db.session.rollback()
        return jsonify({"error" : str(e)}), 500

    access_token = jwt.encode(payload, secret_key, algorithm='HS256')
    resp = make_response(jsonify({"access_token" : access_token}), 200)
    resp.set_cookie(
        "refresh_token",
        refresh_token,
        max_age=7*24*60*60,
        httponly=True,
        samesite="Lax",
    )
    return resp


# Register
@auth_bp.route('/register', methods=["POST"])
def register():
    data = request.get_json() or {}
    email = data.get("email")
    password = data.get("password")

    if not data or not email or not password:
        return jsonify({"error" : "Email and password are required"}), 400
    stmt = select(User).where(User.email == email)
    user = db.session.scalar(stmt)
    if not user:
        new_user = User(
            email = email
        )
        new_user.set_password(password)
        try:
            db.session.add(new_user)
            db.session.commit()
            return jsonify({"message" : "registration successful"}), 200
        except Exception as e:
            db.session.rollback()
            return jsonify({"error": str(e)}), 500
    db.session.rollback()
    return jsonify({"error" : "Email already exists"}), 409


# Logout
@auth_bp.route('/logout', methods=["POST"])
@jwt_required
def logout():
    refresh_token = request.cookies.get("refresh_token")
    if not refresh_token:
        return jsonify({"error" : "Logged out"}), 200
    try:
        token_hash = hashlib.sha256(refresh_token.encode()).hexdigest()
        stmt = select(RefreshToken).where(RefreshToken.token_hash == token_hash)
        refresh_token_obj = db.session.scalar(stmt)

        if not refresh_token_obj:
            return jsonify({"error" : "Refresh token is invalid"}), 401
        refresh_token_obj.revoked_at = datetime.now(timezone.utc)
        db.session.commit()
        resp = make_response(jsonify({"message" : "Logged out"}), 200)
        resp.delete_cookie("refresh_token", httponly=True, samesite="Lax")
        return resp
    except Exception as e:
        db.session.rollback()
        return jsonify({"error" : str(e)}), 500


# Refresh access token
@auth_bp.route('/refresh', methods=["POST"])
def refresh():
    refresh_token = request.cookies.get("refresh_token")
    if not refresh_token:
        return jsonify({"error" : "Refresh token is missing"}), 401
    token_hash = hashlib.sha256(refresh_token.encode()).hexdigest()
    stmt = select(RefreshToken).where(RefreshToken.token_hash == token_hash)
    refresh_token_obj = db.session.scalar(stmt)

    if not refresh_token_obj:
        return jsonify({"error" : "Refresh token is invalid"}), 401

    if refresh_token_obj.revoked_at is not None:
        # Revoke all tokens in the same family
        try:
            now = datetime.now(timezone.utc)
            db.session.execute(
                update(RefreshToken)
                .where(RefreshToken.family_id == refresh_token_obj.family_id)
                .values(revoked_at=now)
            )
            db.session.commit()
        except Exception as e:
            db.session.rollback()
            return jsonify({"error" : str(e)}), 500
        resp = make_response(jsonify({"error" : "Refresh token has been revoked"}), 401)
        resp.delete_cookie("refresh_token", httponly=True, samesite="Lax")
        return resp

    if refresh_token_obj.expires_at.replace(tzinfo=timezone.utc) < datetime.now(timezone.utc):
        resp = make_response(jsonify({"error" : "Refresh token has expired"}), 401)
        resp.delete_cookie("refresh_token", httponly=True, samesite="Lax")
        return resp

    refresh_token_obj.revoked_at = datetime.now(timezone.utc)
    # Create new access token
    payload = {
        "sub" : refresh_token_obj.user_id,
        "exp" : datetime.now(timezone.utc) + timedelta(minutes=30)
    }
    access_token = jwt.encode(payload, secret_key, algorithm='HS256')

    # Create new refresh token
    refresh_token = secrets.token_urlsafe(32)
    new_refresh_token = RefreshToken(
        user_id = refresh_token_obj.user_id,
        token_hash = hashlib.sha256(refresh_token.encode()).hexdigest(),
        expires_at = datetime.now(timezone.utc) + timedelta(days=7),
        revoked_at = None,
        family_id = refresh_token_obj.family_id
    )
    # Save refresh token to DB
    try:
        db.session.add(new_refresh_token)
        db.session.commit()
    except Exception as e:
        db.session.rollback()
        return jsonify({"error" : str(e)}), 500

    # Create response
    resp = make_response(jsonify({"access_token" : access_token}), 200)
    resp.set_cookie(
        "refresh_token",
        refresh_token,
        max_age=7*24*60*60,
        httponly=True,
        samesite="Lax",
    )
    return resp
