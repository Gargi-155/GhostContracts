
import json
import os
import re
from pathlib import Path

from dotenv import load_dotenv
from openai import OpenAI
from openai import APIError, APITimeoutError, AuthenticationError, RateLimitError

load_dotenv(Path(__file__).resolve().parent / ".env")

AI_PROVIDER = os.getenv("AI_PROVIDER", "groq").strip().lower()

GROQ_API_KEY = os.getenv("GROQ_API_KEY", "").strip()
GROQ_MODEL = os.getenv("GROQ_MODEL", "openai/gpt-oss-20b").strip()

OLLAMA_MODEL = os.getenv("OLLAMA_MODEL", "qwen2.5:3b").strip()
OLLAMA_BASE_URL = os.getenv(
    "OLLAMA_BASE_URL",
    "http://localhost:11434"
).rstrip("/")

RISK_CATEGORIES = [
    "Automatic Renewal",
    "Payment Penalties",
    "Unilateral Changes",
    "Termination",
    "Indemnity",
    "Limitation of Liability",
    "Confidentiality",
    "Intellectual Property",
    "Dispute Resolution",
    "Data Protection",
    "Other",
]

CATEGORY_GUIDE = {
    "Automatic Renewal": (
        "Renewal terms, automatic renewals, notice periods, "
        "and renewal-related obligations."
    ),
    "Payment Penalties": (
        "Late fees, interest, penalties, payment deadlines, "
        "and financial consequences of delayed payment."
    ),
    "Unilateral Changes": (
        "Terms allowing one party to change pricing, scope, "
        "terms, or obligations without meaningful agreement "
        "from the other party."
    ),
    "Termination": (
        "Termination rights, notice requirements, exit "
        "restrictions, and post-termination obligations."
    ),
    "Indemnity": (
        "Obligations to compensate or defend another party "
        "against losses, claims, or liabilities."
    ),
    "Limitation of Liability": (
        "Caps, exclusions, or restrictions on liability, "
        "including exclusions for particular types of damages."
    ),
    "Confidentiality": (
        "Confidential information, permitted disclosures, "
        "protection duties, and confidentiality duration."
    ),
    "Intellectual Property": (
        "Ownership, licensing, assignment, and permitted use "
        "of intellectual property or work products."
    ),
    "Dispute Resolution": (
        "Governing law, jurisdiction, arbitration, mediation, "
        "and dispute-related procedures."
    ),
    "Data Protection": (
        "Personal data handling, security obligations, data "
        "sharing, retention, and privacy-related duties."
    ),
    "Other": (
        "A material contractual risk that does not fit "
        "the categories above."
    ),
}

SEVERITIES = {"High", "Medium", "Low"}

REQUIRED_FIELDS = {
    "category",
    "severity",
    "clause_reference",
    "clause_text",
    "evidence",
    "explanation",
}

RESPONSE_SCHEMA = {
    "type": "object",
    "properties": {
        "findings": {
            "type": "array",
            "items": {
                "type": "object",
                "properties": {
                    "category": {
                        "type": "string",
                        "enum": RISK_CATEGORIES,
                    },
                    "severity": {
                        "type": "string",
                        "enum": ["High", "Medium", "Low"],
                    },
                    "clause_reference": {"type": "string"},
                    "clause_text": {"type": "string"},
                    "evidence": {"type": "string"},
                    "explanation": {"type": "string"},
                },
                "required": [
                    "category",
                    "severity",
                    "clause_reference",
                    "clause_text",
                    "evidence",
                    "explanation",
                ],
                "additionalProperties": False,
            },
        }
    },
    "required": ["findings"],
    "additionalProperties": False,
}


def normalize_text(text: str) -> str:
    """Normalize whitespace and casing for text comparisons."""
    return re.sub(r"\s+", " ", text).strip().casefold()



def build_prompt():
    categories = ", ".join(RISK_CATEGORIES)

    return f"""
You are a careful contract risk analyst. Review the complete contract and identify
distinct, meaningful risks supported by its actual wording.

Allowed categories: {categories}
Allowed severities: High, Medium, Low

REVIEW INSTRUCTIONS

1. Read the entire contract before identifying findings.
2. Identify the parties and their roles from the contract. Use those roles
   consistently when explaining each risk.
3. Report only meaningful contractual risks. Do not invent obligations,
   protections, facts, or legal consequences that the text does not support.
4. Do not omit a distinct risk merely because another clause discusses a
   related topic. Avoid duplicate findings for the same underlying risk.

PARTY ATTRIBUTION

- Indemnity: The indemnifying party bears the indemnity obligation. The
  indemnified party receives the protection. If the Client must indemnify
  the Provider even for claims arising from the Provider's negligence or
  failure to perform, explain that this shifts potential exposure to the Client.
- Limitation of Liability: Identify whose liability is capped and who benefits
  from the cap. A cap on the Provider's liability protects the Provider and
  restricts the Client's potential recovery. Do not describe this as increased
  Provider exposure.
- Unilateral Changes: Identify which party can make changes and which party
  must accept or bear their effects.
- Termination: Distinguish mutual termination rights from one-sided rights.
  Identify any missing notice, cure opportunity, or imbalance only where the
  wording supports it.
- Payment Penalties: Identify the party required to pay and the party receiving
  payment. Explain the practical effect of interest, late fees, or suspension.
- Automatic Renewal: Identify the party required to give non-renewal notice
  and the consequences of missing the deadline.

SEVERITY

- High: Significant financial, legal, operational, or control-related exposure.
- Medium: Material disadvantage or obligation that may create meaningful risk.
- Low: Limited or manageable concern.
Choose severity based on the actual wording and its likely contractual effect.
Do not automatically assign severity based only on the category.

EVIDENCE AND EXPLANATIONS

- clause_text must be an exact, contiguous quotation copied from the contract.
- evidence must be an exact quotation contained within clause_text.
- Do not paraphrase, rewrite, or correct quoted contract wording.
- clause_reference should identify the section or clause when available.
  If no reference is available, use an empty string.
- explanation must briefly explain the risk and clearly identify which party
  bears it or benefits from the clause.
- Do not claim that a clause is unfair, unlawful, or unenforceable unless the
  contract text itself provides sufficient basis for that conclusion.

OUTPUT

Return only a valid JSON object with this structure:

{{
  "findings": [
    {{
      "category": "Indemnity",
      "severity": "High",
      "clause_reference": "Section 5",
      "clause_text": "Exact quotation from the contract",
      "evidence": "Exact substring of clause_text",
      "explanation": "Explain the risk and identify the affected party."
    }}
  ]
}}

Use only the specified fields and allowed category/severity values.
If no meaningful risks are supported by the contract, return:
{{"findings": []}}

Do not include Markdown, code fences, commentary, or any text outside the JSON object.
"""



def validate_findings(findings: list, contract_text: str) -> list:
    """
    Validate AI findings against the original contract.

    Checks structure, allowed values, quotation grounding,
    and duplicate evidence. Does not independently verify
    the legal correctness of the model's explanation.
    """

    validated = []
    seen = set()

    normalized_contract = normalize_text(contract_text)

    for finding in findings:
        if not isinstance(finding, dict):
            continue

        if not REQUIRED_FIELDS.issubset(finding):
            continue

        if not all(
            isinstance(finding[field], str)
            for field in REQUIRED_FIELDS
        ):
            continue

        finding = {
            field: finding[field].strip()
            for field in REQUIRED_FIELDS
        }

        if finding["category"] not in RISK_CATEGORIES:
            continue

        if finding["severity"] not in SEVERITIES:
            continue

        # A clause reference is optional; the other fields are required.
        if not all(
            finding[field]
            for field in REQUIRED_FIELDS - {"clause_reference"}
        ):
            continue

        normalized_clause = normalize_text(finding["clause_text"])
        normalized_evidence = normalize_text(finding["evidence"])

        if not normalized_clause or not normalized_evidence:
            continue

        if normalized_clause not in normalized_contract:
            continue

        if normalized_evidence not in normalized_clause:
            continue

        if normalized_evidence not in normalized_contract:
            continue

        dedup_key = (
            finding["category"].casefold(),
            normalized_evidence,
        )

        if dedup_key in seen:
            continue

        seen.add(dedup_key)
        validated.append(finding)

    return validated


def analyze_with_groq(contract_text: str) -> dict:
    """Analyze contract text using Groq's OpenAI-compatible API."""

    if not GROQ_API_KEY:
        raise RuntimeError(
            "GROQ_API_KEY is missing. Check backend/.env."
        )

    client = OpenAI(
        api_key=GROQ_API_KEY,
        base_url="https://api.groq.com/openai/v1",
        timeout=300.0,
        max_retries=1,
    )

    try:
        response = client.chat.completions.create(
            model=GROQ_MODEL,
            messages=[
                {
                    "role": "system",
                    "content": build_prompt(),
                },
                {
                    "role": "user",
                    "content": (
                        "Analyze the complete contract below. "
                        "Return all distinct, text-supported findings.\n\n"
                        "<contract>\n"
                        + contract_text
                        + "\n</contract>"
                    ),
                },
            ],
            response_format={
                "type": "json_object",
            },
            temperature=0,
            max_completion_tokens=int(
                os.getenv("GROQ_MAX_COMPLETION_TOKENS", "10000")
            ),
        )

    except AuthenticationError as exc:
        raise RuntimeError(
            "Groq authentication failed. Check GROQ_API_KEY."
        ) from exc

    except RateLimitError as exc:
        raise RuntimeError(
            "Groq rate limit reached. Wait before retrying."
        ) from exc

    except APITimeoutError as exc:
        raise RuntimeError(
            "Groq request timed out."
        ) from exc

    except APIError as exc:
        raise RuntimeError(
            f"Groq API request failed: {exc}"
        ) from exc

    if not response.choices:
        raise ValueError("Groq returned no response choices.")

    choice = response.choices[0]
    message = choice.message
    output_text = message.content

    if choice.finish_reason == "length":
        raise RuntimeError(
            "Groq stopped because the completion-token limit was reached. "
            "Increase GROQ_MAX_COMPLETION_TOKENS in backend/.env "
            "and restart the backend."
        )

    if not isinstance(output_text, str) or not output_text.strip():
        raise ValueError("Groq returned empty response content.")

    if message.refusal:
        raise ValueError(
            f"Groq refused the request: {message.refusal}"
        )

    try:
        result = json.loads(output_text)
    except json.JSONDecodeError as exc:
        raise ValueError(
            "Groq returned invalid JSON."
        ) from exc

    if not isinstance(result, dict):
        raise ValueError("The AI response must be a JSON object.")

    findings = result.get("findings")

    if not isinstance(findings, list):
        raise ValueError(
            "The AI response does not contain a valid findings list."
        )

    validated_findings = validate_findings(
        findings,
        contract_text,
    )

    return {
        "model": GROQ_MODEL,
        "findings": validated_findings,
        "total_findings": len(validated_findings),
    }


def analyze_with_ollama(contract_text: str) -> dict:
    """Analyze contract text using the local Ollama model."""

    if not contract_text or not contract_text.strip():
        raise ValueError("Contract text cannot be empty.")

    import urllib.error
    import urllib.request

    payload = {
        "model": OLLAMA_MODEL,
        "messages": [
            {
                "role": "system",
                "content": build_prompt(),
            },
            {
                "role": "user",
                "content": (
                    "Analyze the complete contract below. "
                    "Return all distinct, text-supported findings.\n\n"
                    "<contract>\n"
                    + contract_text
                    + "\n</contract>"
                ),
            },
        ],
        "format": RESPONSE_SCHEMA,
        "stream": False,
        "options": {
            "temperature": 0,
            "num_predict": 1200,
            "repeat_penalty": 1.1,
        },
    }

    request = urllib.request.Request(
        f"{OLLAMA_BASE_URL}/api/chat",
        data=json.dumps(payload).encode("utf-8"),
        headers={"Content-Type": "application/json"},
        method="POST",
    )

    try:
        with urllib.request.urlopen(request, timeout=300) as response:
            response_data = json.loads(
                response.read().decode("utf-8")
            )

    except urllib.error.HTTPError as exc:
        raise RuntimeError(
            f"Ollama returned HTTP error {exc.code}."
        ) from exc

    except urllib.error.URLError as exc:
        raise RuntimeError(
            "Could not connect to Ollama. Make sure it is running."
        ) from exc

    except (TimeoutError, OSError) as exc:
        raise RuntimeError(
            "Ollama request failed or timed out."
        ) from exc

    message = response_data.get("message", {})
    output_text = message.get("content")

    if not isinstance(output_text, str) or not output_text.strip():
        raise ValueError("Ollama returned no usable message content.")

    try:
        result = json.loads(output_text)
    except json.JSONDecodeError as exc:
        raise ValueError(
            "Ollama returned invalid JSON."
        ) from exc

    if not isinstance(result, dict):
        raise ValueError("The AI response must be a JSON object.")

    findings = result.get("findings")

    if not isinstance(findings, list):
        raise ValueError(
            "The AI response does not contain a valid findings list."
        )

    validated_findings = validate_findings(
        findings,
        contract_text,
    )

    return {
        "model": OLLAMA_MODEL,
        "findings": validated_findings,
        "total_findings": len(validated_findings),
    }


def analyze_with_ai(contract_text: str) -> dict:
    """
    Select the configured AI provider and analyze a contract.

    AI_PROVIDER=groq uses hosted Groq inference.
    AI_PROVIDER=ollama uses the local Ollama model.
    """

    if not contract_text or not contract_text.strip():
        raise ValueError("Contract text cannot be empty.")

    if AI_PROVIDER == "groq":
        return analyze_with_groq(contract_text)

    if AI_PROVIDER == "ollama":
        return analyze_with_ollama(contract_text)

    raise ValueError(
        f"Unsupported AI_PROVIDER '{AI_PROVIDER}'. "
        "Use 'groq' or 'ollama'."
    )
