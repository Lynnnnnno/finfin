import unittest

import evalset


class EvalSetTests(unittest.TestCase):
    def setUp(self):
        self.cases = evalset.load_cases()
        self.profiles = evalset.load_profiles()

    def test_valid(self):
        self.assertEqual(evalset.validate(self.cases, self.profiles), [])
        all_cases = evalset.load_cases(include_cpf=True)
        self.assertEqual(evalset.validate(all_cases, self.profiles), [])

    def test_main_set_has_no_cpf_accounts(self):
        for c in self.cases:
            names = {a["name"] for a in self.profiles[c["profile"]]}
            self.assertFalse({n for n in names if n.startswith("CPF")}, c["id"])
            for item in c["expected"]:
                self.assertFalse((item.get("account") or "").startswith("CPF"), c["id"])

    def test_cpf_set_is_separate_and_nonempty(self):
        both = evalset.load_cases(include_cpf=True)
        self.assertGreater(len(both), len(self.cases))

    def test_size_and_split(self):
        self.assertGreaterEqual(len(self.cases), 100)
        test = [c for c in self.cases if c["split"] == "test"]
        self.assertGreaterEqual(len(test), 25)

    def test_covers_required_categories(self):
        tags = {t for c in self.cases for t in c["tags"]}
        for t in ("shorthand", "typo", "nickname", "debt", "unknown", "ambiguous_amount", "ambiguous_account"):
            self.assertIn(t, tags)

    def test_gold_scores_100(self):
        preds = {c["id"]: c["expected"] for c in self.cases}
        self.assertEqual(evalset.score(self.cases, preds)["accuracy"], 1.0)

    def test_empty_predictions_score_low(self):
        r = evalset.score(self.cases, {})
        self.assertLess(r["accuracy"], 0.1)

    def test_wrong_amount_and_invented_item(self):
        exp = [{"account": "DBS", "amount": 4200}]
        self.assertEqual(evalset.score_case(exp, [{"account": "DBS", "amount": 4200}]), (3, 3))
        self.assertEqual(evalset.score_case(exp, [{"account": "DBS", "amount": 42}]), (2, 3))
        self.assertEqual(evalset.score_case(exp, [{"account": "DBS", "amount": 4200}, {"account": "UOB", "amount": 1}]), (3, 6))
        self.assertEqual(evalset.score_case([], [{"account": "DBS", "amount": 1}]), (0, 4))
        self.assertEqual(evalset.score_case([], []), (1, 1))

    def test_unknown_account_matches_by_label(self):
        exp = [{"account": None, "label": "Wise", "amount": 1200, "flag": "unknown_account"}]
        guess = [{"account": "DBS", "amount": 1200}]  # guessed an account: wrong
        self.assertEqual(evalset.score_case(exp, guess), (0, 6))
        ok = [{"account": None, "label": "wise", "amount": 1200, "flag": "unknown_account"}]
        self.assertEqual(evalset.score_case(exp, ok), (3, 3))


if __name__ == "__main__":
    unittest.main()
