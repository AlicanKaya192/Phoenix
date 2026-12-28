/* What both of the map's scenes need of the page. */

export interface Nokta {
  x: number;
  y: number;
}

/** Farther than this from every note, a press is on nothing. */
export const TIK_YARICAPI = 12;
/** A press that moved less than this chose something; one that moved more pulled the map. */
export const TIK_KAYMASI = 4;
const YEDEK_HARF = 6.4;
/** Slow as it is, what moves by itself would jerk with fewer frames. */
export const SAKIN_ARALIK_MS = 30;

/** How large an element is; the page of a test has no sizes. */
export function boyut(oge: HTMLElement): { w: number; h: number } {
  return {
    w: oge.offsetWidth || (oge.textContent?.length ?? 0) * YEDEK_HARF + 14,
    h: oge.offsetHeight || 20,
  };
}

export function koy(oge: HTMLElement, x: number, y: number): void {
  oge.style.transform = `translate(${Math.round(x)}px, ${Math.round(y)}px)`;
  oge.classList.remove("yok");
}

export function ogeYap(sinif: string, icine: HTMLElement): HTMLElement {
  const oge = document.createElement("div");
  oge.className = `${sinif} yok`;
  oge.setAttribute("aria-hidden", "true");
  icine.append(oge);
  return oge;
}

/** Whether the pointer is on one of the scene's own controls. */
export function denetimde(olay: MouseEvent): boolean {
  return olay.target instanceof Element && olay.target.closest("[data-engel], .vh-bos") !== null;
}

/** Listens until the returned function is called. */
export function dinle<T extends keyof HTMLElementEventMap>(
  oge: HTMLElement,
  tur: T,
  is: (olay: HTMLElementEventMap[T]) => void,
  secenek?: AddEventListenerOptions,
): () => void {
  oge.addEventListener(tur, is, secenek);
  return () => oge.removeEventListener(tur, is, secenek);
}

export function temayiIzle(is: () => void): () => void {
  const izleyici = new MutationObserver(is);
  izleyici.observe(document.documentElement, { attributes: true, attributeFilter: ["data-tema"] });
  return () => izleyici.disconnect();
}

export function boyuIzle(oge: HTMLElement, is: () => void): () => void {
  if (typeof ResizeObserver === "undefined") {
    return () => {};
  }
  const izleyici = new ResizeObserver(is);
  izleyici.observe(oge);
  return () => izleyici.disconnect();
}

export function dogru(ctx: CanvasRenderingContext2D, bas: Nokta, son: Nokta): void {
  ctx.beginPath();
  ctx.moveTo(bas.x, bas.y);
  ctx.lineTo(son.x, son.y);
  ctx.stroke();
}

export function daire(ctx: CanvasRenderingContext2D, { x, y }: Nokta, r: number): void {
  ctx.beginPath();
  ctx.arc(x, y, r, 0, Math.PI * 2);
}

/** Shows what the pointer is on beside it, inside the scene. */
export function ipucunuKoy(oge: HTMLElement, metin: string | null, yer: Nokta, genislik: number) {
  oge.classList.toggle("yok", metin === null);
  if (metin === null) {
    return;
  }
  if (oge.textContent !== metin) {
    oge.textContent = metin;
  }
  const { w, h } = boyut(oge);
  const x = Math.max(6, Math.min(yer.x - w / 2, genislik - w - 6));
  koy(oge, x, yer.y - h - 14 > 6 ? yer.y - h - 12 : yer.y + 14);
}

/** The note an arrow leads to: one of `yakinlar` that way, or else the nearest of all. */
export function yondekiNot(
  secili: number,
  yonX: number,
  yonY: number,
  yakinlar: readonly number[],
  sayi: number,
  yeri: (not: number) => Nokta,
): number | null {
  const bas = yeri(secili);
  const enUygun = (adaylar: Iterable<number>): number | null => {
    let en: number | null = null;
    let enPuan = Number.POSITIVE_INFINITY;
    for (const aday of adaylar) {
      const yer = yeri(aday);
      const [dx, dy] = [yer.x - bas.x, yer.y - bas.y];
      const uzak = Math.hypot(dx, dy);
      const ileri = dx * yonX + dy * yonY;
      if (aday !== secili && ileri >= 3 && ileri / uzak >= 0.5) {
        const puan = uzak * (2 - ileri / uzak);
        if (puan < enPuan) {
          [en, enPuan] = [aday, puan];
        }
      }
    }
    return en;
  };
  return enUygun(yakinlar) ?? enUygun(Array.from({ length: sayi }, (_, not) => not));
}
