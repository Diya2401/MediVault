"""Unit tests for MediVault Halloo Converse client, phone validation, and workflow builder."""

from __future__ import annotations

import sys
from pathlib import Path

BACKEND_ROOT = Path(__file__).resolve().parents[1]
if str(BACKEND_ROOT) not in sys.path:
    sys.path.insert(0, str(BACKEND_ROOT))

from scripts.create_halloo_medivault_workflow import (
    TRIGGER_PATH,
    build_medivault_reminder_workflow,
)
from shared.config import BackendConfig
from shared.halloo_client import HallooReminderClient
from shared.security import normalize_indian_phone, verify_bearer_token


def test_phone_normalization_and_bearer_auth():
    assert normalize_indian_phone("98765 43210") == "+919876543210"
    assert normalize_indian_phone("+91-9876543210") == "+919876543210"
    assert normalize_indian_phone("12345") is None
    assert verify_bearer_token("Bearer secret123", "secret123") is True
    assert verify_bearer_token("Bearer wrong", "secret123") is False
    assert verify_bearer_token("", "secret123") is False


def test_mock_call_builds_zero_pii_bloat_context():
    cfg = BackendConfig(halloo_mock_mode=True)
    client = HallooReminderClient(cfg)
    reminder = {
        "userId": "u1",
        "reminderId": "r1",
        "title": "Morning BP tablet",
        "spokenNote": "Take after breakfast with water.",
        "reminderType": "medicine",
        "patientName": "Meera Patel",
        "phoneNumber": "+919825012346",
        "language": "gu",
        "timeOfDay": "08:30",
    }
    res = client.initiate_reminder_call(
        call_id="local-1", reminder=reminder, attempt_number=1, mode_override="mock"
    )
    assert res["provider"] == "halloo_converse_mock"
    assert "phone_number" not in res["initialContext"]
    assert res["initialContext"]["preferred_language"] == "gu"


def test_workflow_graph_has_privacy_gate_and_distinct_trigger():
    wf = build_medivault_reminder_workflow()
    nodes = wf["workflow_definition"]["nodes"]
    assert TRIGGER_PATH == "medivault-reminder"
    assert any(n["type"] == "startCall" and "PRIVACY GATE" in n["data"]["prompt"] for n in nodes)
    assert any(n["type"] == "webhook" for n in nodes)
    assert any(n["type"] == "qa" for n in nodes)
