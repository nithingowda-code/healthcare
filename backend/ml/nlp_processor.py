from __future__ import annotations

import re
import unicodedata
from dataclasses import dataclass
from typing import Any

import spacy
from rapidfuzz import fuzz, process

NLP = spacy.blank("en")


TRAINING_SYMPTOMS = [
    "fever",
    "cough",
    "sore_throat",
    "runny_nose",
    "headache",
    "body_ache",
    "fatigue",
    "nausea",
    "vomiting",
    "diarrhea",
    "stomach_pain",
    "dizziness",
    "rash",
    "joint_pain",
    "ear_pain",
    "urinary_burning",
    "wound_infection",
    "dehydration",
    "high_fever",
    "severe_pain",
    "shortness_breath",
    "chest_pain",
    "seizure",
    "unconsciousness",
    "blood_vomiting",
    "severe_bleeding",
    "stroke_symptoms",
    "pregnancy_bleeding",
    "confusion",
]


SYMPTOM_ALIASES: dict[str, list[str]] = {
    "fever": ["fever", "temperature", "high temperature", "hot body"],
    "cough": ["cough", "coughing", "dry cough"],
    "sore_throat": ["sore throat", "throat pain", "throat irritation"],
    "runny_nose": ["runny nose", "stuffy nose", "blocked nose", "nasal congestion"],
    "headache": ["headache", "head ache", "migraine", "head pain"],
    "body_ache": ["body ache", "body pain", "aches", "general aches"],
    "fatigue": ["fatigue", "tiredness", "weakness", "low energy"],
    "nausea": ["nausea", "queasy", "feeling sick"],
    "vomiting": ["vomiting", "throwing up", "puking", "emesis"],
    "diarrhea": ["diarrhea", "loose motion", "loose stools", "frequent stools"],
    "stomach_pain": ["stomach pain", "abdominal pain", "belly pain", "tummy pain"],
    "dizziness": ["dizziness", "lightheaded", "giddy", "feeling faint"],
    "rash": ["rash", "skin rash", "itchy rash", "red patches"],
    "joint_pain": ["joint pain", "joint ache", "pain in joints"],
    "ear_pain": ["ear pain", "earache", "pain in ear"],
    "urinary_burning": ["burning urination", "pain while urinating", "urine burning"],
    "wound_infection": ["infected wound", "pus in wound", "wound smell", "red wound"],
    "dehydration": ["dehydration", "dry mouth", "very thirsty", "little urine"],
    "high_fever": ["high fever", "very high fever", "fever 103", "fever 104"],
    "severe_pain": ["severe pain", "sharp pain", "intense pain", "worst pain"],
    "shortness_breath": [
        "shortness of breath",
        "breathlessness",
        "trouble breathing",
        "hard to breathe",
        "breathing difficulty",
    ],
    "chest_pain": ["chest pain", "pressure in chest", "tightness in chest"],
    "seizure": ["seizure", "fits", "convulsion", "fit"],
    "unconsciousness": ["unconsciousness", "passed out", "fainted", "not responding"],
    "blood_vomiting": ["blood vomiting", "vomiting blood", "throwing up blood", "blood in vomit"],
    "severe_bleeding": ["severe bleeding", "heavy bleeding", "uncontrolled bleeding"],
    "stroke_symptoms": ["face droop", "slurred speech", "one sided weakness", "stroke"],
    "pregnancy_bleeding": ["pregnancy bleeding", "bleeding during pregnancy"],
    "confusion": ["confusion", "disoriented", "not thinking clearly", "mixed up"],
}


SEVERITY_WEIGHTS = {
    "fever": 18,
    "cough": 8,
    "sore_throat": 8,
    "runny_nose": 5,
    "headache": 12,
    "body_ache": 12,
    "fatigue": 10,
    "nausea": 12,
    "vomiting": 20,
    "diarrhea": 18,
    "stomach_pain": 16,
    "dizziness": 14,
    "rash": 12,
    "joint_pain": 10,
    "ear_pain": 9,
    "urinary_burning": 14,
    "wound_infection": 22,
    "dehydration": 28,
    "high_fever": 32,
    "severe_pain": 34,
    "shortness_breath": 88,
    "chest_pain": 95,
    "seizure": 100,
    "unconsciousness": 100,
    "blood_vomiting": 100,
    "severe_bleeding": 100,
    "stroke_symptoms": 100,
    "pregnancy_bleeding": 100,
    "confusion": 85,
}


EMERGENCY_KEYWORDS = [
    "chest pain",
    "breathlessness",
    "shortness of breath",
    "trouble breathing",
    "seizure",
    "unconsciousness",
    "passed out",
    "blood vomiting",
    "vomiting blood",
    "severe bleeding",
    "stroke",
    "slurred speech",
]


COMMON_SYNONYMS = {
    "low": ["mild", "slight", "minor", "light"],
    "moderate": ["moderate", "persistent", "ongoing"],
    "high": ["severe", "strong", "worsening"],
    "emergency": ["critical", "urgent", "life threatening"],
}


def clean_text(text: str) -> str:
    normalized = unicodedata.normalize("NFKD", text or "")
    normalized = normalized.encode("ascii", "ignore").decode("ascii")
    normalized = normalized.lower()
    normalized = re.sub(r"[^a-z0-9\s]", " ", normalized)
    normalized = re.sub(r"\s+", " ", normalized).strip()
    return normalized


def _token_windows(text: str, min_size: int = 1, max_size: int = 4) -> list[str]:
    doc = NLP(text)
    tokens = [token.text for token in doc if token.text.strip()]
    if not tokens:
      return []

    windows: list[str] = []
    min_size = max(1, min_size)
    max_size = max(min_size, max_size)
    for start in range(len(tokens)):
        for end in range(start + min_size, min(len(tokens), start + max_size) + 1):
            windows.append(" ".join(tokens[start:end]))
    return windows


def _has_exact_phrase(text: str, phrase: str) -> bool:
    if not phrase:
        return False
    if " " in phrase:
        return phrase in text
    return bool(re.search(rf"\b{re.escape(phrase)}\b", text))


def _fuzzy_phrase_match(text: str, phrases: list[str], threshold: int = 88) -> bool:
    if not phrases:
        return False

    normalized_text = clean_text(text)
    if not normalized_text:
        return False

    single_token_windows: list[str] | None = None
    for phrase in phrases:
        normalized_phrase = clean_text(phrase)
        if not normalized_phrase:
            continue

        if _has_exact_phrase(normalized_text, normalized_phrase):
            return True

        phrase_tokens = normalized_phrase.split()
        if len(phrase_tokens) == 1:
            if len(normalized_phrase) < 4:
                continue
            if single_token_windows is None:
                single_token_windows = _token_windows(normalized_text, min_size=1, max_size=1)

            candidates = [
                window
                for window in single_token_windows
                if window and window[0] == normalized_phrase[0]
            ]
            if not candidates:
                continue

            best = process.extractOne(normalized_phrase, candidates, scorer=fuzz.ratio)
            if best and best[1] >= 80:
                return True
            continue

        windows = _token_windows(
            normalized_text,
            min_size=max(2, len(phrase_tokens) - 1),
            max_size=min(5, len(phrase_tokens) + 1),
        )
        best = process.extractOne(normalized_phrase, windows, scorer=fuzz.token_sort_ratio)
        if best and best[1] >= max(threshold, 90):
            return True
    return False


def extract_symptoms(text: str, *, extra_context: str | None = None) -> list[str]:
    source_text = clean_text(f"{text or ''} {extra_context or ''}")
    if not source_text:
        return []

    found: set[str] = set()
    for symptom, aliases in SYMPTOM_ALIASES.items():
        if _fuzzy_phrase_match(source_text, aliases):
            found.add(symptom)

    return sorted(found)


def detect_emergency(text: str, *, extra_context: str | None = None) -> list[str]:
    source_text = clean_text(f"{text or ''} {extra_context or ''}")
    if not source_text:
        return []

    matched: list[str] = []
    for phrase in EMERGENCY_KEYWORDS:
        normalized_phrase = clean_text(phrase)
        if _has_exact_phrase(source_text, normalized_phrase):
            matched.append(phrase)
            continue

        phrase_tokens = normalized_phrase.split()
        if len(phrase_tokens) == 1:
            if len(normalized_phrase) < 4:
                continue
            windows = _token_windows(source_text, min_size=1, max_size=1)
            best = process.extractOne(normalized_phrase, windows, scorer=fuzz.ratio)
            if best and best[1] >= 84:
                matched.append(phrase)
            continue

        windows = _token_windows(
            source_text,
            min_size=max(2, len(phrase_tokens) - 1),
            max_size=min(5, len(phrase_tokens) + 1),
        )
        best = process.extractOne(normalized_phrase, windows, scorer=fuzz.token_sort_ratio)
        if best and best[1] >= 92:
            matched.append(phrase)
    return sorted(set(matched))


def symptom_weight(symptom: str) -> int:
    return SEVERITY_WEIGHTS.get(symptom, 6)


def score_symptoms(symptoms: list[str], *, age: int | None = None, duration_text: str | None = None) -> int:
    score = 0
    for symptom in symptoms:
        score += symptom_weight(symptom)

    if age is not None:
        if age >= 65:
            score += 10
        elif age <= 5:
            score += 8
        elif age >= 45:
            score += 4

    duration_text = clean_text(duration_text or "")
    if any(word in duration_text for word in ["week", "weeks", "month", "months"]):
        score += 10
    elif any(word in duration_text for word in ["day", "days", "yesterday", "today"]):
        score += 2

    return min(100, score)


def severity_from_score(score: int) -> str:
    if score >= 90:
        return "emergency"
    if score >= 70:
        return "high"
    if score >= 35:
        return "moderate"
    return "low"


def build_feature_record(
    *,
    symptoms: list[str],
    age: int | None = None,
    gender: str | None = None,
    duration_text: str | None = None,
    emergency_hits: list[str] | None = None,
) -> dict[str, float]:
    symptom_set = set(symptoms)
    record: dict[str, float] = {}
    for symptom in TRAINING_SYMPTOMS:
        record[f"symptom_{symptom}"] = 1.0 if symptom in symptom_set else 0.0

    record["symptom_count"] = float(len(symptom_set))
    record["weighted_score"] = float(score_symptoms(symptoms, age=age, duration_text=duration_text))
    record["has_emergency"] = 1.0 if emergency_hits else 0.0
    record["age_bucket_child"] = 1.0 if age is not None and age <= 12 else 0.0
    record["age_bucket_senior"] = 1.0 if age is not None and age >= 60 else 0.0
    record["age_bucket_adult"] = 1.0 if age is not None and 13 <= age < 60 else 0.0
    record["duration_long"] = 1.0 if clean_text(duration_text or "").find("week") >= 0 or clean_text(duration_text or "").find("month") >= 0 else 0.0
    gender_normalized = clean_text(gender or "")
    record["gender_female"] = 1.0 if gender_normalized.startswith("f") else 0.0
    record["gender_male"] = 1.0 if gender_normalized.startswith("m") else 0.0
    record["gender_other"] = 1.0 if gender_normalized and not gender_normalized.startswith(("f", "m")) else 0.0
    return record


def pick_follow_up_question(
    symptoms: list[str],
    *,
    severity: str,
    emergency_hits: list[str] | None = None,
) -> str:
    if severity == "emergency" or emergency_hits:
        return ""

    symptom_set = set(symptoms)
    if {"vomiting", "diarrhea", "dehydration"} & symptom_set:
        return "Are you able to drink fluids and keep them down?"
    if {"shortness_breath", "chest_pain"} & symptom_set:
        return "Is the breathing problem getting worse or happening at rest?"
    if {"fever", "high_fever"} & symptom_set:
        return "How high is the fever and how many days has it been present?"
    if {"stomach_pain"} & symptom_set:
        return "Is the stomach pain constant, and does it get worse after eating?"
    if {"headache", "confusion", "dizziness"} & symptom_set:
        return "Do you also have weakness, blurred vision, or trouble speaking?"
    return "How long have you had these symptoms, and are they getting worse?"


def precautions_for(symptoms: list[str], severity: str) -> list[str]:
    symptom_set = set(symptoms)
    tips: list[str] = []
    if severity == "low":
        tips.extend(["Rest, hydrate well, and monitor symptoms for 24 hours.", "Use simple home care if you are otherwise well."])
    elif severity == "moderate":
        tips.extend(["Arrange a clinic visit within 24 to 48 hours.", "Keep a note of temperature, fluids, and symptom changes."])
    elif severity == "high":
        tips.extend(["Seek same-day medical care.", "Avoid driving yourself if you feel weak or dizzy."])
    else:
        tips.extend(["Call emergency services immediately.", "Do not wait for symptoms to improve on their own."])

    if {"vomiting", "diarrhea", "dehydration"} & symptom_set:
        tips.append("Take small sips of ORS or clean fluids if you can tolerate them.")
    if {"cough", "sore_throat"} & symptom_set:
        tips.append("Wear a mask if you are around others to reduce spread.")
    if {"fever", "high_fever"} & symptom_set:
        tips.append("Check temperature and rest in a cool, ventilated room.")
    if {"wound_infection"} & symptom_set:
        tips.append("Keep the wound clean and avoid squeezing it.")
    return tips[:4]


def recommendations_for(severity: str, symptoms: list[str], emergency_hits: list[str]) -> list[str]:
    symptom_set = set(symptoms)
    if severity == "emergency" or emergency_hits:
        return [
            "Call emergency services now.",
            "If possible, have someone stay with the patient.",
            "Do not delay by waiting for an appointment.",
        ]
    if severity == "high":
        return [
            "Visit a doctor or urgent clinic the same day.",
            "Track breathing, fever, and pain changes closely.",
            "Seek escalation quickly if symptoms worsen.",
        ]
    if severity == "moderate":
        return [
            "Book a clinic visit within 24 to 48 hours.",
            "Hydrate and rest while you monitor symptoms.",
            "Return to triage if new warning signs appear.",
        ]
    return [
        "Rest and monitor at home for now.",
        "Use simple care and return if symptoms change.",
        "If you feel worse, start a new triage immediately.",
    ]


def assistant_summary(
    severity: str,
    score: int,
    symptoms: list[str],
    emergency_hits: list[str],
    follow_up_question: str,
) -> str:
    if severity == "emergency" or emergency_hits:
        return "Emergency warning signs were detected. Please seek immediate medical help."
    if severity == "high":
        if follow_up_question:
            return f"This looks high risk. Please answer: {follow_up_question}"
        return "This looks high risk. A same-day medical check is recommended."
    if severity == "moderate":
        if follow_up_question:
            return f"This looks moderate. Please answer: {follow_up_question}"
        return "This looks moderate. A clinic review within 24 to 48 hours is sensible."
    if symptoms:
        return "This currently looks low risk. Keep monitoring and share any new warning signs."
    return "I need a little more detail to estimate the urgency."


@dataclass
class TriageBundle:
    symptoms: list[str]
    emergency_hits: list[str]
    feature_record: dict[str, float]
    score: int
    severity: str
    follow_up_question: str
    recommendations: list[str]
    precautions: list[str]
    assistant_message: str
