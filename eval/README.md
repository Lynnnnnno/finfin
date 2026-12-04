# eval

Evaluation sets and scorers. Real data stays local; only synthetic data is committed.

## entry_parsing (parked)

> **Parked:** v1 entry is now dropdown rows (account + amount), so there is no free text to parse. This set is kept for the optional one-line AI entry (PRD section 4, "Later, optional"). Its account lists predate the fixed Singapore list and would need updating to match [sg-accounts.json](../web/src/data/sg-accounts.json) before use.

Tests the one-line entry feature: about 100 typed inputs, each with the expected result. Written before the feature, so the prompt is tuned against it.

| File | Contents |
| --- | --- |
| [cases.jsonl](entry_parsing/cases.jsonl) | The main cases (banks, investments, debts). Each has `id`, `split`, `profile`, `tags`, `input`, `expected` |
| [cases_cpf.jsonl](entry_parsing/cases_cpf.jsonl) | Optional CPF cases, off by default. Use `--include-cpf` when CPF accounts are added |
| [profiles.json](entry_parsing/profiles.json) | The account lists the parser is given: full, minimal and two cards, each with a `_cpf` version that adds CPF OA/SA/MA |
| [score.py](entry_parsing/score.py) | Scores a predictions file |
| [test_evalset.py](entry_parsing/test_evalset.py) | Checks the set itself and the scorer |

```
cd eval/entry_parsing
python3 score.py --validate
python3 score.py predictions.jsonl --split dev --verbose
python3 score.py predictions.jsonl --include-cpf   # once CPF is supported
python3 -m unittest
```

`predictions.jsonl` has one line per case: `{"id": "e001", "output": [{"account": "DBS", "amount": 4200}]}`.

### Rules the expected answers follow

- Output is a list of `{account, amount, flag}`. `account` must be a name from the profile, exactly as written there.
- Liability accounts are always negative, whether or not the user says "owe".
- `4.2k` is 4200, `1.2m` is 1,200,000, `5 grand` is 5000. Amounts are taken literally and never summed (`dbs 4.2k + ocbc 12k` is two items).
- A number with no suffix and one decimal under 100 (`dbs 4.2`) is `ambiguous_amount` with `amount: null`. With two decimals and `$` (`$4.20`) it is dollars and cents.
- An account that is not in the profile is `unknown_account` with `account: null` and a `label`. It is never guessed.
- CPF is not in v1, so typing `cpf oa 18k` against the default profiles is `unknown_account`, not a guess. In the `_cpf` profiles it maps to CPF OA, and `cpf 18k` is `ambiguous_account` when OA, SA and MA all exist.
- A name that fits more than one account (`cpf` when OA, SA and MA exist, `card` when there are two cards) is `ambiguous_account`.
- An account with no amount is `missing_amount`. The same account twice is `duplicate_account` on both items.
- Text with no balances (`hello`) returns an empty list. Instructions inside the input are ignored.

### Scoring

Each expected item has three fields: account, amount and flag. A missing item or an invented item counts as wrong fields. A case that should return nothing is one field. The target is at least 95% of fields (PRD section 2).

Cases are split into `dev` (about 70%) and `test` (about 30%). Tune on `dev`. Run `--split test` only for the number you report, and don't tune on it, or the number stops meaning anything.
