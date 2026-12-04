import json
import logging

import pytest
from fastapi.testclient import TestClient

from app.checks import banned_words, unmatched_figures
from app.llm import LLMError
from app.main import app, get_llm

FACTS = {
    "month": "Nov 2026",
    "prev_month": "Oct 2026",
    "net_worth": "$16,600",
    "change_direction": "up",
    "change_amount": "$2,400",
    "change_pct": "16.9%",
    "movers": [
        {"name": "MariBank Savings", "direction": "up", "amount": "$1,200", "pct": "40.0%"},
        {"name": "OCBC credit card", "direction": "up", "amount": "$200", "liability": True},
    ],
    "goals": [
        {"name": "Emergency fund", "state": "ahead", "current": "$9,800", "target": "$15,000", "target_month": "Jun 2027",
         "needed_per_month": "$743", "pace_per_month": "$1,200"},
        {"name": "BTO downpayment", "state": "behind", "current": "$6,900", "target": "$40,000", "target_month": "Dec 2028",
         "needed_per_month": "$1,324", "pace_per_month": "$450"},
    ],
    "funding": {"state": "short", "needed_per_month": "$2,067", "pace_per_month": "$1,650", "gap_per_month": "$417"},
    "suggestion": {"kind": "short", "amount": "$2,067", "amount2": "$417"},
    "standard": {
        "headline": "Your net worth in Nov 2026 is $16,600, up $2,400 (16.9%) since Oct 2026.",
        "biggest_mover": "Biggest mover: MariBank Savings is up $1,200 (40.0%).",
        "goals": ["Emergency fund: ahead. $9,800 of $15,000, needing $743 a month against your pace of $1,200."],
        "suggestion": "Together your goals need $2,067 a month and your pace is $1,650. Closing the $417 a month gap would put them all on track.",
    },
}

GOOD = {
    "headline": "Your net worth in Nov 2026 is $16,600, up $2,400 (16.9%) since Oct 2026, mostly from MariBank Savings rising $1,200.",
    "goals": "Your emergency fund is ahead of schedule, while the BTO downpayment is behind.",
    "suggestion": "Together your goals need $2,067 a month and you are adding $1,650, so closing the $417 gap would put them all on track.",
}


class FakeLLM:
    def __init__(self, *answers):
        self.answers = list(answers)
        self.calls: list[list[dict]] = []

    async def complete(self, messages):
        self.calls.append(messages)
        a = self.answers.pop(0)
        if isinstance(a, Exception):
            raise a
        return a if isinstance(a, str) else json.dumps(a)


@pytest.fixture
def client():
    yield TestClient(app)
    app.dependency_overrides.clear()


def use(llm):
    app.dependency_overrides[get_llm] = lambda: llm
    return llm


def test_returns_the_ai_text_when_every_figure_is_copied(client):
    use(FakeLLM(GOOD))
    r = client.post("/recap", json=FACTS)
    assert r.status_code == 200
    assert r.json() == GOOD


def test_facts_are_sent_to_the_ai_as_given(client):
    llm = use(FakeLLM(GOOD))
    client.post("/recap", json=FACTS)
    system, user = llm.calls[0][0], llm.calls[0][1]
    assert "Never calculate" in system["content"]
    assert "$16,600" in user["content"] and "MariBank Savings" in user["content"]
    assert "STANDARD" in system["content"] and "Closing the $417 a month gap" in user["content"]
    assert "Never tell the user to track expenses" in system["content"]


def test_a_made_up_figure_gets_one_retry_with_feedback(client):
    bad = {**GOOD, "headline": "Your net worth is $16,600, up $2,500."}
    llm = use(FakeLLM(bad, GOOD))
    r = client.post("/recap", json=FACTS)
    assert r.status_code == 200 and r.json() == GOOD
    assert len(llm.calls) == 2
    assert "$2500" in llm.calls[1][-1]["content"]  # told which figure was wrong


def test_two_bad_answers_give_502_so_the_app_uses_its_template(client):
    bad = {**GOOD, "suggestion": "You could save $999 a month."}
    use(FakeLLM(bad, bad))
    r = client.post("/recap", json=FACTS)
    assert r.status_code == 502
    assert "999" not in r.text


def test_rounded_or_shorthand_figures_are_rejected(client):
    use(FakeLLM({**GOOD, "headline": "Net worth is about $16.6k."}, {**GOOD, "headline": "Net worth is about $16.6k."}))
    assert client.post("/recap", json=FACTS).status_code == 502


def test_investment_talk_is_rejected(client):
    advice = {**GOOD, "suggestion": "Consider buying more ETFs to close the $417 gap."}
    use(FakeLLM(advice, advice))
    assert client.post("/recap", json=FACTS).status_code == 502


def test_not_json_or_wrong_shape_is_rejected(client):
    use(FakeLLM("Sure! Here is your recap", {"headline": "x"}))
    assert client.post("/recap", json=FACTS).status_code == 502


def test_provider_failure_gives_502(client):
    use(FakeLLM(LLMError("timeout")))
    assert client.post("/recap", json=FACTS).status_code == 502


def test_invalid_or_oversized_requests_are_refused(client):
    use(FakeLLM(GOOD))
    assert client.post("/recap", json={"month": "Nov 2026"}).status_code == 422
    assert client.post("/recap", json={**FACTS, "movers": FACTS["movers"] * 4}).status_code == 422
    big = {**FACTS, "month": "x" * 30000}
    assert client.post("/recap", json=big).status_code in (413, 422)


def test_it_never_logs_what_the_user_sent(client, caplog):
    caplog.set_level(logging.DEBUG)
    marker = "ZZ-PRIVATE-MARKER"
    use(FakeLLM(GOOD, GOOD))
    client.post("/recap", json={**FACTS, "movers": [{"name": marker, "direction": "up", "amount": "$1"}]})
    # and when it fails
    use(FakeLLM(LLMError(marker)))
    client.post("/recap", json={**FACTS, "movers": [{"name": marker, "direction": "up", "amount": "$1"}]})
    assert marker not in caplog.text


def test_health(client):
    assert client.get("/health").json() == {"ok": True}


def test_figure_checker_directly():
    src = json.dumps(FACTS)
    assert unmatched_figures("Up $2,400 (16.9%) to $16,600", src) == []
    assert unmatched_figures("Up $2,401", src) == ["$2401"]
    assert unmatched_figures("Up 17.9%", src) == ["17.9%"]
    assert banned_words("Maybe buy stocks or sell crypto") == ["buy", "crypto", "sell", "stocks"]
    assert banned_words("Your share of this account") == []
    assert banned_words("Your savings grew") == []


def test_a_reasoning_model_gets_room_to_think_and_answer():
    from app.llm import GroqLLM

    oss = GroqLLM(api_key="x", model="openai/gpt-oss-120b")._body([])
    assert oss["max_tokens"] >= 1500 and oss["reasoning_effort"] == "low"
    other = GroqLLM(api_key="x", model="llama-3.3-70b-versatile")._body([])
    assert "reasoning_effort" not in other  # other models reject it


def test_a_provider_error_keeps_only_the_status_code():
    import httpx
    from app.llm import GroqLLM

    class Boom(GroqLLM):
        async def complete(self, messages):  # exercise the real error handling path
            return await super().complete(messages)

    def handler(request):
        return httpx.Response(429, json={"error": {"message": "secret-figures-$12,345"}})

    import asyncio
    from unittest.mock import patch

    real = httpx.AsyncClient
    with patch("app.llm.httpx.AsyncClient", lambda **kw: real(transport=httpx.MockTransport(handler), **kw)):
        with pytest.raises(LLMError) as e:
            asyncio.run(Boom(api_key="x").complete([]))
    assert str(e.value) == "HTTP 429"
    assert "12,345" not in str(e.value)
