import os
from functools import wraps

import jwt
from dotenv import load_dotenv
from flask import g, jsonify, request

load_dotenv()
secret_key = os.getenv("JWT_SECRET_KEY")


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
