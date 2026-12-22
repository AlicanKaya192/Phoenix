import type { Gorunum, Kamera } from "./kamera";
import type { VaultRenkleri } from "./renkler";
import { DEMET_BOYU, TANE_BOYU, type Taneler, UC_BOYU } from "./taneler";

const BAYT = 4;

/*
 * A grain turns with its group, sways and glows by its warmth, and grows
 * towards the viewer. `uMod` is 1 where light adds up (embers in the dark) and 0
 * where the grains are flat dots with a ring around the fresh ones.
 */
const TANE_KOSESI = `
attribute vec3 aPos; attribute vec3 aRenk; attribute vec4 aOz; attribute vec2 aMer; attribute float aVur;
uniform mat4 uM; uniform float uZaman; uniform float uDon; uniform float uPx; uniform float uD;
uniform mediump float uMod; uniform float uAlfa;
varying vec3 vRenk; varying float vAlfa; varying float vIsi; varying float vHalka;
void main() {
  vec3 p = aPos;
  float a = uDon * (0.7 + 0.6 * fract(aOz.w * 0.618));
  float c = cos(a); float s = sin(a);
  vec2 q = p.xz - aMer;
  p.xz = aMer + vec2(c * q.x - s * q.y, s * q.x + c * q.y);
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
  vAlfa = sis * pir * min(aVur, 1.0) * uAlfa;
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

/** A line whose ends turn with their groups. */
const DEMET_KOSESI = `
attribute vec3 aPos; attribute vec4 aRenk; attribute vec2 aMer; attribute float aKume;
uniform mat4 uM; uniform float uAlfa; uniform float uDon;
varying vec4 vR;
void main() {
  vec3 p = aPos;
  float a = uDon * (0.7 + 0.6 * fract(aKume * 0.618));
  float c = cos(a); float s = sin(a);
  vec2 q = p.xz - aMer;
  p.xz = aMer + vec2(c * q.x - s * q.y, s * q.x + c * q.y);
  gl_Position = uM * vec4(p, 1.0);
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
  donme: number;
  /** The size of a grain in device pixels, before its distance. */
  piksel: number;
  agirliklar: Record<Gorunum, number>;
  zeminGucu: number;
  demetGucu: number;
  kivilcim: boolean;
  /** The grains moved or changed since the last frame. */
  tanelerDegisti: boolean;
}

interface Program {
  program: WebGLProgram;
  yer: (ad: string) => WebGLUniformLocation | null;
}

/** Each attribute's place in a program and how many numbers it takes. */
type Alanlar = readonly (readonly [ad: string, sayi: number])[];

const TANE_ALANLARI: Alanlar = [
  ["aPos", 3],
  ["aRenk", 3],
  ["aOz", 4],
  ["aMer", 2],
  ["aVur", 1],
];
const CIZGI_ALANLARI: Alanlar = [
  ["aPos", 3],
  ["aRenk", 4],
];
const DEMET_ALANLARI: Alanlar = [
  ["aPos", 3],
  ["aRenk", 4],
  ["aMer", 2],
  ["aKume", 1],
];

/** What the map is drawn with; `null` where the computer has no way to. */
export function ciziciKur(tuval: HTMLCanvasElement): WebGLRenderingContext | null {
  return tuval.getContext("webgl", { alpha: true, premultipliedAlpha: true, antialias: true });
}

/** Draws the map's grains and lines. */
export class Cizici {
  readonly #gl: WebGLRenderingContext;
  readonly #taneler: Taneler;
  readonly #renkler: VaultRenkleri;
  readonly #tane: Program;
  readonly #cizgi: Program;
  readonly #demet: Program;
  readonly #tamponlar = new Map<string, { tampon: WebGLBuffer; adet: number }>();
  readonly #programlar: WebGLProgram[] = [];

  constructor(gl: WebGLRenderingContext, taneler: Taneler, renkler: VaultRenkleri) {
    this.#gl = gl;
    this.#taneler = taneler;
    this.#renkler = renkler;
    this.#tane = this.#programYap(TANE_KOSESI, TANE_RENGI, TANE_ALANLARI);
    this.#cizgi = this.#programYap(CIZGI_KOSESI, CIZGI_RENGI, CIZGI_ALANLARI);
    this.#demet = this.#programYap(DEMET_KOSESI, CIZGI_RENGI, DEMET_ALANLARI);
    this.#yukle("notlar", taneler.notlar, taneler.sayi);
    this.#yukle("kivilcimlar", taneler.kivilcimlar, taneler.kivilcimSayisi);
    this.#yukle("demet", taneler.demet, taneler.demetSayisi);
    gl.disable(gl.DEPTH_TEST);
    gl.enable(gl.BLEND);
    gl.clearColor(0, 0, 0, 0);
  }

  /** Gives back what the graphics card holds; the canvas can be used again. */
  kapat(): void {
    for (const { tampon } of this.#tamponlar.values()) {
      this.#gl.deleteBuffer(tampon);
    }
    for (const program of this.#programlar) {
      this.#gl.deleteProgram(program);
    }
  }

  #golge(tur: number, kaynak: string): WebGLShader {
    const gl = this.#gl;
    const golge = gl.createShader(tur);
    if (!golge) {
      throw new Error("the vault map's shader could not be made");
    }
    gl.shaderSource(golge, kaynak);
    gl.compileShader(golge);
    if (!gl.getShaderParameter(golge, gl.COMPILE_STATUS)) {
      throw new Error(`the vault map's shader is not valid: ${gl.getShaderInfoLog(golge)}`);
    }
    return golge;
  }

  #programYap(kose: string, renk: string, alanlar: Alanlar): Program {
    const gl = this.#gl;
    const program = gl.createProgram();
    for (const golge of [
      this.#golge(gl.VERTEX_SHADER, kose),
      this.#golge(gl.FRAGMENT_SHADER, renk),
    ]) {
      gl.attachShader(program, golge);
      gl.deleteShader(golge);
    }
    alanlar.forEach(([ad], sira) => {
      gl.bindAttribLocation(program, sira, ad);
    });
    gl.linkProgram(program);
    if (!gl.getProgramParameter(program, gl.LINK_STATUS)) {
      throw new Error(`the vault map's program is not valid: ${gl.getProgramInfoLog(program)}`);
    }
    this.#programlar.push(program);
    const yerler = new Map<string, WebGLUniformLocation | null>();
    return {
      program,
      yer: (ad) => {
        if (!yerler.has(ad)) {
          yerler.set(ad, gl.getUniformLocation(program, ad));
        }
        return yerler.get(ad) ?? null;
      },
    };
  }

  #yukle(ad: string, sayilar: Float32Array, adet: number): void {
    const gl = this.#gl;
    const tampon = this.#tamponlar.get(ad)?.tampon ?? gl.createBuffer();
    this.#tamponlar.set(ad, { tampon, adet });
    gl.bindBuffer(gl.ARRAY_BUFFER, tampon);
    gl.bufferData(gl.ARRAY_BUFFER, sayilar, gl.DYNAMIC_DRAW);
  }

  /** The ground of a view goes to the card the first time the view is drawn. */
  #zemin(gorunum: Gorunum): void {
    if (!this.#tamponlar.has(`cizgi-${gorunum}`)) {
      const { cizgiler, toz } = this.#taneler.zemin(gorunum);
      this.#yukle(`cizgi-${gorunum}`, cizgiler, cizgiler.length / UC_BOYU);
      this.#yukle(`toz-${gorunum}`, toz, toz.length / TANE_BOYU);
    }
  }

  #kullan({ program, yer }: Program, resim: Resim): void {
    // biome-ignore lint/correctness/useHookAtTopLevel: WebGL's own name for choosing a program
    this.#gl.useProgram(program);
    this.#gl.uniformMatrix4fv(yer("uM"), false, resim.kamera.matris);
  }

  #ciz(ad: string, tur: number, alanlar: Alanlar): void {
    const gl = this.#gl;
    const tampon = this.#tamponlar.get(ad);
    if (!tampon || tampon.adet < 1) {
      return;
    }
    gl.bindBuffer(gl.ARRAY_BUFFER, tampon.tampon);
    const satir = alanlar.reduce((toplam, [, sayi]) => toplam + sayi, 0) * BAYT;
    let kayma = 0;
    alanlar.forEach(([, sayi], sira) => {
      gl.enableVertexAttribArray(sira);
      gl.vertexAttribPointer(sira, sayi, gl.FLOAT, false, satir, kayma);
      kayma += sayi * BAYT;
    });
    for (let sira = alanlar.length; sira < TANE_ALANLARI.length; sira++) {
      gl.disableVertexAttribArray(sira);
    }
    gl.drawArrays(tur, 0, tampon.adet);
  }

  ciz(resim: Resim): void {
    const gl = this.#gl;
    const { isil, ak } = this.#renkler;
    const gorunenler = (Object.keys(resim.agirliklar) as Gorunum[]).filter(
      (gorunum) => resim.agirliklar[gorunum] > 0.01,
    );
    gl.viewport(0, 0, gl.drawingBufferWidth, gl.drawingBufferHeight);
    gl.clear(gl.COLOR_BUFFER_BIT);
    gl.blendFunc(gl.ONE, isil ? gl.ONE : gl.ONE_MINUS_SRC_ALPHA);

    this.#kullan(this.#cizgi, resim);
    for (const gorunum of gorunenler) {
      this.#zemin(gorunum);
      const guc = resim.agirliklar[gorunum] * resim.zeminGucu;
      gl.uniform1f(this.#cizgi.yer("uAlfa"), guc);
      this.#ciz(`cizgi-${gorunum}`, gl.LINES, CIZGI_ALANLARI);
    }
    const kure = this.#taneler.kure(resim.zaman, resim.agirliklar.halka * (isil ? 0.5 : 0.7));
    if (kure.length > 0) {
      this.#yukle("kure", kure, kure.length / UC_BOYU);
      gl.uniform1f(this.#cizgi.yer("uAlfa"), 1);
      this.#ciz("kure", gl.LINES, CIZGI_ALANLARI);
    }

    if (resim.demetGucu > 0.01) {
      this.#kullan(this.#demet, resim);
      gl.uniform1f(this.#demet.yer("uAlfa"), resim.demetGucu);
      gl.uniform1f(this.#demet.yer("uDon"), resim.donme);
      this.#ciz("demet", gl.LINES, DEMET_ALANLARI);
    }

    const tane = this.#tane;
    this.#kullan(tane, resim);
    gl.uniform1f(tane.yer("uZaman"), resim.zaman);
    gl.uniform1f(tane.yer("uPx"), resim.piksel);
    gl.uniform1f(tane.yer("uD"), resim.kamera.uzaklik);
    gl.uniform1f(tane.yer("uMod"), isil ? 1 : 0);
    gl.uniform3f(tane.yer("uAk"), ...ak);
    gl.uniform1f(tane.yer("uDon"), 0);
    for (const gorunum of gorunenler) {
      gl.uniform1f(tane.yer("uAlfa"), resim.agirliklar[gorunum]);
      this.#ciz(`toz-${gorunum}`, gl.POINTS, TANE_ALANLARI);
    }
    if (resim.tanelerDegisti) {
      this.#yukle("notlar", this.#taneler.notlar, this.#taneler.sayi);
    }
    gl.uniform1f(tane.yer("uAlfa"), 1);
    gl.uniform1f(tane.yer("uDon"), resim.donme);
    this.#ciz("notlar", gl.POINTS, TANE_ALANLARI);
    if (resim.kivilcim && this.#taneler.kivilcimSayisi > 0) {
      this.#yukle("kivilcimlar", this.#taneler.kivilcimlar, this.#taneler.kivilcimSayisi);
      gl.uniform1f(tane.yer("uDon"), 0);
      this.#ciz("kivilcimlar", gl.POINTS, TANE_ALANLARI);
    }
  }
}

/** What the shaders read of a row, and what the rows hold; the two must agree. */
export const SATIR_BOYLARI = {
  tane: [TANE_ALANLARI.reduce((toplam, [, sayi]) => toplam + sayi, 0), TANE_BOYU],
  cizgi: [CIZGI_ALANLARI.reduce((toplam, [, sayi]) => toplam + sayi, 0), UC_BOYU],
  demet: [DEMET_ALANLARI.reduce((toplam, [, sayi]) => toplam + sayi, 0), DEMET_BOYU],
} as const;
