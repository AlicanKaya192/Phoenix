export const ILK_YUKSEKLIK = 300;
export const EN_AZ_YUKSEKLIK = 160;
/** What the chat and the composer over it need to be used. */
export const USTE_KALAN = 260;

const KAYIT_ANAHTARI = "phoenix.terminal.yukseklik";

/** The height the panel gets of `toplam` when `istenen` is wanted. */
export function terminalYuksekligi(istenen: number, toplam: number): number {
  const enCok = Math.max(EN_AZ_YUKSEKLIK, toplam - USTE_KALAN);
  return Math.min(enCok, Math.max(EN_AZ_YUKSEKLIK, Math.round(istenen)));
}

export function kayitliYukseklik(): number {
  try {
    const kayitli = Number(localStorage.getItem(KAYIT_ANAHTARI));
    return kayitli >= EN_AZ_YUKSEKLIK ? kayitli : ILK_YUKSEKLIK;
  } catch {
    // Storage can be turned off; the panel then opens as designed.
    return ILK_YUKSEKLIK;
  }
}

export function yuksekligiKaydet(yukseklik: number): void {
  try {
    localStorage.setItem(KAYIT_ANAHTARI, String(yukseklik));
  } catch {
    // Without storage the height lasts until the window closes.
  }
}
