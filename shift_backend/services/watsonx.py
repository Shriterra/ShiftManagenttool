"""
watsonx.ai Granite integration — natural-language schedule briefing.

Uses the watsonx.ai /ml/v1/text/generation REST API with the
ibm/granite-13b-instruct-v2 model to convert structured shift data
into a human-readable manager briefing.

Configuration (set in shift_backend/.env):
    WATSONX_API_KEY   = your IBM Cloud API key
    WATSONX_PROJECT_ID = your watsonx.ai project GUID
    WATSONX_URL       = https://us-south.ml.cloud.ibm.com  (default)
    WATSONX_MODEL_ID  = ibm/granite-13b-instruct-v2        (default)

If WATSONX_API_KEY is not set, the service returns a fallback message
so the rest of the application works without credentials configured.
"""

import os
import json
import urllib.request
import urllib.parse
import urllib.error
from typing import Optional

# ── Configuration ─────────────────────────────────────────────────────────────

WATSONX_API_KEY    = os.getenv("WATSONX_API_KEY", "")
WATSONX_PROJECT_ID = os.getenv("WATSONX_PROJECT_ID", "")
WATSONX_URL        = os.getenv("WATSONX_URL", "https://us-south.ml.cloud.ibm.com")
WATSONX_MODEL_ID   = os.getenv("WATSONX_MODEL_ID", "ibm/granite-13b-instruct-v2")

_IAM_TOKEN_URL = "https://iam.cloud.ibm.com/identity/token"


# ── IAM token fetch ────────────────────────────────────────────────────────────

def _get_iam_token(api_key: str) -> str:
    """Exchange an IBM Cloud API key for a short-lived IAM bearer token."""
    data = urllib.parse.urlencode({
        "grant_type": "urn:ibm:params:oauth:grant-type:apikey",
        "apikey": api_key,
    }).encode()
    req = urllib.request.Request(
        _IAM_TOKEN_URL,
        data=data,
        headers={"Content-Type": "application/x-www-form-urlencoded"},
        method="POST",
    )
    with urllib.request.urlopen(req, timeout=15) as resp:
        return json.loads(resp.read())["access_token"]


# ── Granite prompt builder ─────────────────────────────────────────────────────

def _build_prompt(
    start_date: str,
    end_date: str,
    total_shifts: int,
    assigned_shifts: int,
    unassigned_shifts: int,
    coverage_pct: float,
    high_conflicts: list[str],
    recommendations: list[str],
) -> str:
    conflict_text = (
        "\n".join(f"  - {c}" for c in high_conflicts)
        if high_conflicts
        else "  None detected."
    )
    rec_text = "\n".join(f"  - {r}" for r in recommendations[:4])

    return f"""<|system|>
You are a helpful workforce scheduling assistant for an engineering team.
Write a concise, professional manager briefing based on the shift data below.
The briefing must be 3–4 sentences, plain English, no bullet points, no headers.
<|user|>
Schedule period: {start_date} to {end_date}
Total shifts: {total_shifts} | Assigned: {assigned_shifts} | Unassigned: {unassigned_shifts}
Coverage: {coverage_pct:.1f}%
High-severity conflicts:
{conflict_text}
Key recommendations:
{rec_text}
<|assistant|>
"""


# ── Main public function ───────────────────────────────────────────────────────

def generate_schedule_briefing(
    start_date: str,
    end_date: str,
    total_shifts: int,
    assigned_shifts: int,
    unassigned_shifts: int,
    coverage_pct: float,
    high_conflicts: list[str],
    recommendations: list[str],
) -> dict:
    """
    Call watsonx.ai Granite to generate a natural-language schedule briefing.

    Returns:
        {
            "model": "ibm/granite-13b-instruct-v2",
            "narrative": "<generated text>",
            "watsonx_enabled": True | False,
            "error": None | "<error message>"
        }
    """
    if not WATSONX_API_KEY or not WATSONX_PROJECT_ID:
        return {
            "model": WATSONX_MODEL_ID,
            "narrative": (
                f"watsonx.ai narrative is not configured. "
                f"Set WATSONX_API_KEY and WATSONX_PROJECT_ID in shift_backend/.env to enable "
                f"Granite-powered schedule briefings. "
                f"Current coverage: {coverage_pct:.1f}% ({assigned_shifts}/{total_shifts} shifts assigned)."
            ),
            "watsonx_enabled": False,
            "error": "WATSONX_API_KEY or WATSONX_PROJECT_ID not set",
        }

    try:
        token = _get_iam_token(WATSONX_API_KEY)
    except Exception as exc:
        return {
            "model": WATSONX_MODEL_ID,
            "narrative": f"Could not authenticate with IBM Cloud IAM: {exc}",
            "watsonx_enabled": False,
            "error": str(exc),
        }

    prompt = _build_prompt(
        start_date, end_date,
        total_shifts, assigned_shifts, unassigned_shifts,
        coverage_pct, high_conflicts, recommendations,
    )

    payload = json.dumps({
        "model_id": WATSONX_MODEL_ID,
        "project_id": WATSONX_PROJECT_ID,
        "input": prompt,
        "parameters": {
            "decoding_method": "greedy",
            "max_new_tokens": 200,
            "min_new_tokens": 40,
            "stop_sequences": ["<|user|>", "<|system|>"],
            "repetition_penalty": 1.1,
        },
    }).encode()

    url = f"{WATSONX_URL}/ml/v1/text/generation?version=2023-05-29"
    req = urllib.request.Request(
        url,
        data=payload,
        headers={
            "Authorization": f"Bearer {token}",
            "Content-Type": "application/json",
            "Accept": "application/json",
        },
        method="POST",
    )

    try:
        with urllib.request.urlopen(req, timeout=30) as resp:
            body = json.loads(resp.read())
            generated = body["results"][0]["generated_text"].strip()
            return {
                "model": WATSONX_MODEL_ID,
                "narrative": generated,
                "watsonx_enabled": True,
                "error": None,
            }
    except urllib.error.HTTPError as exc:
        detail = exc.read().decode("utf-8", errors="replace")
        return {
            "model": WATSONX_MODEL_ID,
            "narrative": f"watsonx.ai returned HTTP {exc.code}: {detail[:200]}",
            "watsonx_enabled": False,
            "error": f"HTTP {exc.code}",
        }
    except Exception as exc:
        return {
            "model": WATSONX_MODEL_ID,
            "narrative": f"watsonx.ai call failed: {exc}",
            "watsonx_enabled": False,
            "error": str(exc),
        }

# Made with Bob
