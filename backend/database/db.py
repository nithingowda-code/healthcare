from __future__ import annotations

import json
import sqlite3
from contextlib import closing
from datetime import datetime
from pathlib import Path
from typing import Any

from flask import g

BASE_DIR = Path(__file__).resolve().parent
DB_PATH = BASE_DIR / "medifirst.db"


SCHEMA_STATEMENTS = [
    """
    CREATE TABLE IF NOT EXISTS users (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        name TEXT NOT NULL,
        email TEXT NOT NULL UNIQUE,
        password_hash TEXT NOT NULL,
        role TEXT NOT NULL DEFAULT 'patient',
        preferred_language TEXT NOT NULL DEFAULT 'en',
        rural_mode INTEGER NOT NULL DEFAULT 0,
        created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
        updated_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP
    );
    """,
    """
    CREATE TABLE IF NOT EXISTS triage_sessions (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        user_id INTEGER NOT NULL,
        patient_name TEXT,
        age INTEGER,
        gender TEXT,
        language TEXT NOT NULL DEFAULT 'en',
        source TEXT NOT NULL DEFAULT 'chat',
        symptoms_text TEXT,
        conversation_json TEXT,
        extracted_symptoms_json TEXT,
        emergency_hits_json TEXT,
        severity TEXT NOT NULL DEFAULT 'low',
        score REAL NOT NULL DEFAULT 0,
        status TEXT NOT NULL DEFAULT 'open',
        analysis_json TEXT,
        location_lat REAL,
        location_lng REAL,
        attachments_json TEXT,
        created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
        updated_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
        FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE
    );
    """,
    """
    CREATE TABLE IF NOT EXISTS reports (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        session_id INTEGER NOT NULL UNIQUE,
        user_id INTEGER NOT NULL,
        report_json TEXT NOT NULL,
        pdf_path TEXT,
        created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
        updated_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
        FOREIGN KEY (session_id) REFERENCES triage_sessions(id) ON DELETE CASCADE,
        FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE
    );
    """,
]


JSON_FIELDS = {
    "conversation_json": [],
    "extracted_symptoms_json": [],
    "emergency_hits_json": [],
    "attachments_json": [],
    "analysis_json": {},
    "report_json": {},
}


def _connect() -> sqlite3.Connection:
    connection = sqlite3.connect(DB_PATH)
    connection.row_factory = sqlite3.Row
    connection.execute("PRAGMA foreign_keys = ON")
    return connection


def get_db() -> sqlite3.Connection:
    if "db" not in g:
        g.db = _connect()
    return g.db


def close_db(_: Any | None = None) -> None:
    connection = g.pop("db", None)
    if connection is not None:
        connection.close()


def init_db() -> None:
    BASE_DIR.mkdir(parents=True, exist_ok=True)
    with closing(_connect()) as connection:
        cursor = connection.cursor()
        for statement in SCHEMA_STATEMENTS:
            cursor.executescript(statement)
        connection.commit()


def _serialize(value: Any) -> str:
    return json.dumps(value, ensure_ascii=False, default=str)


def _deserialize(value: str | None, default: Any) -> Any:
    if value in (None, ""):
        return default
    try:
        return json.loads(value)
    except json.JSONDecodeError:
        return default


def row_to_dict(row: sqlite3.Row | None) -> dict[str, Any] | None:
    if row is None:
        return None

    data = dict(row)
    for field_name, default_value in JSON_FIELDS.items():
        if field_name in data:
            data[field_name.replace("_json", "")] = _deserialize(data.pop(field_name), default_value)
    return data


def get_user_by_email(email: str) -> dict[str, Any] | None:
    connection = get_db()
    row = connection.execute(
        "SELECT * FROM users WHERE email = ?",
        (email.strip().lower(),),
    ).fetchone()
    return row_to_dict(row)


def get_user_by_id(user_id: int) -> dict[str, Any] | None:
    connection = get_db()
    row = connection.execute("SELECT * FROM users WHERE id = ?", (user_id,)).fetchone()
    return row_to_dict(row)


def create_user(
    *,
    name: str,
    email: str,
    password_hash: str,
    role: str = "patient",
    preferred_language: str = "en",
    rural_mode: int = 0,
) -> dict[str, Any]:
    connection = get_db()
    cursor = connection.execute(
        """
        INSERT INTO users (name, email, password_hash, role, preferred_language, rural_mode, created_at, updated_at)
        VALUES (?, ?, ?, ?, ?, ?, ?, ?)
        """,
        (
            name.strip(),
            email.strip().lower(),
            password_hash,
            role,
            preferred_language,
            int(rural_mode),
            datetime.utcnow().isoformat(),
            datetime.utcnow().isoformat(),
        ),
    )
    connection.commit()
    return get_user_by_id(cursor.lastrowid)


def update_user_preferences(user_id: int, *, preferred_language: str | None = None, rural_mode: int | None = None) -> None:
    fields: list[str] = []
    values: list[Any] = []
    if preferred_language is not None:
        fields.append("preferred_language = ?")
        values.append(preferred_language)
    if rural_mode is not None:
        fields.append("rural_mode = ?")
        values.append(int(rural_mode))

    if not fields:
        return

    fields.append("updated_at = ?")
    values.append(datetime.utcnow().isoformat())
    values.append(user_id)

    connection = get_db()
    connection.execute(
        f"UPDATE users SET {', '.join(fields)} WHERE id = ?",
        values,
    )
    connection.commit()


def save_triage_session(
    *,
    user_id: int,
    payload: dict[str, Any],
    analysis: dict[str, Any],
    source: str = "chat",
    status: str = "complete",
    session_id: int | None = None,
) -> int:
    connection = get_db()
    now = datetime.utcnow().isoformat()
    record = {
        "user_id": user_id,
        "patient_name": payload.get("patient_name") or payload.get("name"),
        "age": payload.get("age"),
        "gender": payload.get("gender"),
        "language": payload.get("language") or "en",
        "source": source,
        "symptoms_text": payload.get("message") or payload.get("symptoms_text") or "",
        "conversation_json": _serialize(payload.get("conversation") or []),
        "extracted_symptoms_json": _serialize(analysis.get("extracted_symptoms") or []),
        "emergency_hits_json": _serialize(analysis.get("emergency_hits") or []),
        "severity": analysis.get("severity", "low"),
        "score": float(analysis.get("score", 0)),
        "status": status,
        "analysis_json": _serialize(analysis),
        "location_lat": payload.get("latitude") or payload.get("lat"),
        "location_lng": payload.get("longitude") or payload.get("lng"),
        "attachments_json": _serialize(payload.get("attachments") or []),
        "updated_at": now,
    }

    if session_id is None:
        record["created_at"] = now
        cursor = connection.execute(
            """
            INSERT INTO triage_sessions (
                user_id, patient_name, age, gender, language, source, symptoms_text,
                conversation_json, extracted_symptoms_json, emergency_hits_json, severity,
                score, status, analysis_json, location_lat, location_lng, attachments_json,
                created_at, updated_at
            )
            VALUES (
                :user_id, :patient_name, :age, :gender, :language, :source, :symptoms_text,
                :conversation_json, :extracted_symptoms_json, :emergency_hits_json, :severity,
                :score, :status, :analysis_json, :location_lat, :location_lng, :attachments_json,
                :created_at, :updated_at
            )
            """,
            record,
        )
        connection.commit()
        return int(cursor.lastrowid)

    record["session_id"] = session_id
    connection.execute(
        """
        UPDATE triage_sessions
        SET patient_name = :patient_name,
            age = :age,
            gender = :gender,
            language = :language,
            source = :source,
            symptoms_text = :symptoms_text,
            conversation_json = :conversation_json,
            extracted_symptoms_json = :extracted_symptoms_json,
            emergency_hits_json = :emergency_hits_json,
            severity = :severity,
            score = :score,
            status = :status,
            analysis_json = :analysis_json,
            location_lat = :location_lat,
            location_lng = :location_lng,
            attachments_json = :attachments_json,
            updated_at = :updated_at
        WHERE id = :session_id
        """,
        record,
    )
    connection.commit()
    return session_id


def get_session(session_id: int) -> dict[str, Any] | None:
    connection = get_db()
    row = connection.execute(
        """
        SELECT triage_sessions.*, users.name AS user_name, users.email AS user_email, users.role AS user_role
        FROM triage_sessions
        LEFT JOIN users ON users.id = triage_sessions.user_id
        WHERE triage_sessions.id = ?
        """,
        (session_id,),
    ).fetchone()
    return row_to_dict(row)


def list_sessions_for_user(user_id: int, limit: int = 20) -> list[dict[str, Any]]:
    connection = get_db()
    rows = connection.execute(
        """
        SELECT triage_sessions.*, users.name AS user_name, users.email AS user_email, users.role AS user_role
        FROM triage_sessions
        LEFT JOIN users ON users.id = triage_sessions.user_id
        WHERE triage_sessions.user_id = ?
        ORDER BY datetime(triage_sessions.updated_at) DESC, triage_sessions.id DESC
        LIMIT ?
        """,
        (user_id, limit),
    ).fetchall()
    return [row_to_dict(row) for row in rows]


def list_recent_sessions(limit: int = 25) -> list[dict[str, Any]]:
    connection = get_db()
    rows = connection.execute(
        """
        SELECT triage_sessions.*, users.name AS user_name, users.email AS user_email, users.role AS user_role
        FROM triage_sessions
        LEFT JOIN users ON users.id = triage_sessions.user_id
        ORDER BY datetime(triage_sessions.updated_at) DESC, triage_sessions.id DESC
        LIMIT ?
        """,
        (limit,),
    ).fetchall()
    return [row_to_dict(row) for row in rows]


def save_report(
    *,
    session_id: int,
    user_id: int,
    report_json: dict[str, Any],
    pdf_path: str | None = None,
) -> None:
    connection = get_db()
    now = datetime.utcnow().isoformat()
    existing = connection.execute(
        "SELECT id FROM reports WHERE session_id = ?",
        (session_id,),
    ).fetchone()
    if existing:
        connection.execute(
            """
            UPDATE reports
            SET user_id = ?, report_json = ?, pdf_path = ?, updated_at = ?
            WHERE session_id = ?
            """,
            (user_id, _serialize(report_json), pdf_path, now, session_id),
        )
    else:
        connection.execute(
            """
            INSERT INTO reports (session_id, user_id, report_json, pdf_path, created_at, updated_at)
            VALUES (?, ?, ?, ?, ?, ?)
            """,
            (session_id, user_id, _serialize(report_json), pdf_path, now, now),
        )
    connection.commit()


def get_report(session_id: int) -> dict[str, Any] | None:
    connection = get_db()
    row = connection.execute(
        "SELECT * FROM reports WHERE session_id = ?",
        (session_id,),
    ).fetchone()
    return row_to_dict(row)

