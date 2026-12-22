import { describe, expect, it } from "vitest";
import { ayniMi, type Kisayol, kisayolEngeli, kisayolMetni, RAKAM, tusBirlesimi } from "./tus";

const tus = (key: string, ek: KeyboardEventInit = {}) =>
  new KeyboardEvent("keydown", { key, ...ek });
const ctrl = (key: string, ek: KeyboardEventInit = {}) => tus(key, { ctrlKey: true, ...ek });
const kisayol = (ad: string, ek: Partial<Kisayol> = {}): Kisayol => ({
  ctrl: false,
  alt: false,
  shift: false,
  tus: ad,
  ...ek,
});

function tusu(olay: KeyboardEvent): string | undefined {
  const okunan = tusBirlesimi(olay);
  return okunan && okunan !== "sistem" ? okunan.tus : undefined;
}

/** What the keyboard says while AltGr is held: Ctrl and Alt too, and the character it writes. */
function altGr(key: string, code: string): KeyboardEvent {
  return tus(key, { code, ctrlKey: true, altKey: true, modifierAltGraph: true });
}

describe("reading a key press", () => {
  it("names the letter, whatever Shift or Caps Lock makes of it", () => {
    expect(tusBirlesimi(ctrl("n"))).toEqual(kisayol("n", { ctrl: true }));
    expect(tusBirlesimi(ctrl("N"))).toEqual(kisayol("n", { ctrl: true }));
    expect(tusBirlesimi(ctrl("P", { shiftKey: true }))).toEqual(
      kisayol("p", { ctrl: true, shift: true }),
    );
  });

  it("keeps the Turkish letters apart from the English ones", () => {
    expect(tusu(ctrl("ı"))).toBe("ı");
    expect(tusu(ctrl("İ", { shiftKey: true }))).toBe("i");
    expect(tusu(ctrl("Ş"))).toBe("ş");
  });

  it("finds the Latin letter of the key where the layout writes another script", () => {
    expect(tusu(ctrl("т", { code: "KeyN" }))).toBe("n");
    expect(tusu(ctrl("ㅜ", { code: "KeyN" }))).toBe("n");
  });

  it("finds the digit where digits need Shift", () => {
    expect(tusu(ctrl("&", { code: "Digit1" }))).toBe("1");
    expect(tusu(ctrl("7", { code: "Numpad7" }))).toBe("7");
    expect(tusu(ctrl("Home", { code: "Numpad7" }))).toBe("Home");
  });

  it.each(["Control", "Shift", "Alt", "AltGraph", "Meta", "CapsLock", "Dead", "Unidentified"])(
    "is nothing yet for %s alone",
    (key) => {
      expect(tusBirlesimi(tus(key))).toBeNull();
    },
  );
});

describe("AltGr", () => {
  it.each([
    ["@", "KeyQ"],
    ["€", "KeyE"],
    ["[", "Digit8"],
    ["\\", "Minus"],
  ])("writes %s and is no shortcut", (key, code) => {
    expect(tusBirlesimi(altGr(key, code))).toBeNull();
    // Where the system does not name AltGr, the character it writes gives it away.
    expect(tusBirlesimi(tus(key, { code, ctrlKey: true, altKey: true }))).toBeNull();
  });

  it("is told apart from Ctrl and Alt pressed for a letter", () => {
    expect(tusBirlesimi(tus("q", { code: "KeyQ", ctrlKey: true, altKey: true }))).toEqual(
      kisayol("q", { ctrl: true, alt: true }),
    );
    expect(tusBirlesimi(altGr("i", "KeyI"))).toBeNull();
  });
});

describe("what may be a shortcut", () => {
  it.each([
    ["n", { ctrl: true }],
    ["ö", { ctrl: true }],
    [",", { ctrl: true }],
    ["1", { alt: true }],
    ["p", { ctrl: true, shift: true }],
    ["F6", {}],
    ["Space", { ctrl: true, alt: true }],
  ])("takes %s with %o", (ad, ek) => {
    expect(kisayolEngeli(kisayol(ad, ek))).toBeNull();
  });

  it.each([
    ["a letter", "k", {}],
    ["a capital letter", "k", { shift: true }],
    ["a digit", "1", {}],
    ["a comma", ",", {}],
    ["a space", "Space", {}],
  ])("refuses %s on its own: it writes", (_, ad, ek) => {
    expect(kisayolEngeli(kisayol(ad, ek))).toBe("yalin");
  });

  it.each(["Enter", "Escape", "Tab"])("refuses %s, with other keys too", (ad) => {
    expect(kisayolEngeli(kisayol(ad))).toBe("ayrilmis");
    expect(kisayolEngeli(kisayol(ad, { ctrl: true, shift: true }))).toBe("ayrilmis");
  });

  it.each([
    ["F4", { alt: true }],
    ["Space", { alt: true }],
    ["Space", { ctrl: true }],
    ["Delete", { ctrl: true, alt: true }],
    ["PrintScreen", { ctrl: true }],
  ])("leaves %s with %o to the system", (ad, ek) => {
    expect(kisayolEngeli(kisayol(ad, ek))).toBe("sistem");
  });

  it("leaves the Windows key to the system", () => {
    expect(tusBirlesimi(tus("n", { metaKey: true }))).toBe("sistem");
  });

  it.each([
    ["c", { ctrl: true }],
    ["v", { ctrl: true }],
    ["z", { ctrl: true }],
    ["z", { ctrl: true, shift: true }],
    ["ArrowLeft", { ctrl: true }],
    ["Backspace", { ctrl: true }],
  ])("leaves %s with %o to writing", (ad, ek) => {
    expect(kisayolEngeli(kisayol(ad, ek))).toBe("duzenleme");
  });

  it("refuses a key it cannot name", () => {
    expect(kisayolEngeli(kisayol("BrowserBack", { ctrl: true }))).toBe("taninmadi");
    expect(kisayolEngeli(kisayol("", { ctrl: true }))).toBe("taninmadi");
  });
});

describe("comparing", () => {
  it("is the same only with the same keys", () => {
    expect(ayniMi(kisayol("n", { ctrl: true }), kisayol("n", { ctrl: true }))).toBe(true);
    expect(ayniMi(kisayol("n", { ctrl: true }), kisayol("n", { ctrl: true, shift: true }))).toBe(
      false,
    );
    expect(ayniMi(kisayol("n", { ctrl: true }), kisayol("m", { ctrl: true }))).toBe(false);
  });

  it("counts any digit as one of a row of digits, but not zero", () => {
    const rakamlar = kisayol(RAKAM, { ctrl: true });
    expect(ayniMi(rakamlar, kisayol("4", { ctrl: true }))).toBe(true);
    expect(ayniMi(kisayol("4", { ctrl: true }), rakamlar)).toBe(true);
    expect(ayniMi(rakamlar, kisayol("0", { ctrl: true }))).toBe(false);
    expect(ayniMi(rakamlar, kisayol("4", { alt: true }))).toBe(false);
  });
});

describe("writing it out", () => {
  const adlar = { ctrl: "Strg", alt: "Alt", shift: "Umschalt", bosluk: "Leertaste" };

  it("names the keys in the interface's language, in the design's order", () => {
    expect(kisayolMetni(kisayol("p", { ctrl: true, shift: true }), adlar, "de")).toEqual([
      "Strg",
      "Umschalt",
      "P",
    ]);
    expect(kisayolMetni(kisayol("Space", { ctrl: true, alt: true }), adlar, "de")).toEqual([
      "Strg",
      "Alt",
      "Leertaste",
    ]);
  });

  it("writes Turkish capitals in Turkish", () => {
    expect(kisayolMetni(kisayol("i", { ctrl: true }), adlar, "tr").at(-1)).toBe("İ");
    expect(kisayolMetni(kisayol("ı", { ctrl: true }), adlar, "tr").at(-1)).toBe("I");
  });

  it("writes a row of digits as one", () => {
    expect(kisayolMetni(kisayol(RAKAM, { ctrl: true }), adlar, "tr").at(-1)).toBe("1–9");
  });
});
