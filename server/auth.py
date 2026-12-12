"""관리자 인증 (토큰 방식)

- POST /api/auth/login 으로 받은 token 을
  요청 헤더에 `Authorization: Bearer <token>` 으로 넣으면 관리자 API 사용 가능
- 계정 두 종류
    admin: 모든 관리자 API (@admin_required)
    staff: 학식 담당. 자기 식당(cafeteria_id) 메뉴 올리기만 (@login_required + 식당 확인)
- 학생 기능(조회, 분실물 등록, 제보)은 로그인 없이 사용
"""
from functools import wraps

from flask import current_app, g, jsonify, request
from itsdangerous import BadSignature, SignatureExpired, URLSafeTimedSerializer
from werkzeug.security import check_password_hash, generate_password_hash

from db import get_db

TOKEN_MAX_AGE = 60 * 60 * 12  # 12시간


def _serializer():
    return URLSafeTimedSerializer(current_app.config["SECRET_KEY"], salt="campus-admin")


def hash_password(pw):
    # macOS 기본 python3 에는 hashlib.scrypt 가 없어 pbkdf2 로 대신 (check_password_hash 는 둘 다 읽음)
    import hashlib
    return generate_password_hash(pw) if hasattr(hashlib, "scrypt") else generate_password_hash(pw, method="pbkdf2:sha256")


def login(username, password):
    """성공 시 (token, user) / 실패 시 None"""
    user = get_db().execute("SELECT * FROM users WHERE username = ?", (username,)).fetchone()
    if not user or not check_password_hash(user["password_hash"], password):
        return None
    token = _serializer().dumps({"uid": user["id"]})
    return token, user_dict(user)


def user_dict(user):
    return {"id": user["id"], "username": user["username"], "role": user["role"], "cafeteriaId": user["cafeteria_id"]}


def current_user():
    header = request.headers.get("Authorization", "")
    if not header.startswith("Bearer "):
        return None
    try:
        data = _serializer().loads(header[7:], max_age=TOKEN_MAX_AGE)
    except (BadSignature, SignatureExpired):
        return None
    return get_db().execute("SELECT id, username, role, cafeteria_id FROM users WHERE id = ?", (data["uid"],)).fetchone()


def login_required(fn):
    """admin, staff 둘 다 통과. staff 가 쓸 수 있는 API 는 안에서 식당을 확인해야 함"""
    @wraps(fn)
    def wrapper(*args, **kwargs):
        user = current_user()
        if not user:
            return jsonify(error="관리자 로그인이 필요해요."), 401
        g.user = user
        return fn(*args, **kwargs)
    return wrapper


def admin_required(fn):
    """admin 만 통과 (학식 담당 staff 는 403)"""
    @wraps(fn)
    def wrapper(*args, **kwargs):
        user = current_user()
        if not user:
            return jsonify(error="관리자 로그인이 필요해요."), 401
        if user["role"] != "admin":
            return jsonify(error="학식 담당 계정은 자기 식당 메뉴만 올릴 수 있어요."), 403
        g.user = user
        return fn(*args, **kwargs)
    return wrapper
