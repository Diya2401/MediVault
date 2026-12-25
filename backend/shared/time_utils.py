"""Timezone-safe local formatting helpers (Asia/Kolkata)."""

from __future__ import annotations

import re
from datetime import datetime, timezone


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
