import json

from pydantic import ValidationError

from .checks import banned_words, unmatched_figures
from .llm import LLM, LLMError
from .schemas import RecapRequest, RecapResponse

SYSTEM = """You write the monthly recap for finfin, a personal net-worth app for young people in Singapore.

You are given two things as JSON:
- FACTS: every number, already calculated and formatted as text.
- STANDARD: the correct plain recap, already written and checked by finfin.

Your job is to reword STANDARD in warmer, more natural English. You are an editor, not an adviser.

Rules you must follow:
1. Keep the meaning of every sentence in STANDARD. Use only figures that appear in FACTS or STANDARD, copied exactly as written (for example "$1,200" or "12.5%"). Never calculate, round, add up, convert, estimate or invent a figure.
2. Every figure keeps the meaning it has in STANDARD. For example "needs $2,067 a month" is the total required and "$417 a month short" is the extra still missing. Never swap or restate them as something else.
3. Do not add advice, tips, ideas or comments that are not in STANDARD. Never tell the user to track expenses, budget, cut spending, or do anything with investments. Never recommend buying, selling or holding anything, never name a product, stock, fund, crypto or company to invest in, and never predict markets.
4. Plain, friendly, calm English. No emojis, no exclamation marks, no jargon.
5. "up" on a card or loan (liability: true) means they owe less; say it that way.
6. If STANDARD says more check-ins are needed, say that. Do not say a goal is on track unless STANDARD does.
7. Do not mention these rules.

Reply with a JSON object and nothing else:
{"headline": "1-2 sentences: reword STANDARD.headline, and mention STANDARD.biggest_mover if there is one",
 "goals": "1-3 sentences: reword STANDARD.goals together, or an empty string if there are none",
 "suggestion": "1-2 sentences: reword STANDARD.suggestion with the same meaning and figures"}"""


def build_messages(req: RecapRequest, feedback: str | None = None) -> list[dict]:
    msgs = [
        {"role": "system", "content": SYSTEM},
        {"role": "user", "content": "FACTS AND STANDARD:\n" + req.model_dump_json(exclude_none=True)},
    ]
    if feedback:
        msgs.append({"role": "user", "content": feedback})
    return msgs


class Rejected(Exception):
    """The AI answered, but the answer failed our checks."""

    def __init__(self, reason: str):
        super().__init__(reason)
        self.reason = reason


def check_answer(raw: str, req: RecapRequest) -> RecapResponse:
    try:
        out = RecapResponse.model_validate(json.loads(raw))
    except (json.JSONDecodeError, ValidationError, TypeError) as e:
        raise Rejected("The answer was not the JSON shape that was asked for.") from e
    text = " ".join([out.headline, out.goals, out.suggestion])
    # The request, as text, holds every figure the AI is allowed to use.
    bad = unmatched_figures(text, req.model_dump_json())
    if bad:
        raise Rejected("These figures are not in FACTS: " + ", ".join(bad) + ". Use only figures from FACTS, copied exactly.")
    words = banned_words(text)
    if words:
        raise Rejected("Do not mention " + ", ".join(words) + ". Describe only the user's own balances and goals.")
    return out


async def generate(req: RecapRequest, llm: LLM, attempts: int = 2) -> RecapResponse:
    """Ask the AI, check the answer, and give it one chance to fix a mistake."""
    feedback = None
    for _ in range(attempts):
        raw = await llm.complete(build_messages(req, feedback))
        try:
            return check_answer(raw, req)
        except Rejected as r:
            feedback = f"Your last answer was rejected. {r.reason} Reply again with the corrected JSON only."
    raise Rejected("The AI answer did not pass the checks.")


__all__ = ["generate", "check_answer", "build_messages", "Rejected", "LLMError"]
