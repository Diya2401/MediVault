"""Halloo Converse Voice AI client & webhook adapter for MediVault reminders.

Zero external HTTP dependencies (uses Python stdlib urllib.request only).
"""

from __future__ import annotations

import json
import logging
import re
import urllib.error
import urllib.request
import uuid
from typing import Any

from .config import BackendConfig
from .security import mask_phone
from .time_utils import format_spoken_time_12h

logger = logging.getLogger("medivault.halloo")

_STATUS_MAP = {
    "completed": "completed",
    "complete": "completed",
    "ended": "completed",
    "end_call": "completed",
    "success": "completed",
    "answered": "completed",
    "acknowledged": "completed",
    "snoozed": "completed",
    "needs_help": "completed",
    "wrong_number": "completed",
    "no-answer": "no_answer",
    "no_answer": "no_answer",
    "unanswered": "no_answer",
    "user_idle_max_duration_exceeded": "no_answer",
    "timeout": "no_answer",
    "ring_timeout": "no_answer",
    "voicemail": "no_answer",
    "busy": "busy",
    "rejected": "busy",
    "failed": "failed",
    "error": "failed",
    "pipeline_error": "failed",
    "canceled": "failed",
    "cancelled": "failed",
}


class HallooClientError(RuntimeError):
    """Raised when Halloo Converse API rejects or fails to accept an outbound call."""


def _clean_str(value: Any) -> str | None:
    if value is None:
        return None
    text = str(value).strip()
    if not text or ("{{" in text and "}}" in text):
        return None
    if text.lower() in ("null", "none", "undefined"):
        return None
    return text


def _coerce_bool(value: Any, default: bool = False) -> bool:
    if isinstance(value, bool):
        return value
    if isinstance(value, (int, float)):
        return bool(value)
    if isinstance(value, str):
        low = value.strip().lower()
        if low in ("true", "1", "yes", "y", "verified", "confirmed"):
            return True
        if low in ("false", "0", "no", "n", "unverified"):
            return False
    return default


def _coerce_int(value: Any, default: int | None = None) -> int | None:
    cleaned = _clean_str(value)
    if cleaned is None:
        return default
    try:
        return int(float(cleaned))
    except (TypeError, ValueError):
        match = re.search(r"(\d+)", cleaned)
        return int(match.group(1)) if match else default


def _coerce_dict(value: Any) -> dict[str, Any]:
    if isinstance(value, dict):
        return value
    if isinstance(value, str):
        stripped = value.strip()
        if stripped.startswith("{") and stripped.endswith("}"):
            try:
                parsed = json.loads(stripped)
                return parsed if isinstance(parsed, dict) else {}
            except json.JSONDecodeError:
                return {}
    return {}


def normalize_language_code(value: Any) -> str:
    low = (_clean_str(value) or "hi").lower()
    if low.startswith("gu"):
        return "gu"
    if low.startswith("en"):
        return "en"
    return "hi"


class HallooReminderClient:
    """Outbound call client for MediVault's dedicated Halloo Converse workflow."""

    def __init__(self, config: BackendConfig, api_key: str | None = None):
        self.config = config
        self.api_key = (api_key if api_key is not None else config.halloo_api_key).strip()

    def build_initial_context(
        self,
        *,
        call_id: str,
        reminder: dict[str, Any],
        attempt_number: int = 1,
    ) -> dict[str, Any]:
        """Minimal zero-PII-bloat context; never puts raw phone or full records in prompts."""
        patient_name = str(reminder.get("patientName") or "जी").strip()
        first_name = patient_name.split()[0] if patient_name else "जी"
        time_hhmm = str(reminder.get("timeOfDay") or "09:00")
        spoken_time = format_spoken_time_12h(time_hhmm)
        title = str(reminder.get("title") or "दवाई").strip()
        spoken_note = str(reminder.get("spokenNote") or "").strip()
        lang = normalize_language_code(reminder.get("language"))
        return {
            "internal_call_id": call_id,
            "user_id": str(reminder.get("userId") or ""),
            "reminder_id": str(reminder.get("reminderId") or ""),
            "patient_name": patient_name,
            "patient_first_name": first_name,
            "reminder_type": str(reminder.get("reminderType") or "medicine"),
            "medicine_name": title,
            "reminder_title": title,
            "meal_instruction": spoken_note,
            "reminder_spoken_detail": spoken_note,
            "scheduled_time": spoken_time,
            "scheduled_time_spoken": spoken_time,
            "language": lang,
            "preferred_language": lang,
            "attempt_number": str(max(1, attempt_number)),
            "caregiver_name": str(reminder.get("caregiverName") or ""),
        }

    def _build_trigger_url(self, mode: str) -> str:
        base = self.config.halloo_base_url.rstrip("/")
        if self.config.halloo_agent_uuid.strip():
            agent_uuid = self.config.halloo_agent_uuid.strip()
            return (
                f"{base}/api/v1/public/agent/{agent_uuid}"
                if mode == "live"
                else f"{base}/api/v1/public/agent/test/{agent_uuid}"
            )
        wf_uuid = self.config.halloo_workflow_uuid.strip()
        if not wf_uuid:
            raise HallooClientError(
                "HALLOO_WORKFLOW_UUID or HALLOO_AGENT_UUID must be configured for MediVault."
            )
        return (
            f"{base}/api/v1/public/agent/workflow/{wf_uuid}"
            if mode == "live"
            else f"{base}/api/v1/public/agent/test/workflow/{wf_uuid}"
        )

    def initiate_reminder_call(
        self,
        *,
        call_id: str,
        reminder: dict[str, Any],
        attempt_number: int = 1,
        mode_override: str | None = None,
    ) -> dict[str, Any]:
        """Trigger an automated outbound voice reminder via Halloo Converse (or mock)."""
        phone = str(reminder.get("phoneNumber") or "").strip()
        context = self.build_initial_context(
            call_id=call_id,
            reminder=reminder,
            attempt_number=attempt_number,
        )

        if mode_override == "mock" or (
            mode_override is None and self.config.halloo_mock_mode
        ):
            mock_run_id = f"mv-mock-{uuid.uuid4().hex[:12]}"
            logger.info(
                "Mock Halloo reminder call %s reminder=%s phone=%s attempt=%s",
                call_id,
                context["reminder_id"],
                mask_phone(phone),
                attempt_number,
            )
            return {
                "provider": "halloo_converse_mock",
                "providerCallId": mock_run_id,
                "callStatus": "initiated",
                "mode": "mock",
                "initialContext": context,
            }

        if not self.api_key:
            raise HallooClientError("HALLOO_API_KEY is missing from Secrets Manager/env.")
        if not phone:
            raise HallooClientError("Reminder phoneNumber is required for live/test calls.")

        effective_mode = mode_override or self.config.halloo_call_mode
        url = self._build_trigger_url(effective_mode)
        body: dict[str, Any] = {
            "phone_number": phone,
            "initial_context": context,
        }
        if self.config.halloo_from_phone_number_id is not None:
            body["from_phone_number_id"] = self.config.halloo_from_phone_number_id
        if self.config.halloo_telephony_configuration_id is not None:
            body["telephony_configuration_id"] = (
                self.config.halloo_telephony_configuration_id
            )

        req = urllib.request.Request(
            url,
            data=json.dumps(body).encode("utf-8"),
            headers={
                "X-API-Key": self.api_key,
                "Content-Type": "application/json",
            },
            method="POST",
        )
        logger.info(
            "Triggering Halloo %s reminder call %s reminder=%s phone=%s attempt=%s",
            effective_mode,
            call_id,
            context["reminder_id"],
            mask_phone(phone),
            attempt_number,
        )
        try:
            with urllib.request.urlopen(
                req, timeout=self.config.halloo_timeout_seconds
            ) as resp:
                raw = resp.read().decode("utf-8")
                data = json.loads(raw) if raw else {}
        except urllib.error.HTTPError as exc:
            detail = exc.read().decode("utf-8", errors="ignore")[:300]
            raise HallooClientError(
                f"Halloo Converse API error ({exc.code}): {detail}"
            ) from exc
        except urllib.error.URLError as exc:
            raise HallooClientError(f"Unable to reach Halloo Converse API: {exc}") from exc

        run_id = data.get("workflow_run_id") or data.get("run_id") or data.get("id")
        if run_id is None:
            raise HallooClientError("Halloo response did not include workflow_run_id.")

        return {
            "provider": "halloo_converse",
            "providerCallId": str(run_id),
            "callStatus": "initiated",
            "mode": effective_mode,
            "workflowRunName": data.get("workflow_run_name"),
        }

    @staticmethod
    def adapt_webhook_payload(raw_payload: dict[str, Any]) -> dict[str, Any]:
        """Normalize a Halloo Converse post-call webhook into MediVault's outcome dict."""
        init_ctx = _coerce_dict(raw_payload.get("initial_context"))
        gathered = _coerce_dict(raw_payload.get("gathered_data")) or _coerce_dict(
            raw_payload.get("gathered_context")
        )
        nested = _coerce_dict(gathered.get("extracted_variables"))
        if nested:
            merged = dict(nested)
            merged.update(gathered)
            gathered = merged

        run_id = _clean_str(raw_payload.get("workflow_run_id")) or _clean_str(
            raw_payload.get("provider_call_id")
        )
        event_type = _clean_str(raw_payload.get("event_type")) or "call_completed"
        provider_event_id = _clean_str(raw_payload.get("provider_event_id")) or (
            f"halloo-mv-{run_id}-{event_type}" if run_id else None
        )

        raw_status = (
            _clean_str(raw_payload.get("call_status"))
            or _clean_str(raw_payload.get("mapped_call_disposition"))
            or _clean_str(gathered.get("call_status"))
            or _clean_str(gathered.get("mapped_call_disposition"))
            or "completed"
        )
        call_status = _STATUS_MAP.get(raw_status.lower(), "completed")

        identity_verified = _coerce_bool(
            gathered.get("identity_verified", raw_payload.get("identity_verified"))
        )
        wrong_number = _coerce_bool(
            gathered.get("wrong_number", raw_payload.get("wrong_number"))
        )
        raw_outcome = (
            _clean_str(gathered.get("reminder_status"))
            or _clean_str(raw_payload.get("reminder_status"))
            or ""
        ).lower()
        snooze_minutes = _coerce_int(
            gathered.get("snooze_minutes", raw_payload.get("snooze_minutes"))
        )
        if snooze_minutes is not None and snooze_minutes > 0:
            snooze_minutes = max(5, min(120, snooze_minutes))
        else:
            snooze_minutes = None

        taken_or_done = _coerce_bool(gathered.get("taken_or_done"))
        needs_help = _coerce_bool(gathered.get("needs_help"))
        has_real_outcome = bool(
            taken_or_done
            or needs_help
            or snooze_minutes
            or raw_outcome in ("taken", "acknowledged", "snoozed", "needs_help")
        )
        if (
            raw_status.lower() == "user_hangup"
            and not identity_verified
            and not wrong_number
            and not has_real_outcome
        ):
            call_status = "no_answer"

        if wrong_number:
            identity_verified = False
            reminder_status = "wrong_number"
            snooze_minutes = None
        elif raw_outcome == "taken":
            reminder_status = "acknowledged"
        elif raw_outcome in ("acknowledged", "snoozed", "needs_help", "missed"):
            reminder_status = raw_outcome
        elif call_status in ("no_answer", "busy", "failed"):
            reminder_status = "missed"
        elif snooze_minutes:
            reminder_status = "snoozed"
        elif needs_help:
            reminder_status = "needs_help"
        elif taken_or_done:
            reminder_status = "acknowledged"
        else:
            reminder_status = "completed"

        return {
            "providerEventId": provider_event_id,
            "providerCallId": run_id,
            "callId": _clean_str(init_ctx.get("internal_call_id"))
            or _clean_str(raw_payload.get("call_id")),
            "reminderId": _clean_str(init_ctx.get("reminder_id"))
            or _clean_str(raw_payload.get("reminder_id")),
            "attemptNumber": _coerce_int(init_ctx.get("attempt_number"), default=1) or 1,
            "callStatus": call_status,
            "reminderStatus": reminder_status,
            "identityVerified": identity_verified,
            "wrongNumber": wrong_number,
            "takenOrDone": (
                False
                if wrong_number
                else taken_or_done
            ),
            "needsHelp": needs_help,
            "snoozeMinutes": snooze_minutes,
            "caregiverCallbackRequested": _coerce_bool(
                gathered.get("caregiver_callback_requested", needs_help)
            ),
            "preferredLanguageUsed": normalize_language_code(
                gathered.get("preferred_language_used")
            ),
            "callerSentiment": _clean_str(gathered.get("caller_sentiment")),
            "summary": _clean_str(
                gathered.get("summary")
                or gathered.get("conversation_summary")
                or gathered.get("qa_summary")
            ),
            "durationSeconds": _coerce_int(raw_payload.get("duration_seconds")),
        }
