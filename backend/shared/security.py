"""Security, PII masking, and Indian E.164 phone normalization helpers."""

from __future__ import annotations

import hmac
import re


def verify_bearer_token(auth_header: str, expected_secret: str) -> bool:
    """Fail-closed constant-time bearer token check for webhooks."""
    if not expected_secret or not auth_header:
        return False
    parts = auth_header.strip().split(None, 1)
    if len(parts) != 2 or parts[0].lower() != "bearer":
        return False
    token = parts[1].strip()
    return bool(token) and hmac.compare_digest(token, expected_secret)


def normalize_indian_phone(raw_phone: str) -> str | None:
    """Normalize phone to E.164 (+91XXXXXXXXXX or +<country><digits>)."""
    cleaned = re.sub(r"[\s\-()]+", "", raw_phone.strip())
    if re.fullmatch(r"\+91[6-9]\d{9}", cleaned):
        return cleaned
    if re.fullmatch(r"91[6-9]\d{9}", cleaned):
        return f"+{cleaned}"
    if re.fullmatch(r"[6-9]\d{9}", cleaned):
        return f"+91{cleaned}"
    if re.fullmatch(r"\+[1-9]\d{7,14}", cleaned):
        return cleaned
    return None


def mask_phone(phone: str) -> str:
    """Mask phone numbers so PII never leaks into logs."""
    digits = re.sub(r"\D", "", phone or "")
    if len(digits) < 4:
        return "***"
    return f"***{digits[-4:]}"
