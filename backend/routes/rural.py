from __future__ import annotations

import csv
import math
from pathlib import Path

from flask import Blueprint, jsonify, request
from flask_jwt_extended import get_jwt_identity, jwt_required

from database.db import save_triage_session
from ml.predictor import predict_triage

rural_bp = Blueprint("rural", __name__, url_prefix="/api/rural")

DATASET_PATH = Path(__file__).resolve().parents[2] / "dataset" / "health_centers.csv"

SUPPORTED_LANGUAGES = [
    {"code": "en", "label": "English"},
    {"code": "hi", "label": "Hindi"},
    {"code": "ta", "label": "Tamil"},
    {"code": "te", "label": "Telugu"},
]

RURAL_TIPS = {
    "en": [
        "Use the simplified mode for larger buttons and fewer steps.",
        "If the network is weak, keep the triage page open and submit later.",
        "Ask a health worker for help if speaking is easier than typing.",
    ],
    "hi": [
        "बड़े बटनों और कम चरणों के लिए सरल मोड का उपयोग करें।",
        "यदि नेटवर्क कमजोर है, तो पेज खुला रखें और बाद में भेजें।",
        "टाइपिंग से आसान हो तो स्वास्थ्य कार्यकर्ता से सहायता लें।",
    ],
    "ta": [
        "பெரிய பொத்தான்களும் குறைந்த படிகளும் உள்ள எளிய முறையை பயன்படுத்துங்கள்.",
        "நெட்வொர்க் மெதுவாக இருந்தால் பக்கத்தை திறந்தவாறே வைத்து பின்னர் அனுப்புங்கள்.",
        "எழுத்து விட பேச்சு எளிதானால் ஒரு சுகாதார பணியாளரிடம் உதவி கேளுங்கள்.",
    ],
    "te": [
        "పెద్ద బటన్లు మరియు తక్కువ దశల కోసం సులభ మోడ్‌ను ఉపయోగించండి.",
        "నెట్‌వర్క్ బలహీనంగా ఉంటే పేజీని తెరిచి ఉంచి తరువాత పంపండి.",
        "టైపింగ్ కంటే మాట్లాడటం సులభమైతే ఆరోగ్య కార్యకర్త సహాయం తీసుకోండి.",
    ],
}


def _load_centers() -> list[dict]:
    if not DATASET_PATH.exists():
        return []

    centers: list[dict] = []
    with DATASET_PATH.open("r", encoding="utf-8", newline="") as handle:
        reader = csv.DictReader(handle)
        for row in reader:
            try:
                centers.append(
                    {
                        "name": row["name"],
                        "type": row.get("type") or "PHC",
                        "phone": row.get("phone") or "",
                        "address": row.get("address") or "",
                        "latitude": float(row["latitude"]),
                        "longitude": float(row["longitude"]),
                    }
                )
            except (KeyError, TypeError, ValueError):
                continue
    return centers


def _distance_km(lat1: float, lon1: float, lat2: float, lon2: float) -> float:
    radius = 6371.0
    d_lat = math.radians(lat2 - lat1)
    d_lon = math.radians(lon2 - lon1)
    a = math.sin(d_lat / 2) ** 2 + math.cos(math.radians(lat1)) * math.cos(math.radians(lat2)) * math.sin(d_lon / 2) ** 2
    return radius * (2 * math.atan2(math.sqrt(a), math.sqrt(1 - a)))


@rural_bp.get("/languages")
def languages() -> tuple:
    return jsonify({"languages": SUPPORTED_LANGUAGES}), 200


@rural_bp.get("/tips")
def tips() -> tuple:
    language = (request.args.get("language") or "en").lower()
    return jsonify({"tips": RURAL_TIPS.get(language, RURAL_TIPS["en"])}), 200


@rural_bp.get("/centers")
@jwt_required()
def centers() -> tuple:
    latitude = request.args.get("latitude", type=float)
    longitude = request.args.get("longitude", type=float)
    limit = request.args.get("limit", default=8, type=int)
    centers = _load_centers()

    if latitude is not None and longitude is not None:
        for center in centers:
            center["distance_km"] = round(
                _distance_km(latitude, longitude, center["latitude"], center["longitude"]),
                1,
            )
        centers.sort(key=lambda item: item["distance_km"])
    else:
        for index, center in enumerate(centers):
            center["distance_km"] = round(2.5 + (index * 1.1), 1)

    return jsonify({
        "centers": centers[:limit],
        "location_used": latitude is not None and longitude is not None,
    }), 200


@rural_bp.post("/sync")
@jwt_required()
def sync() -> tuple:
    data = request.get_json(silent=True) or {}
    items = data.get("items") or []
    user_id = int(get_jwt_identity())
    synced: list[dict] = []

    for item in items:
        payload = item.get("payload") if isinstance(item, dict) and "payload" in item else item
        if not isinstance(payload, dict):
            continue
        analysis = predict_triage(payload)
        session_id = save_triage_session(
            user_id=user_id,
            payload=payload,
            analysis=analysis,
            source="offline_sync",
            status="open" if analysis["needs_more_info"] else "complete",
        )
        synced.append({"session_id": session_id, "analysis": analysis})

    return jsonify({"synced": synced, "count": len(synced)}), 200

