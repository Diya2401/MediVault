"""Fail-closed Halloo Converse webhook handler with deduplication, auto-snooze & retry."""

from __future__ import annotations

import logging
import uuid
from typing import Any

from boto3.dynamodb.conditions import Key
from botocore.exceptions import ClientError

from shared.aws_services import (
    get_dynamodb_table,
    load_halloo_secrets,
    upsert_reminder_schedule,
)
from shared.config import BackendConfig
from shared.halloo_client import HallooReminderClient
from shared.security import get_header, json_response, parse_json_body, verify_bearer_token
from shared.time_utils import build_one_time_expression_from_now, utc_now_iso

logger = logging.getLogger("medivault.webhook")


def process_halloo_webhook(
    event: dict[str, Any],
    *,
    config: BackendConfig | None = None,
    webhook_secret: str | None = None,
    events_table: Any = None,
    reminders_table: Any = None,
    call_logs_table: Any = None,
    schedule_retry_fn: Any = None,
) -> dict[str, Any]:
    cfg = config or BackendConfig.from_env()
    expected = webhook_secret
    if expected is None:
        expected = load_halloo_secrets(cfg).get("HALLOO_WEBHOOK_SECRET", "")

    auth_header = get_header(event, "Authorization")
    if not verify_bearer_token(auth_header, expected):
        return json_response(401, {"error": "Unauthorized webhook"}, allowed_origin=cfg.allowed_origin)

    raw_payload = parse_json_body(event)
    outcome = HallooReminderClient.adapt_webhook_payload(raw_payload)
    event_id = outcome.get("providerEventId") or f"mv-evt-{uuid.uuid4().hex[:10]}"

    e_table = events_table or get_dynamodb_table(cfg, cfg.webhook_events_table)
    try:
        e_table.put_item(
            Item={"providerEventId": event_id, "receivedAt": utc_now_iso()},
            ConditionExpression="attribute_not_exists(providerEventId)",
        )
    except ClientError as exc:
        if exc.response.get("Error", {}).get("Code") == "ConditionalCheckFailedException":
            return json_response(200, {"duplicate": True, "eventId": event_id}, allowed_origin=cfg.allowed_origin)
        raise

    reminder_id = outcome.get("reminderId")
    user_id = str((raw_payload.get("initial_context") or {}).get("user_id") or "")
    r_table = reminders_table or get_dynamodb_table(cfg, cfg.reminders_table)
    c_table = call_logs_table or get_dynamodb_table(cfg, cfg.call_logs_table)

    followup_scheduled = None
    reminder = None
    if user_id and reminder_id:
        reminder = r_table.get_item(Key={"userId": user_id, "reminderId": reminder_id}).get("Item")

    # Log outcome snapshot
    if user_id:
        c_table.put_item(
            Item={
                "userId": user_id,
                "callId": f"evt#{event_id}",
                "reminderId": reminder_id or "",
                "internalCallId": outcome.get("callId") or "",
                "providerCallId": outcome.get("providerCallId") or "",
                "attempt": outcome["attemptNumber"],
                "callStatus": outcome["callStatus"],
                "reminderStatus": outcome["reminderStatus"],
                "identityVerified": outcome["identityVerified"],
                "wrongNumber": outcome["wrongNumber"],
                "takenOrDone": outcome["takenOrDone"],
                "snoozeMinutes": outcome["snoozeMinutes"],
                "caregiverCallbackRequested": outcome["caregiverCallbackRequested"],
                "callerSentiment": outcome["callerSentiment"] or "",
                "summary": outcome["summary"] or "",
                "triggeredAt": utc_now_iso(),
            }
        )

    # Automatic EventBridge one-time follow-up (zero human trigger)
    if reminder and reminder.get("status") == "active":
        delay_min: int | None = None
        next_attempt = outcome["attemptNumber"]
        reason = ""
        if outcome["reminderStatus"] == "snoozed" and outcome["snoozeMinutes"]:
            delay_min = outcome["snoozeMinutes"]
            reason = "snooze"
        elif outcome["callStatus"] in ("no_answer", "busy") and outcome["attemptNumber"] <= int(reminder.get("maxRetries", 1)):
            delay_min = int(reminder.get("retryDelayMinutes", 10))
            next_attempt = outcome["attemptNumber"] + 1
            reason = "retry"

        if delay_min is not None:
            expr, target_utc = build_one_time_expression_from_now(delay_min, cfg.timezone)
            sched_name = f"mv-{reason}-{reminder_id}-{uuid.uuid4().hex[:6]}"
            payload = {
                "reminderId": reminder_id,
                "userId": user_id,
                "attempt": next_attempt,
                "triggerSource": f"auto-{reason}",
            }
            if schedule_retry_fn is not None:
                schedule_retry_fn(schedule_name=sched_name, expression=expr, payload=payload)
            elif cfg.reminder_dispatcher_arn and cfg.scheduler_role_arn:
                upsert_reminder_schedule(cfg, schedule_name=sched_name, expression=expr, payload=payload, enabled=True)
            followup_scheduled = {"reason": reason, "expression": expr, "at": target_utc, "attempt": next_attempt}

    return json_response(
        200,
        {"ok": True, "outcome": outcome, "followupScheduled": followup_scheduled},
        allowed_origin=cfg.allowed_origin,
    )


def handler(event: dict[str, Any], _context: Any) -> dict[str, Any]:
    return process_halloo_webhook(event)
