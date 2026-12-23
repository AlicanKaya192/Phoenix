/** The themes the design defines. */
export const THEMES = ["phoenix", "koyu", "acik"] as const;
export type Theme = (typeof THEMES)[number];

/** What the user can pick: a theme, or following the operating system. */
export type ThemeChoice = Theme | "sistem";

export const DEFAULT_THEME_CHOICE: ThemeChoice = "phoenix";

const STORAGE_KEY = "phoenix.tema";
const CHOICES: readonly string[] = [...THEMES, "sistem"];

function isThemeChoice(value: string | null): value is ThemeChoice {
  return value !== null && CHOICES.includes(value);
}

/** The choice the user saved last; the default when there is none. */
export function savedThemeChoice(storage: Storage = localStorage): ThemeChoice {
  try {
    const saved = storage.getItem(STORAGE_KEY);
    return isThemeChoice(saved) ? saved : DEFAULT_THEME_CHOICE;
  } catch {
    // Storage can be turned off; the default theme still works.
    return DEFAULT_THEME_CHOICE;
  }
}

/** Keeps the choice for the next start; losing it only costs the choice. */
export function saveThemeChoice(choice: ThemeChoice, storage: Storage = localStorage): void {
  try {
    storage.setItem(STORAGE_KEY, choice);
  } catch {
    // Without storage the choice lasts until the window closes.
  }
}

/** The theme a choice stands for, given what the operating system prefers. */
export function resolveTheme(choice: ThemeChoice, systemPrefersDark: boolean): Theme {
  if (choice !== "sistem") {
    return choice;
  }
  return systemPrefersDark ? "koyu" : "acik";
}

/** Calls `changed` whenever another theme is applied, until the returned function is. */
export function watchTheme(changed: () => void): () => void {
  const observer = new MutationObserver(changed);
  observer.observe(document.documentElement, { attributeFilter: ["data-tema"] });
  return () => observer.disconnect();
}

/** Makes `theme` the one every token resolves against. */
export function applyTheme(theme: Theme, root: HTMLElement = document.documentElement): void {
  root.dataset.tema = theme;
}
