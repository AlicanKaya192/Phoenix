import type { Nokta } from "./sayfa";

/* What moves by itself on the flat views, as a function of the time alone. */

export const kesir = (x: number): number => x - Math.floor(x);

/** A number from 0 to 1 that looks random and is the same for the same start. */
export const dagit = (n: number): number => kesir(Math.sin(n * 91.17 + 3.1) * 4373.13);

/** Where something floats around its place, no farther than `boy` on either axis. */
export function salin(zaman: number, sira: number, boy: number): Nokta {
  const faz = sira * 2.399;
  return {
    x: Math.sin(zaman * (0.45 + 0.3 * dagit(sira)) + faz) * boy,
    y: Math.cos(zaman * (0.4 + 0.3 * dagit(sira + 0.5)) + faz * 1.7) * boy,
  };
}

/** From 0 to 1 and back, each at its own pace. */
export function nabiz(zaman: number, sira: number): number {
  return 0.5 + 0.5 * Math.sin(zaman * (0.9 + 0.8 * dagit(sira + 0.25)) + sira * 1.9);
}

/** What a link carries from one note to the other. */
export interface Iletim {
  /** Which of the links. */
  bag: number;
  /** How far along it is; at 1 it has arrived. */
  yol: number;
  /** How bright the other end still is from it, once it is there. */
  cakma: number;
}

const ILETIM_HIZI = 0.42;
/** The share of its time for which it is on the way; then the other end glows. */
const YOL_PAYI = 0.62;

/** What the current number `sira` does now; after each way it takes another link. */
export function iletim(zaman: number, sira: number, bagSayisi: number): Iletim {
  const t = zaman * ILETIM_HIZI * (0.75 + 0.5 * dagit(sira)) + sira * 0.618;
  const yol = kesir(t) / YOL_PAYI;
  return {
    bag: Math.floor(dagit(Math.floor(t) * 7.3 + sira) * bagSayisi) % Math.max(1, bagSayisi),
    yol: Math.min(1, yol),
    cakma: yol < 1 ? 0 : Math.exp((1 - yol) * 5),
  };
}
