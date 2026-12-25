"""API handler for manual health readings (BP, weight, pulse, blood sugar)."""

from __future__ import annotations

import uuid
from datetime import datetime, timezone
from decimal import Decimal
from typing import Any

from boto3.dynamodb.conditions import Key

from shared.aws_services import get_dynamodb_table
from shared.config import BackendConfig
from shared.security import get_authenticated_user_id, json_response, parse_json_body
from shared.time_utils import utc_now_iso

ALLOWED_METRICS = ("bp", "weight", "pulse", "glucose")
ALLOWED_GLUCOSE_CONTEXTS = ("fasting", "after-meal", "other", "unspecified")


def _validate_reading_payload(body: dict[str, Any]) -> tuple[dict[str, Any] | None, str | None]:
    metric = str(body.get("metric") or "").lower()
    if metric not in ALLOWED_METRICS:
        return None, "Metric must be bp, weight, pulse, or glucose."

    measured_at = str(body.get("measuredAt") or utc_now_iso())
    try:
        parsed_dt = datetime.fromisoformat(measured_at.replace("Z", "+00:00"))
        if parsed_dt > datetime.now(timezone.utc):
            return None, "Reading time cannot be in the future."
    except ValueError:
        return None, "measuredAt must be a valid ISO timestamp."

    item: dict[str, Any] = {
        "metric": metric,
        "source": "manual",
        "measuredAt": parsed_dt.astimezone(timezone.utc).strftime("%Y-%m-%dT%H:%M:%SZ"),
    }
    if body.get("note"):
        item["note"] = str(body["note"]).strip()[:300]

    if metric == "bp":
        sys_val = body.get("systolic")
        dia_val = body.get("diastolic")
        if sys_val is None or dia_val is None:
            return None, "Enter both systolic and diastolic values."
        sys_i, dia_i = int(sys_val), int(dia_val)
        if not (50 <= sys_i <= 300 and 30 <= dia_i <= 200 and sys_i > dia_i):
            return None, "Enter realistic whole-number BP values (systolic above diastolic)."
        item.update({"systolic": sys_i, "diastolic": dia_i, "unit": "mmHg"})
    elif metric == "weight":
        val = Decimal(str(body.get("value")))
        if not (Decimal("1") <= val <= Decimal("400")):
            return None, "Weight must be between 1 and 400 kg."
        item.update({"value": round(val, 1), "unit": "kg"})
    elif metric == "pulse":
        val_i = int(body.get("value"))
        if not (25 <= val_i <= 250):
            return None, "Pulse must be between 25 and 250 bpm."
        item.update({"value": val_i, "unit": "bpm"})
    elif metric == "glucose":
        val_i = int(body.get("value"))
        ctx = str(body.get("context") or "unspecified")
        if ctx not in ALLOWED_GLUCOSE_CONTEXTS:
            ctx = "unspecified"
        if not (20 <= val_i <= 600):
            return None, "Blood sugar must be between 20 and 600 mg/dL."
        item.update({"value": val_i, "unit": "mg/dL", "context": ctx})

    return item, None


def handler(event: dict[str, Any], _context: Any) -> dict[str, Any]:
    config = BackendConfig.from_env()
    user_id = get_authenticated_user_id(event)
    if not user_id:
        return json_response(401, {"error": "Unauthorized"}, allowed_origin=config.allowed_origin)

    http = (event.get("requestContext") or {}).get("http") or {}
    method = http.get("method", "GET").upper()
    reading_id = (event.get("pathParameters") or {}).get("id")
    table = get_dynamodb_table(config, config.readings_table)

    if method == "GET":
        resp = table.query(KeyConditionExpression=Key("userId").eq(user_id))
        items = sorted(resp.get("Items", []), key=lambda x: x.get("measuredAt", ""), reverse=True)
        return json_response(200, {"readings": items}, allowed_origin=config.allowed_origin)

    if method == "POST":
        item, err = _validate_reading_payload(parse_json_body(event))
        if err or item is None:
            return json_response(400, {"error": err or "Invalid reading."}, allowed_origin=config.allowed_origin)
        item.update({"userId": user_id, "readingId": f"m-{uuid.uuid4().hex[:10]}", "createdAt": utc_now_iso()})
        table.put_item(Item=item)
        return json_response(201, {"reading": item}, allowed_origin=config.allowed_origin)

    if method == "DELETE" and reading_id:
        table.delete_item(Key={"userId": user_id, "readingId": reading_id})
        return json_response(200, {"deleted": reading_id}, allowed_origin=config.allowed_origin)

    return json_response(405, {"error": "Method not allowed"}, allowed_origin=config.allowed_origin)
