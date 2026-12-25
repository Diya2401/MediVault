"""API handler for automated voice-call reminders synced with AWS EventBridge Scheduler."""

from __future__ import annotations

import uuid
from typing import Any

from boto3.dynamodb.conditions import Key

from shared.aws_services import (
    delete_reminder_schedule,
    get_dynamodb_table,
    upsert_reminder_schedule,
)
from shared.config import BackendConfig
from shared.security import (
    get_authenticated_user_id,
    json_response,
    normalize_indian_phone,
    parse_json_body,
)
from shared.time_utils import build_schedule_expression, utc_now_iso

ALLOWED_REMINDER_TYPES = ("medicine", "reading", "appointment")
ALLOWED_LANGUAGES = ("en", "hi", "gu")


def _schedule_name(reminder_id: str) -> str:
    return f"mv-rem-{reminder_id}"


def _sync_scheduler(config: BackendConfig, reminder: dict[str, Any]) -> str:
    if not config.reminder_dispatcher_arn or not config.scheduler_role_arn:
        return ""
    return upsert_reminder_schedule(
        config,
        schedule_name=_schedule_name(reminder["reminderId"]),
        expression=reminder["scheduleExpression"],
        payload={
            "reminderId": reminder["reminderId"],
            "userId": reminder["userId"],
            "attempt": 1,
            "triggerSource": "eventbridge-scheduler",
        },
        enabled=reminder.get("status") == "active",
    )


def handler(event: dict[str, Any], _context: Any) -> dict[str, Any]:
    config = BackendConfig.from_env()
    user_id = get_authenticated_user_id(event)
    if not user_id:
        return json_response(401, {"error": "Unauthorized"}, allowed_origin=config.allowed_origin)

    http = (event.get("requestContext") or {}).get("http") or {}
    method = http.get("method", "GET").upper()
    reminder_id = (event.get("pathParameters") or {}).get("id")
    reminders_table = get_dynamodb_table(config, config.reminders_table)
    call_logs_table = get_dynamodb_table(config, config.call_logs_table)

    if method == "GET":
        reminders = reminders_table.query(KeyConditionExpression=Key("userId").eq(user_id)).get("Items", [])
        calls = call_logs_table.query(KeyConditionExpression=Key("userId").eq(user_id)).get("Items", [])
        calls_sorted = sorted(calls, key=lambda x: x.get("triggeredAt", ""), reverse=True)[:50]
        return json_response(
            200,
            {"reminders": reminders, "callLogs": calls_sorted},
            allowed_origin=config.allowed_origin,
        )

    if method == "POST":
        body = parse_json_body(event)
        title = str(body.get("title") or "").strip()
        r_type = str(body.get("reminderType") or "medicine").lower()
        language = str(body.get("language") or "hi").lower()
        phone = normalize_indian_phone(str(body.get("phoneNumber") or ""))
        schedule_type = str(body.get("scheduleType") or "daily").lower()
        time_hhmm = str(body.get("timeOfDay") or "").strip()
        if not title:
            return json_response(400, {"error": "Reminder title is required."}, allowed_origin=config.allowed_origin)
        if r_type not in ALLOWED_REMINDER_TYPES:
            return json_response(400, {"error": "Invalid reminderType."}, allowed_origin=config.allowed_origin)
        if language not in ALLOWED_LANGUAGES:
            language = "en"
        if not phone:
            return json_response(400, {"error": "Enter a valid Indian (+91) or E.164 phone number."}, allowed_origin=config.allowed_origin)
        try:
            expression = build_schedule_expression(
                schedule_type=schedule_type,
                time_hhmm=time_hhmm,
                one_time_date=body.get("oneTimeDate"),
                weekdays=body.get("weekdays"),
            )
        except ValueError as exc:
            return json_response(400, {"error": str(exc)}, allowed_origin=config.allowed_origin)

        new_id = uuid.uuid4().hex[:12]
        reminder = {
            "userId": user_id,
            "reminderId": new_id,
            "title": title[:80],
            "spokenNote": str(body.get("spokenNote") or "").strip()[:160],
            "reminderType": r_type,
            "patientName": str(body.get("patientName") or "Aarav").strip()[:60],
            "caregiverName": str(body.get("caregiverName") or "").strip()[:60],
            "phoneNumber": phone,
            "language": language,
            "scheduleType": schedule_type,
            "timeOfDay": time_hhmm,
            "oneTimeDate": str(body.get("oneTimeDate") or ""),
            "weekdays": list(body.get("weekdays") or []),
            "scheduleExpression": expression,
            "timezone": config.timezone,
            "maxRetries": max(0, min(2, int(body.get("maxRetries", 1)))),
            "retryDelayMinutes": max(5, min(60, int(body.get("retryDelayMinutes", 10)))),
            "status": "active",
            "createdAt": utc_now_iso(),
        }
        arn = _sync_scheduler(config, reminder)
        if arn:
            reminder["scheduleArn"] = arn
        reminders_table.put_item(Item=reminder)
        return json_response(201, {"reminder": reminder}, allowed_origin=config.allowed_origin)

    if method == "PUT" and reminder_id:
        existing = reminders_table.get_item(Key={"userId": user_id, "reminderId": reminder_id}).get("Item")
        if not existing:
            return json_response(404, {"error": "Reminder not found."}, allowed_origin=config.allowed_origin)
        body = parse_json_body(event)
        next_status = str(body.get("status") or existing.get("status") or "active")
        if next_status not in ("active", "paused"):
            return json_response(400, {"error": "status must be active or paused."}, allowed_origin=config.allowed_origin)
        updated = {**existing, "status": next_status}
        if body.get("timeOfDay") or body.get("scheduleType"):
            try:
                updated["scheduleType"] = str(body.get("scheduleType") or existing["scheduleType"])
                updated["timeOfDay"] = str(body.get("timeOfDay") or existing["timeOfDay"])
                updated["scheduleExpression"] = build_schedule_expression(
                    schedule_type=updated["scheduleType"],
                    time_hhmm=updated["timeOfDay"],
                    one_time_date=body.get("oneTimeDate", existing.get("oneTimeDate")),
                    weekdays=body.get("weekdays", existing.get("weekdays")),
                )
            except ValueError as exc:
                return json_response(400, {"error": str(exc)}, allowed_origin=config.allowed_origin)
        _sync_scheduler(config, updated)
        reminders_table.put_item(Item=updated)
        return json_response(200, {"reminder": updated}, allowed_origin=config.allowed_origin)

    if method == "DELETE" and reminder_id:
        if config.reminder_dispatcher_arn and config.scheduler_role_arn:
            delete_reminder_schedule(config, _schedule_name(reminder_id))
        reminders_table.delete_item(Key={"userId": user_id, "reminderId": reminder_id})
        return json_response(200, {"deleted": reminder_id}, allowed_origin=config.allowed_origin)

    return json_response(405, {"error": "Method not allowed"}, allowed_origin=config.allowed_origin)
