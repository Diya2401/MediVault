"""API handler for records: presigned S3 upload, CRUD, verification & grant revocation."""

from __future__ import annotations

import uuid
from typing import Any

from boto3.dynamodb.conditions import Key

from shared.aws_services import ALLOWED_REGIONS, get_dynamodb_table, get_s3_client
from shared.config import BackendConfig
from shared.security import get_authenticated_user_id, json_response, parse_json_body
from shared.time_utils import utc_now_iso

ALLOWED_CONTENT_TYPES = {
    "application/pdf": "pdf",
    "image/png": "png",
    "image/jpeg": "jpg",
}
MAX_UPLOAD_BYTES = 10 * 1024 * 1024


def _revoke_grants_touching_record(config: BackendConfig, user_id: str, record_id: str) -> list[str]:
    grants_table = get_dynamodb_table(config, config.grants_table)
    logs_table = get_dynamodb_table(config, config.access_logs_table)
    resp = grants_table.query(KeyConditionExpression=Key("userId").eq(user_id))
    now = utc_now_iso()
    revoked: list[str] = []
    for item in resp.get("Items", []):
        if item.get("revokedAt"):
            continue
        if record_id in item.get("documentIds", []):
            grants_table.update_item(
                Key={"userId": user_id, "grantId": item["grantId"]},
                UpdateExpression="SET revokedAt = :now",
                ExpressionAttributeValues={":now": now},
            )
            logs_table.put_item(
                Item={
                    "userId": user_id,
                    "logId": f"{now}#{uuid.uuid4().hex[:8]}",
                    "at": now,
                    "actor": "patient",
                    "action": "revoke",
                    "targetType": "grant",
                    "targetId": item["grantId"],
                    "reason": "record-changed",
                }
            )
            revoked.append(item["grantId"])
    return revoked


def handler(event: dict[str, Any], _context: Any) -> dict[str, Any]:
    config = BackendConfig.from_env()
    user_id = get_authenticated_user_id(event)
    if not user_id:
        return json_response(401, {"error": "Unauthorized"}, allowed_origin=config.allowed_origin)

    http = (event.get("requestContext") or {}).get("http") or {}
    method = http.get("method", "GET").upper()
    path = http.get("path", "")
    path_params = event.get("pathParameters") or {}
    record_id = path_params.get("id")
    table = get_dynamodb_table(config, config.records_table)

    # POST /api/records/upload-url
    if method == "POST" and path.endswith("/upload-url"):
        body = parse_json_body(event)
        content_type = str(body.get("contentType") or "").lower()
        size_bytes = int(body.get("sizeBytes") or 0)
        filename = str(body.get("filename") or "record").strip()
        if content_type not in ALLOWED_CONTENT_TYPES:
            return json_response(
                400,
                {"error": "Only PDF, PNG, or JPEG files are allowed."},
                allowed_origin=config.allowed_origin,
            )
        if size_bytes <= 0 or size_bytes > MAX_UPLOAD_BYTES:
            return json_response(
                400,
                {"error": "File size must be between 1 byte and 10 MiB."},
                allowed_origin=config.allowed_origin,
            )
        new_id = f"rec-{uuid.uuid4().hex[:12]}"
        ext = ALLOWED_CONTENT_TYPES[content_type]
        s3_key = f"users/{user_id}/{new_id}.{ext}"
        now = utc_now_iso()
        s3 = get_s3_client(config)
        upload_url = s3.generate_presigned_url(
            "put_object",
            Params={
                "Bucket": config.records_bucket,
                "Key": s3_key,
                "ContentType": content_type,
                "ServerSideEncryption": "AES256",
            },
            ExpiresIn=300,
        )
        table.put_item(
            Item={
                "userId": user_id,
                "recordId": new_id,
                "title": filename[:120],
                "fileKey": s3_key,
                "contentType": content_type,
                "sizeBytes": size_bytes,
                "review": "needs-review",
                "processingStatus": "awaiting-upload",
                "regionIds": ["general"],
                "categoryName": "General reports",
                "type": "other",
                "documentDate": now[:10],
                "createdAt": now,
            }
        )
        return json_response(
            201,
            {"recordId": new_id, "s3Key": s3_key, "uploadUrl": upload_url, "expiresInSeconds": 300},
            allowed_origin=config.allowed_origin,
        )

    # GET /api/records
    if method == "GET" and not record_id:
        resp = table.query(KeyConditionExpression=Key("userId").eq(user_id))
        items = sorted(resp.get("Items", []), key=lambda x: x.get("documentDate", ""), reverse=True)
        return json_response(200, {"records": items}, allowed_origin=config.allowed_origin)

    # GET /api/records/{id}
    if method == "GET" and record_id:
        item = table.get_item(Key={"userId": user_id, "recordId": record_id}).get("Item")
        if not item:
            return json_response(404, {"error": "Record not found."}, allowed_origin=config.allowed_origin)
        view_url = None
        if item.get("fileKey") and config.records_bucket:
            view_url = get_s3_client(config).generate_presigned_url(
                "get_object",
                Params={"Bucket": config.records_bucket, "Key": item["fileKey"]},
                ExpiresIn=300,
            )
        return json_response(200, {"record": item, "viewUrl": view_url}, allowed_origin=config.allowed_origin)

    # PUT /api/records/{id}/verify or PUT /api/records/{id}
    if method == "PUT" and record_id:
        existing = table.get_item(Key={"userId": user_id, "recordId": record_id}).get("Item")
        if not existing:
            return json_response(404, {"error": "Record not found."}, allowed_origin=config.allowed_origin)
        body = parse_json_body(event)
        raw_regions = [r for r in body.get("regionIds", existing.get("regionIds", ["general"])) if r in ALLOWED_REGIONS]
        if "general" in raw_regions and len(raw_regions) > 1:
            return json_response(
                400,
                {"error": "General cannot be combined with specific body regions."},
                allowed_origin=config.allowed_origin,
            )
        if not raw_regions:
            raw_regions = ["general"]
        updated = {
            **existing,
            "title": str(body.get("title") or existing.get("title") or "Untitled")[:120],
            "documentDate": str(body.get("documentDate") or existing.get("documentDate") or "")[:10],
            "type": str(body.get("type") or existing.get("type") or "other"),
            "regionIds": raw_regions,
            "categoryName": str(body.get("categoryName") or existing.get("categoryName") or "General reports")[:60],
            "provider": str(body.get("provider", existing.get("provider", "")))[:120],
            "summary": str(body.get("summary", existing.get("summary", "")))[:500],
            "review": "verified",
            "verifiedAt": utc_now_iso(),
        }
        table.put_item(Item=updated)
        revoked = _revoke_grants_touching_record(config, user_id, record_id)
        return json_response(
            200,
            {"record": updated, "revokedGrantIds": revoked},
            allowed_origin=config.allowed_origin,
        )

    # DELETE /api/records/{id}
    if method == "DELETE" and record_id:
        existing = table.get_item(Key={"userId": user_id, "recordId": record_id}).get("Item")
        if not existing:
            return json_response(404, {"error": "Record not found."}, allowed_origin=config.allowed_origin)
        if existing.get("fileKey") and config.records_bucket:
            get_s3_client(config).delete_object(Bucket=config.records_bucket, Key=existing["fileKey"])
        table.delete_item(Key={"userId": user_id, "recordId": record_id})
        revoked = _revoke_grants_touching_record(config, user_id, record_id)
        return json_response(
            200,
            {"deleted": record_id, "revokedGrantIds": revoked},
            allowed_origin=config.allowed_origin,
        )

    return json_response(405, {"error": "Method not allowed"}, allowed_origin=config.allowed_origin)
