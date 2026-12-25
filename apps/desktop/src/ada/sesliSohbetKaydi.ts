import type { SorulanOturum } from "../adaSor/useAdaSor";

/** The chat the user last spoke in; it goes on until they want another. */
const SESLI_SOHBET = "phoenix.sesli.sohbet";
/** The one that is open in the main window, as "this chat". */
const ACIK_SOHBET = "phoenix.acikSohbet";
/** Whether the main window is the one the user works in. */
const ONDE = "phoenix.onde";

export function kayitliSesliSohbet(): SorulanOturum | null {
  try {
    const { kimlik, ajan } = JSON.parse(localStorage.getItem(SESLI_SOHBET) ?? "{}");
    return typeof kimlik === "string" && typeof ajan === "string"
      ? ({ kimlik, ajan } as SorulanOturum)
      : null;
  } catch {
    // Broken or without storage: the next chat is a new one.
    return null;
  }
}

export function sesliSohbetiKaydet({ kimlik, ajan }: SorulanOturum): void {
  yaz(SESLI_SOHBET, JSON.stringify({ kimlik, ajan }));
}

export function acikSohbet(): string | null {
  try {
    return localStorage.getItem(ACIK_SOHBET);
  } catch {
    return null;
  }
}

export function acikSohbetiBildir(oturum: string): void {
  yaz(ACIK_SOHBET, oturum);
}

export function ondeBildir(onde: boolean): void {
  yaz(ONDE, String(onde));
}

/** Whether the user has that chat before their eyes. */
export function gorunuyorMu(oturum: string): boolean {
  try {
    return localStorage.getItem(ONDE) === "true" && acikSohbet() === oturum;
  } catch {
    return false;
  }
}

function yaz(anahtar: string, deger: string): void {
  try {
    localStorage.setItem(anahtar, deger);
  } catch {
    // Without storage it holds until Phoenix closes.
  }
}
