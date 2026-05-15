from __future__ import annotations

from pathlib import Path
from typing import Any

import joblib

from .nlp_processor import (
    assistant_summary,
    build_feature_record,
    detect_emergency,
    extract_symptoms,
    pick_follow_up_question,
    precautions_for,
    recommendations_for,
    score_symptoms,
    severity_from_score,
)
from .train_model import MODEL_PATH, train_and_save_model

SEVERITY_RANK = {"low": 0, "moderate": 1, "high": 2, "emergency": 3}

MODEL_BUNDLE: dict[str, Any] | None = None


def _more_severe(first: str, second: str) -> str:
    return first if SEVERITY_RANK.get(first, 0) >= SEVERITY_RANK.get(second, 0) else second


def ensure_model_bundle() -> dict[str, Any]:
    global MODEL_BUNDLE
    if MODEL_BUNDLE is not None:
        return MODEL_BUNDLE
    if MODEL_PATH.exists():
        MODEL_BUNDLE = joblib.load(MODEL_PATH)
    else:
        MODEL_BUNDLE = train_and_save_model()
    return MODEL_BUNDLE


def _merge_symptoms(primary: list[str], secondary: list[str] | None) -> list[str]:
    merged = list(dict.fromkeys([*(secondary or []), *primary]))
    return sorted(set(merged))


def predict_triage(payload: dict[str, Any]) -> dict[str, Any]:
    bundle = ensure_model_bundle()
    raw_text = (payload.get("message") or payload.get("symptoms_text") or "").strip()
    conversation = payload.get("conversation") or []
    conversation_text = " ".join(
        item.get("text", "") if isinstance(item, dict) else str(item)
        for item in conversation
    )
    extra_context = " ".join(filter(None, [conversation_text, payload.get("attachments_text", "")]))
    symptoms = _merge_symptoms(
        extract_symptoms(raw_text, extra_context=extra_context),
        payload.get("extracted_symptoms"),
    )
    emergency_hits = sorted(
        set(detect_emergency(raw_text, extra_context=extra_context))
        | set(payload.get("emergency_hits") or [])
    )
    age = int(payload.get("age") or 0) or None
    gender = payload.get("gender")
    duration_text = payload.get("duration") or payload.get("timeframe") or ""
    feature_record = build_feature_record(
        symptoms=symptoms,
        age=age,
        gender=gender,
        duration_text=duration_text,
        emergency_hits=emergency_hits,
    )

    pipeline = bundle["pipeline"]
    probabilities = pipeline.predict_proba([feature_record])[0]
    predicted_label = pipeline.predict([feature_record])[0]
    probability_map = {
        label: float(probabilities[index])
        for index, label in enumerate(pipeline.classes_)
    }
    model_probability = probability_map.get(predicted_label, max(probability_map.values(), default=0.0))

    heuristic_score = score_symptoms(symptoms, age=age, duration_text=duration_text)
    confidence_score = int(round((model_probability * 100 * 0.6) + (heuristic_score * 0.4)))
    severity_from_heuristic = severity_from_score(confidence_score)
    severity = _more_severe(predicted_label, severity_from_heuristic)
    if emergency_hits:
        severity = "emergency"
        confidence_score = max(confidence_score, 95)

    follow_up_question = pick_follow_up_question(
        symptoms,
        severity=severity,
        emergency_hits=emergency_hits,
    )
    recommendations = recommendations_for(severity, symptoms, emergency_hits)
    precautions = precautions_for(symptoms, severity)
    assistant_message = assistant_summary(
        severity=severity,
        score=confidence_score,
        symptoms=symptoms,
        emergency_hits=emergency_hits,
        follow_up_question=follow_up_question,
    )
    needs_more_info = severity in {"low", "moderate"} and not emergency_hits and len(symptoms) < 4

    return {
        "severity": severity,
        "score": confidence_score,
        "confidence": round(model_probability * 100, 2),
        "model_prediction": predicted_label,
        "probabilities": probability_map,
        "extracted_symptoms": symptoms,
        "emergency_hits": emergency_hits,
        "follow_up_question": follow_up_question,
        "assistant_message": assistant_message,
        "recommendations": recommendations,
        "precautions": precautions,
        "needs_more_info": needs_more_info,
        "risk_summary": (
            "Emergency warning signs detected."
            if severity == "emergency"
            else "Same-day care recommended."
            if severity == "high"
            else "Clinic review advised."
            if severity == "moderate"
            else "Home monitoring and rest are reasonable."
        ),
        "chat_reply": assistant_message,
        "triage_state": {
            "symptom_count": len(symptoms),
            "emergency_count": len(emergency_hits),
            "weighted_score": heuristic_score,
        },
    }

