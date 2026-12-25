"""S3-triggered Lambda: Amazon Textract OCR -> Amazon Bedrock Converse categorization."""

from __future__ import annotations

import logging
import urllib.parse
from typing import Any

from shared.aws_services import (
    categorize_document_with_bedrock,
    extract_text_from_s3,
    get_dynamodb_table,
)
from shared.config import BackendConfig
from shared.time_utils import utc_now_iso

logger = logging.getLogger("medivault.processor")


def handler(event: dict[str, Any], _context: Any) -> dict[str, Any]:
    config = BackendConfig.from_env()
    table = get_dynamodb_table(config, config.records_table)
    processed: list[str] = []

    for rec in event.get("Records", []):
        bucket = rec.get("s3", {}).get("bucket", {}).get("name", "")
        raw_key = rec.get("s3", {}).get("object", {}).get("key", "")
        key = urllib.parse.unquote_plus(raw_key)
        parts = key.split("/")
        # Expected key format: users/{userId}/{recordId}.{ext}
        if len(parts) < 3 or parts[0] != "users":
            logger.warning("Ignoring unexpected S3 key format: %s", key)
            continue
        user_id = parts[1]
        filename = parts[-1]
        record_id = filename.rsplit(".", 1)[0]

        try:
            text = extract_text_from_s3(config, bucket, key)
            suggestion = categorize_document_with_bedrock(config, text, filename)
            table.update_item(
                Key={"userId": user_id, "recordId": record_id},
                UpdateExpression=(
                    "SET processingStatus = :st, review = :rev, extractedText = :txt, "
                    "title = :title, #t = :type, regionIds = :regions, categoryName = :cat, "
                    "summary = :sum, provider = :prov, processedAt = :at"
                ),
                ExpressionAttributeNames={"#t": "type"},
                ExpressionAttributeValues={
                    ":st": "ready-for-review",
                    ":rev": "needs-review",
                    ":txt": text[:8000],
                    ":title": suggestion["title"],
                    ":type": suggestion["type"],
                    ":regions": suggestion["regionIds"],
                    ":cat": suggestion["categoryName"],
                    ":sum": suggestion["summary"],
                    ":prov": suggestion["provider"],
                    ":at": utc_now_iso(),
                },
            )
            processed.append(record_id)
        except Exception as exc:
            logger.exception("Failed to process record %s: %s", record_id, exc)
            table.update_item(
                Key={"userId": user_id, "recordId": record_id},
                UpdateExpression="SET processingStatus = :st, processingError = :err",
                ExpressionAttributeValues={":st": "manual-review", ":err": str(exc)[:300]},
            )

    return {"processed": processed}
