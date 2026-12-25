"""Build, validate, and optionally create a BRAND-NEW Halloo Converse workflow for MediVault.

IMPORTANT:
- This script NEVER modifies Shiksha Setu's Workflow #70.
- Default mode is safe preview (`--dry-run`). Pass `--apply` only when ready to create
  a new MediVault workflow on https://converse.tryhalloo.in using HALLOO_API_KEY.
"""

from __future__ import annotations

import argparse
import json
import os
import sys
from typing import Any

SARVAM_PROVIDER_UUID = os.environ.get("HALLOO_SARVAM_PROVIDER_UUID", "")
SARVAM_MODEL_CONFIG_UUID = os.environ.get("HALLOO_SARVAM_MODEL_CONFIG_UUID", "")
FINISH_CALL_TOOL_UUID = os.environ.get("HALLOO_FINISH_CALL_TOOL_UUID", "")
TRIGGER_PATH = "medivault-reminder"

EXTRACTION_VARS: list[dict[str, str]] = [
    {
        "name": "identity_verified",
        "type": "boolean",
        "prompt": "True ONLY if the speaker confirmed they are the intended patient or listed caregiver.",
    },
    {
        "name": "wrong_number",
        "type": "boolean",
        "prompt": "True if the speaker said wrong number, unknown person, or unauthorized on a shared phone.",
    },
    {
        "name": "reminder_status",
        "type": "string",
        "prompt": "One of: acknowledged, snoozed, needs_help, wrong_number, missed.",
    },
    {
        "name": "taken_or_done",
        "type": "boolean",
        "prompt": "True if the patient confirmed they took the medicine, logged the reading, or noted the appointment.",
    },
    {
        "name": "snooze_minutes",
        "type": "number",
        "prompt": "Requested retry/snooze delay in minutes (e.g. 15, 30, 60) if caller asked to be reminded later, else 0.",
    },
    {
        "name": "caregiver_callback_requested",
        "type": "boolean",
        "prompt": "True if caller felt unwell, missed multiple doses, or asked for family/caregiver follow-up.",
    },
    {
        "name": "preferred_language_used",
        "type": "string",
        "prompt": "Primary language spoken by caller: gu, hi, or en.",
    },
    {
        "name": "caller_sentiment",
        "type": "string",
        "prompt": "Caller tone: calm, cooperative, hurried, confused, concerned, or distressed.",
    },
    {
        "name": "summary",
        "type": "string",
        "prompt": "1-2 short neutral sentences summarizing the call outcome without medical advice.",
    },
    {
        "name": "call_status",
        "type": "string",
        "prompt": "Final status: completed, no_answer, busy, or failed.",
    },
]


def build_medivault_reminder_workflow(
    *,
    webhook_url: str | None = None,
    credential_uuid: str | None = None,
    finish_call_uuid: str = FINISH_CALL_TOOL_UUID,
) -> dict[str, Any]:
    """Construct the node graph and Sarvam voice configuration for MediVault reminders."""
    cleaned_webhook = (webhook_url or "").strip()
    webhook_enabled = bool(
        cleaned_webhook.startswith("https://") and "example.com" not in cleaned_webhook
    )
    resolved_webhook = (
        cleaned_webhook
        if cleaned_webhook
        else "https://your-api-gateway.execute-api.ap-south-1.amazonaws.com/webhooks/halloo"
    )

    nodes: list[dict[str, Any]] = [
        {
            "id": "trigger-1",
            "type": "trigger",
            "position": {"x": -420, "y": -60},
            "data": {
                "name": "MediVault Scheduler Trigger",
                "enabled": True,
                "trigger_path": TRIGGER_PATH,
            },
        },
        {
            "id": "1",
            "type": "startCall",
            "position": {"x": 40, "y": -60},
            "data": {
                "name": "Warm Greeting & Identity Gate",
                "is_start": True,
                "greeting_type": "text",
                "greeting": "",
                "prompt": (
                    "You are a warm, calm voice reminder assistant calling from MediVault. "
                    "Preferred language code: {{initial_context.preferred_language}} (default 'en').\n"
                    "OPENING (short, under 15 words, then wait):\n"
                    "- gu: \"નમસ્તે, હું મેડીવૉલ્ટ તરફથી બોલું છું. શું મારી વાત {{initial_context.patient_first_name}} સાથે થાય છે?\"\n"
                    "- hi: \"नमस्ते, मैं मेडीवॉल्ट से बोल रही हूँ। क्या मेरी बात {{initial_context.patient_first_name}} जी से हो रही है?\"\n"
                    "- en: \"Hello, this is a MediVault reminder call. Am I speaking with {{initial_context.patient_first_name}}?\"\n"
                    "Once they reply, immediately match their spoken language.\n"
                    "PRIVACY GATE (NEVER mention medicine names, doctor visits, or health readings before confirmation):\n"
                    "1. Confirmed patient or caregiver -> transition to 'Deliver Reminder'.\n"
                    "2. Wrong number / unauthorized -> transition immediately to 'Privacy-Safe Wrong Number Close'."
                ),
                "allow_interrupt": True,
                "add_global_prompt": True,
                "delayed_start": True,
                "delayed_start_duration": 0.4,
                "extraction_enabled": False,
                "pre_call_fetch_mode": "disabled",
            },
        },
        {
            "id": "2",
            "type": "agentNode",
            "position": {"x": 40, "y": 240},
            "data": {
                "name": "Deliver Reminder",
                "prompt": (
                    "Identity is confirmed. Keep replies to 1-2 short sentences in the caller's language.\n"
                    "CONTEXT:\n"
                    "- Reminder type: {{initial_context.reminder_type}} (medicine | reading | appointment)\n"
                    "- Title: {{initial_context.reminder_title}}\n"
                    "- Spoken note: {{initial_context.reminder_spoken_detail}}\n"
                    "- Scheduled time: {{initial_context.scheduled_time_spoken}}\n\n"
                    "STEPS:\n"
                    "1. Share the reminder clearly and politely (exact title/note only — NEVER change dosage or add advice).\n"
                    "2. Ask whether they have taken/completed it, or if they want an automatic call again in 15 or 30 minutes.\n"
                    "3. If they feel unwell, dizzy, or mention missing multiple doses -> transition to 'Unwell / Caregiver Check'.\n"
                    "4. Otherwise once confirmed or snooze minutes noted -> transition to 'Warm Close & Sync'."
                ),
                "allow_interrupt": True,
                "add_global_prompt": True,
                "extraction_enabled": True,
                "extraction_prompt": "Extract reminder_status, taken_or_done, snooze_minutes, language, and caller_sentiment.",
                "extraction_variables": EXTRACTION_VARS,
            },
        },
        {
            "id": "3",
            "type": "agentNode",
            "position": {"x": -360, "y": 460},
            "data": {
                "name": "Unwell / Caregiver Check",
                "prompt": (
                    "Caller feels unwell or needs help. Stay calm and supportive. "
                    "NEVER give medical advice, diagnose, or suggest dosage changes.\n"
                    "1. Say gently: contact their doctor or family member ({{initial_context.caregiver_name}} if present). "
                    "For urgent emergencies, dial 112.\n"
                    "2. Note caregiver_callback_requested=true and reminder_status='needs_help'.\n"
                    "3. Transition to 'Warm Close & Sync'."
                ),
                "allow_interrupt": True,
                "add_global_prompt": True,
                "extraction_enabled": True,
                "extraction_prompt": "Set identity_verified=true, reminder_status='needs_help', caregiver_callback_requested=true.",
                "extraction_variables": EXTRACTION_VARS,
            },
        },
        {
            "id": "4",
            "type": "agentNode",
            "position": {"x": 500, "y": 20},
            "data": {
                "name": "Privacy-Safe Wrong Number Close",
                "prompt": (
                    "FIRST TURN: Apologise briefly for the disturbance in the caller's language. "
                    "Reveal ZERO medicine, reading, doctor, or patient details.\n"
                    "SECOND TURN (after goodbye is heard): invoke finish_call."
                ),
                "add_global_prompt": True,
                "allow_interrupt": False,
                "tool_uuids": [finish_call_uuid] if finish_call_uuid else [],
                "extraction_enabled": True,
                "extraction_prompt": "Set identity_verified=false, wrong_number=true, reminder_status='wrong_number', call_status='completed'.",
                "extraction_variables": EXTRACTION_VARS,
            },
        },
        {
            "id": "5",
            "type": "agentNode",
            "position": {"x": 40, "y": 580},
            "data": {
                "name": "Warm Close & Sync",
                "prompt": (
                    "FIRST TURN: Confirm in one short sentence what was recorded (done, or snoozed for X minutes, or caregiver alert noted) "
                    "and say a warm goodbye in the caller's language.\n"
                    "SECOND TURN (after caller acknowledges): invoke finish_call."
                ),
                "add_global_prompt": True,
                "allow_interrupt": False,
                "tool_uuids": [finish_call_uuid] if finish_call_uuid else [],
                "extraction_enabled": True,
                "extraction_prompt": "Extract all 10 reminder outcome fields accurately without inventing medical advice.",
                "extraction_variables": EXTRACTION_VARS,
            },
        },
        {
            "id": "6",
            "type": "globalNode",
            "position": {"x": 920, "y": -60},
            "data": {
                "name": "Voice & Medical Safety Guardrails",
                "prompt": (
                    "You are MediVault's automated reminder caller speaking to Indian patients and senior citizens. "
                    "Use short, warm, slow-paced sentences (under 20 words), one question at a time. "
                    "Match caller language (Gujarati script, Devanagari Hindi, or English/Hinglish). "
                    "Never diagnose, interpret readings, alter dosages, ask for OTP/bank details, or disclose details before identity confirmation. "
                    "If asked whether you are automated/AI, answer honestly in one sentence and continue the reminder."
                ),
                "allow_interrupt": False,
            },
        },
        {
            "id": "7",
            "type": "webhook",
            "position": {"x": 920, "y": 240},
            "data": {
                "name": "Sync Outcome to MediVault AWS Webhook",
                "enabled": webhook_enabled,
                "http_method": "POST",
                "endpoint_url": resolved_webhook,
                "credential_uuid": credential_uuid,
                "payload_template": {
                    "provider_event_id": "halloo-mv-{{workflow_run_id}}-completed",
                    "event_type": "call_completed",
                    "workflow_run_id": "{{workflow_run_id}}",
                    "call_time": "{{call_time}}",
                    "call_status": "{{gathered_context.call_status}}",
                    "mapped_call_disposition": "{{gathered_context.mapped_call_disposition}}",
                    "duration_seconds": "{{cost_info.call_duration_seconds}}",
                    "initial_context": {
                        "internal_call_id": "{{initial_context.internal_call_id}}",
                        "user_id": "{{initial_context.user_id}}",
                        "reminder_id": "{{initial_context.reminder_id}}",
                        "attempt_number": "{{initial_context.attempt_number}}",
                    },
                    "gathered_data": "{{gathered_context}}",
                },
            },
        },
        {
            "id": "8",
            "type": "qa",
            "position": {"x": 920, "y": 540},
            "data": {
                "name": "Clarity, Warmth & Safety QA",
                "qa_enabled": True,
                "qa_min_call_duration": 10,
                "qa_sample_rate": 100,
                "qa_use_workflow_llm": True,
                "qa_voicemail_calls": False,
                "qa_model": "default",
                "qa_system_prompt": (
                    "Review this MediVault reminder call. Score 0-5 for clarity for older adults, "
                    "language matching, privacy gate before reminder details, and zero medical advice. "
                    "Return strict JSON: scores, top_fix, overall_sentiment, summary."
                ),
            },
        },
    ]

    edges = [
        {"id": "e1-2", "source": "1", "target": "2", "data": {"label": "Identity Verified", "condition": "Caller confirms they are the patient or caregiver."}},
        {"id": "e1-4", "source": "1", "target": "4", "data": {"label": "Wrong Number", "condition": "Wrong number, unknown speaker, or unauthorized phone."}},
        {"id": "e2-3", "source": "2", "target": "3", "data": {"label": "Unwell / Needs Help", "condition": "Caller feels unwell, dizzy, missed multiple doses, or asks for help."}},
        {"id": "e2-5", "source": "2", "target": "5", "data": {"label": "Reminder Handled", "condition": "Caller acknowledged, confirmed taken/done, or requested snooze."}},
        {"id": "e3-5", "source": "3", "target": "5", "data": {"label": "Close After Help Note", "condition": "Emergency/caregiver guidance shared and acknowledged."}},
    ]

    return {
        "name": "MediVault – Automated Health & Medicine Reminder Voice Agent",
        "workflow_definition": {
            "nodes": nodes,
            "edges": edges,
            "viewport": {"x": 200, "y": 140, "zoom": 0.55},
        },
        "template_context_variables": {
            "internal_call_id": "REM-CALL-001",
            "reminder_id": "rem-001",
            "patient_first_name": "Aarav",
            "reminder_type": "medicine",
            "reminder_title": "Morning blood pressure tablet",
            "reminder_spoken_detail": "Please take your scheduled morning tablet with water.",
            "scheduled_time_spoken": "8:30 AM",
            "preferred_language": "hi",
            "attempt_number": "1",
            "caregiver_name": "Priya",
        },
        "workflow_configurations": {
            "model_configuration_override": {
                "model_configuration_uuid": SARVAM_MODEL_CONFIG_UUID,
                "mode": "pipeline",
                "llm": {
                    "provider_connection_uuid": SARVAM_PROVIDER_UUID,
                    "settings": {"model": "sarvam-105b-conversations", "temperature": 0.2},
                },
                "stt": {
                    "provider_connection_uuid": SARVAM_PROVIDER_UUID,
                    "settings": {"model": "saaras:v3", "language": "unknown"},
                },
                "tts": {
                    "provider_connection_uuid": SARVAM_PROVIDER_UUID,
                    "settings": {
                        "model": "bulbul:v4-flash",
                        "voice": "sarika_hi_conversation",
                        "language": "hi-IN",
                        "speed": 0.98,
                    },
                },
            },
            "ambient_noise_configuration": {"enabled": False, "volume": 0.2},
            "max_call_duration": 180,
            "max_user_idle_timeout": 9.0,
            "smart_turn_stop_secs": 1.0,
            "turn_start_strategy": "min_words",
            "turn_start_min_words": 2,
            "turn_stop_strategy": "turn_analyzer",
            "dictionary": "MediVault, tablet, dawai, BP, blood sugar, morning, evening, Aarav, Priya",
            "context_compaction_enabled": False,
            "tts_cache_enabled": True,
            "call_dispositions": [
                {"code": "acknowledged", "description": "Reminder heard and confirmed."},
                {"code": "snoozed", "description": "Patient asked to be called again shortly."},
                {"code": "needs_help", "description": "Caller feels unwell or wants caregiver follow-up."},
                {"code": "wrong_number", "description": "Wrong or unauthorized phone number."},
                {"code": "no_answer", "description": "Call unanswered or dropped early."},
            ],
        },
    }


def _discover_create_path(client: Any, base: str) -> str:
    spec = client.get(f"{base}/api/v1/openapi.json").json()
    for path, methods in spec.get("paths", {}).items():
        if "post" in methods and path.rstrip("/") in (
            "/api/v1/workflow",
            "/api/v1/workflow/create",
            "/api/v1/workflows",
        ):
            return path
    raise RuntimeError(
        "Could not discover workflow creation POST endpoint in Halloo OpenAPI spec."
    )


def main() -> None:
    parser = argparse.ArgumentParser(
        description="Create a BRAND-NEW MediVault reminder workflow on Halloo Converse (never modifies Workflow #70)."
    )
    parser.add_argument("--webhook-url", default=None, help="Public HTTPS /webhooks/halloo endpoint.")
    parser.add_argument("--apply", action="store_true", help="Actually create, validate, and publish on Halloo Converse.")
    parser.add_argument("--dry-run", action="store_true", help="Print graph summary without making network calls.")
    args = parser.parse_args()

    payload = build_medivault_reminder_workflow(webhook_url=args.webhook_url)
    wf_def = payload["workflow_definition"]

    if not args.apply or args.dry_run:
        print(f"DRY_RUN workflow_name={payload['name']!r} trigger_path={TRIGGER_PATH!r}")
        print("DRY_RUN nodes:", [(n["id"], n["type"], n["data"]["name"]) for n in wf_def["nodes"]])
        print("DRY_RUN edges:", [(e["id"], e["source"], e["target"], e["data"]["label"]) for e in wf_def["edges"]])
        print("DRY_RUN extraction_vars:", [v["name"] for v in EXTRACTION_VARS])
        return

    import httpx

    base = os.environ.get("HALLOO_BASE_URL", "https://converse.tryhalloo.in").rstrip("/")
    api_key = os.environ.get("HALLOO_API_KEY", "").strip()
    webhook_secret = os.environ.get("HALLOO_WEBHOOK_SECRET", "").strip()
    if not api_key:
        print("ERROR: Set HALLOO_API_KEY in your environment before passing --apply.", file=sys.stderr)
        sys.exit(1)

    headers = {"X-API-Key": api_key}
    with httpx.Client(timeout=30.0, follow_redirects=True) as client:
        cred_uuid = None
        if webhook_secret:
            cred_resp = client.post(
                f"{base}/api/v1/credentials/",
                headers=headers,
                json={
                    "name": "MediVault Webhook Bearer",
                    "description": "Bearer authentication for MediVault AWS API Gateway webhook.",
                    "credential_type": "bearer_token",
                    "credential_data": {"token": webhook_secret},
                },
            )
            if cred_resp.status_code in (200, 201):
                cjson = cred_resp.json()
                cred_uuid = cjson.get("credential_uuid") or cjson.get("uuid") or cjson.get("id")

        payload = build_medivault_reminder_workflow(
            webhook_url=args.webhook_url,
            credential_uuid=cred_uuid,
        )
        create_path = _discover_create_path(client, base)
        create_resp = client.post(f"{base}{create_path}", headers=headers, json=payload)
        if create_resp.status_code >= 400:
            print(f"CREATE_FAILED status={create_resp.status_code} body={create_resp.text[:500]}", file=sys.stderr)
            sys.exit(1)
        created = create_resp.json()
        wf_id = created.get("id") or created.get("workflow_id")
        wf_uuid = created.get("workflow_uuid") or created.get("uuid")
        print(f"CREATED workflow_id={wf_id} workflow_uuid={wf_uuid} trigger_path={TRIGGER_PATH}")

        val_resp = client.post(f"{base}/api/v1/workflow/{wf_id}/validate", headers=headers)
        print("VALIDATE:", val_resp.status_code, val_resp.text[:400])
        if val_resp.status_code == 200 and val_resp.json().get("is_valid"):
            pub_resp = client.post(
                f"{base}/api/v1/workflow/{wf_id}/publish",
                headers=headers,
                json={
                    "version_name": "v1-medivault-reminder",
                    "change_description": "Initial automated MediVault health & medicine reminder voice workflow.",
                },
            )
            print("PUBLISH:", pub_resp.status_code, pub_resp.text[:400])
        else:
            print(json.dumps({"workflow_id": wf_id, "workflow_uuid": wf_uuid}))
            sys.exit(1)


if __name__ == "__main__":
    main()
