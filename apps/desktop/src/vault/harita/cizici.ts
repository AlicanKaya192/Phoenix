import type { BeyinVerisi } from "./beyin/beyin";
import { BeyinCizici } from "./beyin/beyinCizici";
import { type Alanlar, GlAraci, type Program, satirBoyu } from "./gl";
import type { Kamera } from "./kamera";
import type { VaultRenkleri } from "./renkler";
import { TANE_BOYU, type Taneler, UC_BOYU } from "./taneler";

/*
 * A grain sways and glows by its warmth, and grows towards the viewer. `uMod` is 1
 * where light adds up (embers in the dark) and 0 where the grains are flat dots
 * with a ring around the fresh ones.
 */
const TANE_KOSESI = `
attribute vec3 aPos; attribute vec3 aRenk; attribute vec3 aOz; attribute float aVur;
uniform mat4 uM; uniform float uZaman; uniform float uPx; uniform float uD;
uniform mediump float uMod;
varying vec3 vRenk; varying float vAlfa; varying float vIsi; varying float vHalka;
void main() {
  vec3 p = aPos;
  p.y += sin(uZaman * (0.6 + aOz.y) + aOz.y * 40.0) * 0.004 * uD * aOz.z;
  vec4 k = uM * vec4(p, 1.0);
  gl_Position = k;
  float yak = uD / k.w;
  float pir = 1.0 + 0.22 * aOz.z * sin(uZaman * (1.3 + aOz.y * 2.1) + aOz.y * 31.0);
  float guc = step(1.5, aVur); float sec = step(2.5, aVur);
  vHalka = (1.0 - uMod) * step(0.7, aOz.z);
  gl_PointSize = max(1.0, aOz.x * uPx * yak * mix(1.35, 3.0, uMod) * mix(1.0, 1.7, vHalka)
    * (1.0 + 0.35 * guc + 0.6 * sec));
  float sis = 0.62 + 0.38 * smoothstep(0.7, 1.2, yak);
  vRenk = aRenk * (1.0 + 0.5 * guc);
  vAlfa = sis * pir * min(aVur, 1.0);
  vIsi = aOz.z;
}`;

const TANE_RENGI = `
precision mediump float;
varying vec3 vRenk; varying float vAlfa; varying float vIsi; varying float vHalka;
uniform float uMod; uniform vec3 uAk;
void main() {
  float d = length(gl_PointCoord * 2.0 - 1.0);
  if (uMod > 0.5) {
    float cek = 1.0 - smoothstep(0.24, 0.4, d);
    float hale = exp(-d * d * 6.0) * (0.04 + 0.26 * vIsi) * (1.0 - smoothstep(0.75, 1.0, d));
    vec3 r = mix(vRenk, uAk, cek * vIsi * vIsi * 0.8);
    float a = (cek + hale) * vAlfa;
    gl_FragColor = vec4(r * a, a);
  } else {
    float ic = mix(1.0, 0.56, vHalka);
    float dolu = 1.0 - smoothstep(ic - 0.1, ic, d);
    float halka = vHalka * smoothstep(0.74, 0.82, d) * (1.0 - smoothstep(0.92, 1.0, d));
    float a = clamp(dolu + halka, 0.0, 1.0) * vAlfa;
    gl_FragColor = vec4(vRenk * a, a);
  }
}`;

const CIZGI_KOSESI = `
attribute vec3 aPos; attribute vec4 aRenk;
uniform mat4 uM; uniform float uAlfa;
varying vec4 vR;
void main() {
  gl_Position = uM * vec4(aPos, 1.0);
  vR = vec4(aRenk.rgb * aRenk.a, aRenk.a) * uAlfa;
}`;

const CIZGI_RENGI = `
precision mediump float;
varying vec4 vR;
void main() { gl_FragColor = vR; }`;

/** One frame's own numbers. */
export interface Resim {
  kamera: Kamera;
  zaman: number;
  /** The size of a grain in device pixels, before its distance. */
  piksel: number;
  /** Device pixels per unit in the middle of the ring. */
  olcek: number;
  zeminGucu: number;
  beyinAlfa: number;
  kivilcim: boolean;
  /** The grains changed since the last frame. */
  tanelerDegisti: boolean;
}

const TANE_ALANLARI: Alanlar = [
  ["aPos", 3],
  ["aRenk", 3],
  ["aOz", 3],
  ["aVur", 1],
];
const CIZGI_ALANLARI: Alanlar = [
  ["aPos", 3],
  ["aRenk", 4],
];

/** What the map is drawn with; `null` where the computer has no way to. */
export function ciziciKur(tuval: HTMLCanvasElement): WebGLRenderingContext | null {
  return tuval.getContext("webgl", { alpha: true, premultipliedAlpha: true, antialias: true });
}

/** Draws the ring's grains and lines, and the brain in it once its shape is there. */
export class Cizici {
  readonly #araci: GlAraci;
  readonly #taneler: Taneler;
  readonly #renkler: VaultRenkleri;
  readonly #tane: Program;
  readonly #cizgi: Program;
  #beyin: BeyinCizici | null = null;

  constructor(gl: WebGLRenderingContext, taneler: Taneler, renkler: VaultRenkleri) {
    const araci = new GlAraci(gl);
    this.#araci = araci;
    this.#taneler = taneler;
    this.#renkler = renkler;
    this.#tane = araci.program(TANE_KOSESI, TANE_RENGI, TANE_ALANLARI);
    this.#cizgi = araci.program(CIZGI_KOSESI, CIZGI_RENGI, CIZGI_ALANLARI);
    araci.yukle("notlar", taneler.notlar, taneler.sayi);
    araci.yukle("kivilcimlar", taneler.kivilcimlar, taneler.kivilcimSayisi);
    const { cizgiler, toz } = taneler.zemin();
    araci.yukle("cizgiler", cizgiler, cizgiler.length / UC_BOYU);
    araci.yukle("toz", toz, toz.length / TANE_BOYU);
    gl.enable(gl.BLEND);
    gl.depthFunc(gl.LEQUAL);
    gl.clearColor(0, 0, 0, 0);
  }

  beyniKoy(veri: BeyinVerisi): void {
    this.#beyin = new BeyinCizici(this.#araci, veri, this.#renkler.beyin);
  }

  kapat(): void {
    const { gl } = this.#araci;
    gl.depthMask(true);
    gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT);
    this.#araci.kapat();
  }

  ciz(resim: Resim): void {
    const { gl } = this.#araci;
    const { isil, ak } = this.#renkler;
    gl.viewport(0, 0, gl.drawingBufferWidth, gl.drawingBufferHeight);
    gl.depthMask(true);
    gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT);
    if (this.#beyin && resim.beyinAlfa > 0) {
      this.#beyin.ciz({
        kamera: resim.kamera,
        zaman: resim.zaman,
        yer: this.#taneler.yerlesim.beyin,
        alfa: resim.beyinAlfa,
        isil,
        piksel: resim.olcek,
      });
    }
    gl.enable(gl.DEPTH_TEST);
    gl.depthMask(false);
    gl.blendFunc(gl.ONE, isil ? gl.ONE : gl.ONE_MINUS_SRC_ALPHA);

    this.#araci.kullan(this.#cizgi, resim.kamera);
    gl.uniform1f(this.#cizgi.yer("uAlfa"), resim.zeminGucu);
    this.#araci.ciz("cizgiler", gl.LINES, CIZGI_ALANLARI);

    const tane = this.#tane;
    this.#araci.kullan(tane, resim.kamera);
    gl.uniform1f(tane.yer("uZaman"), resim.zaman);
    gl.uniform1f(tane.yer("uPx"), resim.piksel);
    gl.uniform1f(tane.yer("uD"), resim.kamera.uzaklik);
    gl.uniform1f(tane.yer("uMod"), isil ? 1 : 0);
    gl.uniform3f(tane.yer("uAk"), ...ak);
    this.#araci.ciz("toz", gl.POINTS, TANE_ALANLARI);
    if (resim.tanelerDegisti) {
      this.#araci.yukle("notlar", this.#taneler.notlar, this.#taneler.sayi);
    }
    this.#araci.ciz("notlar", gl.POINTS, TANE_ALANLARI);
    if (resim.kivilcim && this.#taneler.kivilcimSayisi > 0) {
      this.#araci.yukle("kivilcimlar", this.#taneler.kivilcimlar, this.#taneler.kivilcimSayisi);
      this.#araci.ciz("kivilcimlar", gl.POINTS, TANE_ALANLARI);
    }
  }
}

/** What the shaders read of a row, and what the rows hold; the two must agree. */
export const SATIR_BOYLARI = {
  tane: [satirBoyu(TANE_ALANLARI), TANE_BOYU],
  cizgi: [satirBoyu(CIZGI_ALANLARI), UC_BOYU],
} as const;
