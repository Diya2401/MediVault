"""EventBridge Scheduler target Lambda: places automated Halloo Converse reminder calls.

Invoked automatically at the exact scheduled minute with ZERO human intervention.
Uses a conditional DynamoDB idempotency lock so duplicate triggers never double-dial.
"""

from __future__ import annotations

import logging
import uuid
from typing import Any

from botocore.exceptions import ClientError

from shared.aws_services import get_dynamodb_table, load_halloo_secrets
from shared.config import BackendConfig
from shared.halloo_client import HallooClientError, HallooReminderClient
from shared.time_utils import schedule_lock_key, utc_now_iso

logger = logging.getLogger("medivault.dispatcher")


def dispatch_reminder(
    event: dict[str, Any],
    *,
    config: BackendConfig | None = None,
    reminders_table: Any = None,
    call_logs_table: Any = None,
    halloo_client: HallooReminderClient | None = None,
) -> dict[str, Any]:
    cfg = config or BackendConfig.from_env()
    user_id = str(event.get("userId") or "").strip()
    reminder_id = str(event.get("reminderId") or "").strip()
    attempt = max(1, int(event.get("attempt") or 1))
    if not user_id or not reminder_id:
        return {"skipped": True, "reason": "missing-identifiers"}

    r_table = reminders_table or get_dynamodb_table(cfg, cfg.reminders_table)
    c_table = call_logs_table or get_dynamodb_table(cfg, cfg.call_logs_table)

    reminder = r_table.get_item(Key={"userId": user_id, "reminderId": reminder_id}).get("Item")
    if not reminder:
        return {"skipped": True, "reason": "reminder-not-found"}
    if reminder.get("status") != "active":
        return {"skipped": True, "reason": f"status-{reminder.get('status')}"}

    # Atomic per-minute idempotency lock to prevent double calls
    lock_key = f"{schedule_lock_key(reminder_id, cfg.timezone)}#a{attempt}"
    now = utc_now_iso()
    try:
        c_table.put_item(
            Item={
                "userId": user_id,
                "callId": lock_key,
                "reminderId": reminder_id,
                "reminderTitle": reminder.get("title", ""),
                "attempt": attempt,
                "triggerSource": event.get("triggerSource", "eventbridge-scheduler"),
                "callStatus": "initiating",
                "reminderStatus": "pending",
                "triggeredAt": now,
            },
            ConditionExpression="attribute_not_exists(callId)",
        )
    except ClientError as exc:
        if exc.response.get("Error", {}).get("Code") == "ConditionalCheckFailedException":
            logger.info("Duplicate dispatch suppressed for lock=%s", lock_key)
            return {"skipped": True, "reason": "duplicate-lock", "callId": lock_key}
        raise

    if halloo_client is None:
        secrets = load_halloo_secrets(cfg)
        halloo_client = HallooReminderClient(cfg, api_key=secrets.get("HALLOO_API_KEY", ""))

    internal_call_id = f"mv-{uuid.uuid4().hex[:10]}"
    try:
        result = halloo_client.initiate_reminder_call(
            call_id=internal_call_id,
            reminder=reminder,
            attempt_number=attempt,
        )
        c_table.update_item(
            Key={"userId": user_id, "callId": lock_key},
            UpdateExpression=(
                "SET internalCallId = :ic, provider = :prov, providerCallId = :pc, "
                "callStatus = :cs, callMode = :mode"
            ),
            ExpressionAttributeValues={
                ":ic": internal_call_id,
                ":prov": result["provider"],
                ":pc": result["providerCallId"],
                ":cs": result["callStatus"],
                ":mode": result["mode"],
            },
        )
        return {"dispatched": True, "callId": lock_key, "providerCallId": result["providerCallId"]}
    except HallooClientError as exc:
        logger.error("Halloo call failed for %s: %s", reminder_id, exc)
        c_table.update_item(
            Key={"userId": user_id, "callId": lock_key},
            UpdateExpression="SET callStatus = :cs, reminderStatus = :rs, errorMessage = :err",
            ExpressionAttributeValues={
                ":cs": "failed",
                ":rs": "missed",
                ":err": str(exc)[:300],
            },
        )
        return {"dispatched": False, "callId": lock_key, "error": str(exc)}


def handler(event: dict[str, Any], _context: Any) -> dict[str, Any]:
    return dispatch_reminder(event)
