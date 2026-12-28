/** The panels beside the chat; each keeps a width of its own. */
export type PanelAdi =
  | "plan"
  | "belge"
  | "kol"
  | "noktalar"
  | "agac"
  | "onizleme"
  | "tarayici"
  | "fark"
  | "canli"
  | "terminal";

/** How wide each panel is until the user draws its edge. */
export const ILK_GENISLIK: Record<PanelAdi, number> = {
  plan: 480,
  belge: 560,
  kol: 480,
  noktalar: 340,
  agac: 340,
  onizleme: 600,
  tarayici: 600,
  fark: 680,
  canli: 560,
  terminal: 560,
};

export const PANEL_EN_AZ = 300;
/** Any narrower, the chat cannot be read. */
export const SOHBET_EN_AZ = 480;
/** What a panel that lies over the chat leaves of it to be seen. */
export const USTTE_KALAN = 120;

/** The room a panel shares. */
export interface PanelYeri {
  /** How wide all of it is, the sidebar included. */
  cerceve: number;
  /** How wide the sidebar in it is. */
  kenar: number;
  /** In a narrow window the panel lies over the chat. */
  ustte: boolean;
}

/** The width a panel gets when `istenen` is wanted, and the most it could get. */
export function panelGenisligi(
  istenen: number,
  { cerceve, kenar, ustte }: PanelYeri,
): { simdi: number; enCok: number } {
  const kalan = ustte ? USTTE_KALAN : SOHBET_EN_AZ;
  const enCok = Math.max(PANEL_EN_AZ, cerceve - kenar - kalan);
  return { simdi: Math.min(enCok, Math.max(PANEL_EN_AZ, Math.round(istenen))), enCok };
}

const KAYIT_ANAHTARI = "phoenix.panel";

function kayit(): Record<string, unknown> {
  try {
    const okunan: unknown = JSON.parse(localStorage.getItem(KAYIT_ANAHTARI) ?? "{}");
    return typeof okunan === "object" && okunan !== null ? { ...okunan } : {};
  } catch {
    // Storage can be turned off or hold something else; the panels then open as designed.
    return {};
  }
}

/** The width the user gave the panel; `null` when they gave none. */
export function kayitliGenislik(panel: PanelAdi): number | null {
  const genislik = kayit()[panel];
  return typeof genislik === "number" && genislik >= PANEL_EN_AZ ? genislik : null;
}

/** Keeps the width for the next time; `null` forgets it. */
export function genisligiKaydet(panel: PanelAdi, genislik: number | null): void {
  const { [panel]: _eski, ...digerleri } = kayit();
  try {
    localStorage.setItem(
      KAYIT_ANAHTARI,
      JSON.stringify(genislik === null ? digerleri : { ...digerleri, [panel]: genislik }),
    );
  } catch {
    // Without storage the width lasts until the panel closes.
  }
}
