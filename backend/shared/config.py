"""Typed runtime configuration loaded strictly from environment variables."""

from __future__ import annotations

import os
from dataclasses import dataclass


def _as_bool(value: str | None, default: bool = False) -> bool:
    if value is None:
        return default
    return value.strip().lower() in ("1", "true", "yes", "y", "on")


def _as_opt_int(value: str | None) -> int | None:
    if not value or not value.strip():
        return None
    try:
        return int(value.strip())
    except ValueError:
        return None


@dataclass(frozen=True)
class BackendConfig:
    aws_region: str = "ap-south-1"
    timezone: str = "Asia/Kolkata"
    bedrock_model_id: str = "anthropic.claude-3-5-sonnet-20241022-v2:0"
    allowed_origin: str = "*"

    records_bucket: str = ""
    records_table: str = "medivault-records"
    readings_table: str = "medivault-readings"
    packs_table: str = "medivault-visit-packs"
    grants_table: str = "medivault-grants"
    access_logs_table: str = "medivault-access-logs"
    reminders_table: str = "medivault-reminders"
    call_logs_table: str = "medivault-call-logs"
    webhook_events_table: str = "medivault-webhook-events"

    scheduler_group_name: str = "medivault-reminders"
    scheduler_role_arn: str = ""
    reminder_dispatcher_arn: str = ""

    halloo_base_url: str = "https://converse.tryhalloo.in"
    halloo_secret_arn: str = ""
    halloo_api_key: str = ""
    halloo_webhook_secret: str = ""
    halloo_workflow_uuid: str = ""
    halloo_agent_uuid: str = ""
    halloo_from_phone_number_id: int | None = None
    halloo_telephony_configuration_id: int | None = None
    halloo_mock_mode: bool = True
    halloo_call_mode: str = "test"
    halloo_timeout_seconds: float = 20.0

    @classmethod
    def from_env(cls) -> "BackendConfig":
        call_mode = os.environ.get("HALLOO_CALL_MODE", "test").strip().lower()
        if call_mode not in ("test", "live"):
            call_mode = "test"
        return cls(
            aws_region=os.environ.get("AWS_REGION", "ap-south-1"),
            timezone=os.environ.get("TIMEZONE", "Asia/Kolkata"),
            bedrock_model_id=os.environ.get(
                "BEDROCK_MODEL_ID", "anthropic.claude-3-5-sonnet-20241022-v2:0"
            ),
            allowed_origin=os.environ.get("ALLOWED_ORIGIN", "*"),
            records_bucket=os.environ.get("RECORDS_BUCKET", ""),
            records_table=os.environ.get("RECORDS_TABLE", "medivault-records"),
            readings_table=os.environ.get("READINGS_TABLE", "medivault-readings"),
            packs_table=os.environ.get("PACKS_TABLE", "medivault-visit-packs"),
            grants_table=os.environ.get("GRANTS_TABLE", "medivault-grants"),
            access_logs_table=os.environ.get("ACCESS_LOGS_TABLE", "medivault-access-logs"),
            reminders_table=os.environ.get("REMINDERS_TABLE", "medivault-reminders"),
            call_logs_table=os.environ.get("CALL_LOGS_TABLE", "medivault-call-logs"),
            webhook_events_table=os.environ.get(
                "WEBHOOK_EVENTS_TABLE", "medivault-webhook-events"
            ),
            scheduler_group_name=os.environ.get(
                "SCHEDULER_GROUP_NAME", "medivault-reminders"
            ),
            scheduler_role_arn=os.environ.get("SCHEDULER_ROLE_ARN", ""),
            reminder_dispatcher_arn=os.environ.get("REMINDER_DISPATCHER_ARN", ""),
            halloo_base_url=os.environ.get(
                "HALLOO_BASE_URL", "https://converse.tryhalloo.in"
            ),
            halloo_secret_arn=os.environ.get("HALLOO_SECRET_ARN", ""),
            halloo_api_key=os.environ.get("HALLOO_API_KEY", ""),
            halloo_webhook_secret=os.environ.get("HALLOO_WEBHOOK_SECRET", ""),
            halloo_workflow_uuid=os.environ.get("HALLOO_WORKFLOW_UUID", ""),
            halloo_agent_uuid=os.environ.get("HALLOO_AGENT_UUID", ""),
            halloo_from_phone_number_id=_as_opt_int(
                os.environ.get("HALLOO_FROM_PHONE_NUMBER_ID")
            ),
            halloo_telephony_configuration_id=_as_opt_int(
                os.environ.get("HALLOO_TELEPHONY_CONFIGURATION_ID")
            ),
            halloo_mock_mode=_as_bool(os.environ.get("HALLOO_MOCK_MODE"), default=True),
            halloo_call_mode=call_mode,
            halloo_timeout_seconds=float(
                os.environ.get("HALLOO_TIMEOUT_SECONDS", "20")
            ),
        )
