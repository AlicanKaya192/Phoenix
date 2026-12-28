import type { Kamera } from "./kamera";

/** Each attribute's place in a program and how many numbers it takes. */
export type Alanlar = readonly (readonly [ad: string, sayi: number])[];

export interface Program {
  program: WebGLProgram;
  yer: (ad: string) => WebGLUniformLocation | null;
}

const BAYT = 4;
/** More than any program here reads; those a program does not read are turned off. */
const EN_COK_ALAN = 6;

export const satirBoyu = (alanlar: Alanlar): number =>
  alanlar.reduce((toplam, [, sayi]) => toplam + sayi, 0);

/** The map's programs and numbers on the graphics card, by name. */
export class GlAraci {
  readonly gl: WebGLRenderingContext;
  readonly #tamponlar = new Map<string, { tampon: WebGLBuffer; adet: number }>();
  readonly #siralar = new Map<string, { tampon: WebGLBuffer; adet: number }>();
  readonly #programlar: WebGLProgram[] = [];

  constructor(gl: WebGLRenderingContext) {
    this.gl = gl;
  }

  /** Gives back what the graphics card holds; the canvas can be used again. */
  kapat(): void {
    for (const { tampon } of [...this.#tamponlar.values(), ...this.#siralar.values()]) {
      this.gl.deleteBuffer(tampon);
    }
    for (const program of this.#programlar) {
      this.gl.deleteProgram(program);
    }
  }

  #golge(tur: number, kaynak: string): WebGLShader {
    const { gl } = this;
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

  program(kose: string, renk: string, alanlar: Alanlar): Program {
    const { gl } = this;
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

  yukle(ad: string, sayilar: Float32Array, adet: number): void {
    const { gl } = this;
    const tampon = this.#tamponlar.get(ad)?.tampon ?? gl.createBuffer();
    this.#tamponlar.set(ad, { tampon, adet });
    gl.bindBuffer(gl.ARRAY_BUFFER, tampon);
    gl.bufferData(gl.ARRAY_BUFFER, sayilar, gl.DYNAMIC_DRAW);
  }

  /** In which order the rows of `ad` are drawn. */
  siraYukle(ad: string, sira: Uint16Array): void {
    const { gl } = this;
    const tampon = gl.createBuffer();
    this.#siralar.set(ad, { tampon, adet: sira.length });
    gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, tampon);
    gl.bufferData(gl.ELEMENT_ARRAY_BUFFER, sira, gl.STATIC_DRAW);
  }

  kullan({ program, yer }: Program, kamera: Kamera): void {
    // biome-ignore lint/correctness/useHookAtTopLevel: WebGL's own name for choosing a program
    this.gl.useProgram(program);
    this.gl.uniformMatrix4fv(yer("uM"), false, kamera.matris);
  }

  ciz(ad: string, tur: number, alanlar: Alanlar): void {
    const { gl } = this;
    const tampon = this.#tamponlar.get(ad);
    if (!tampon || tampon.adet < 1) {
      return;
    }
    gl.bindBuffer(gl.ARRAY_BUFFER, tampon.tampon);
    const satir = satirBoyu(alanlar) * BAYT;
    let kayma = 0;
    alanlar.forEach(([, sayi], sira) => {
      gl.enableVertexAttribArray(sira);
      gl.vertexAttribPointer(sira, sayi, gl.FLOAT, false, satir, kayma);
      kayma += sayi * BAYT;
    });
    for (let sira = alanlar.length; sira < EN_COK_ALAN; sira++) {
      gl.disableVertexAttribArray(sira);
    }
    const siralar = this.#siralar.get(ad);
    if (siralar) {
      gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, siralar.tampon);
      gl.drawElements(tur, siralar.adet, gl.UNSIGNED_SHORT, 0);
    } else {
      gl.drawArrays(tur, 0, tampon.adet);
    }
  }
}
