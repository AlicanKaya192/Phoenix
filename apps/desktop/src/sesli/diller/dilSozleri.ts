import type { HemenIstek } from "../anlikEmir";
import type { Karsiliklar } from "../karsiliklar";

/** What Phoenix does by itself where nothing else has to be said for it. */
export type KisaEmir =
  | Extract<
      HemenIstek["do"],
      "louder" | "quieter" | "mute" | "play" | "pause" | "next" | "previous" | "battery"
    >
  | ("saat" | "tarih" | "yeniSohbet");

/**
 * What is said to Phoenix and by it in a language beside Turkish and English. Each pattern is of all
 * that was said, in small letters and without its signs (`sade`); what none of them knows is for the
 * agent, which understands the language.
 */
export interface DilSozleri {
  karsiliklar: Karsiliklar;
  /** What fits any wish. */
  hep: readonly [string, string, string, string];
  saat: (saat: string) => string;
  tarih: (tarih: string) => string;
  /** Said along with it at its beginning or its end, and changes nothing about it. */
  yaninda: RegExp;
  evet: RegExp;
  hayir: RegExp;
  /** That nothing at all is to be asked any more, and that it is again. */
  hepsineEvet: RegExp;
  yineSor: RegExp;
  dur: RegExp;
  /** Said over Phoenix's words: enough of them. */
  sus: RegExp;
  cekil: RegExp;
  /** After a question of whether there is more: there is not. */
  sonSoz: RegExp;
  vazgec: RegExp;
  mikrofonKapat: RegExp;
  /** Somewhere in it, for whatever is asked. */
  soru: RegExp;
  /** Somewhere in it, for whatever is to be done. */
  istek: RegExp;
  emirler: readonly (readonly [KisaEmir, RegExp])[];
  /** A program to be opened; its name is the group. */
  ac: readonly RegExp[];
}

/** All of what was said is one of these. */
export const tam = (...sozler: string[]): RegExp => new RegExp(`^(?:${sozler.join("|")})$`, "u");
/** The same, or a few of these after each other, as in "yes, go on". */
export const pesPese = (...sozler: string[]): RegExp => {
  const biri = `(?:${sozler.join("|")})`;
  return new RegExp(`^${biri}(?: ?${biri}){0,2}$`, "u");
};
/** One of these is a word in it. */
export const icinde = (...sozler: string[]): RegExp =>
  new RegExp(`(?:^| )(?:${sozler.join("|")})(?: |$)`, "u");
