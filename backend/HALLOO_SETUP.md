# MediVault — Halloo Converse Setup (Secret-Free Guide)

This folder holds everything needed to run and customize MediVault's **2-way humanized voice reminder agent** on Halloo Converse (`https://converse.tryhalloo.in`) without storing any API keys, phone numbers, or account UUIDs in Git.

## Files Included
- [create_halloo_medivault_workflow.py](./scripts/create_halloo_medivault_workflow.py) — Builds, validates, exports (`--dump-json`), creates (`--apply`), or updates (`--update-id <ID>`) the crisp direct Hindi reminder workflow (`trigger_path`: `medivault-outbound-reminder`).
- [test_direct_timed_call.py](./scripts/test_direct_timed_call.py) — Triggers an automatic on-time call at a specific IST minute (`--at HH:MM`) or after a delay (`--in-seconds N`), with dynamic patient details (`--patient`, `--title`, `--note`, `--type`, `--caregiver`, `--lang`).
- [halloo_client.py](./shared/halloo_client.py) — Outbound API client + post-call webhook normalizer (supports direct reminders without identity verification, `taken` → `acknowledged`, and callee hangup handling).
- [config.py](./shared/config.py), [security.py](./shared/security.py), [time_utils.py](./shared/time_utils.py) — Environment loader, Indian E.164 phone validator/masker, and IST time formatter.
- [test_halloo_client.py](./tests/test_halloo_client.py) — Pytest unit tests for phone validation, mock context, v4 workflow builder, and webhook mapping.
- [.env.example](./.env.example) — Safe placeholder environment template.

## 1. Install Python Dependencies
```bash
python -m pip install -r backend/requirements.txt
python -m pytest backend/tests/test_halloo_client.py -v
```

## 2. Configure Local Environment (Never Commit!)
Copy `backend/.env.example` to `backend/.env` (git-ignored) or export variables directly in your shell:
- `HALLOO_API_KEY` — Your Halloo Converse API key (from **Developers → API Keys**).
- `HALLOO_WORKFLOW_UUID` — UUID of your MediVault voice agent.
- `HALLOO_SARVAM_PROVIDER_UUID` & `HALLOO_SARVAM_MODEL_CONFIG_UUID` — Optional Sarvam pipeline UUIDs from your own workspace (omit to use workspace defaults).
- `HALLOO_FINISH_CALL_TOOL_UUID` — UUID of Halloo's `finish_call` tool in your workspace so `Warm Close` hangs up cleanly.
- `HALLOO_TELEPHONY_CONFIGURATION_ID` & `HALLOO_FROM_PHONE_NUMBER_ID` — Outbound carrier config and caller ID number ID from your Halloo **Telephony** page.

## 3. Preview, Create, or Update the Voice Workflow
```bash
# Safe offline preview (no API call)
python backend/scripts/create_halloo_medivault_workflow.py --dry-run

# Export the full v4 workflow JSON locally to import or inspect in Halloo UI
python backend/scripts/create_halloo_medivault_workflow.py --dump-json medivault_agent.json

# Create a brand-new workflow in your Halloo workspace, validate & publish
python backend/scripts/create_halloo_medivault_workflow.py --apply

# Update & publish an existing workflow ID you own
python backend/scripts/create_halloo_medivault_workflow.py --update-id <YOUR_WORKFLOW_ID>
```

## 4. Test Dynamic Calls (Offline Mock → Timed Live Call)
```bash
# Safe offline mock (no network, no phone dial)
python backend/scripts/test_direct_timed_call.py \
  --phone +919825012345 --patient "Meera ben" --title "Morning BP tablet" \
  --note "after breakfast with water" --lang gu --in-seconds 2 --mode mock

# Automatic real call scheduled at an exact IST minute (HH:MM)
python backend/scripts/test_direct_timed_call.py \
  --phone +91XXXXXXXXXX --patient "Aarav" --title "Night tablet" \
  --note "after dinner with water" --type medicine --lang hi \
  --at 21:30 --mode live --workflow-uuid <YOUR_WORKFLOW_UUID>
```

> **Important:** When outbound telephony is attached to a workflow on Halloo Converse, `--mode test` (`/api/v1/public/agent/test/workflow/{uuid}`) **still dials the phone number over the carrier**. Use `--mode mock` for silent offline tests.

## Dynamic Template Variables (Unified Hooks)
Every call injects one consistent `initial_context` contract used by both the voice agent and `HallooReminderClient`:
`internal_call_id`, `user_id`, `reminder_id`, `patient_name`, `patient_first_name`, `reminder_type` (`medicine` | `reading` | `visit`), `medicine_name`, `reminder_title`, `scheduled_time`, `scheduled_time_spoken`, `meal_instruction`, `reminder_spoken_detail`, `caregiver_name`, `language` (default `hi`, STT + TTS locked to `hi-IN`), `preferred_language`, `attempt_number`.

Post-call extraction & webhook payload sync: `reminder_status`, `taken_or_done`, `snooze_minutes`, `needs_help` (mapped to both `needsHelp` and `caregiverCallbackRequested`), `wrong_number`, `preferred_language_used`, `caller_sentiment`, `summary`, `call_status`.

## Security Rules
- Never commit `.env`, API keys, webhook secrets, recordings, or real patient phone numbers.
- Share credentials out-of-band (or give each collaborator their own API key from Halloo **Developers → API Keys**).
