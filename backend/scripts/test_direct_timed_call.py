"""Direct local on-time Halloo Converse reminder call tester.

Use this to verify an actual scheduled outbound voice call firing automatically
at a chosen IST clock time without clicking a button when the time arrives.

Examples:
  # Safe local mock trigger in 2 seconds (no network / no phone dial)
  python backend/scripts/test_direct_timed_call.py --phone +919825012345 --in-seconds 2 --mode mock

  # Halloo test endpoint at an exact IST time (still dials via Plivo if telephony is attached; uses workflow UUID)
  python backend/scripts/test_direct_timed_call.py --phone +919825012345 --at 20:50 --mode test

  # Real live phone call at an exact IST time (dials the phone automatically!)
  python backend/scripts/test_direct_timed_call.py --phone +91XXXXXXXXXX --at 20:50 --mode live --lang gu
"""

from __future__ import annotations

import argparse
import os
import sys
import time
import uuid
from datetime import datetime, timedelta
from pathlib import Path
from zoneinfo import ZoneInfo

BACKEND_ROOT = Path(__file__).resolve().parents[1]
if str(BACKEND_ROOT) not in sys.path:
    sys.path.insert(0, str(BACKEND_ROOT))

from shared.config import BackendConfig
from shared.halloo_client import HallooClientError, HallooReminderClient
from shared.security import mask_phone, normalize_indian_phone

IST = ZoneInfo("Asia/Kolkata")


def _seconds_until_ist(hhmm: str) -> tuple[float, datetime]:
    hour, minute = [int(p) for p in hhmm.strip().split(":")]
    now = datetime.now(IST)
    target = now.replace(hour=hour, minute=minute, second=0, microsecond=0)
    if target <= now:
        target += timedelta(days=1)
    return (target - now).total_seconds(), target


def main() -> None:
    parser = argparse.ArgumentParser(description="Trigger a direct timed Halloo Converse reminder call locally.")
    parser.add_argument("--phone", required=True, help="Recipient Indian (+91) or E.164 phone number.")
    parser.add_argument("--patient", default="Meera Patel", help="Patient or family member name.")
    parser.add_argument("--title", default="Morning BP tablet", help="Medicine or reminder title.")
    parser.add_argument("--note", default="Please take after breakfast with water.", help="Spoken detail.")
    parser.add_argument("--type", dest="reminder_type", choices=("medicine", "reading", "visit"), default="medicine", help="Reminder type.")
    parser.add_argument("--caregiver", default="", help="Optional family/caregiver name for follow-up.")
    parser.add_argument("--lang", choices=("hi", "gu", "en"), default="gu", help="Preferred call language.")
    parser.add_argument("--mode", choices=("mock", "test", "live"), default="mock", help="Call mode (mock | test | live).")
    parser.add_argument("--workflow-uuid", default=os.environ.get("HALLOO_WORKFLOW_UUID", ""), help="NEW MediVault workflow UUID.")
    parser.add_argument("--agent-uuid", default=os.environ.get("HALLOO_AGENT_UUID", ""), help="Optional MediVault agent trigger path.")
    group = parser.add_mutually_exclusive_group()
    group.add_argument("--at", dest="at_hhmm", help="Exact IST time in 24h HH:MM format (e.g. 20:50).")
    group.add_argument("--in-seconds", type=int, default=5, help="Delay in seconds before firing automatically.")
    args = parser.parse_args()

    phone = normalize_indian_phone(args.phone)
    if not phone:
        print("ERROR: Enter a valid Indian (+91) or E.164 phone number.", file=sys.stderr)
        sys.exit(1)

    if args.at_hhmm:
        wait_seconds, target_dt = _seconds_until_ist(args.at_hhmm)
    else:
        wait_seconds = max(0, args.in_seconds)
        target_dt = datetime.now(IST) + timedelta(seconds=wait_seconds)

    print(
        f"SCHEDULED mode={args.mode} patient={args.patient!r} phone={mask_phone(phone)} "
        f"lang={args.lang} target_ist={target_dt.strftime('%Y-%m-%d %H:%M:%S %Z')} "
        f"(waiting {wait_seconds:.1f}s — no manual trigger needed)"
    )
    if wait_seconds > 0:
        time.sleep(wait_seconds)

    cfg = BackendConfig(
        halloo_base_url=os.environ.get("HALLOO_BASE_URL", "https://converse.tryhalloo.in"),
        halloo_api_key=os.environ.get("HALLOO_API_KEY", ""),
        halloo_workflow_uuid=args.workflow_uuid,
        halloo_agent_uuid=args.agent_uuid if not args.workflow_uuid else "",
        halloo_mock_mode=(args.mode == "mock"),
        halloo_call_mode="live" if args.mode == "live" else "test",
        halloo_from_phone_number_id=(
            int(os.environ["HALLOO_FROM_PHONE_NUMBER_ID"])
            if os.environ.get("HALLOO_FROM_PHONE_NUMBER_ID")
            else None
        ),
        halloo_telephony_configuration_id=(
            int(os.environ["HALLOO_TELEPHONY_CONFIGURATION_ID"])
            if os.environ.get("HALLOO_TELEPHONY_CONFIGURATION_ID")
            else None
        ),
    )

    reminder = {
        "userId": "local-test",
        "reminderId": f"direct-{uuid.uuid4().hex[:6]}",
        "patientName": args.patient,
        "title": args.title,
        "spokenNote": args.note,
        "reminderType": args.reminder_type,
        "caregiverName": args.caregiver,
        "phoneNumber": phone,
        "language": args.lang,
        "timeOfDay": target_dt.strftime("%H:%M"),
    }
    client = HallooReminderClient(cfg)
    # Include Agent 148's exact dynamic template variables for personalized 2-way calls
    lang_full = {"gu": "Gujarati", "hi": "Hindi", "en": "English"}.get(args.lang, "English")
    agent_148_vars = {
        "patient_name": args.patient,
        "reminder_type": args.reminder_type,
        "language": lang_full,
        "medicine_name": args.title,
        "scheduled_time": target_dt.strftime("%I:%M %p").lstrip("0"),
        "meal_instruction": args.note,
        "caregiver_name": args.caregiver,
    }
    orig_build = client.build_initial_context
    client.build_initial_context = lambda **kw: {**orig_build(**kw), **agent_148_vars}  # type: ignore[method-assign]
    try:
        result = client.initiate_reminder_call(
            call_id=f"local-{uuid.uuid4().hex[:8]}",
            reminder=reminder,
            attempt_number=1,
            mode_override=args.mode,
        )
    except HallooClientError as exc:
        print(f"CALL_FAILED: {exc}", file=sys.stderr)
        sys.exit(1)

    print(
        f"TRIGGERED_AT={datetime.now(IST).strftime('%Y-%m-%d %H:%M:%S %Z')} "
        f"provider={result['provider']} mode={result['mode']} "
        f"providerCallId={result['providerCallId']} status={result['callStatus']}"
    )


if __name__ == "__main__":
    main()
