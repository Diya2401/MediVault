"""API handler for Visit Packs, Bedrock suggestions, time-limited grants, audit logs & revocation."""

from __future__ import annotations

import uuid
from datetime import datetime, timedelta, timezone
from typing import Any

from boto3.dynamodb.conditions import Key

from shared.aws_services import get_dynamodb_table, suggest_visit_pack_with_bedrock
from shared.config import BackendConfig
from shared.security import get_authenticated_user_id, json_response, parse_json_body
from shared.time_utils import utc_now_iso


def strip_private_reading_note(reading: dict[str, Any]) -> dict[str, Any]:
    """Never expose patient private notes to doctors, family, or caregivers."""
    return {k: v for k, v in reading.items() if k != "note"}


def is_grant_active(grant: dict[str, Any], now_dt: datetime) -> bool:
    if grant.get("revokedAt"):
        return False
    expires_raw = str(grant.get("expiresAt") or "")
    try:
        expires_dt = datetime.fromisoformat(expires_raw.replace("Z", "+00:00"))
    except ValueError:
        return False
    return now_dt < expires_dt


def _log_access(
    config: BackendConfig,
    *,
    user_id: str,
    actor: str,
    action: str,
    target_type: str,
    target_id: str,
) -> None:
    now = utc_now_iso()
    get_dynamodb_table(config, config.access_logs_table).put_item(
        Item={
            "userId": user_id,
            "logId": f"{now}#{uuid.uuid4().hex[:8]}",
            "at": now,
            "actor": actor,
            "action": action,
            "targetType": target_type,
            "targetId": target_id,
        }
    )


def handler(event: dict[str, Any], _context: Any) -> dict[str, Any]:
    config = BackendConfig.from_env()
    user_id = get_authenticated_user_id(event)
    if not user_id:
        return json_response(401, {"error": "Unauthorized"}, allowed_origin=config.allowed_origin)

    http = (event.get("requestContext") or {}).get("http") or {}
    method = http.get("method", "GET").upper()
    path = http.get("path", "")
    params = event.get("pathParameters") or {}

    packs_table = get_dynamodb_table(config, config.packs_table)
    grants_table = get_dynamodb_table(config, config.grants_table)
    records_table = get_dynamodb_table(config, config.records_table)
    readings_table = get_dynamodb_table(config, config.readings_table)

    # POST /api/visit-packs/suggest (Bedrock consultation suggestion)
    if method == "POST" and path.endswith("/suggest"):
        body = parse_json_body(event)
        consultation_type = str(body.get("consultationType") or "").strip()
        if not consultation_type:
            return json_response(400, {"error": "consultationType is required."}, allowed_origin=config.allowed_origin)
        docs = records_table.query(KeyConditionExpression=Key("userId").eq(user_id)).get("Items", [])
        suggestion = suggest_visit_pack_with_bedrock(config, consultation_type, docs)
        return json_response(200, suggestion, allowed_origin=config.allowed_origin)

    # GET /api/visit-packs
    if method == "GET" and path.rstrip("/").endswith("/visit-packs"):
        packs = packs_table.query(KeyConditionExpression=Key("userId").eq(user_id)).get("Items", [])
        grants = grants_table.query(KeyConditionExpression=Key("userId").eq(user_id)).get("Items", [])
        logs = get_dynamodb_table(config, config.access_logs_table).query(
            KeyConditionExpression=Key("userId").eq(user_id)
        ).get("Items", [])
        return json_response(
            200,
            {"packs": packs, "grants": grants, "activity": sorted(logs, key=lambda x: x.get("at", ""), reverse=True)[:50]},
            allowed_origin=config.allowed_origin,
        )

    # POST /api/visit-packs
    if method == "POST" and path.rstrip("/").endswith("/visit-packs"):
        body = parse_json_body(event)
        name = str(body.get("name") or "").strip()
        doc_ids = list(dict.fromkeys(body.get("documentIds") or []))
        reading_ids = list(dict.fromkeys(body.get("readingIds") or []))
        if not name or (not doc_ids and not reading_ids):
            return json_response(
                400,
                {"error": "Pack name and at least one document or reading are required."},
                allowed_origin=config.allowed_origin,
            )
        pack = {
            "userId": user_id,
            "packId": f"p-{uuid.uuid4().hex[:10]}",
            "name": name[:100],
            "documentIds": doc_ids,
            "readingIds": reading_ids,
            "createdAt": utc_now_iso(),
        }
        packs_table.put_item(Item=pack)
        return json_response(201, {"pack": pack}, allowed_origin=config.allowed_origin)

    # POST /api/visit-packs/{id}/grants (snapshot approved IDs, never auto-expand)
    if method == "POST" and path.endswith("/grants"):
        pack_id = params.get("id")
        pack = packs_table.get_item(Key={"userId": user_id, "packId": pack_id}).get("Item")
        if not pack:
            return json_response(404, {"error": "Visit pack not found."}, allowed_origin=config.allowed_origin)
        body = parse_json_body(event)
        recipient = str(body.get("recipient") or "").strip()
        role = str(body.get("role") or "doctor")
        duration_hours = int(body.get("durationHours") or 2)
        if not recipient or role not in ("doctor", "caregiver", "family") or duration_hours not in (2, 24, 168):
            return json_response(400, {"error": "Invalid recipient, role, or duration."}, allowed_origin=config.allowed_origin)
        now_dt = datetime.now(timezone.utc)
        grant = {
            "userId": user_id,
            "grantId": f"g-{uuid.uuid4().hex[:10]}",
            "packId": pack_id,
            "recipient": recipient[:100],
            "role": role,
            "documentIds": list(pack.get("documentIds") or []),
            "readingIds": list(pack.get("readingIds") or []),
            "createdAt": now_dt.strftime("%Y-%m-%dT%H:%M:%SZ"),
            "expiresAt": (now_dt + timedelta(hours=duration_hours)).strftime("%Y-%m-%dT%H:%M:%SZ"),
        }
        grants_table.put_item(Item=grant)
        _log_access(config, user_id=user_id, actor="patient", action="grant", target_type="grant", target_id=grant["grantId"])
        return json_response(201, {"grant": grant}, allowed_origin=config.allowed_origin)

    # POST /api/grants/{id}/revoke
    if method == "POST" and path.endswith("/revoke"):
        grant_id = params.get("id")
        grant = grants_table.get_item(Key={"userId": user_id, "grantId": grant_id}).get("Item")
        if not grant:
            return json_response(404, {"error": "Access entry not found."}, allowed_origin=config.allowed_origin)
        if not grant.get("revokedAt"):
            now = utc_now_iso()
            grants_table.update_item(
                Key={"userId": user_id, "grantId": grant_id},
                UpdateExpression="SET revokedAt = :now",
                ExpressionAttributeValues={":now": now},
            )
            grant["revokedAt"] = now
            _log_access(config, user_id=user_id, actor="patient", action="revoke", target_type="grant", target_id=str(grant_id))
        return json_response(200, {"grant": grant}, allowed_origin=config.allowed_origin)

    # GET /api/grants/{id}/view (validate every access, strip private notes, write log)
    if method == "GET" and path.endswith("/view"):
        grant_id = params.get("id")
        grant = grants_table.get_item(Key={"userId": user_id, "grantId": grant_id}).get("Item")
        if not grant or not is_grant_active(grant, datetime.now(timezone.utc)):
            _log_access(config, user_id=user_id, actor="recipient", action="deny", target_type="grant", target_id=str(grant_id))
            return json_response(403, {"error": "This visit pack access has expired or been stopped."}, allowed_origin=config.allowed_origin)
        allowed_docs = set(grant.get("documentIds") or [])
        allowed_readings = set(grant.get("readingIds") or [])
        docs = [
            d for d in records_table.query(KeyConditionExpression=Key("userId").eq(user_id)).get("Items", [])
            if d.get("recordId") in allowed_docs
        ]
        readings = [
            strip_private_reading_note(r)
            for r in readings_table.query(KeyConditionExpression=Key("userId").eq(user_id)).get("Items", [])
            if r.get("readingId") in allowed_readings
        ]
        _log_access(config, user_id=user_id, actor="recipient", action="open", target_type="grant", target_id=str(grant_id))
        return json_response(200, {"grant": grant, "documents": docs, "readings": readings}, allowed_origin=config.allowed_origin)

    return json_response(405, {"error": "Method not allowed"}, allowed_origin=config.allowed_origin)
