from flask import Blueprint, current_app, jsonify, request, g, make_response, Response, stream_with_context
from backend.models import Conversation, User, Message, RefreshToken, ChatRequest
from backend.extensions import db
from sqlalchemy import select, update
from sqlalchemy.dialects.sqlite import insert as sqlite_insert
import os
from dotenv import load_dotenv
from google import genai
import jwt
from functools import wraps
from datetime import datetime, timedelta, timezone
import secrets
import hashlib
from uuid import uuid4, UUID
import json
from google.genai import types

load_dotenv()
api_key = os.getenv("GEMINI_API_KEY")
secret_key = os.getenv("JWT_SECRET_KEY")
api_bp = Blueprint("conversation", __name__, url_prefix="/api")

def get_client_gemini():
    return genai.Client(api_key=api_key)


#======ACCOUNT AND AUTH======
# Login
@api_bp.route('/login', methods=["POST"])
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
@api_bp.route('/register', methods=["POST"])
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
    

# Decorator to require JWT authentication
def jwt_required(f):
    @wraps(f)
    def wrapper(*args, **kwargs):
        parts = request.headers.get("Authorization", "").split()
        if len(parts) != 2 or parts[0].lower() != "bearer":
            return jsonify({"error": "Invalid Authorization header"}), 401
        token = parts[1]
        try:
            payload = jwt.decode(token, secret_key, algorithms=["HS256"], options={"require": ["exp", "sub"]})
        except jwt.ExpiredSignatureError:
            return jsonify({"error" : "Token has expired"}), 401
        except jwt.InvalidTokenError:
            return jsonify({"error" : "Invalid token"}), 401
        g.user_id = str(payload["sub"])
        return f(*args, **kwargs)
    return wrapper


# Logout
@api_bp.route('/logout', methods=["POST"])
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
@api_bp.route('/refresh', methods=["POST"])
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


#=====CONVERSATION=====
# Get all conversations
@api_bp.route("/conversations", methods=["GET"])
@jwt_required
def get_all_conversations():
    try:
        stmt = select(Conversation).where(Conversation.user_id == g.user_id).order_by(Conversation.updated_at.desc())
        conversations = db.session.scalars(stmt).all()
        return jsonify([conversation.to_dict() for conversation in conversations]), 200
    except Exception as e:
        db.session.rollback()
        return jsonify({"error" : str(e)}), 500


# Add 1 conversation
@api_bp.route("/conversations", methods=["POST"])
@jwt_required
def add_conversation():
    conv = Conversation(
        title = "",
        user_id = g.user_id
    )
    try:
        db.session.add(conv)
        db.session.commit()
        return jsonify(conv.to_dict()), 201
    except Exception as e:
        db.session.rollback()
        return jsonify({"errors" : str(e)}), 500


#Generate title
@api_bp.route("/conversations/generate-title/<string:conversation_id>", methods = ["POST"])
@jwt_required
def generate_title(conversation_id):
    data = request.get_json() or {}
    user_message = data.get("user_message")
    if not user_message or not isinstance(user_message, str) or not user_message.strip():
        return jsonify({"error": "missing required field: user_message"}), 400
    try:
        conv = db.session.get(Conversation, conversation_id)
        if not conv:
            return jsonify({"error": "Conversation not found"}), 404
        if conv.user_id != g.user_id:
            return jsonify({"error": "Forbidden"}), 403
    except Exception as e:
        db.session.rollback()
        return jsonify({"error": str(e)}), 500

    try:
        client = get_client_gemini()
        response = client.models.generate_content(
            model="gemini-3.1-flash-lite",
            contents=f"""
                Câu hỏi của người dùng: {user_message}
                Nhiệm vụ: đặt tiêu đề cho một cuộc trò truyện dựa trên tin nhắn đầu tin với quy tắc:
                - Tối đa 28 ký tự, ngắn gọn, nêu đúng chủ đề chính.
                - Viết cùng ngôn ngữ với tin nhắn của người dùng.
                - Chỉ trả về đúng tiêu đề: không dấu ngoặc kép, không dấu chấm cuối, không giải thích, không tiền tố như "Tiêu đề:".
                - Không trả lời câu hỏi của người dùng, chỉ đặt tên.
            """)
    except Exception as e:
        db.session.rollback()
        return jsonify({"error" : "Could not generate conversation title"}), 502

    try:
        title_gen = (response.text or "").strip()
        if not title_gen or len(title_gen) == 0 or len(title_gen) > 30:
            title_gen = "Cuộc trò chuyện mới"
        conv.title = title_gen
        db.session.commit()
        return jsonify({"title" : title_gen})
    except Exception as e:
        db.session.rollback()
        return jsonify({"error": str(e)}), 500


# Delete one conversation
@api_bp.route("/conversations/<string:conversation_id>", methods=["DELETE"])
@jwt_required
def delete_conversation(conversation_id):
    try:
        conv = db.session.get(Conversation, conversation_id)
        if not conv:
            return jsonify({"error" : "Conversation not found"}), 404
        if conv.user_id != g.user_id:
            return jsonify({"error" : "Forbidden"}), 403
        db.session.delete(conv)
        db.session.commit()
        return jsonify({"message" : "delete successfuly"}), 200
    except Exception as e:
        db.session.rollback()
        return jsonify({"error" : str(e)}), 500


# Rename conversation
@api_bp.route("/conversations/<string:conversation_id>", methods=["PATCH"])
@jwt_required
def update_title(conversation_id):
    data = request.get_json() or {}
    title = data.get("new_title")
    if not title:
        return jsonify({"error" : "missing required field: title"}), 400
    try:
        conv = db.session.get(Conversation, conversation_id)
        if not conv:
            return jsonify({"error": "Conversation not found"}), 404
        if conv.user_id != g.user_id:
            return jsonify({"error" : "Forbidden"}), 403
        conv.title = title
        db.session.commit()
        return jsonify(conv.to_dict()), 200
    except Exception as e:
        db.session.rollback()
        return jsonify({"error": str(e)}), 500


#=====CHAT=====
# Get all messages in a conversation
@api_bp.route("/conversations/<string:conversation_id>/messages", methods=["GET"])
@jwt_required
def get_all_messages(conversation_id):
    conversation = db.session.get(Conversation, conversation_id)
    if not conversation:
        return jsonify({"error": "Conversation not found"}), 404
    if conversation.user_id != g.user_id:
        return jsonify({"error": "Forbidden"}), 403
    try:
        stmt = select(Message).where(Message.conversation_id == conversation_id).order_by(Message.created_at.asc(), Message.role.desc())
        messages = db.session.scalars(stmt).all()
        return jsonify([message.to_dict() for message in messages]), 200
    except Exception as e:
        db.session.rollback()
        return jsonify({"error" : str(e)}), 500


# Process message
@api_bp.route("/chat/<string:conversation_id>", methods=["POST"])
@jwt_required
def chat(conversation_id):
    try:
        conversation = db.session.get(Conversation, conversation_id)
        if not conversation:
            return jsonify({"error" : "Conversation not found"}), 404
        if conversation.user_id != g.user_id:
            return jsonify({"error": "Forbidden"}), 403
    except Exception as e:
        db.session.rollback()
        return jsonify({"error": str(e)}), 500

    data = request.form
    message = data.get("message", "")
    request_id = data.get("request_id")
    image_file = request.files.get("image")

    if not message.strip() and image_file is None:
        return jsonify({"error": "A message or image is required"}), 400

    image_part = None

    if image_file is not None:
        allowed_types = {"image/jpeg", "image/png", "image/webp"}

        if image_file.mimetype not in allowed_types:
            return jsonify({"error": "Unsupported image type"}), 400

        max_image_size = 5 * 1024 * 1024
        image_bytes = image_file.stream.read(max_image_size + 1)

        if len(image_bytes) > max_image_size:
            return jsonify({"error": "Image must be 5 MB or smaller"}), 413

        if not image_bytes:
            return jsonify({"error": "Image is empty"}), 400

        image_part = types.Part.from_bytes(
            data=image_bytes,
            mime_type=image_file.mimetype,
        )

    if not message.strip():
        message = "Hãy mô tả bức ảnh"

    if not isinstance(request_id, str):
        return jsonify({"error" : "missing required field: request_id"}), 400
    try:
        request_id = str(UUID(request_id))
    except ValueError:
        return jsonify({"error" : "Invalid request_id"}), 400

    # Retries reuse this ID so a failed request can be processed again.
    def mark_request_failed():
        try:
            db.session.execute(
                update(ChatRequest)
                .where(
                    ChatRequest.request_id == request_id,
                    ChatRequest.status == "processing",
                )
                .values(
                    status="failed",
                    updated_at=datetime.now(timezone.utc),
                )
            )
            db.session.commit()
        except Exception:
            db.session.rollback()
            current_app.logger.exception(
                "Could not mark chat request %s as failed", request_id
            )

    # Replay the saved reply for finished requests without calling Gemini again.
    def replay_finished_request():
        stmt = select(Message).where(
            Message.conversation_id == conversation_id,
            Message.request_id == request_id,
            Message.role == "user",
        )
        saved_user_message = db.session.scalar(stmt)
        if not saved_user_message or saved_user_message.content != message:
            return jsonify({"error": "The saved data is missing or does not match the request"}), 409

        stmt = select(Message).where(
            Message.conversation_id == conversation_id,
            Message.request_id == request_id,
            Message.role == "assistant",
        )
        saved_message = db.session.scalar(stmt)
        if not saved_message:
            return jsonify({"error": "Finished request has no saved reply"}), 500
        saved_reply = saved_message.content

        def replay():
            yield f"data: {json.dumps(saved_reply)}\n\n"
            yield f"event: done\ndata: {json.dumps('done')}\n\n"

        return Response(stream_with_context(replay()), mimetype="text/event-stream")

    # Atomically claim a new request so duplicate IDs do not call Gemini concurrently.
    try:
        existing_request = db.session.get(ChatRequest, request_id)
        # Only the request that inserted the row owns the initial processing attempt.
        owns_request = False

        if existing_request is None:
            result = db.session.execute(
                sqlite_insert(ChatRequest)
                .values(
                    request_id=request_id,
                    conversation_id=conversation_id,
                    status="processing",
                )
                .on_conflict_do_nothing(index_elements=["request_id"])
            )
            db.session.commit()
            owns_request = result.rowcount == 1
            existing_request = db.session.get(ChatRequest, request_id)

        if existing_request is None:
            raise RuntimeError("Chat request could not be created or loaded")
        if existing_request.conversation_id != conversation_id:
            return jsonify({"error": "request_id belongs to another conversation"}), 409

        if existing_request.status == "finished":
            return replay_finished_request()
        # An active request is already being processed; do not call Gemini again.
        if existing_request.status == "processing" and not owns_request:
            return jsonify({
                "status": "processing",
                "error": "This request is still processing",
            }), 409
        # Retry a failed request by claiming it before calling Gemini again.
        elif existing_request.status == "failed":
            result = db.session.execute(
                update(ChatRequest)
                .where(
                    ChatRequest.request_id == request_id,
                    ChatRequest.conversation_id == conversation_id,
                    ChatRequest.status == "failed",
                )
                .values(
                    status="processing",
                    updated_at=datetime.now(timezone.utc),
                )
            )
            db.session.commit()
            owns_request = result.rowcount == 1
            if not owns_request:
                existing_request = db.session.get(ChatRequest, request_id)
                if existing_request and existing_request.status == "finished":
                    return replay_finished_request()
                return jsonify({
                    "status": "processing",
                    "error": "This request is still processing",
                }), 409
        if not owns_request:
            return jsonify({
                "status": existing_request.status,
                "error": "Request cannot be processed in its current state",
            }), 409
    except Exception as e:
        db.session.rollback()
        return jsonify({"error" : str(e)}), 500

    # Load chat context before Gemini; failures here can also be retried with the same ID.
    try:
        stmt = select(Message).where(Message.conversation_id == conversation_id).order_by(Message.created_at.desc()).limit(20)
        recent_message = db.session.scalars(stmt).all()
        recent_message.reverse()

        contents = []
        for msg in recent_message:
            gemini_role = "user" if msg.role == "user" else "model"
            contents.append({"role" : gemini_role, "parts": [{"text" : msg.content}]})
        user_parts = [{"text": message}]
        if image_part is not None:
            user_parts.append(image_part)
        contents.append({
            "role" : "user",
            "parts" : user_parts
        })
    
        db.session.remove()
    except Exception as e:
        db.session.rollback()
        mark_request_failed()
        return jsonify({"error" : str(e)}), 500

    # Stream Gemini chunks to the client and mark the request failed if generation errors.
    def generate():
        full_reply = ""
        try:
            # raise RuntimeError("TEST: simulated Gemini failure")
            client = get_client_gemini()
            response = client.models.generate_content_stream(
                model="gemini-3.5-flash-lite",
                contents=contents
            )
            for chunk in response:
                if chunk.text:
                    full_reply += chunk.text
                    yield f"data: {json.dumps(chunk.text)}\n\n"
        except GeneratorExit:
            mark_request_failed()
            raise
        except Exception as e:
            mark_request_failed()
            yield f"event: error\ndata: {json.dumps(str(e))}\n\n"
            return

        if not full_reply:
            mark_request_failed()
            yield f"event: error\ndata: {json.dumps('Gemini not response')}\n\n"
            return
        try:
            # Save both messages and the finished status in one transaction.
            new_message_user = Message(
                role = "user",
                content = message,
                conversation_id = conversation_id,
                request_id = request_id
            )
            new_message_assistant = Message(
                role = "assistant",
                content = full_reply,
                conversation_id = conversation_id,
                request_id = request_id
            )
            db.session.add(new_message_user)
            db.session.add(new_message_assistant)
            db.session.execute(
                update(ChatRequest)
                .where(
                    ChatRequest.request_id == request_id,
                    ChatRequest.status == "processing",
                )
                .values(
                    status="finished",
                    updated_at=datetime.now(timezone.utc),
                )
            )
            db.session.commit()
        except Exception as e:
            db.session.rollback()
            mark_request_failed()
            yield f"event: error\ndata: {json.dumps(str(e))}\n\n"
            return
        # Report success only after the reply and finished status are committed.
        yield f"event: done\ndata: {json.dumps('done')}\n\n"
    return Response(stream_with_context(generate()), mimetype="text/event-stream")
