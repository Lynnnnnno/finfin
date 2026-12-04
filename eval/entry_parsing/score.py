#!/usr/bin/env python3
"""Score a parser's predictions against the evaluation set.

  python3 score.py --validate
  python3 score.py predictions.jsonl [--split dev|test|all] [--include-cpf] [--verbose]

predictions.jsonl has one line per case: {"id": "e001", "output": [{"account": ..., "amount": ..., "flag": ...}]}
Tune the prompt on --split dev. Run --split test only to report the final number.
"""
import argparse
import json
import sys

import evalset


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument("predictions", nargs="?")
    ap.add_argument("--split", choices=["dev", "test", "all"], default="dev")
    ap.add_argument("--validate", action="store_true")
    ap.add_argument("--include-cpf", action="store_true", help="also score the optional CPF cases")
    ap.add_argument("--verbose", action="store_true")
    a = ap.parse_args()

    cases, profiles = evalset.load_cases(a.include_cpf), evalset.load_profiles()
    problems = evalset.validate(cases, profiles)
    if a.validate or problems:
        for p in problems:
            print("INVALID:", p)
        if not problems:
            print(f"OK: {len(cases)} cases, {sum(c['split']=='test' for c in cases)} held out for test")
        return 1 if problems else 0
    if not a.predictions:
        ap.error("predictions file required")

    preds = {}
    for line in open(a.predictions):
        if line.strip():
            r = json.loads(line)
            preds[r["id"]] = r["output"]
    if a.split != "all":
        cases = [c for c in cases if c["split"] == a.split]
    r = evalset.score(cases, preds)
    status = "MEETS" if r["accuracy"] >= evalset.TARGET else "BELOW"
    print(f"split={a.split}  cases={r['cases']}  exact={r['exact']}/{r['cases']}")
    print(f"field accuracy: {r['accuracy']:.1%} ({r['fields_correct']}/{r['fields_total']})  "
          f"{status} the {evalset.TARGET:.0%} target")
    for t, v in r["by_tag"].items():
        print(f"  {t:<18}{v:.1%}")
    if a.verbose:
        for f in r["failures"]:
            print(f"\n{f['id']}: {f['input']!r}\n  expected {json.dumps(f['expected'])}\n  got      {json.dumps(f['got'])}")
    return 0


if __name__ == "__main__":
    sys.exit(main())
