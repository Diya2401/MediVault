"""Build, validate, create, or update MediVault's direct Halloo Converse reminder workflow.

Restores the crisp, direct reminder flow (no identity verification, no small-talk loops):
1. Friendly Direct Reminder (1 short Hindi opening delivering medicine, time, meal note)
2. Handle Response (1 warm reply for taken / snooze / missed / unwell / wrong number)
3. Warm Close (short goodbye + finish_call)

- Default mode is safe preview (`--dry-run`).
- Pass `--apply` to create a BRAND-NEW workflow, or `--update-id <ID>` to update an existing
  MediVault workflow ID you own.
- Reads ALL API keys and resource UUIDs strictly from environment variables (never hardcoded).
"""

from __future__ import annotations

import argparse
import json
import os
import sys
from typing import Any

TRIGGER_PATH = "medivault-outbound-reminder"

EXTRACTION_VARS: list[dict[str, str]] = [
    {
        "name": "reminder_status",
        "type": "string",
        "prompt": "One of: taken, snoozed, missed, needs_help, or wrong_number.",
    },
    {
        "name": "taken_or_done",
        "type": "boolean",
        "prompt": "True if the caller confirmed they already took the medicine or completed the reminder.",
    },
    {
        "name": "snooze_minutes",
        "type": "number",
        "prompt": "Minutes to remind again if caller asked to be called later (default 10), else 0.",
    },
    {
        "name": "needs_help",
        "type": "boolean",
        "prompt": "True if caller reported feeling unwell, emergency symptoms, or asked a medical question.",
    },
    {
        "name": "wrong_number",
        "type": "boolean",
        "prompt": "True ONLY if the caller explicitly said this is a wrong number.",
    },
    {
        "name": "preferred_language_used",
        "type": "string",
        "prompt": "Primary language spoken by caller: hi, gu, or en.",
    },
    {
        "name": "caller_sentiment",
        "type": "string",
        "prompt": "Caller tone: calm, cooperative, hurried, confused, concerned, or distressed.",
    },
    {
        "name": "summary",
        "type": "string",
        "prompt": "One concise plain-English sentence summarizing the reminder call outcome.",
    },
    {
        "name": "call_status",
        "type": "string",
        "prompt": "Final call status: completed, no_answer, busy, or failed.",
    },
]


def build_medivault_reminder_workflow(
    *,
    webhook_url: str | None = None,
    credential_uuid: str | None = None,
    provider_uuid: str | None = None,
    model_config_uuid: str | None = None,
    finish_call_uuid: str | None = None,
    version_name: str = "v6-direct-reminder-restored",
) -> dict[str, Any]:
    """Construct the crisp direct-reminder Halloo Converse workflow (v2 flow + hi-IN + unified hooks)."""
    resolved_provider = (
        provider_uuid
        if provider_uuid is not None
        else os.environ.get("HALLOO_SARVAM_PROVIDER_UUID", "")
    ).strip()
    resolved_model_cfg = (
        model_config_uuid
        if model_config_uuid is not None
        else os.environ.get("HALLOO_SARVAM_MODEL_CONFIG_UUID", "")
    ).strip()
    resolved_finish_call = (
        finish_call_uuid
        if finish_call_uuid is not None
        else os.environ.get("HALLOO_FINISH_CALL_TOOL_UUID", "")
    ).strip()

    cleaned_webhook = (webhook_url or "").strip()
    include_webhook = bool(
        cleaned_webhook.startswith("https://") and "example.com" not in cleaned_webhook
    )

    warm_close_data: dict[str, Any] = {
        "name": "Warm Close",
        "prompt": (
            "If you have not already said a warm goodbye in clean Devanagari Hindi, say ONE short closing line "
            "('अच्छा जी, नमस्ते!'). Then invoke finish_call right away to hang up cleanly."
        ),
        "add_global_prompt": True,
        "allow_interrupt": False,
        "extraction_enabled": True,
        "extraction_prompt": (
            "Extract all 9 final reminder call outcome variables cleanly. Set call_status='completed'."
        ),
        "extraction_variables": EXTRACTION_VARS,
    }
    if resolved_finish_call:
        warm_close_data["tool_uuids"] = [resolved_finish_call]

    nodes: list[dict[str, Any]] = [
        {
            "id": "trigger-1",
            "type": "trigger",
            "position": {"x": -420, "y": -60},
            "data": {
                "name": "MediVault Reminder API Trigger",
                "enabled": True,
                "trigger_path": TRIGGER_PATH,
            },
        },
        {
            "id": "1",
            "type": "startCall",
            "position": {"x": 40, "y": -60},
            "data": {
                "name": "Friendly Direct Reminder",
                "is_start": True,
                "greeting_type": "text",
                "greeting": "",
                "prompt": (
                    "This is a friendly medicine reminder alert — DO NOT ask to verify identity or ask for anyone's full name.\n"
                    "Language: {{initial_context.language}} (locked to Hindi 'hi' for now — speak clean Devanagari Hindi).\n"
                    "Context (if any value is blank, speak naturally without saying placeholders or leaving blanks):\n"
                    "- Name: {{initial_context.patient_name}}\n"
                    "- Type: {{initial_context.reminder_type}} (medicine | reading | visit)\n"
                    "- Medicine / Item: {{initial_context.medicine_name}} (fallback: 'आपकी दवाई')\n"
                    "- Time: {{initial_context.scheduled_time}} (fallback: 'अभी')\n"
                    "- Note: {{initial_context.meal_instruction}} (fallback: omit gently)\n\n"
                    "OPENING (speak immediately in ONE short, warm, human Hindi sentence, then wait):\n"
                    "\"नमस्ते {{initial_context.patient_name}} जी, मेडीवॉल्ट से बोल रही हूँ — अभी {{initial_context.scheduled_time}} बजे आपकी {{initial_context.medicine_name}} ({{initial_context.meal_instruction}}) लेने का टाइम हो गया है। ले ली क्या?\"\n"
                    "If patient_name is blank, just say 'नमस्ते जी' — never leave an awkward blank.\n"
                    "As soon as the caller answers (even with a short 'haan', 'nahi', 'later', 'wrong number'), "
                    "immediately transition to 'Handle Response'."
                ),
                "allow_interrupt": True,
                "add_global_prompt": True,
                "allow_greeting_interrupt": True,
                "greeting_interrupt_min_words": 2,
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
                "name": "Handle Response",
                "prompt": (
                    "The reminder for {{initial_context.medicine_name}} ({{initial_context.meal_instruction}}) has already been shared. "
                    "Speak clean Devanagari Hindi only (switch only if caller explicitly asks for Gujarati or English).\n"
                    "DO NOT verify identity, DO NOT repeat the reminder needlessly, and DO NOT drag out the call.\n"
                    "Respond warmly in ONE short human sentence based on what they say:\n"
                    "1. Taken / Yes ('haan', 'le li', 'yes', 'taken'): thank warmly ('बहुत बढ़िया जी, ध्यान रखिए!') -> transition to 'Warm Close'.\n"
                    "2. Will take later / Snooze ('baad mein', '10 min', 'thodi der', 'later'): confirm gently ('ठीक है जी, 10 मिनट बाद फिर याद दिला दूँगी।') -> transition to 'Warm Close'.\n"
                    "3. Missed / Skipping ('nahi li', 'bhul gaya', 'miss'): stay kind with zero guilt or dosage advice ('कोई बात नहीं जी, अपना ध्यान रखिए।') -> transition to 'Warm Close'.\n"
                    "4. Feeling unwell / Emergency / Medical question: give NO medical advice or dosage changes. "
                    "Say warmly to speak with their doctor or family member (mention {{initial_context.caregiver_name}} if provided; dial 112 if urgent) -> transition to 'Warm Close'.\n"
                    "5. Wrong number: apologise briefly ('माफ़ कीजिए, गलत नंबर लग गया।') -> transition to 'Warm Close'.\n"
                    "If the caller's reply was unclear noise once, ask once softly ('माफ़ कीजिए, आवाज़ साफ नहीं आई — दवाई ले ली क्या?') without mentioning identity verification."
                ),
                "allow_interrupt": True,
                "add_global_prompt": True,
                "extraction_enabled": True,
                "extraction_prompt": (
                    "Extract reminder_status, taken_or_done, snooze_minutes, needs_help, wrong_number, "
                    "preferred_language_used, caller_sentiment, summary, and call_status accurately."
                ),
                "extraction_variables": EXTRACTION_VARS,
            },
        },
        {
            "id": "3",
            "type": "agentNode",
            "position": {"x": 40, "y": 540},
            "data": warm_close_data,
        },
        {
            "id": "4",
            "type": "globalNode",
            "position": {"x": 520, "y": -60},
            "data": {
                "name": "Human Tone & Safety Guardrails",
                "prompt": (
                    "PERSONA: You are a warm, calm, friendly voice helper calling from MediVault to give a quick medicine reminder. "
                    "Speak like a caring normal person — natural, unhurried, and respectful.\n"
                    "BREVITY & LANGUAGE: Max 1-2 short spoken sentences (under 22 words) in clean Devanagari Hindi "
                    "(switch to Gujarati/English only if explicitly requested).\n"
                    "NO ROBOTIC LOOPS: NEVER ask for full name or identity verification! This is a simple reminder alert call. "
                    "If audio is noisy once, ask softly once; never repeat the same question 3 times.\n"
                    "FORBIDDEN PHRASES: NEVER say 'identity verification', 'verify your identity', 'As an AI', "
                    "'I understand your concern', 'Certainly', 'Is there anything else I can help you with?', or read blank brackets/placeholders aloud.\n"
                    "NATURAL ACKS: Use light human wording like 'हाँ जी', 'अच्छा', 'ठीक है', 'बहुत बढ़िया'.\n"
                    "SAFETY: Never give medical advice, diagnose, or suggest changing/doubling dosages. "
                    "For emergencies, gently suggest dialing 112 or calling family/doctor."
                ),
                "allow_interrupt": False,
            },
        },
        {
            "id": "5",
            "type": "qa",
            "position": {"x": 520, "y": 240},
            "data": {
                "name": "Human Warmth & Reminder QA",
                "qa_enabled": True,
                "qa_min_call_duration": 10,
                "qa_sample_rate": 100,
                "qa_use_workflow_llm": True,
                "qa_voicemail_calls": False,
                "qa_model": "default",
                "qa_system_prompt": (
                    "Review this MediVault medicine reminder call transcript. Score 0-5 each: "
                    "(1) Warm human tone & short turns, (2) Direct reminder without annoying identity interrogation, "
                    "(3) Clean Hindi delivery, (4) Clear taken/snooze/missed handling, "
                    "(5) Zero medical advice/dosage changes. "
                    "Return strict JSON: scores, top_fix, overall_sentiment, call_quality_score (1-10), summary."
                ),
            },
        },
    ]

    edges: list[dict[str, Any]] = [
        {
            "id": "e1-2",
            "source": "1",
            "target": "2",
            "data": {
                "label": "Caller Responded",
                "condition": "Caller answers the reminder opening (taken, not yet, later/snooze, missed, unwell, or wrong number).",
            },
        },
        {
            "id": "e2-3",
            "source": "2",
            "target": "3",
            "data": {
                "label": "Wrap Up Call",
                "condition": "Response acknowledged warmly or safety guidance shared.",
            },
        },
    ]

    if include_webhook:
        webhook_data: dict[str, Any] = {
            "name": "Sync Outcome Webhook",
            "enabled": True,
            "http_method": "POST",
            "endpoint_url": cleaned_webhook,
            "payload_template": {
                "workflow_run_id": "{{workflow_run_id}}",
                "initial_context": "{{initial_context}}",
                "gathered_context": "{{gathered_context}}",
            },
        }
        if credential_uuid:
            webhook_data["credential_uuid"] = credential_uuid
        nodes.append(
            {
                "id": "6",
                "type": "webhook",
                "position": {"x": 520, "y": 540},
                "data": webhook_data,
            }
        )

    workflow_configs: dict[str, Any] = {
        "ambient_noise_configuration": {"enabled": False, "volume": 0.2},
        "max_call_duration": 120,
        "max_user_idle_timeout": 8.0,
        "smart_turn_stop_secs": 0.9,
        "turn_start_strategy": "min_words",
        "turn_start_min_words": 2,
        "turn_stop_strategy": "turn_analyzer",
        "dictionary": "MediVault, Diya, Anjali, Aarav, Meera, Kantilal, BP, dawai, tablet, Amoxicillin, Paracetamol, Metformin, haan, nahi, le li, baad mein",
        "context_compaction_enabled": False,
        "tts_cache_enabled": True,
        "call_dispositions": [
            {"code": "taken", "description": "Caller confirmed medicine was taken."},
            {"code": "snoozed", "description": "Caller asked to be reminded again in 10 minutes."},
            {"code": "missed", "description": "Caller said they did not take it or missed it."},
            {"code": "needs_help", "description": "Caller feels unwell or needs doctor/family help."},
            {"code": "wrong_number", "description": "Wrong number reached."},
        ],
    }

    if resolved_provider and resolved_model_cfg:
        workflow_configs["model_configuration_override"] = {
            "model_configuration_uuid": resolved_model_cfg,
            "mode": "pipeline",
            "llm": {
                "provider_connection_uuid": resolved_provider,
                "settings": {"model": "sarvam-105b-conversations", "temperature": 0.25},
            },
            "stt": {
                "provider_connection_uuid": resolved_provider,
                "settings": {"model": "saaras:v3", "language": "hi-IN"},
            },
            "tts": {
                "provider_connection_uuid": resolved_provider,
                "settings": {
                    "model": "bulbul:v4-flash",
                    "voice": "sarika_hi_conversation",
                    "language": "hi-IN",
                    "speed": 1.0,
                },
            },
        }

    return {
        "name": "MediVault Outbound Reminder",
        "version_name": version_name,
        "workflow_definition": {
            "nodes": nodes,
            "edges": edges,
            "viewport": {"x": 240, "y": 120, "zoom": 0.6},
        },
        "template_context_variables": {
            "internal_call_id": "MV-CALL-001",
            "user_id": "local-test",
            "reminder_id": "rem-001",
            "patient_name": "Patient",
            "patient_first_name": "Patient",
            "reminder_type": "medicine",
            "medicine_name": "Morning tablet",
            "reminder_title": "Morning tablet",
            "scheduled_time": "9:00 AM",
            "scheduled_time_spoken": "9:00 AM",
            "meal_instruction": "खाने के बाद पानी के साथ",
            "reminder_spoken_detail": "खाने के बाद पानी के साथ",
            "caregiver_name": "",
            "language": "hi",
            "preferred_language": "hi",
            "attempt_number": "1",
        },
        "workflow_configurations": workflow_configs,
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
        description="Build, create, or update MediVault's direct reminder workflow on Halloo Converse."
    )
    parser.add_argument("--webhook-url", default=None, help="Optional public HTTPS webhook endpoint.")
    parser.add_argument("--update-id", type=int, default=None, help="Existing Halloo workflow ID to update and publish.")
    parser.add_argument("--apply", action="store_true", help="Create a new workflow, validate, and publish on Halloo Converse.")
    parser.add_argument("--dry-run", action="store_true", help="Print graph summary without making network calls.")
    parser.add_argument("--dump-json", default=None, help="Optional path to export the generated workflow JSON locally.")
    args = parser.parse_args()

    payload = build_medivault_reminder_workflow(webhook_url=args.webhook_url)
    wf_def = payload["workflow_definition"]

    if args.dump_json:
        with open(args.dump_json, "w", encoding="utf-8") as fh:
            json.dump(payload, fh, ensure_ascii=False, indent=2)
        print(f"EXPORTED_JSON path={args.dump_json}")

    if args.dry_run or (not args.apply and args.update_id is None):
        print(f"DRY_RUN workflow_name={payload['name']!r} trigger_path={TRIGGER_PATH!r}")
        print("DRY_RUN nodes:", [(n["id"], n["type"], n["data"]["name"]) for n in wf_def["nodes"]])
        print("DRY_RUN edges:", [(e["id"], e["source"], e["target"], e["data"]["label"]) for e in wf_def["edges"]])
        print("DRY_RUN vars:", sorted(payload["template_context_variables"].keys()))
        print("DRY_RUN extraction_vars:", [v["name"] for v in EXTRACTION_VARS])
        return

    import httpx

    base = os.environ.get("HALLOO_BASE_URL", "https://converse.tryhalloo.in").rstrip("/")
    api_key = os.environ.get("HALLOO_API_KEY", "").strip()
    webhook_secret = os.environ.get("HALLOO_WEBHOOK_SECRET", "").strip()
    if not api_key:
        print("ERROR: Set HALLOO_API_KEY in your environment first.", file=sys.stderr)
        sys.exit(1)

    headers = {"X-API-Key": api_key}
    body = {k: v for k, v in payload.items() if k != "version_name"}
    with httpx.Client(timeout=30.0, follow_redirects=True) as client:
        cred_uuid = None
        if webhook_secret and args.webhook_url:
            cred_resp = client.post(
                f"{base}/api/v1/credentials/",
                headers=headers,
                json={
                    "name": "MediVault Webhook Bearer",
                    "description": "Bearer authentication for MediVault webhook.",
                    "credential_type": "bearer_token",
                    "credential_data": {"token": webhook_secret},
                },
            )
            if cred_resp.status_code in (200, 201):
                cjson = cred_resp.json()
                cred_uuid = cjson.get("credential_uuid") or cjson.get("uuid") or cjson.get("id")
                if cred_uuid:
                    body = {
                        k: v
                        for k, v in build_medivault_reminder_workflow(
                            webhook_url=args.webhook_url,
                            credential_uuid=cred_uuid,
                        ).items()
                        if k != "version_name"
                    }

        if args.update_id is not None:
            wf_id = args.update_id
            put_resp = client.put(f"{base}/api/v1/workflow/{wf_id}", headers=headers, json=body)
            if put_resp.status_code >= 400:
                print(f"UPDATE_FAILED status={put_resp.status_code} body={put_resp.text[:500]}", file=sys.stderr)
                sys.exit(1)
            print(f"UPDATED workflow_id={wf_id} trigger_path={TRIGGER_PATH}")
        else:
            create_path = _discover_create_path(client, base)
            create_resp = client.post(f"{base}{create_path}", headers=headers, json=body)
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
                    "version_name": payload["version_name"],
                    "change_description": (
                        "Restored crisp direct reminder flow (preferred first call) "
                        "with Hindi (hi-IN) STT/TTS lock and all 16 unified hooks."
                    ),
                },
            )
            print("PUBLISH:", pub_resp.status_code, pub_resp.text[:400])
        else:
            sys.exit(1)


if __name__ == "__main__":
    main()
