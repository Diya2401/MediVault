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
    timezone: str = "Asia/Kolkata"
    halloo_base_url: str = "https://converse.tryhalloo.in"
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
            timezone=os.environ.get("TIMEZONE", "Asia/Kolkata"),
            halloo_base_url=os.environ.get(
                "HALLOO_BASE_URL", "https://converse.tryhalloo.in"
            ),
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
