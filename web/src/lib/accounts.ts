import { getCategory, isOther } from "./catalogue";
import type { Account } from "./db";

const SUFFIX: Record<string, string> = {
  credit_card: "credit card",
  paylater: "pay later",
};

export interface NewAccountInput {
  categoryId: string;
  institutionId: string | null;
  accountTypeId: string;
  customName?: string; // required for "Other" institutions and for categories with no institutions
  nickname?: string;
}

/** Build an account from the fixed list. Throws if the choice is incomplete. */
export function buildAccount(input: NewAccountInput): Omit<Account, "id"> {
  const category = getCategory(input.categoryId);
  const type = category.accountTypes.find((t) => t.id === input.accountTypeId);
  if (!type) throw new Error("Choose an account type");

  const inst = category.institutions.find((i) => i.id === input.institutionId);
  const hasInstitutions = category.institutions.length > 0;
  if (hasInstitutions && !inst) throw new Error("Choose an institution");

  const custom = input.customName?.trim() || "";
  if ((!hasInstitutions || isOther(inst)) && !custom) throw new Error("Enter a name");

  const institutionName = !hasInstitutions || isOther(inst) ? custom : inst!.name;
  const nickname = input.nickname?.trim() || undefined;
  return {
    categoryId: category.id,
    institutionId: inst?.id ?? null,
    institutionName: !hasInstitutions || isOther(inst) ? custom : null,
    accountTypeId: type.id,
    accountTypeName: type.name,
    nickname,
    name: displayName(category.id, category.accountTypes.length, institutionName, type.name, nickname),
    kind: type.kind,
    class: type.class,
    currency: "SGD",
    createdAt: Date.now(),
  };
}

export function displayName(
  categoryId: string,
  typesInCategory: number,
  institutionName: string,
  typeName: string,
  nickname?: string,
): string {
  if (nickname) return nickname;
  const hasInstitutions = getCategory(categoryId).institutions.length > 0;
  if (!hasInstitutions) return institutionName; // e.g. a custom "Other asset" name
  if (SUFFIX[categoryId]) return `${institutionName} ${SUFFIX[categoryId]}`;
  return typesInCategory > 1 ? `${institutionName} ${typeName}` : institutionName;
}
