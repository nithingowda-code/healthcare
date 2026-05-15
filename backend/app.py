from __future__ import annotations

import json
import os
import socket
from datetime import datetime
from pathlib import Path

from flask import Flask, jsonify
from flask_cors import CORS
from flask_jwt_extended import JWTManager

from database.db import close_db, init_db
from ml.predictor import ensure_model_bundle
from routes.auth import auth_bp
from routes.report import report_bp
from routes.rural import rural_bp
from routes.triage import triage_bp

RUNTIME_STATE_PATH = Path(__file__).resolve().parents[1] / ".runtime" / "backend.json"


def _port_is_available(host: str, port: int) -> bool:
    """Check whether Flask can bind to a host/port pair."""
    with socket.socket(socket.AF_INET, socket.SOCK_STREAM) as sock:
        sock.setsockopt(socket.SOL_SOCKET, socket.SO_REUSEADDR, 1)
        try:
            sock.bind((host, port))
        except OSError:
            return False
    return True


def _pick_runtime_port(host: str, preferred_port: int) -> int:
    """Pick the first free port, preferring the requested one for a smooth local dev flow."""
    candidate_ports: list[int] = []
    for offset in range(0, 11):
        candidate_ports.append(preferred_port + offset)
    candidate_ports.extend([5001, 5002, 8000, 8080, 3001])

    seen: set[int] = set()
    for port in candidate_ports:
        if port in seen or port < 1024 or port > 65535:
            continue
        seen.add(port)
        if _port_is_available(host, port):
            return port

    raise RuntimeError(f"No free port found for {host}.")


def _write_runtime_state(host: str, port: int) -> None:
    RUNTIME_STATE_PATH.parent.mkdir(parents=True, exist_ok=True)
    payload = {
        "host": host,
        "port": port,
        "base_url": f"http://{host}:{port}",
        "api_url": f"http://{host}:{port}/api",
        "updated_at": datetime.utcnow().isoformat() + "Z",
    }
    RUNTIME_STATE_PATH.write_text(json.dumps(payload, ensure_ascii=False, indent=2), encoding="utf-8")


def create_app() -> Flask:
    app = Flask(__name__)
    app.config["JSON_SORT_KEYS"] = False
    app.config["JWT_SECRET_KEY"] = os.getenv("JWT_SECRET_KEY", "medifirst-development-secret-key-2026")
    app.config["MAX_CONTENT_LENGTH"] = 12 * 1024 * 1024

    CORS(
        app,
        resources={r"/api/*": {"origins": os.getenv("CORS_ORIGINS", "http://localhost:5173,http://127.0.0.1:5173").split(",")}},
        supports_credentials=False,
    )
    JWTManager(app)

    init_db()
    ensure_model_bundle()

    app.register_blueprint(auth_bp)
    app.register_blueprint(triage_bp)
    app.register_blueprint(rural_bp)
    app.register_blueprint(report_bp)

    @app.get("/api/health")
    def health() -> tuple:
        return jsonify(
            {
                "status": "ok",
                "service": "MediFirst",
                "model_ready": Path(__file__).resolve().parent.joinpath("models", "severity_model.joblib").exists(),
            }
        ), 200

    @app.errorhandler(404)
    def not_found(_: Exception):
        return jsonify({"message": "Route not found."}), 404

    @app.errorhandler(413)
    def payload_too_large(_: Exception):
        return jsonify({"message": "Uploaded file is too large."}), 413

    app.teardown_appcontext(close_db)
    return app


app = create_app()


if __name__ == "__main__":
    host = os.getenv("HOST", "127.0.0.1")
    preferred_port = int(os.getenv("PORT", "5001"))
    port = _pick_runtime_port(host, preferred_port)
    debug_mode = os.getenv("FLASK_DEBUG", "0").lower() in {"1", "true", "yes", "on"}
    _write_runtime_state(host, port)

    if port != preferred_port:
        print(f"Port {preferred_port} is busy on {host}, switched to {port}.")
    print(f"MediFirst backend is running at http://{host}:{port}")

    app.run(host=host, port=port, debug=debug_mode, use_reloader=debug_mode)
