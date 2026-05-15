from __future__ import annotations

from flask import Blueprint, jsonify, request
from flask_jwt_extended import get_jwt_identity, get_jwt, jwt_required

from database.db import (
    get_session,
    list_recent_sessions,
    list_sessions_for_user,
    save_report,
    save_triage_session,
)
from ml.predictor import predict_triage

triage_bp = Blueprint("triage", __name__, url_prefix="/api/triage")


def _can_view(session: dict, user_id: int, role: str) -> bool:
    return role == "worker" or session.get("user_id") == user_id


def _build_session_payload(data: dict, analysis: dict, session_id: int | None = None) -> dict:
    payload = {
        "session_id": session_id,
        "analysis": analysis,
        "assistant_message": analysis["assistant_message"],
        "follow_up_question": analysis["follow_up_question"],
        "needs_more_info": analysis["needs_more_info"],
        "severity": analysis["severity"],
        "score": analysis["score"],
        "extracted_symptoms": analysis["extracted_symptoms"],
        "emergency_hits": analysis["emergency_hits"],
        "recommendations": analysis["recommendations"],
        "precautions": analysis["precautions"],
        "risk_summary": analysis["risk_summary"],
        "conversation": data.get("conversation") or [],
    }
    return payload


@triage_bp.post("/analyze")
@jwt_required()
def analyze() -> tuple:
    data = request.get_json(silent=True) or {}
    user_id = int(get_jwt_identity())
    analysis = predict_triage(data)
    session_id = save_triage_session(
        user_id=user_id,
        payload=data,
        analysis=analysis,
        source=data.get("source") or "chat",
        status="open" if analysis["needs_more_info"] else "complete",
        session_id=data.get("session_id"),
    )
    payload = _build_session_payload(data, analysis, session_id=session_id)
    return jsonify(payload), 200


@triage_bp.post("/batch")
@jwt_required()
def batch_analyze() -> tuple:
    data = request.get_json(silent=True) or {}
    patients = data.get("patients") or []
    user_id = int(get_jwt_identity())
    results: list[dict] = []

    for patient in patients:
        analysis = predict_triage(patient)
        session_id = save_triage_session(
            user_id=user_id,
            payload=patient,
            analysis=analysis,
            source=patient.get("source") or "worker_batch",
            status="open" if analysis["needs_more_info"] else "complete",
            session_id=patient.get("session_id"),
        )
        results.append(_build_session_payload(patient, analysis, session_id=session_id))

    results.sort(
        key=lambda item: (
            1 if item["severity"] == "emergency" else 0,
            item["score"],
        ),
        reverse=True,
    )
    return jsonify({"results": results}), 200


@triage_bp.get("/history")
@jwt_required()
def history() -> tuple:
    user_id = int(get_jwt_identity())
    role = get_jwt().get("role", "patient")
    sessions = list_recent_sessions(limit=30) if role == "worker" else list_sessions_for_user(user_id, limit=30)
    return jsonify({"sessions": sessions}), 200


@triage_bp.get("/session/<int:session_id>")
@jwt_required()
def session_detail(session_id: int) -> tuple:
    user_id = int(get_jwt_identity())
    role = get_jwt().get("role", "patient")
    session = get_session(session_id)
    if not session:
        return jsonify({"message": "Triage session not found."}), 404
    if not _can_view(session, user_id, role):
        return jsonify({"message": "You are not allowed to view this session."}), 403
    return jsonify({"session": session}), 200


@triage_bp.post("/save-report")
@jwt_required()
def save_report_route() -> tuple:
    data = request.get_json(silent=True) or {}
    session_id = int(data.get("session_id") or 0)
    if not session_id:
        return jsonify({"message": "session_id is required."}), 400

    user_id = int(get_jwt_identity())
    analysis = data.get("analysis") or {}
    save_report(session_id=session_id, user_id=user_id, report_json=analysis, pdf_path=data.get("pdf_path"))
    return jsonify({"message": "Report saved."}), 200
