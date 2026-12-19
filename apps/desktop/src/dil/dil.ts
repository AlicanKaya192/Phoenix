import { createContext, createElement, Fragment, type ReactNode, useContext } from "react";

/** The interface languages. Turkish is the source every other one follows. */
export const DILLER = ["tr", "en", "zh", "ko", "ja", "de", "pt-BR", "id", "ru", "fr"] as const;
export type Dil = (typeof DILLER)[number];

export const KAYNAK_DIL: Dil = "tr";
const YEDEK_DIL: Dil = "en";

/** One area's texts in every language. */
export type Ceviriler<T> = Record<Dil, T>;

/** Wraps part of a sentence, for example to make a name bold. */
export type Sarici = (metin: string) => ReactNode;

export const DilBaglami = createContext<Dil>(KAYNAK_DIL);

/** The texts of one area in the language the interface shows. */
export function useMetinler<T>(ceviriler: Ceviriler<T>): T {
  return ceviriler[useContext(DilBaglami)];
}

/** Joins sentence parts without asking each one for a React key. */
export function birlestir(parcalar: readonly ReactNode[]): ReactNode {
  return createElement(Fragment, null, ...parcalar);
}

/**
 * The first language the system prefers that the interface speaks.
 *
 * A bare language matches its regional forms, so Portuguese from Portugal
 * still gets Brazilian Portuguese rather than English.
 */
export function dilSec(tercihler: readonly string[]): Dil {
  for (const tercih of tercihler) {
    const kok = tercih.split("-")[0]?.toLowerCase();
    const bulunan = DILLER.find((dil) => dil.split("-")[0] === kok);
    if (bulunan) {
      return bulunan;
    }
  }
  return YEDEK_DIL;
}
