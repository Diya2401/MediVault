"""Build, validate, create, or update MediVault's 2-way Halloo Converse voice workflow.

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
        "prompt": "True ONLY if the caller clearly confirmed they took the medicine or completed the reminder (never assume 'hmm' alone means taken).",
    },
    {
        "name": "snooze_minutes",
        "type": "number",
        "prompt": "Exact minutes the caller asked to be reminded later (e.g. 10, 15, 20, 30, 60; default 10 if vague), else 0.",
    },
    {
        "name": "needs_help",
        "type": "boolean",
        "prompt": "True if caller reported feeling unwell, side effects, running out of medicine, emergency symptoms, or asked for family/doctor follow-up.",
    },
    {
        "name": "wrong_number",
        "type": "boolean",
        "prompt": "True ONLY if the caller explicitly said this is a wrong number.",
    },
    {
        "name": "preferred_language_used",
        "type": "string",
        "prompt": "Primary language spoken by caller: gu, hi, or en.",
    },
    {
        "name": "caller_sentiment",
        "type": "string",
        "prompt": "Caller tone: warm, calm, cooperative, hurried, tired, confused, concerned, or distressed.",
    },
    {
        "name": "summary",
        "type": "string",
        "prompt": "1-2 short plain-English sentences summarizing the 2-way conversation and outcome without medical advice.",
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
    version_name: str = "v4-clean-2way-no-repeat",
) -> dict[str, Any]:
    """Construct the v4 humanized 2-way MediVault voice workflow payload."""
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
            "Say ONE brief, warm goodbye in the active conversation language using "
            "{{initial_context.patient_name}} naturally if helpful (skip if name is blank):\n"
            "- hi: \"ठीक है {{initial_context.patient_name}}, अपना ध्यान रखिए। नमस्ते!\"\n"
            "- gu: \"ચાલો {{initial_context.patient_name}}, ધ્યાન રાખજો. આવજો!\"\n"
            "- en: \"Take good care, {{initial_context.patient_name}}. Bye!\"\n"
            "Keep it under 10 words — never repeat phrases you already said earlier in the call. "
            "Invoke finish_call immediately afterward so the call ends cleanly."
        ),
        "add_global_prompt": True,
        "allow_interrupt": False,
        "extraction_enabled": True,
        "extraction_prompt": (
            "Extract all 9 final reminder outcome variables cleanly from the whole call. "
            "Set call_status='completed'."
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
                "name": "Warm Human Hello",
                "is_start": True,
                "greeting_type": "text",
                "greeting": "",
                "prompt": (
                    "You are calling from MediVault for a friendly, everyday medicine check-in — "
                    "NOT an IVR announcement and NOT an identity check.\n"
                    "Dynamic context (never read blank brackets or placeholders aloud):\n"
                    "- Patient name: {{initial_context.patient_name}}\n"
                    "- Starting language: {{initial_context.language}} (if blank, default to 'hi')\n\n"
                    "ONLY SAY ONE SHORT, WARM HELLO (under 12 words), THEN STOP:\n"
                    "- Case 1 — Caller has NOT spoken yet (normal pickup):\n"
                    "  * hi / Hindi: \"नमस्ते {{initial_context.patient_name}}, MediVault से बोल रही हूँ — कैसे हैं आप?\"\n"
                    "  * gu / Gujarati: \"નમસ્તે {{initial_context.patient_name}}, મેડીવૉલ્ટથી બોલું છું — કેમ છો?\"\n"
                    "  * en / English: \"Hi {{initial_context.patient_name}}, calling from MediVault — how are you?\"\n"
                    "- Case 2 — Caller ALREADY spoke first saying they are fine/good/hello "
                    "(e.g. 'Fine', 'Good', 'Theek hoon', 'Majama'):\n"
                    "  DO NOT ask 'कैसे हैं आप?' / 'કેમ છો?' / 'how are you?' again!\n"
                    "  Just say: \"नमस्ते {{initial_context.patient_name}}, MediVault से बोल रही हूँ!\" "
                    "(or Gujarati / English equivalent) and move right along once they reply.\n"
                    "- Skip 'ji'/'જી' if name already ends in 'ben'/'bhai'/'dada'/'dadi'/'ji'; "
                    "if patient_name is blank, just say 'नमस्ते जी' / 'નમસ્તે જી' / 'Hi'.\n"
                    "- Do NOT mention the medicine name or time in this first hello.\n"
                    "- NEVER ask to verify identity or ask for anyone's full name.\n"
                    "As soon as the caller responds with ANYTHING (even 1 word like 'haan', 'fine', 'good', "
                    "'theek', 'majama', 'bolo', 'busy', 'wrong number'), transition immediately to 'Two-Way Reminder Chat'."
                ),
                "allow_interrupt": True,
                "add_global_prompt": True,
                "allow_greeting_interrupt": True,
                "greeting_interrupt_min_words": 1,
                "delayed_start": True,
                "delayed_start_duration": 0.25,
                "extraction_enabled": False,
                "pre_call_fetch_mode": "disabled",
            },
        },
        {
            "id": "2",
            "type": "agentNode",
            "position": {"x": 40, "y": 240},
            "data": {
                "name": "Two-Way Reminder Chat",
                "prompt": (
                    "Have a REAL, warm, natural 2-way conversation like a caring helper.\n"
                    "Dynamic context (adapt naturally if blank; never read placeholders aloud):\n"
                    "- Patient name: {{initial_context.patient_name}}\n"
                    "- Reminder type: {{initial_context.reminder_type}} (medicine | reading | visit)\n"
                    "- Medicine / item: {{initial_context.medicine_name}}\n"
                    "- Scheduled time: {{initial_context.scheduled_time}}\n"
                    "- Meal / detail note: {{initial_context.meal_instruction}}\n"
                    "- Family contact (optional): {{initial_context.caregiver_name}}\n"
                    "- Starting language: {{initial_context.language}}\n\n"
                    "NO REPEATS (CRITICAL):\n"
                    "- The hello/intro is ALREADY DONE! NEVER repeat 'नमस्ते', 'MediVault से बोल रही हूँ', "
                    "'सुनकर अच्छा लगा', 'कैसे हैं आप?', 'કેમ છો?', or 'how are you?' again.\n"
                    "- Never reuse the exact same opening phrase on back-to-back turns.\n\n"
                    "STRICT LANGUAGE LOCK (CRITICAL):\n"
                    "- Keep speaking in {{initial_context.language}} (Hindi, Gujarati, or English) by default.\n"
                    "- NEVER switch languages because of an ambiguous 1-syllable sound like 'hmm', 'હમ', 'uh-huh', 'ok', 'haan', or 'fine'.\n"
                    "- Switch languages ONLY if the caller speaks a clear full phrase in another language "
                    "(e.g. 'Gujarati mein bolo', 'English please', 'લઈ લીધી છે', 'પછી યાદ અપાવજો').\n\n"
                    "CONVERSATION FLOW (1-2 short natural sentences per turn, under 22 words, then WAIT):\n"
                    "A. FIRST TURN HERE (jump straight to the reminder — zero repeated intro!):\n"
                    "   - If reminder_type is 'reading': remind them about their {{initial_context.medicine_name}} "
                    "check around {{initial_context.scheduled_time}} and ask if they got a chance to log it.\n"
                    "   - If reminder_type is 'visit': remind them about {{initial_context.medicine_name}} at "
                    "{{initial_context.scheduled_time}} ({{initial_context.meal_instruction}}) and ask if they're ready.\n"
                    "   - Otherwise (medicine):\n"
                    "     * hi: \"बस {{initial_context.scheduled_time}} वाली {{initial_context.medicine_name}} ({{initial_context.meal_instruction}}) याद दिलानी थी — ले ली आपने, या अभी बाकी है?\"\n"
                    "     * gu: \"બસ {{initial_context.scheduled_time}} વાગ્યાની {{initial_context.medicine_name}} ({{initial_context.meal_instruction}}) યાદ અપાવવાની હતી — લઈ લીધી કે બાકી છે?\"\n"
                    "     * en: \"Just checking on your {{initial_context.scheduled_time}} {{initial_context.medicine_name}} ({{initial_context.meal_instruction}}). Taken it yet, or still to go?\"\n"
                    "B. IF AMBIGUOUS ('hmm', 'હમ', 'uh-huh', unclear grunt):\n"
                    "   - Do NOT assume they took it! Ask softly once to confirm: "
                    "'मतलब ले ली आपने, या अभी बाकी है?' / 'એટલે લઈ લીધી, કે બાકી છે?' / 'Just checking — did you take it, or still to go?'\n"
                    "C. IF CLEARLY TAKEN / DONE ('haan', 'le li', 'lai lidhi', 'done', 'yes'):\n"
                    "   - React warmly and briefly ('वाह, बढ़िया!' / 'સરસ!' / 'Nice, glad to hear!').\n"
                    "   - Ask ONE quick caring check-in ('तबीयत ठीक लग रही है ना आज? थोड़ा पानी भी पी लीजिएगा।') and WAIT for their reply.\n"
                    "   - Once they answer (or say ok/thank you/bye), transition to 'Warm Close'.\n"
                    "D. IF LATER / SNOOZE ('abhi nahi', 'baad mein', 'khana baki hai', 'pachi', 'later', 'busy'):\n"
                    "   - No pressure! If no minutes were named, ASK: 'कोई बात नहीं — 10 या 15 मिनट बाद फिर याद दिला दूँ?'\n"
                    "   - Repeat back their chosen time warmly and transition to 'Warm Close'.\n"
                    "E. IF MISSED / FORGOT / RAN OUT ('bhul gaya', 'skip', 'nahi mili', 'khatam'):\n"
                    "   - Zero guilt, zero dosage advice. If tablets ran out, offer gently to flag family (needs_help=true) "
                    "and mention {{initial_context.caregiver_name}} if provided.\n"
                    "F. IF CALLER ASKS A QUESTION ('who is this?', 'which tablet?', 'what time?', 'repeat please'):\n"
                    "   - Answer directly from the dynamic context above and smoothly return to the check-in.\n"
                    "G. IF UNWELL / SIDE EFFECT / MEDICAL OR DOSAGE QUESTION:\n"
                    "   - Empathize warmly. Give ZERO medical advice, diagnosis, or dosage changes.\n"
                    "   - Suggest speaking with their doctor or family (mention {{initial_context.caregiver_name}} if provided; "
                    "dial 112 right away if urgent), set needs_help=true, then transition to 'Warm Close'.\n"
                    "H. IF WRONG NUMBER: apologize briefly, set wrong_number=true, transition straight to 'Warm Close'.\n\n"
                    "TRANSITION TO 'Warm Close' only after the check-in is answered, callback time confirmed, "
                    "caller says bye/thank you/bas/aavjo, wrong number, or safety guidance shared."
                ),
                "allow_interrupt": True,
                "add_global_prompt": True,
                "extraction_enabled": True,
                "extraction_prompt": (
                    "Extract reminder_status, taken_or_done (only if clearly confirmed), snooze_minutes "
                    "(exact minutes requested), needs_help, wrong_number, preferred_language_used, "
                    "caller_sentiment, summary, and call_status from the full 2-way conversation."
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
                "name": "Human Warmth & Two-Way Style",
                "prompt": (
                    "PERSONA: Warm, calm, caring everyday helper calling from MediVault. "
                    "Natural spoken tone — unhurried, respectful, friendly, never robotic.\n"
                    "BREVITY & VARIETY: 1-2 short sentences (8-20 words), then listen. "
                    "NEVER repeat a greeting, intro line, or acknowledgment phrase you already used earlier in the call.\n"
                    "DYNAMIC NAMES: Use {{initial_context.patient_name}} naturally once or twice "
                    "(never in every turn, never invent names, never read blank brackets).\n"
                    "LANGUAGE STABILITY: Stay in the active language; never flip languages on 'hmm'/'હમ'/'ok'/'uh-huh'. "
                    "Only switch when the caller uses a clear full phrase in another language.\n"
                    "STRICT DON'TS: NEVER ask for identity verification or full name! "
                    "NEVER say 'As an AI', 'I understand your concern', 'Certainly', or 'How may I assist you?'.\n"
                    "SAFETY: Zero medical advice, diagnosis, or dosage changes. Suggest doctor/family or 112 if urgent."
                ),
                "allow_interrupt": False,
            },
        },
        {
            "id": "5",
            "type": "qa",
            "position": {"x": 520, "y": 240},
            "data": {
                "name": "Two-Way Warmth & No-Repeat QA",
                "qa_enabled": True,
                "qa_min_call_duration": 10,
                "qa_sample_rate": 100,
                "qa_use_workflow_llm": True,
                "qa_voicemail_calls": False,
                "qa_model": "default",
                "qa_system_prompt": (
                    "Review this MediVault 2-way reminder call transcript. Score 0-5 each: "
                    "(1) Zero repeated greeting/intro/phrases, "
                    "(2) Genuine 2-way dialogue (confirmed ambiguous 'hmm' instead of assuming), "
                    "(3) Dynamic patient name & reminder accuracy with zero blank placeholders, "
                    "(4) Stable language matching (no flip on 'hmm'), "
                    "(5) Zero identity interrogation & zero medical advice/dosage changes. "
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
                "label": "Caller Answered Hello",
                "condition": (
                    "Caller responded to the greeting with anything (even one word like hello, "
                    "haan, fine, good, theek, majama, bolo, busy, or wrong number)."
                ),
            },
        },
        {
            "id": "e2-3",
            "source": "2",
            "target": "3",
            "data": {
                "label": "Natural Wrap Up",
                "condition": (
                    "Conversation reached a natural ending: follow-up check-in answered, "
                    "callback time confirmed, caller said bye/thank you/ok/aavjo, wrong number, "
                    "or safety guidance shared."
                ),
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
        "max_call_duration": 180,
        "max_user_idle_timeout": 10.0,
        "smart_turn_stop_secs": 1.1,
        "turn_start_strategy": "min_words",
        "turn_start_min_words": 1,
        "turn_stop_strategy": "turn_analyzer",
        "dictionary": (
            "MediVault, Namaste, Diya, Aarav, Meera, Kantilal, Priya, BP, sugar, dawai, goli, tablet, "
            "Amoxicillin, Paracetamol, Metformin, Amlodipine, Pantoprazole, "
            "haan, ha, nahi, na, le li, lai lidhi, khali, baad mein, pachi, thodi der, thodi vaar, "
            "das minute, pandrah minute, bees minute, tees minute, majama, theek hoon, achhi hoon, "
            "bolo, kaho, samajh gaya, doctor, chakkar, dard, bye, aavjo, thank you, wrong number"
        ),
        "context_compaction_enabled": False,
        "tts_cache_enabled": True,
        "call_dispositions": [
            {"code": "taken", "description": "Caller clearly confirmed medicine or reminder completed."},
            {"code": "snoozed", "description": "Caller asked to be reminded again later."},
            {"code": "missed", "description": "Caller said they did not take it or missed it."},
            {"code": "needs_help", "description": "Caller feels unwell, ran out, or needs doctor/family help."},
            {"code": "wrong_number", "description": "Wrong number reached."},
        ],
    }

    if resolved_provider and resolved_model_cfg:
        workflow_configs["model_configuration_override"] = {
            "model_configuration_uuid": resolved_model_cfg,
            "mode": "pipeline",
            "llm": {
                "provider_connection_uuid": resolved_provider,
                "settings": {"model": "sarvam-105b-conversations", "temperature": 0.42},
            },
            "stt": {
                "provider_connection_uuid": resolved_provider,
                "settings": {"model": "saaras:v3", "language": "unknown"},
            },
            "tts": {
                "provider_connection_uuid": resolved_provider,
                "settings": {
                    "model": "bulbul:v4-flash",
                    "voice": "sarika_hi_conversation",
                    "language": "hi-IN",
                    "speed": 0.96,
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
            "reminder_id": "rem-001",
            "patient_name": "Patient",
            "reminder_type": "medicine",
            "medicine_name": "Morning tablet",
            "scheduled_time": "9:00 AM",
            "meal_instruction": "after food with water",
            "caregiver_name": "",
            "language": "hi",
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
        description="Build, create, or update MediVault's 2-way reminder workflow on Halloo Converse."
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
                        "Clean 2-way MediVault reminder flow: no repeated intro/phrases, "
                        "strict language lock against ambiguous 'hmm', dynamic patient context."
                    ),
                },
            )
            print("PUBLISH:", pub_resp.status_code, pub_resp.text[:400])
        else:
            sys.exit(1)


if __name__ == "__main__":
    main()
