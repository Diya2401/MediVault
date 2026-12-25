"""Security, PII masking, phone normalization, and API Gateway response helpers."""

from __future__ import annotations

import hmac
import json
import re
from decimal import Decimal
from typing import Any


class _DecimalEncoder(json.JSONEncoder):
    def default(self, obj: Any) -> Any:
        if isinstance(obj, Decimal):
            if obj % 1 == 0:
                return int(obj)
            return float(obj)
        return super().default(obj)


def json_response(
    status_code: int,
    payload: dict[str, Any] | list[Any],
    *,
    allowed_origin: str = "*",
) -> dict[str, Any]:
    """Format an API Gateway HTTP API v2 JSON response."""
    return {
        "statusCode": status_code,
        "headers": {
            "Content-Type": "application/json",
            "Access-Control-Allow-Origin": allowed_origin,
            "Access-Control-Allow-Headers": "Authorization, Content-Type",
            "Access-Control-Allow-Methods": "GET, POST, PUT, PATCH, DELETE, OPTIONS",
        },
        "body": json.dumps(payload, cls=_DecimalEncoder),
    }


def parse_json_body(event: dict[str, Any]) -> dict[str, Any]:
    """Parse API Gateway HTTP API event body safely."""
    raw = event.get("body")
    if not raw:
        return {}
    if isinstance(raw, dict):
        return raw
    try:
        parsed = json.loads(raw)
        return parsed if isinstance(parsed, dict) else {}
    except (TypeError, json.JSONDecodeError):
        return {}


def get_header(event: dict[str, Any], name: str) -> str:
    """Case-insensitive header lookup for API Gateway HTTP API v2 events."""
    headers = event.get("headers") or {}
    target = name.lower()
    for key, val in headers.items():
        if key.lower() == target and isinstance(val, str):
            return val.strip()
    return ""


def get_authenticated_user_id(event: dict[str, Any]) -> str | None:
    """Read Cognito sub claim injected by API Gateway JWT Authorizer."""
    ctx = event.get("requestContext") or {}
    jwt = (ctx.get("authorizer") or {}).get("jwt") or {}
    claims = jwt.get("claims") or {}
    sub = claims.get("sub") or claims.get("cognito:username")
    if isinstance(sub, str) and sub.strip():
        return sub.strip()
    return None


def verify_bearer_token(auth_header: str, expected_secret: str) -> bool:
    """Fail-closed constant-time bearer token check for Halloo webhooks."""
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
    """Mask phone for logs so PII never leaks into CloudWatch."""
    digits = re.sub(r"\D", "", phone or "")
    if len(digits) < 4:
        return "***"
    return f"***{digits[-4:]}"
