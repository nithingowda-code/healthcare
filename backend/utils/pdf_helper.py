from __future__ import annotations

import io
from datetime import datetime
from typing import Any

from reportlab.lib import colors
from reportlab.lib.enums import TA_LEFT
from reportlab.lib.pagesizes import A4
from reportlab.lib.styles import ParagraphStyle, getSampleStyleSheet
from reportlab.lib.units import mm
from reportlab.platypus import (
    Paragraph,
    SimpleDocTemplate,
    Spacer,
    Table,
    TableStyle,
)


def _badge_text(value: str) -> str:
    return value.replace("_", " ").title()


def build_triage_pdf(report_data: dict[str, Any]) -> bytes:
    buffer = io.BytesIO()
    document = SimpleDocTemplate(
        buffer,
        pagesize=A4,
        rightMargin=14 * mm,
        leftMargin=14 * mm,
        topMargin=16 * mm,
        bottomMargin=16 * mm,
    )

    styles = getSampleStyleSheet()
    title_style = ParagraphStyle(
        "MediFirstTitle",
        parent=styles["Heading1"],
        fontName="Helvetica-Bold",
        fontSize=20,
        textColor=colors.HexColor("#0f172a"),
        alignment=TA_LEFT,
        spaceAfter=6,
    )
    section_style = ParagraphStyle(
        "MediFirstSection",
        parent=styles["Heading2"],
        fontName="Helvetica-Bold",
        fontSize=12,
        textColor=colors.HexColor("#0f172a"),
        spaceBefore=10,
        spaceAfter=6,
    )
    body_style = ParagraphStyle(
        "MediFirstBody",
        parent=styles["BodyText"],
        fontName="Helvetica",
        fontSize=10,
        leading=14,
        textColor=colors.HexColor("#334155"),
        spaceAfter=4,
    )

    flowables: list[Any] = []
    triage = report_data.get("analysis", {}) or report_data

    flowables.append(Paragraph("MediFirst Triage Report", title_style))
    flowables.append(
        Paragraph(
            f"Generated on {datetime.utcnow().strftime('%d %b %Y, %H:%M UTC')}",
            body_style,
        )
    )
    flowables.append(Spacer(1, 8))

    summary_rows = [
        ["Patient", report_data.get("patient_name") or "Not provided"],
        ["Age", str(report_data.get("age") or "Not provided")],
        ["Gender", report_data.get("gender") or "Not provided"],
        ["Severity", _badge_text(triage.get("severity", "low"))],
        ["Risk score", f"{triage.get('score', 0)} / 100"],
        ["Emergency", "Yes" if triage.get("severity") == "emergency" or triage.get("emergency_hits") else "No"],
    ]
    table = Table(summary_rows, colWidths=[38 * mm, 120 * mm])
    table.setStyle(
        TableStyle(
            [
                ("BACKGROUND", (0, 0), (0, -1), colors.HexColor("#e2e8f0")),
                ("TEXTCOLOR", (0, 0), (-1, -1), colors.HexColor("#0f172a")),
                ("FONTNAME", (0, 0), (0, -1), "Helvetica-Bold"),
                ("FONTNAME", (1, 0), (1, -1), "Helvetica"),
                ("FONTSIZE", (0, 0), (-1, -1), 9),
                ("LEADING", (0, 0), (-1, -1), 12),
                ("GRID", (0, 0), (-1, -1), 0.4, colors.HexColor("#cbd5e1")),
                ("BACKGROUND", (1, 0), (1, -1), colors.white),
                ("VALIGN", (0, 0), (-1, -1), "MIDDLE"),
                ("TOPPADDING", (0, 0), (-1, -1), 6),
                ("BOTTOMPADDING", (0, 0), (-1, -1), 6),
            ]
        )
    )
    flowables.append(table)

    if report_data.get("symptoms_text"):
        flowables.append(Paragraph("Symptom Notes", section_style))
        flowables.append(Paragraph(report_data["symptoms_text"], body_style))

    if triage.get("risk_summary"):
        flowables.append(Paragraph("Assessment", section_style))
        flowables.append(Paragraph(triage["risk_summary"], body_style))

    if triage.get("extracted_symptoms"):
        extracted = ", ".join(sorted({_badge_text(item) for item in triage["extracted_symptoms"]}))
        flowables.append(Paragraph("Extracted Symptoms", section_style))
        flowables.append(Paragraph(extracted or "None detected", body_style))

    if triage.get("recommendations"):
        flowables.append(Paragraph("Recommended Action", section_style))
        for recommendation in triage["recommendations"]:
            flowables.append(Paragraph(f"• {recommendation}", body_style))

    if triage.get("precautions"):
        flowables.append(Paragraph("Precautions", section_style))
        for precaution in triage["precautions"]:
            flowables.append(Paragraph(f"• {precaution}", body_style))

    if triage.get("follow_up_question"):
        flowables.append(Paragraph("Follow-up Question", section_style))
        flowables.append(Paragraph(triage["follow_up_question"], body_style))

    if report_data.get("nearby_centers"):
        flowables.append(Paragraph("Nearby Healthcare Centers", section_style))
        for center in report_data["nearby_centers"][:4]:
            distance = center.get("distance_km")
            distance_text = f" - {distance:.1f} km away" if isinstance(distance, (int, float)) else ""
            flowables.append(
                Paragraph(
                    f"• {center.get('name', 'Center')} ({center.get('type', 'Clinic')}){distance_text}",
                    body_style,
                )
            )

    flowables.append(Spacer(1, 12))
    flowables.append(
        Paragraph(
            "Disclaimer: MediFirst provides triage guidance, not a medical diagnosis. If symptoms worsen, seek emergency care.",
            ParagraphStyle(
                "Disclaimer",
                parent=styles["BodyText"],
                fontName="Helvetica-Oblique",
                fontSize=8.5,
                textColor=colors.HexColor("#64748b"),
                leading=11,
            ),
        )
    )

    document.build(flowables)
    pdf_bytes = buffer.getvalue()
    buffer.close()
    return pdf_bytes

