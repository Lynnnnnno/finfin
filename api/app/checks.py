"""Checks on what the AI wrote: copied figures only, and no buy/sell talk."""
import re

MONEY_RE = re.compile(r"\$\s?\d[\d,]*(?:\.\d+)?")
PERCENT_RE = re.compile(r"\d+(?:\.\d+)?%")
# Guardrail: the recap describes the user's own numbers. It never tells anyone to trade.
BANNED_RE = re.compile(r"\b(buy|sell|short[- ]sell|purchase|invest in|stocks?|etfs?|crypto(?:currency)?|bitcoin)\b", re.I)


def figures_in(text: str) -> tuple[list[float], list[float]]:
    dollars = [float(t.replace("$", "").replace(",", "").replace(" ", "")) for t in MONEY_RE.findall(text)]
    percents = [float(t.rstrip("%")) for t in PERCENT_RE.findall(text)]
    return dollars, percents


def unmatched_figures(text: str, allowed_source: str) -> list[str]:
    """Figures in `text` that do not appear in `allowed_source` (the request, as text)."""
    ok_dollars, ok_percents = figures_in(allowed_source)
    d, p = figures_in(text)
    bad = [f"${x:g}" for x in d if not any(abs(x - y) < 0.5 for y in ok_dollars)]
    bad += [f"{x:g}%" for x in p if not any(abs(x - y) < 0.051 for y in ok_percents)]
    return bad


def banned_words(text: str) -> list[str]:
    return sorted({m.group(0).lower() for m in BANNED_RE.finditer(text)})
