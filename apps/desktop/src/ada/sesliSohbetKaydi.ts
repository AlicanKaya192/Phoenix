import type { SorulanOturum } from "../adaSor/useAdaSor";

/** The chat the user last spoke in; it goes on until they want another. */
const SESLI_SOHBET = "phoenix.sesli.sohbet";
/** The one that is open in the main window, as "this chat". */
const ACIK_SOHBET = "phoenix.acikSohbet";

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

/** The next thing said begins a chat. */
export function sesliSohbetiUnut(): void {
  try {
    localStorage.removeItem(SESLI_SOHBET);
  } catch {
    // Without storage there was none to go on with.
  }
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

function yaz(anahtar: string, deger: string): void {
  try {
    localStorage.setItem(anahtar, deger);
  } catch {
    // Without storage it holds until Phoenix closes.
  }
}
