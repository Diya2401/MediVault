"""Timezone-safe scheduling helpers for EventBridge Scheduler (Asia/Kolkata)."""

from __future__ import annotations

import re
from datetime import datetime, timedelta, timezone
from zoneinfo import ZoneInfo

_WEEKDAY_MAP = {
    "MON": "MON",
    "TUE": "TUE",
    "WED": "WED",
    "THU": "THU",
    "FRI": "FRI",
    "SAT": "SAT",
    "SUN": "SUN",
}


def utc_now_iso() -> str:
    return datetime.now(timezone.utc).strftime("%Y-%m-%dT%H:%M:%SZ")


def format_spoken_time_12h(hhmm: str) -> str:
    """Convert 24h 'HH:MM' into natural 12-hour spoken format ('8:30 AM')."""
    match = re.fullmatch(r"(\d{2}):(\d{2})", hhmm.strip())
    if not match:
        return hhmm
    hour = int(match.group(1))
    minute = int(match.group(2))
    period = "AM" if hour < 12 else "PM"
    h12 = hour % 12 or 12
    return f"{h12}:{minute:02d} {period}"


def build_schedule_expression(
    *,
    schedule_type: str,
    time_hhmm: str,
    one_time_date: str | None = None,
    weekdays: list[str] | None = None,
) -> str:
    """
    Build an AWS EventBridge Scheduler expression evaluated in Asia/Kolkata.
    - one-time -> at(YYYY-MM-DDTHH:MM:00)
    - daily    -> cron(MM HH * * ? *)
    - weekdays -> cron(MM HH ? * MON,WED,FRI *)
    """
    match = re.fullmatch(r"([01]\d|2[0-3]):([0-5]\d)", time_hhmm.strip())
    if not match:
        raise ValueError("timeOfDay must use 24-hour HH:MM format (e.g. 08:30).")
    hour, minute = int(match.group(1)), int(match.group(2))

    if schedule_type == "one-time":
        if not one_time_date or not re.fullmatch(r"\d{4}-\d{2}-\d{2}", one_time_date):
            raise ValueError("One-time reminders require a YYYY-MM-DD date.")
        return f"at({one_time_date}T{hour:02d}:{minute:02d}:00)"

    if schedule_type == "daily":
        return f"cron({minute} {hour} * * ? *)"

    if schedule_type == "weekdays":
        valid_days = []
        for day in weekdays or []:
            key = day.strip().upper()[:3]
            if key in _WEEKDAY_MAP and key not in valid_days:
                valid_days.append(key)
        if not valid_days:
            raise ValueError("Select at least one weekday for recurring reminders.")
        return f"cron({minute} {hour} ? * {','.join(valid_days)} *)"

    raise ValueError(f"Unsupported scheduleType: {schedule_type}")


def build_one_time_expression_from_now(
    delay_minutes: int, tz_name: str = "Asia/Kolkata"
) -> tuple[str, str]:
    """Return (EventBridge at() expression in tz_name, UTC ISO timestamp)."""
    target_utc = datetime.now(timezone.utc) + timedelta(minutes=max(1, delay_minutes))
    target_local = target_utc.astimezone(ZoneInfo(tz_name))
    expr = f"at({target_local.strftime('%Y-%m-%dT%H:%M:%S')})"
    return expr, target_utc.strftime("%Y-%m-%dT%H:%M:%SZ")


def schedule_lock_key(reminder_id: str, tz_name: str = "Asia/Kolkata") -> str:
    """Per-minute idempotency lock key preventing duplicate calls in the same minute."""
    now_local = datetime.now(ZoneInfo(tz_name))
    return f"{reminder_id}#{now_local.strftime('%Y%m%d%H%M')}"
