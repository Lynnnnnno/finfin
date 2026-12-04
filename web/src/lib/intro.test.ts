import { describe, expect, it } from "vitest";
import { INTRO_KEY, initialView, introSeen, markIntroSeen } from "./intro";

const fakeStore = () => {
  const m = new Map<string, string>();
  return { getItem: (k: string) => m.get(k) ?? null, setItem: (k: string, v: string) => void m.set(k, v), m };
};

describe("remembering the intro", () => {
  it("is unseen on a new device, and seen once marked", () => {
    const s = fakeStore();
    expect(introSeen(s)).toBe(false);
    markIntroSeen(s);
    expect(s.m.get(INTRO_KEY)).toBe("1");
    expect(introSeen(s)).toBe(true);
  });
  it("copes with storage that is missing or refuses to work", () => {
    expect(introSeen(null)).toBe(false);
    expect(() => markIntroSeen(null)).not.toThrow();
    const broken = {
      getItem: () => {
        throw new Error("denied");
      },
      setItem: () => {
        throw new Error("denied");
      },
    };
    expect(introSeen(broken)).toBe(false);
    expect(() => markIntroSeen(broken)).not.toThrow();
  });
});

describe("initialView", () => {
  it("shows the intro to a first-time visitor at the home address", () => {
    expect(initialView("", false)).toEqual({ view: "intro", redirect: false });
  });
  it("sends everyone who has seen it straight to the app, and tidies the address", () => {
    expect(initialView("", true)).toEqual({ view: "app", redirect: true });
    expect(initialView("#", true)).toEqual({ view: "app", redirect: true });
  });
  it("always honours an explicit address", () => {
    expect(initialView("#app", false)).toEqual({ view: "app", redirect: false });
    expect(initialView("#app", true)).toEqual({ view: "app", redirect: false });
    expect(initialView("#intro", true)).toEqual({ view: "intro", redirect: false });
    expect(initialView("#intro", false)).toEqual({ view: "intro", redirect: false });
  });
});
