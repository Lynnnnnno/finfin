"""Load, validate and score the one-line entry evaluation set (stdlib only)."""
import json
import re
from pathlib import Path

HERE = Path(__file__).parent
FLAGS = {None, "unknown_account", "ambiguous_amount", "ambiguous_account",
         "missing_amount", "duplicate_account"}
TARGET = 0.95  # PRD section 2: >= 95% of fields


def load_profiles(path=HERE / "profiles.json"):
    return json.loads(Path(path).read_text())


def load_cases(include_cpf=False):
    """The main set. CPF cases (cases_cpf.jsonl) are optional and off by default."""
    files = ["cases.jsonl"] + (["cases_cpf.jsonl"] if include_cpf else [])
    return [json.loads(line) for f in files
            for line in (HERE / f).read_text().splitlines() if line.strip()]


def validate(cases, profiles):
    """Return a list of problems with the evaluation set (empty means valid)."""
    problems, seen = [], set()
    for c in cases:
        cid = c.get("id", "?")
        if cid in seen:
            problems.append(f"{cid}: duplicate id")
        seen.add(cid)
        if c.get("split") not in ("dev", "test"):
            problems.append(f"{cid}: split must be dev or test")
        if c.get("profile") not in profiles:
            problems.append(f"{cid}: unknown profile {c.get('profile')!r}")
            continue
        accounts = {a["name"]: a for a in profiles[c["profile"]]}
        for item in c["expected"]:
            flag = item.get("flag")
            if flag not in FLAGS:
                problems.append(f"{cid}: bad flag {flag!r}")
            name = item.get("account")
            if name is None:
                if not item.get("label"):
                    problems.append(f"{cid}: item without account needs a label")
                if flag not in ("unknown_account", "ambiguous_account"):
                    problems.append(f"{cid}: item without account needs an unknown/ambiguous account flag")
            elif name not in accounts:
                problems.append(f"{cid}: {name!r} is not in profile {c['profile']!r}")
            elif accounts[name]["type"] == "liability" and (item.get("amount") or 0) > 0:
                problems.append(f"{cid}: liability {name!r} must be negative")
            if flag in ("ambiguous_amount", "missing_amount") and item.get("amount") is not None:
                problems.append(f"{cid}: {flag} item must have amount null")
            if flag not in ("ambiguous_amount", "missing_amount") and item.get("amount") is None:
                problems.append(f"{cid}: amount is null but flag is {flag!r}")
    return problems


def _norm(s):
    return re.sub(r"[^a-z0-9]", "", (s or "").lower())


def _key(item):
    return item["account"].lower() if item.get("account") else "label:" + _norm(item.get("label"))


def _norm_item(item):
    return {"account": item.get("account"), "label": item.get("label"),
            "amount": item.get("amount"), "flag": item.get("flag")}


def _same_amount(a, b):
    if a is None or b is None:
        return a is None and b is None
    return abs(float(a) - float(b)) < 0.005


def score_case(expected, predicted):
    """Return (correct_fields, total_fields) for one case.

    Each expected item has 3 fields (account, amount, flag). Missing expected
    items and invented predicted items count as wrong. A case that should
    return nothing is a single field, correct only if nothing is returned.
    """
    expected = [_norm_item(i) for i in expected]
    predicted = [_norm_item(i) for i in (predicted or [])]
    if not expected:
        return (1, 1) if not predicted else (0, 1 + 3 * len(predicted))

    unused = list(range(len(predicted)))
    pairs, left = [], []
    for e in expected:
        hit = next((i for i in unused if _key(predicted[i]) == _key(e)), None)
        if hit is None:
            left.append(e)
        else:
            unused.remove(hit)
            pairs.append((e, predicted[hit]))
    for e in left:  # unmatched unflagged-account items pair up by order
        hit = next((i for i in unused if not predicted[i]["account"]), None) if not e["account"] else None
        if hit is None:
            pairs.append((e, None))
        else:
            unused.remove(hit)
            pairs.append((e, predicted[hit]))

    correct = total = 0
    for e, p in pairs:
        total += 3
        if p is None:
            continue
        correct += (e["account"] or None) == (p["account"] or None)
        correct += _same_amount(e["amount"], p["amount"])
        correct += (e["flag"] or None) == (p["flag"] or None)
    total += 3 * len(unused)  # invented items
    return correct, total


def score(cases, predictions):
    """predictions: {case id: list of items}. Returns a results dict."""
    overall = [0, 0]
    by_tag, failures, exact = {}, [], 0
    for c in cases:
        pred = predictions.get(c["id"])
        ok, n = score_case(c["expected"], pred)
        overall[0] += ok
        overall[1] += n
        for t in c["tags"]:
            by_tag.setdefault(t, [0, 0])
            by_tag[t][0] += ok
            by_tag[t][1] += n
        if ok == n:
            exact += 1
        else:
            failures.append({"id": c["id"], "input": c["input"], "expected": c["expected"], "got": pred})
    return {"cases": len(cases), "exact": exact, "fields_correct": overall[0],
            "fields_total": overall[1], "accuracy": overall[0] / overall[1] if overall[1] else 0.0,
            "by_tag": {t: v[0] / v[1] for t, v in sorted(by_tag.items())}, "failures": failures}
