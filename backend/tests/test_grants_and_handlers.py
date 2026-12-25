"""Unit tests for MediVault grant security, expiry, and private-note stripping."""

from __future__ import annotations

import sys
from datetime import datetime, timedelta, timezone
from pathlib import Path

BACKEND_ROOT = Path(__file__).resolve().parents[1]
if str(BACKEND_ROOT) not in sys.path:
    sys.path.insert(0, str(BACKEND_ROOT))

from handlers.api_readings import _validate_reading_payload
from handlers.api_visit_packs import is_grant_active, strip_private_reading_note


def test_private_note_stripped_from_recipient_view():
    reading = {
        "readingId": "m2",
        "metric": "bp",
        "systolic": 124,
        "diastolic": 80,
        "unit": "mmHg",
        "note": "Private demo note. Exclude from preview.",
    }
    public = strip_private_reading_note(reading)
    assert "note" not in public
    assert public["systolic"] == 124


def test_grant_active_expiry_and_revocation():
    now = datetime(2026, 12, 24, 6, 30, tzinfo=timezone.utc)
    active = {"expiresAt": (now + timedelta(hours=2)).strftime("%Y-%m-%dT%H:%M:%SZ")}
    expired = {"expiresAt": (now - timedelta(minutes=1)).strftime("%Y-%m-%dT%H:%M:%SZ")}
    revoked = {
        "expiresAt": (now + timedelta(hours=2)).strftime("%Y-%m-%dT%H:%M:%SZ"),
        "revokedAt": now.strftime("%Y-%m-%dT%H:%M:%SZ"),
    }
    assert is_grant_active(active, now) is True
    assert is_grant_active(expired, now) is False
    assert is_grant_active(revoked, now) is False


def test_reading_validation_bp_pair_and_future_rejection():
    _, err_pair = _validate_reading_payload({"metric": "bp", "systolic": 120})
    assert err_pair == "Enter both systolic and diastolic values."

    future_ts = (datetime.now(timezone.utc) + timedelta(days=2)).strftime("%Y-%m-%dT%H:%M:%SZ")
    _, err_future = _validate_reading_payload({"metric": "pulse", "value": 72, "measuredAt": future_ts})
    assert err_future == "Reading time cannot be in the future."

    ok, err_ok = _validate_reading_payload({"metric": "bp", "systolic": 124, "diastolic": 80})
    assert err_ok is None
    assert ok is not None and ok["unit"] == "mmHg"
