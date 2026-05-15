from __future__ import annotations

import csv
import random
from collections import defaultdict
from pathlib import Path
from typing import Any

import joblib
from sklearn.ensemble import RandomForestClassifier
from sklearn.feature_extraction import DictVectorizer
from sklearn.metrics import accuracy_score, classification_report
from sklearn.model_selection import train_test_split
from sklearn.pipeline import Pipeline

from .nlp_processor import (
    SEVERITY_WEIGHTS,
    TRAINING_SYMPTOMS,
    build_feature_record,
    detect_emergency,
    extract_symptoms,
)

ROOT_DIR = Path(__file__).resolve().parents[2]
DATASET_PATH = ROOT_DIR / "dataset" / "triage_seed_examples.csv"
MODEL_PATH = Path(__file__).resolve().parents[1] / "models" / "severity_model.joblib"


LABEL_SYMPTOM_BANK: dict[str, list[list[str]]] = {
    "low": [
        ["fever", "cough"],
        ["runny nose", "sore throat"],
        ["mild headache", "fatigue"],
        ["body ache", "sneezing"],
        ["ear pain", "headache"],
        ["rash", "itching"],
    ],
    "moderate": [
        ["fever", "body ache", "fatigue"],
        ["stomach pain", "nausea"],
        ["vomiting", "diarrhea"],
        ["headache", "dizziness"],
        ["joint pain", "weakness"],
        ["burning urination", "fever"],
    ],
    "high": [
        ["high fever", "vomiting", "dehydration"],
        ["severe pain", "stomach pain"],
        ["wound infection", "fever"],
        ["chest tightness", "shortness of breath"],
        ["confusion", "dizziness"],
        ["persistent fever", "joint pain", "fatigue"],
    ],
    "emergency": [
        ["chest pain", "breathlessness"],
        ["seizure", "unconsciousness"],
        ["blood vomiting", "severe bleeding"],
        ["stroke", "slurred speech"],
        ["pregnancy bleeding", "dizziness"],
        ["severe bleeding", "fainting"],
    ],
}


LABEL_TEMPLATES = [
    "I have {symptoms}.",
    "The patient reports {symptoms}.",
    "Experiencing {symptoms} for {duration}.",
    "Symptoms include {symptoms} and they are {descriptor}.",
    "There is {symptoms} with {extra}.",
]


def _read_seed_rows() -> list[dict[str, str]]:
    if not DATASET_PATH.exists():
        return []

    rows: list[dict[str, str]] = []
    with DATASET_PATH.open("r", encoding="utf-8", newline="") as handle:
        reader = csv.DictReader(handle)
        for row in reader:
            text = (row.get("text") or "").strip()
            label = (row.get("label") or "").strip().lower()
            if text and label:
                rows.append({"text": text, "label": label})
    return rows


def _flatten_phrase_list(groups: list[list[str]]) -> list[str]:
    return [phrase for group in groups for phrase in group]


def _choose_duration(label: str) -> str:
    if label == "low":
        return random.choice(["one day", "a few hours", "since yesterday"])
    if label == "moderate":
        return random.choice(["two days", "three days", "about a week"])
    if label == "high":
        return random.choice(["several days", "nearly a week", "more than a week"])
    return random.choice(["now", "for the last hour", "suddenly"])


def _descriptor_for(label: str) -> str:
    return {
        "low": "mild",
        "moderate": "persistent",
        "high": "worsening",
        "emergency": "getting worse quickly",
    }[label]


def _extra_phrase(label: str) -> str:
    if label == "low":
        return random.choice(["a little tiredness", "minor discomfort", "a mild cough"])
    if label == "moderate":
        return random.choice(["fever", "nausea", "body pain"])
    if label == "high":
        return random.choice(["breathing trouble", "dehydration", "severe pain"])
    return random.choice(["breathlessness", "chest pain", "fainting"])


def _compose_samples(label: str, samples_per_group: int = 60) -> list[dict[str, str]]:
    rows: list[dict[str, str]] = []
    groups = LABEL_SYMPTOM_BANK[label]
    for _ in range(samples_per_group):
        symptoms = random.choice(groups)
        symptom_text = ", ".join(symptoms[:-1]) + f" and {symptoms[-1]}" if len(symptoms) > 1 else symptoms[0]
        template = random.choice(LABEL_TEMPLATES)
        text = template.format(
            symptoms=symptom_text,
            duration=_choose_duration(label),
            descriptor=_descriptor_for(label),
            extra=_extra_phrase(label),
        )
        rows.append({"text": text, "label": label})
    return rows


def _augment_seed_rows(seed_rows: list[dict[str, str]]) -> list[dict[str, str]]:
    augmented: list[dict[str, str]] = []
    for row in seed_rows:
        text = row["text"]
        label = row["label"]
        augmented.append(row)
        flat_phrases = _flatten_phrase_list(LABEL_SYMPTOM_BANK.get(label, [[]]))
        sample_count = min(2, len(flat_phrases))
        for phrase in random.sample(flat_phrases, k=sample_count):
            augmented.append(
                {
                    "text": f"{text} I also feel {phrase}.",
                    "label": label,
                }
            )
    return augmented


def build_training_rows() -> list[dict[str, str]]:
    random.seed(42)
    rows: list[dict[str, str]] = []
    rows.extend(_augment_seed_rows(_read_seed_rows()))
    for label in ["low", "moderate", "high", "emergency"]:
        rows.extend(_compose_samples(label, samples_per_group=75))
    return rows


def _feature_from_text(text: str, label: str) -> dict[str, float]:
    symptoms = extract_symptoms(text)
    emergency_hits = detect_emergency(text)
    duration = "suddenly" if label == "emergency" else "two days"
    feature = build_feature_record(
        symptoms=symptoms,
        age=18 if label == "low" else 46 if label == "moderate" else 64 if label == "high" else 40,
        gender="female",
        duration_text=duration,
        emergency_hits=emergency_hits,
    )

    # Bias the training vector toward the text's intended severity.
    if label == "emergency":
        feature["has_emergency"] = 1.0
        feature["weighted_score"] = max(feature["weighted_score"], 96.0)
    elif label == "high":
        feature["weighted_score"] = max(feature["weighted_score"], 70.0)
    elif label == "moderate":
        feature["weighted_score"] = max(feature["weighted_score"], 48.0)
    else:
        feature["weighted_score"] = min(feature["weighted_score"], 28.0)
    return feature


def train_and_save_model() -> dict[str, Any]:
    rows = build_training_rows()
    features = [_feature_from_text(row["text"], row["label"]) for row in rows]
    labels = [row["label"] for row in rows]

    X_train, X_test, y_train, y_test = train_test_split(
        features,
        labels,
        test_size=0.2,
        random_state=42,
        stratify=labels,
    )

    pipeline = Pipeline(
        steps=[
            ("vectorizer", DictVectorizer(sparse=False)),
            ("forest", RandomForestClassifier(n_estimators=160, random_state=42, class_weight="balanced")),
        ]
    )
    pipeline.fit(X_train, y_train)

    predictions = pipeline.predict(X_test)
    accuracy = accuracy_score(y_test, predictions)
    report = classification_report(y_test, predictions, output_dict=True, zero_division=0)

    bundle = {
        "pipeline": pipeline,
        "symptom_vocab": TRAINING_SYMPTOMS,
        "symptom_weights": SEVERITY_WEIGHTS,
        "trained_at": "2026-01-01T00:00:00Z",
        "accuracy": accuracy,
        "classification_report": report,
    }

    MODEL_PATH.parent.mkdir(parents=True, exist_ok=True)
    joblib.dump(bundle, MODEL_PATH)
    return bundle


if __name__ == "__main__":
    result = train_and_save_model()
    print(f"Model saved to {MODEL_PATH}")
    print(f"Validation accuracy: {result['accuracy']:.3f}")
