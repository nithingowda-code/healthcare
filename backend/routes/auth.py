from __future__ import annotations

from flask import Blueprint, jsonify, request
from flask_jwt_extended import create_access_token, get_jwt_identity, jwt_required
from werkzeug.security import check_password_hash, generate_password_hash

from database.db import create_user, get_user_by_email, get_user_by_id, update_user_preferences

auth_bp = Blueprint("auth", __name__, url_prefix="/api/auth")


def _public_user(user: dict | None) -> dict | None:
    if not user:
        return None
    user = dict(user)
    user.pop("password_hash", None)
    return user


@auth_bp.post("/register")
def register() -> tuple:
    data = request.get_json(silent=True) or {}
    name = (data.get("name") or "").strip()
    email = (data.get("email") or "").strip().lower()
    password = data.get("password") or ""
    role = data.get("role") if data.get("role") in {"patient", "worker"} else "patient"
    preferred_language = data.get("language") or "en"
    rural_mode = 1 if data.get("rural_mode") else 0

    if not name or not email or not password:
        return jsonify({"message": "Name, email, and password are required."}), 400
    if get_user_by_email(email):
        return jsonify({"message": "An account with this email already exists."}), 409

    hashed_password = generate_password_hash(password)
    user = create_user(
        name=name,
        email=email,
        password_hash=hashed_password,
        role=role,
        preferred_language=preferred_language,
        rural_mode=rural_mode,
    )
    token = create_access_token(identity=str(user["id"]), additional_claims={"role": user["role"]})
    return jsonify({"token": token, "user": _public_user(user)}), 201


@auth_bp.post("/login")
def login() -> tuple:
    data = request.get_json(silent=True) or {}
    email = (data.get("email") or "").strip().lower()
    password = data.get("password") or ""

    user = get_user_by_email(email)
    if not user or not check_password_hash(user["password_hash"], password):
        return jsonify({"message": "Invalid email or password."}), 401

    token = create_access_token(identity=str(user["id"]), additional_claims={"role": user["role"]})
    update_user_preferences(
        user["id"],
        preferred_language=data.get("language") if data.get("language") in {"en", "hi", "ta", "te"} else None,
        rural_mode=1 if data.get("rural_mode") else None,
    )
    return jsonify({"token": token, "user": _public_user(user)}), 200


@auth_bp.get("/me")
@jwt_required()
def me() -> tuple:
    user_id = int(get_jwt_identity())
    user = get_user_by_id(user_id)
    if not user:
        return jsonify({"message": "User not found."}), 404
    return jsonify({"user": _public_user(user)}), 200
