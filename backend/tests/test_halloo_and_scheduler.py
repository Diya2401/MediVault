"""Unit tests for MediVault Halloo Converse client, scheduler expressions & auto-dispatch."""

from __future__ import annotations

import json
import sys
from pathlib import Path

from botocore.exceptions import ClientError

BACKEND_ROOT = Path(__file__).resolve().parents[1]
if str(BACKEND_ROOT) not in sys.path:
    sys.path.insert(0, str(BACKEND_ROOT))

from handlers.reminder_dispatcher import dispatch_reminder
from handlers.webhook_halloo import process_halloo_webhook
from scripts.create_halloo_medivault_workflow import (
    TRIGGER_PATH,
    build_medivault_reminder_workflow,
)
from shared.config import BackendConfig
from shared.halloo_client import HallooReminderClient
from shared.security import normalize_indian_phone, verify_bearer_token
from shared.time_utils import build_schedule_expression


class _FakeTable:
    def __init__(self, key_fields: tuple[str, ...]):
        self.key_fields = key_fields
        self.items: dict[tuple[str, ...], dict] = {}

    def _k(self, key: dict) -> tuple[str, ...]:
        return tuple(str(key[f]) for f in self.key_fields)

    def put_item(self, Item: dict, ConditionExpression: str | None = None):
        k = self._k(Item)
        if ConditionExpression and k in self.items:
            raise ClientError(
                {"Error": {"Code": "ConditionalCheckFailedException"}}, "PutItem"
            )
        self.items[k] = dict(Item)

    def get_item(self, Key: dict):
        row = self.items.get(self._k(Key))
        return {"Item": dict(row)} if row else {}

    def update_item(self, Key: dict, UpdateExpression: str, ExpressionAttributeValues: dict):
        k = self._k(Key)
        row = self.items.setdefault(k, dict(Key))
        # Minimal parser for SET field = :val pairs in unit tests
        assignments = UpdateExpression.replace("SET ", "").split(",")
        for part in assignments:
            lhs, rhs = [s.strip() for s in part.split("=")]
            row[lhs] = ExpressionAttributeValues[rhs]


def test_schedule_expressions_and_phone_normalization():
    assert build_schedule_expression(schedule_type="daily", time_hhmm="08:30") == "cron(30 8 * * ? *)"
    assert (
        build_schedule_expression(schedule_type="weekdays", time_hhmm="21:05", weekdays=["mon", "wed", "fri"])
        == "cron(5 21 ? * MON,WED,FRI *)"
    )
    assert (
        build_schedule_expression(schedule_type="one-time", time_hhmm="10:15", one_time_date="2026-12-25")
        == "at(2026-12-25T10:15:00)"
    )
    assert normalize_indian_phone("98765 43210") == "+919876543210"
    assert normalize_indian_phone("+91-9876543210") == "+919876543210"
    assert normalize_indian_phone("12345") is None
    assert verify_bearer_token("Bearer secret123", "secret123") is True
    assert verify_bearer_token("Bearer wrong", "secret123") is False
    assert verify_bearer_token("", "secret123") is False


def test_dispatcher_sends_zero_pii_bloat_and_deduplicates():
    cfg = BackendConfig(halloo_mock_mode=True)
    reminders = _FakeTable(("userId", "reminderId"))
    logs = _FakeTable(("userId", "callId"))
    reminders.put_item(
        Item={
            "userId": "u1",
            "reminderId": "r1",
            "title": "Morning BP tablet",
            "spokenNote": "Take after breakfast with water.",
            "reminderType": "medicine",
            "patientName": "Aarav Patel",
            "phoneNumber": "+919876543210",
            "language": "hi",
            "timeOfDay": "08:30",
            "status": "active",
            "maxRetries": 1,
        }
    )
    client = HallooReminderClient(cfg)
    first = dispatch_reminder(
        {"userId": "u1", "reminderId": "r1", "attempt": 1},
        config=cfg,
        reminders_table=reminders,
        call_logs_table=logs,
        halloo_client=client,
    )
    assert first["dispatched"] is True
    # Raw phone number must NEVER appear in prompt initial_context
    ctx = client.build_initial_context(
        call_id="c1",
        reminder=reminders.items[("u1", "r1")],
        attempt_number=1,
    )
    assert "phone_number" not in ctx
    assert ctx["preferred_language"] == "hi"

    # Re-trigger in the same minute is suppressed cleanly
    second = dispatch_reminder(
        {"userId": "u1", "reminderId": "r1", "attempt": 1},
        config=cfg,
        reminders_table=reminders,
        call_logs_table=logs,
        halloo_client=client,
    )
    assert second["skipped"] is True
    assert second["reason"] == "duplicate-lock"


def test_webhook_rejects_bad_auth_dedupes_and_schedules_retry_and_snooze():
    cfg = BackendConfig(timezone="Asia/Kolkata")
    events = _FakeTable(("providerEventId",))
    reminders = _FakeTable(("userId", "reminderId"))
    logs = _FakeTable(("userId", "callId"))
    reminders.put_item(
        Item={
            "userId": "u1",
            "reminderId": "r1",
            "status": "active",
            "maxRetries": 1,
            "retryDelayMinutes": 10,
        }
    )
    scheduled: list[dict] = []

    def fake_schedule(**kwargs):
        scheduled.append(kwargs)

    # 1. Fail-closed auth
    bad = process_halloo_webhook(
        {"headers": {}, "body": "{}"},
        config=cfg,
        webhook_secret="top-secret",
        events_table=events,
        reminders_table=reminders,
        call_logs_table=logs,
    )
    assert bad["statusCode"] == 401

    # 2. No-answer schedules automatic EventBridge retry
    no_ans_event = {
        "headers": {"authorization": "Bearer top-secret"},
        "body": json.dumps(
            {
                "provider_event_id": "evt-no-ans-1",
                "workflow_run_id": "run-1",
                "call_status": "no_answer",
                "initial_context": {"user_id": "u1", "reminder_id": "r1", "attempt_number": "1"},
            }
        ),
    }
    res = process_halloo_webhook(
        no_ans_event,
        config=cfg,
        webhook_secret="top-secret",
        events_table=events,
        reminders_table=reminders,
        call_logs_table=logs,
        schedule_retry_fn=fake_schedule,
    )
    body = json.loads(res["body"])
    assert res["statusCode"] == 200
    assert body["followupScheduled"]["reason"] == "retry"
    assert body["followupScheduled"]["attempt"] == 2
    assert len(scheduled) == 1

    # 3. Duplicate webhook event is ignored
    dup = process_halloo_webhook(
        no_ans_event,
        config=cfg,
        webhook_secret="top-secret",
        events_table=events,
        reminders_table=reminders,
        call_logs_table=logs,
        schedule_retry_fn=fake_schedule,
    )
    assert json.loads(dup["body"])["duplicate"] is True
    assert len(scheduled) == 1

    # 4. Snooze schedules one-time follow-up call
    snooze_event = {
        "headers": {"Authorization": "Bearer top-secret"},
        "body": json.dumps(
            {
                "provider_event_id": "evt-snooze-2",
                "workflow_run_id": "run-2",
                "call_status": "completed",
                "initial_context": {"user_id": "u1", "reminder_id": "r1", "attempt_number": "1"},
                "gathered_data": {"identity_verified": True, "reminder_status": "snoozed", "snooze_minutes": 15},
            }
        ),
    }
    snz = process_halloo_webhook(
        snooze_event,
        config=cfg,
        webhook_secret="top-secret",
        events_table=events,
        reminders_table=reminders,
        call_logs_table=logs,
        schedule_retry_fn=fake_schedule,
    )
    assert json.loads(snz["body"])["followupScheduled"]["reason"] == "snooze"
    assert len(scheduled) == 2


def test_new_halloo_workflow_has_privacy_gate_and_distinct_trigger():
    wf = build_medivault_reminder_workflow()
    nodes = wf["workflow_definition"]["nodes"]
    assert TRIGGER_PATH == "medivault-reminder"
    assert any(n["type"] == "startCall" and "PRIVACY GATE" in n["data"]["prompt"] for n in nodes)
    assert any(n["type"] == "webhook" for n in nodes)
    assert any(n["type"] == "qa" for n in nodes)
