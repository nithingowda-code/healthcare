from __future__ import annotations

from pathlib import Path

from flask import Blueprint, jsonify, send_file
from flask_jwt_extended import get_jwt, get_jwt_identity, jwt_required

from database.db import get_report, get_session, save_report
from utils.pdf_helper import build_triage_pdf

report_bp = Blueprint("report", __name__, url_prefix="/api/reports")
PDF_DIR = Path(__file__).resolve().parents[1] / "generated"


def _can_view(session: dict, user_id: int, role: str) -> bool:
    return role == "worker" or session.get("user_id") == user_id


@report_bp.get("/<int:session_id>")
@jwt_required()
def report_json(session_id: int) -> tuple:
    user_id = int(get_jwt_identity())
    role = get_jwt().get("role", "patient")
    session = get_session(session_id)
    if not session:
        return jsonify({"message": "Session not found."}), 404
    if not _can_view(session, user_id, role):
        return jsonify({"message": "You are not allowed to view this report."}), 403

    existing_report = get_report(session_id)
    if existing_report:
        return jsonify({"report": existing_report.get("report", existing_report)}), 200

    report = {
        "session_id": session_id,
        "patient_name": session.get("patient_name"),
        "age": session.get("age"),
        "gender": session.get("gender"),
        "analysis": session.get("analysis") or {},
        "symptoms_text": session.get("symptoms_text"),
        "nearby_centers": [],
    }
    save_report(session_id=session_id, user_id=user_id, report_json=report)
    return jsonify({"report": report}), 200


@report_bp.get("/<int:session_id>/pdf")
@jwt_required()
def report_pdf(session_id: int):
    user_id = int(get_jwt_identity())
    role = get_jwt().get("role", "patient")
    session = get_session(session_id)
    if not session:
        return jsonify({"message": "Session not found."}), 404
    if not _can_view(session, user_id, role):
        return jsonify({"message": "You are not allowed to download this report."}), 403

    report_payload = {
        "session_id": session_id,
        "patient_name": session.get("patient_name") or session.get("user_name"),
        "age": session.get("age"),
        "gender": session.get("gender"),
        "symptoms_text": session.get("symptoms_text"),
        "analysis": session.get("analysis") or {},
        "nearby_centers": session.get("nearby_centers") or [],
    }
    pdf_bytes = build_triage_pdf(report_payload)
    PDF_DIR.mkdir(parents=True, exist_ok=True)
    pdf_path = PDF_DIR / f"triage-report-{session_id}.pdf"
    pdf_path.write_bytes(pdf_bytes)
    save_report(session_id=session_id, user_id=user_id, report_json=report_payload, pdf_path=str(pdf_path))
    return send_file(
        pdf_path,
        as_attachment=True,
        download_name=f"medifirst-triage-report-{session_id}.pdf",
        mimetype="application/pdf",
    )
