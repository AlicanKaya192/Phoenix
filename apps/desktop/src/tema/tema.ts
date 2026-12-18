/** The themes the design defines. */
export const THEMES = ["phoenix", "koyu", "acik"] as const;
export type Theme = (typeof THEMES)[number];

/** What the user can pick: a theme, or following the operating system. */
export type ThemeChoice = Theme | "sistem";

export const DEFAULT_THEME_CHOICE: ThemeChoice = "phoenix";

/** The theme a choice stands for, given what the operating system prefers. */
export function resolveTheme(choice: ThemeChoice, systemPrefersDark: boolean): Theme {
  if (choice !== "sistem") {
    return choice;
  }
  return systemPrefersDark ? "koyu" : "acik";
}

/** Makes `theme` the one every token resolves against. */
export function applyTheme(theme: Theme, root: HTMLElement = document.documentElement): void {
  root.dataset.tema = theme;
}
