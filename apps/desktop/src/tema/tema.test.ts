import { describe, expect, it } from "vitest";
import {
  applyTheme,
  DEFAULT_THEME_CHOICE,
  resolveTheme,
  savedThemeChoice,
  saveThemeChoice,
  THEMES,
} from "./tema";
import tokens from "./tokens.css?raw";

describe("resolveTheme", () => {
  it("returns a named theme unchanged, whatever the system prefers", () => {
    for (const theme of THEMES) {
      expect(resolveTheme(theme, true)).toBe(theme);
      expect(resolveTheme(theme, false)).toBe(theme);
    }
  });

  it("follows the system when asked to", () => {
    expect(resolveTheme("sistem", true)).toBe("koyu");
    expect(resolveTheme("sistem", false)).toBe("acik");
  });
});

describe("applyTheme", () => {
  it("marks the root element with the theme", () => {
    const root = document.createElement("div");
    applyTheme("acik", root);
    expect(root.dataset.tema).toBe("acik");
  });
});

describe("tokens", () => {
  function tokenNames(theme: string): string[] {
    const block = new RegExp(`\\[data-tema="${theme}"\\]\\s*\\{([^}]*)\\}`).exec(tokens)?.[1] ?? "";
    return [...block.matchAll(/(--[a-z-]+)\s*:/g)].map((match) => match[1] ?? "").sort();
  }

  it("defines the same tokens in every theme", () => {
    const reference = tokenNames("phoenix");
    expect(reference.length).toBeGreaterThan(15);
    for (const theme of THEMES) {
      expect(tokenNames(theme)).toEqual(reference);
    }
  });
});

function memoryStorage(): Storage {
  const values = new Map<string, string>();
  return {
    get length() {
      return values.size;
    },
    clear: () => values.clear(),
    getItem: (key) => values.get(key) ?? null,
    key: (index) => [...values.keys()][index] ?? null,
    removeItem: (key) => {
      values.delete(key);
    },
    setItem: (key, value) => {
      values.set(key, value);
    },
  };
}

describe("saved theme choice", () => {
  it("is the default until one is saved, and the saved one after", () => {
    const storage = memoryStorage();
    expect(savedThemeChoice(storage)).toBe(DEFAULT_THEME_CHOICE);

    saveThemeChoice("acik", storage);
    expect(savedThemeChoice(storage)).toBe("acik");
    saveThemeChoice("sistem", storage);
    expect(savedThemeChoice(storage)).toBe("sistem");
  });

  it("ignores a stored value that is not a choice", () => {
    const storage = memoryStorage();
    for (const value of ["mor", "", "<script>"]) {
      storage.setItem("phoenix.tema", value);
      expect(savedThemeChoice(storage)).toBe(DEFAULT_THEME_CHOICE);
    }
  });

  it("falls back to the default when storage cannot be used", () => {
    const broken = {
      ...memoryStorage(),
      getItem: () => {
        throw new Error("storage is disabled");
      },
      setItem: () => {
        throw new Error("storage is disabled");
      },
    };
    expect(savedThemeChoice(broken)).toBe(DEFAULT_THEME_CHOICE);
    expect(() => saveThemeChoice("koyu", broken)).not.toThrow();
  });
});
