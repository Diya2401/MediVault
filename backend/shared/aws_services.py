"""AWS service wrappers: DynamoDB, S3, Textract, Bedrock Converse, Secrets Manager, EventBridge Scheduler."""

from __future__ import annotations

import json
import logging
import time
from typing import Any

from .config import BackendConfig

logger = logging.getLogger("medivault.aws")

ALLOWED_REGIONS = [
    "head", "neck", "chest", "upper-back", "lower-back", "abdomen", "hips",
    "la", "ra", "lh", "rh", "lt", "rt", "lk", "rk", "ll", "rl", "lf", "rf", "general",
]

_SECRET_CACHE: dict[str, tuple[float, dict[str, str]]] = {}
_SECRET_TTL_SECONDS = 300.0


def _boto3():
    import boto3

    return boto3


def get_dynamodb_table(config: BackendConfig, table_name: str):
    return _boto3().resource("dynamodb", region_name=config.aws_region).Table(table_name)


def get_s3_client(config: BackendConfig):
    return _boto3().client("s3", region_name=config.aws_region)


def get_textract_client(config: BackendConfig):
    return _boto3().client("textract", region_name=config.aws_region)


def get_bedrock_client(config: BackendConfig):
    return _boto3().client("bedrock-runtime", region_name=config.aws_region)


def get_scheduler_client(config: BackendConfig):
    return _boto3().client("scheduler", region_name=config.aws_region)


def load_halloo_secrets(config: BackendConfig) -> dict[str, str]:
    """Read Halloo credentials from AWS Secrets Manager with a 5-minute TTL cache."""
    if not config.halloo_secret_arn:
        return {
            "HALLOO_API_KEY": config.halloo_api_key,
            "HALLOO_WEBHOOK_SECRET": config.halloo_webhook_secret,
        }
    cached = _SECRET_CACHE.get(config.halloo_secret_arn)
    if cached and (time.monotonic() - cached[0]) < _SECRET_TTL_SECONDS:
        return cached[1]
    client = _boto3().client("secretsmanager", region_name=config.aws_region)
    resp = client.get_secret_value(SecretId=config.halloo_secret_arn)
    parsed = json.loads(resp.get("SecretString") or "{}")
    data = {
        "HALLOO_API_KEY": str(parsed.get("HALLOO_API_KEY") or config.halloo_api_key),
        "HALLOO_WEBHOOK_SECRET": str(
            parsed.get("HALLOO_WEBHOOK_SECRET") or config.halloo_webhook_secret
        ),
    }
    _SECRET_CACHE[config.halloo_secret_arn] = (time.monotonic(), data)
    return data


def extract_text_from_s3(config: BackendConfig, bucket: str, key: str) -> str:
    """Extract readable text using Amazon Textract (sync for images/small docs)."""
    client = get_textract_client(config)
    resp = client.detect_document_text(
        Document={"S3Object": {"Bucket": bucket, "Name": key}}
    )
    lines = [
        block["Text"]
        for block in resp.get("Blocks", [])
        if block.get("BlockType") == "LINE" and block.get("Text")
    ]
    return "\n".join(lines)[:12000]


def categorize_document_with_bedrock(
    config: BackendConfig, extracted_text: str, filename: str
) -> dict[str, Any]:
    """Use Amazon Bedrock Converse API to classify a document neutrally without diagnosis."""
    client = get_bedrock_client(config)
    prompt = (
        "You organize medical documents for a patient vault. "
        "Do NOT diagnose, interpret lab abnormalities, or give medical advice.\n"
        f"Filename: {filename}\n"
        f"Allowed regionIds: {', '.join(ALLOWED_REGIONS)}\n"
        "Return strict JSON only with keys:\n"
        "- title (short human title)\n"
        "- type (report | prescription | scan | visit | other)\n"
        "- regionIds (array from allowed regionIds; use ['general'] alone for whole-body/blood tests)\n"
        "- categoryName (short folder label, e.g. 'Cardiology', 'Back pain', 'Routine tests')\n"
        "- documentDate (YYYY-MM-DD if clearly written, else empty string)\n"
        "- provider (clinic/hospital name if present, else empty string)\n"
        "- summary (1-2 neutral sentences describing what the document contains)\n\n"
        f"OCR text:\n{extracted_text[:6000]}"
    )
    resp = client.converse(
        modelId=config.bedrock_model_id,
        inferenceConfig={"maxTokens": 500, "temperature": 0.1},
        messages=[{"role": "user", "content": [{"text": prompt}]}],
    )
    text = resp["output"]["message"]["content"][0]["text"]
    start = text.find("{")
    end = text.rfind("}")
    parsed = json.loads(text[start : end + 1]) if start != -1 and end > start else {}
    raw_regions = [r for r in parsed.get("regionIds", []) if r in ALLOWED_REGIONS]
    if "general" in raw_regions or not raw_regions:
        raw_regions = ["general"]
    doc_type = parsed.get("type", "other")
    if doc_type not in ("report", "prescription", "scan", "visit", "other"):
        doc_type = "other"
    return {
        "title": str(parsed.get("title") or filename)[:120],
        "type": doc_type,
        "regionIds": raw_regions,
        "categoryName": str(parsed.get("categoryName") or "General reports")[:60],
        "documentDate": str(parsed.get("documentDate") or "")[:10],
        "provider": str(parsed.get("provider") or "")[:120],
        "summary": str(parsed.get("summary") or "")[:400],
    }


def suggest_visit_pack_with_bedrock(
    config: BackendConfig,
    consultation_type: str,
    documents: list[dict[str, Any]],
) -> dict[str, Any]:
    """Ask Bedrock Converse API to suggest relevant document IDs & a neutral consultation summary."""
    catalog = [
        {
            "id": d.get("recordId") or d.get("id"),
            "title": d.get("title"),
            "date": d.get("documentDate"),
            "regions": d.get("regionIds"),
            "category": d.get("categoryName"),
            "summary": d.get("summary", ""),
        }
        for d in documents[:60]
    ]
    valid_ids = {item["id"] for item in catalog if item["id"]}
    prompt = (
        "Help a patient select existing verified documents to bring to a consultation. "
        "Do NOT give medical advice or invent findings.\n"
        f"Consultation type: {consultation_type}\n"
        f"Available documents (JSON): {json.dumps(catalog)}\n"
        "Return strict JSON only with keys:\n"
        "- suggestedDocumentIds (array of matching ids from Available documents)\n"
        "- summaryDraft (2-3 neutral sentences listing the selected records for user review)"
    )
    client = get_bedrock_client(config)
    resp = client.converse(
        modelId=config.bedrock_model_id,
        inferenceConfig={"maxTokens": 450, "temperature": 0.1},
        messages=[{"role": "user", "content": [{"text": prompt}]}],
    )
    text = resp["output"]["message"]["content"][0]["text"]
    start = text.find("{")
    end = text.rfind("}")
    parsed = json.loads(text[start : end + 1]) if start != -1 and end > start else {}
    suggested = [i for i in parsed.get("suggestedDocumentIds", []) if i in valid_ids]
    return {
        "suggestedDocumentIds": suggested,
        "summaryDraft": str(parsed.get("summaryDraft") or "")[:600],
    }


def upsert_reminder_schedule(
    config: BackendConfig,
    *,
    schedule_name: str,
    expression: str,
    payload: dict[str, Any],
    enabled: bool = True,
) -> str:
    """Create or update an exact-time EventBridge Scheduler trigger (no human needed)."""
    client = get_scheduler_client(config)
    is_one_time = expression.startswith("at(")
    params: dict[str, Any] = {
        "Name": schedule_name,
        "GroupName": config.scheduler_group_name,
        "ScheduleExpression": expression,
        "ScheduleExpressionTimezone": config.timezone,
        "FlexibleTimeWindow": {"Mode": "OFF"},
        "State": "ENABLED" if enabled else "DISABLED",
        "Target": {
            "Arn": config.reminder_dispatcher_arn,
            "RoleArn": config.scheduler_role_arn,
            "Input": json.dumps(payload),
            "RetryPolicy": {"MaximumRetryAttempts": 2, "MaximumEventAgeInSeconds": 300},
        },
        "ActionAfterCompletion": "DELETE" if is_one_time else "NONE",
    }
    try:
        client.get_schedule(Name=schedule_name, GroupName=config.scheduler_group_name)
        resp = client.update_schedule(**params)
    except client.exceptions.ResourceNotFoundException:
        resp = client.create_schedule(**params)
    return str(resp.get("ScheduleArn") or "")


def delete_reminder_schedule(config: BackendConfig, schedule_name: str) -> None:
    """Delete an EventBridge Scheduler schedule idempotently."""
    client = get_scheduler_client(config)
    try:
        client.delete_schedule(Name=schedule_name, GroupName=config.scheduler_group_name)
    except client.exceptions.ResourceNotFoundException:
        return
