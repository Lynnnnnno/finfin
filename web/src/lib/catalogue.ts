import raw from "../data/sg-accounts.json";

export type Kind = "asset" | "liability";
export type AssetClass = "cash" | "invested" | "other";

export interface AccountType {
  id: string;
  name: string;
  kind: Kind;
  class: AssetClass;
}
export interface Institution {
  id: string;
  name: string;
}
export interface Category {
  id: string;
  label: string;
  institutions: Institution[];
  accountTypes: AccountType[];
}

export const categories = raw.categories as unknown as Category[];

export function getCategory(id: string): Category {
  const c = categories.find((x) => x.id === id);
  if (!c) throw new Error(`Unknown category ${id}`);
  return c;
}

/** The institution list ends with an "Other ..." entry that needs a custom name. */
export function isOther(inst: Institution | undefined): boolean {
  return !!inst && inst.name.startsWith("Other");
}
