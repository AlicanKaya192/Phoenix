import { type Alanlar, type GlAraci, type Program, satirBoyu } from "../gl";
import type { Kamera } from "../kamera";
import type { Renk } from "../renkler";
import { BEYIN_UCU, type BeyinVerisi, LIF_UCU, NORON_UCU, VURU_UCU } from "./beyin";

/*
 * The brain in the ring's middle, as if of glass: neurons hang in it, and when one
 * tells another something, a current flickers along the fibre between them. The other
 * lights up as it arrives, and the glass over it with it.
 */

/** Turns the brain and sets it in its place, and tells what the link `faz` does now. */
const ORTAK = `
uniform mat4 uM; uniform vec3 uYer; uniform float uBoy; uniform float uDon; uniform float uZaman;
vec3 cevir(vec3 p) { float c = cos(uDon); float s = sin(uDon); return vec3(c * p.x + s * p.z, p.y, c * p.z - s * p.x); }
vec4 yerine(vec3 p) { return uM * vec4(cevir(p) * uBoy + uYer, 1.0); }
float rasgele(float n) { return fract(sin(n * 91.17) * 4373.13); }
/** x: where the current is, at 1 with the other neuron and beyond it after; y: whether one goes. */
vec2 iletim(float faz) {
  float t = uZaman * (0.42 + 0.3 * faz) + faz * 23.0;
  return vec2(fract(t) * 2.1, step(0.58, rasgele(floor(t) + faz * 31.0)));
}
/** How bright the neuron at the link's end is. */
float cakma(float faz) {
  vec2 i = iletim(faz);
  return i.y * step(1.0, i.x) * exp(-(i.x - 1.0) * 4.5);
}`;

const KABUK_KOSESI = `
attribute vec3 aPos; attribute vec3 aYon; attribute vec3 aOz;
${ORTAK}
varying vec3 vYon; varying vec3 vYer; varying vec3 vOz;
void main() {
  vYer = cevir(aPos) * uBoy + uYer;
  vYon = cevir(aYon);
  vOz = vec3(aOz.xy, cakma(aOz.z));
  gl_Position = uM * vec4(vYer, 1.0);
}`;

/** `uArka` is 1 for the far side, seen through the near one. */
const KABUK_RENGI = `
precision highp float;
uniform vec3 uGoz; uniform vec3 uAcik; uniform vec3 uKoyu; uniform vec3 uIsik;
uniform float uAlfa; uniform float uArka;
varying vec3 vYon; varying vec3 vYer; varying vec3 vOz;
void main() {
  vec3 n = normalize(vYon) * (1.0 - 2.0 * uArka);
  vec3 bak = normalize(uGoz - vYer);
  vec3 lamba = normalize(vec3(-0.45, 0.8, 0.5));
  float yuz = clamp(dot(n, bak), 0.0, 1.0);
  float isik = 0.35 + 0.65 * max(dot(n, lamba), 0.0);
  float kenar = pow(1.0 - yuz, 1.7);
  float parlak = pow(max(dot(n, normalize(bak + lamba)), 0.0), 60.0);
  float oluk = 1.0 - smoothstep(0.1, 0.75, vOz.x);
  float ic = exp(-vOz.y * vOz.y / 0.02) * vOz.z;
  vec3 renk = mix(uKoyu, uAcik, clamp(kenar * 1.25 + 0.25 * isik, 0.0, 1.0));
  float a = mix(0.13, 0.82, kenar) + 0.2 * oluk;
  renk = mix(renk, uKoyu, 0.55 * oluk);
  renk += uIsik * ic * 0.5;
  a = clamp(a + ic * 0.28, 0.0, 1.0) * mix(1.0, 0.3, uArka) * uAlfa;
  gl_FragColor = vec4(renk * a + uIsik * parlak * 0.4 * (1.0 - uArka) * uAlfa, a);
}`;

const LIF_KOSESI = `
attribute vec3 aPos; attribute vec3 aSapma; attribute vec2 aOz;
${ORTAK}
uniform float uAlfa; uniform vec3 uIsik; uniform vec3 uAcik;
varying vec4 vR;
void main() {
  vec2 i = iletim(aOz.y);
  float kare = floor(uZaman * 22.0);
  float savur = rasgele(kare + aOz.x * 57.0 + aOz.y * 11.0);
  gl_Position = yerine(aPos + aSapma * (0.35 + 1.3 * savur));
  float lif = 1.0 - step(1e-9, dot(aSapma, aSapma));
  float iz = smoothstep(i.x - 0.75, i.x, aOz.x) * (1.0 - step(i.x, aOz.x)) * i.y;
  iz *= 0.6 + 0.4 * savur;
  // The head is white with heat, the tail has the brain's own colour.
  vec3 renk = mix(uAcik, uIsik, iz * iz) * iz * 0.85 + uAcik * 0.24 * lif;
  float g = max(0.24 * lif, iz * 0.85) * uAlfa;
  vR = vec4(renk * uAlfa, g);
}`;

const LIF_RENGI = `
precision mediump float;
varying vec4 vR; uniform float uEkle;
void main() { gl_FragColor = vec4(vR.rgb, vR.a * (1.0 - uEkle)); }`;

/** The head of the current. */
const VURU_KOSESI = `
attribute vec3 aBas; attribute vec3 aBuk; attribute vec3 aSon; attribute float aFaz;
${ORTAK}
uniform float uPx; uniform float uAlfa;
varying float vG;
void main() {
  vec2 i = iletim(aFaz);
  float t = min(i.x, 1.0);
  gl_Position = yerine((1.0 - t) * (1.0 - t) * aBas + 2.0 * t * (1.0 - t) * aBuk + t * t * aSon);
  vG = i.y * (1.0 - step(1.0, i.x)) * uAlfa;
  gl_PointSize = uPx * 0.085;
}`;

const NORON_KOSESI = `
attribute vec3 aPos; attribute vec2 aOz;
${ORTAK}
uniform float uPx; uniform float uAlfa;
varying float vG;
void main() {
  float c = cakma(aOz.y);
  vG = (0.34 + c) * uAlfa;
  gl_Position = yerine(aPos);
  gl_PointSize = uPx * aOz.x * (0.07 + 0.16 * c);
}`;

const ISIK_RENGI = `
precision mediump float;
uniform vec3 uIsik; uniform vec3 uAcik; varying float vG; uniform float uEkle;
void main() {
  float d = length(gl_PointCoord * 2.0 - 1.0);
  float a = (exp(-d * d * 14.0) + 0.4 * exp(-d * d * 3.0)) * (1.0 - smoothstep(0.8, 1.0, d));
  a = min(1.0, a * vG);
  gl_FragColor = vec4(mix(uAcik, uIsik, a * a) * a, a * (1.0 - uEkle));
}`;

const KABUK_ALANLARI: Alanlar = [
  ["aPos", 3],
  ["aYon", 3],
  ["aOz", 3],
];
const LIF_ALANLARI: Alanlar = [
  ["aPos", 3],
  ["aSapma", 3],
  ["aOz", 2],
];
const VURU_ALANLARI: Alanlar = [
  ["aBas", 3],
  ["aBuk", 3],
  ["aSon", 3],
  ["aFaz", 1],
];
const NORON_ALANLARI: Alanlar = [
  ["aPos", 3],
  ["aOz", 2],
];

export interface BeyinRenkleri {
  acik: Renk;
  koyu: Renk;
  isik: Renk;
}

export interface BeyinResmi {
  kamera: Kamera;
  zaman: number;
  yer: { y: number; yaricap: number };
  /** From 0 to 1, as it comes. */
  alfa: number;
  /** Light adds up on this theme's ground. */
  isil: boolean;
  /** Device pixels per unit in the middle of the ring. */
  piksel: number;
}

/** Turned to the side first: that is where a brain is known by. */
const ILK_DONUS = 0.9;
const DONUS_HIZI = 0.16;

export class BeyinCizici {
  readonly #araci: GlAraci;
  readonly #veri: BeyinVerisi;
  readonly #renkler: BeyinRenkleri;
  readonly #kabuk: Program;
  readonly #lif: Program;
  readonly #vuru: Program;
  readonly #noron: Program;

  constructor(araci: GlAraci, veri: BeyinVerisi, renkler: BeyinRenkleri) {
    this.#araci = araci;
    this.#veri = veri;
    this.#renkler = renkler;
    this.#kabuk = araci.program(KABUK_KOSESI, KABUK_RENGI, KABUK_ALANLARI);
    this.#lif = araci.program(LIF_KOSESI, LIF_RENGI, LIF_ALANLARI);
    this.#vuru = araci.program(VURU_KOSESI, ISIK_RENGI, VURU_ALANLARI);
    this.#noron = araci.program(NORON_KOSESI, ISIK_RENGI, NORON_ALANLARI);
    veri.parcalar.forEach(({ uclar, ucgenler }, sira) => {
      araci.yukle(`beyin-${sira}`, uclar, uclar.length / BEYIN_UCU);
      araci.siraYukle(`beyin-${sira}`, ucgenler);
    });
    araci.yukle("beyin-lif", veri.lifler, veri.lifler.length / LIF_UCU);
    araci.yukle("beyin-vuru", veri.vurular, veri.vurular.length / VURU_UCU);
    araci.yukle("beyin-noron", veri.noronlar, veri.noronlar.length / NORON_UCU);
  }

  /** Leaves its depth behind, so that what is behind it is not drawn over it. */
  ciz(resim: BeyinResmi): void {
    const { gl } = this.#araci;
    gl.enable(gl.CULL_FACE);
    gl.disable(gl.DEPTH_TEST);
    gl.depthMask(false);
    gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA);
    gl.cullFace(gl.FRONT);
    this.#kabuguCiz(resim, 1);

    this.#icini(this.#lif, resim);
    this.#araci.ciz("beyin-lif", gl.LINES, LIF_ALANLARI);
    this.#icini(this.#noron, resim);
    this.#araci.ciz("beyin-noron", gl.POINTS, NORON_ALANLARI);
    this.#icini(this.#vuru, resim);
    this.#araci.ciz("beyin-vuru", gl.POINTS, VURU_ALANLARI);

    // The nearest surface alone: its depth first, then its colour.
    gl.cullFace(gl.BACK);
    gl.enable(gl.DEPTH_TEST);
    gl.depthMask(true);
    gl.colorMask(false, false, false, false);
    this.#kabuguCiz(resim, 0);
    gl.colorMask(true, true, true, true);
    this.#kabuguCiz(resim, 0);
    gl.disable(gl.CULL_FACE);
  }

  #kabuguCiz(resim: BeyinResmi, arka: number): void {
    const { gl } = this.#araci;
    const kabuk = this.#kullan(this.#kabuk, resim);
    gl.uniform3f(kabuk.yer("uGoz"), ...resim.kamera.goz);
    gl.uniform3f(kabuk.yer("uKoyu"), ...this.#renkler.koyu);
    gl.uniform1f(kabuk.yer("uArka"), arka);
    this.#veri.parcalar.forEach((_, sira) => {
      this.#araci.ciz(`beyin-${sira}`, gl.TRIANGLES, KABUK_ALANLARI);
    });
  }

  #icini(program: Program, resim: BeyinResmi): void {
    const { gl } = this.#araci;
    this.#kullan(program, resim);
    // With light that adds up, this takes the ground's darkening away.
    gl.uniform1f(program.yer("uEkle"), resim.isil ? 1 : 0);
    gl.uniform1f(program.yer("uPx"), resim.piksel * resim.yer.yaricap);
  }

  #kullan(program: Program, resim: BeyinResmi): Program {
    const { gl } = this.#araci;
    this.#araci.kullan(program, resim.kamera);
    gl.uniform3f(program.yer("uYer"), 0, resim.yer.y, 0);
    gl.uniform1f(program.yer("uBoy"), resim.yer.yaricap);
    gl.uniform1f(program.yer("uDon"), ILK_DONUS + resim.zaman * DONUS_HIZI);
    gl.uniform1f(program.yer("uZaman"), resim.zaman);
    gl.uniform1f(program.yer("uAlfa"), resim.alfa);
    gl.uniform3f(program.yer("uAcik"), ...this.#renkler.acik);
    gl.uniform3f(program.yer("uIsik"), ...this.#renkler.isik);
    return program;
  }
}

/** What the shaders read of a row, and what the rows hold; the two must agree. */
export const BEYIN_SATIRLARI = {
  kabuk: [satirBoyu(KABUK_ALANLARI), BEYIN_UCU],
  lif: [satirBoyu(LIF_ALANLARI), LIF_UCU],
  vuru: [satirBoyu(VURU_ALANLARI), VURU_UCU],
  noron: [satirBoyu(NORON_ALANLARI), NORON_UCU],
} as const;
