import { useState } from "react";
import { buildAccount } from "../lib/accounts";
import { categories, getCategory, isOther } from "../lib/catalogue";
import { db } from "../lib/db";
import { parseAmount, sanitizeAmount } from "../lib/money";
import { Button, Input, Label, Select } from "./ui";

export default function AddAccountDialog({
  onClose,
  onAdded,
  showAmount = true,
}: {
  onClose: () => void;
  /** amount is what was typed in the balance box ("" if left empty) */
  onAdded: (accountId: number, amount: string) => void;
  showAmount?: boolean;
}) {
  const [categoryId, setCategoryId] = useState(categories[0].id);
  const category = getCategory(categoryId);
  const [institutionId, setInstitutionId] = useState<string>("");
  const [typeId, setTypeId] = useState<string>(category.accountTypes[0].id);
  const [customName, setCustomName] = useState("");
  const [nickname, setNickname] = useState("");
  const [amount, setAmount] = useState("");
  const [error, setError] = useState("");

  const hasInstitutions = category.institutions.length > 0;
  const inst = category.institutions.find((i) => i.id === institutionId);
  const needsName = !hasInstitutions || isOther(inst);
  const type = category.accountTypes.find((t) => t.id === typeId);

  function pickCategory(id: string) {
    const c = getCategory(id);
    setCategoryId(id);
    setInstitutionId("");
    setTypeId(c.accountTypes[0].id);
    setCustomName("");
    setError("");
  }

  async function save() {
    try {
      if (amount.trim() !== "" && parseAmount(amount) === null) {
        throw new Error("Enter the balance as a number (e.g. 1200 or 1200.50).");
      }
      const account = buildAccount({
        categoryId,
        institutionId: institutionId || null,
        accountTypeId: typeId,
        customName,
        nickname,
      });
      const id = await db.accounts.add(account);
      onAdded(id, amount.trim());
    } catch (e) {
      setError(e instanceof Error ? e.message : "Something went wrong");
    }
  }

  return (
    <div className="fixed inset-0 z-20 flex items-end justify-center bg-slate-900/40 p-4 sm:items-center" onClick={onClose}>
      <form
        role="dialog"
        aria-label="Add account"
        className="w-full max-w-md rounded-2xl bg-white p-5 text-left shadow-xl"
        onClick={(e) => e.stopPropagation()}
        onSubmit={(e) => {
          e.preventDefault();
          save();
        }}
      >
        <h2 className="text-base font-semibold">{showAmount ? "Add an account and its balance" : "Add an account"}</h2>
        <div className="mt-4 space-y-3">
          <div>
            <Label htmlFor="cat">What kind of account?</Label>
            <Select id="cat" value={categoryId} onChange={(e) => pickCategory(e.target.value)}>
              {categories.map((c) => (
                <option key={c.id} value={c.id}>
                  {c.label}
                </option>
              ))}
            </Select>
          </div>

          {hasInstitutions && (
            <div>
              <Label htmlFor="inst">Which one?</Label>
              <Select id="inst" value={institutionId} onChange={(e) => setInstitutionId(e.target.value)}>
                <option value="">Choose…</option>
                {category.institutions.map((i) => (
                  <option key={i.id} value={i.id}>
                    {i.name}
                  </option>
                ))}
              </Select>
            </div>
          )}

          {category.accountTypes.length > 1 && (
            <div>
              <Label htmlFor="type">Account type</Label>
              <Select id="type" value={typeId} onChange={(e) => setTypeId(e.target.value)}>
                {category.accountTypes.map((t) => (
                  <option key={t.id} value={t.id}>
                    {t.name}
                  </option>
                ))}
              </Select>
            </div>
          )}

          {needsName && (
            <div>
              <Label htmlFor="custom">Name</Label>
              <Input id="custom" value={customName} onChange={(e) => setCustomName(e.target.value)} placeholder="e.g. Aspire, Gold" />
            </div>
          )}

          {showAmount && (
            <div>
              <Label htmlFor="amount">{type?.kind === "liability" ? "Amount owed" : "Balance"}</Label>
              <Input
                id="amount"
                inputMode="decimal"
                value={amount}
                onChange={(e) => setAmount(sanitizeAmount(e.target.value))}
                placeholder="e.g. 1200"
              />
            </div>
          )}

          <div>
            <Label htmlFor="nick">Nickname (optional)</Label>
            <Input id="nick" value={nickname} onChange={(e) => setNickname(e.target.value)} placeholder="e.g. Emergency fund" />
          </div>

          {type && (
            <p className="rounded-lg bg-slate-50 px-3 py-2 text-xs text-slate-600">
              Counted as {type.kind === "liability" ? "something you owe" : "an asset"} ·{" "}
              {type.class === "cash" ? "cash" : type.class === "invested" ? "invested" : "other"}
            </p>
          )}
          {error && <p className="text-sm text-rose-600">{error}</p>}
        </div>
        <div className="mt-5 flex justify-end gap-2">
          <Button type="button" variant="ghost" onClick={onClose}>
            Cancel
          </Button>
          <Button type="submit">{showAmount ? "Add" : "Add account"}</Button>
        </div>
      </form>
    </div>
  );
}
