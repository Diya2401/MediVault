"""Unit tests for MediVault Halloo Converse client, phone validation, and v4 2-way workflow builder."""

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
    assert res["initialContext"]["language"] == "gu"
    assert res["initialContext"]["patient_name"] == "Meera Patel"
    assert res["initialContext"]["medicine_name"] == "Morning BP tablet"
    assert res["initialContext"]["meal_instruction"] == "Take after breakfast with water."
    assert res["initialContext"]["scheduled_time"] == "8:30 AM"


def test_direct_workflow_graph_matches_unified_hooks_and_hindi_default():
    wf = build_medivault_reminder_workflow(webhook_url="https://hooks.example.org/halloo")
    nodes = wf["workflow_definition"]["nodes"]
    assert TRIGGER_PATH == "medivault-outbound-reminder"
    assert any(
        n["type"] == "startCall"
        and n["data"]["name"] == "Friendly Direct Reminder"
        and "DO NOT ask to verify identity" in n["data"]["prompt"]
        for n in nodes
    )
    assert any(
        n["type"] == "agentNode" and n["data"]["name"] == "Handle Response"
        for n in nodes
    )
    assert any(n["type"] == "webhook" for n in nodes)
    assert any(n["type"] == "qa" for n in nodes)
    assert wf["workflow_configurations"]["turn_start_min_words"] == 2
    assert wf["workflow_configurations"]["smart_turn_stop_secs"] == 0.9
    assert "patient_name" in wf["template_context_variables"]
    assert "reminder_type" in wf["template_context_variables"]
    assert "caregiver_name" in wf["template_context_variables"]
    assert wf["template_context_variables"]["language"] == "hi"
    assert wf["template_context_variables"]["preferred_language"] == "hi"
    # Verify every key emitted by HallooReminderClient.build_initial_context aligns with the workflow hooks
    client_ctx = HallooReminderClient(BackendConfig(halloo_mock_mode=True)).build_initial_context(
        call_id="c1",
        reminder={"patientName": "Diya", "title": "Night tablet", "timeOfDay": "21:30"},
    )
    assert client_ctx["language"] == "hi"
    assert client_ctx["preferred_language"] == "hi"
    for key in wf["template_context_variables"]:
        assert key in client_ctx, f"Missing hook key in HallooReminderClient: {key}"


def test_webhook_adapter_accepts_direct_agent_outcome_on_callee_hangup():
    payload = {
        "workflow_run_id": 1687,
        "initial_context": {
            "internal_call_id": "local-1d0d8218",
            "reminder_id": "direct-ae79e0",
            "attempt_number": "1",
        },
        "gathered_context": {
            "call_status": "user_hangup",
            "reminder_status": "taken",
            "taken_or_done": True,
            "snooze_minutes": 0,
            "needs_help": False,
            "wrong_number": False,
            "preferred_language_used": "gu",
            "caller_sentiment": "cooperative",
            "summary": "The caller confirmed they had completed their medication reminder in Gujarati.",
        },
    }
    adapted = HallooReminderClient.adapt_webhook_payload(payload)
    assert adapted["callStatus"] == "completed"
    assert adapted["reminderStatus"] == "acknowledged"
    assert adapted["takenOrDone"] is True
    assert adapted["needsHelp"] is False
    assert adapted["caregiverCallbackRequested"] is False
    assert adapted["snoozeMinutes"] is None
    assert adapted["preferredLanguageUsed"] == "gu"
