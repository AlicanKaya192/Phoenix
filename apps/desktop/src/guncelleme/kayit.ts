import type { BulunanSurum } from "./kabuk";

const KAYIT_ANAHTARI = "phoenix.guncelleme";

/** What Phoenix keeps of its updates from one start to the next. */
export interface GuncellemeKaydi {
  /** Whether it looks by itself. */
  kendiligindenBakar: boolean;
  sonDenetimMs: number | null;
  /** Given over to the installer; the next start sees whether it is there. */
  kurulan: BulunanSurum | null;
}

const ILK: GuncellemeKaydi = { kendiligindenBakar: true, sonDenetimMs: null, kurulan: null };

export function guncellemeKaydi(depo: Pick<Storage, "getItem"> = localStorage): GuncellemeKaydi {
  try {
    const ham: Partial<GuncellemeKaydi> | null = JSON.parse(depo.getItem(KAYIT_ANAHTARI) ?? "null");
    const kurulan = ham?.kurulan;
    return {
      kendiligindenBakar: ham?.kendiligindenBakar !== false,
      sonDenetimMs: typeof ham?.sonDenetimMs === "number" ? ham.sonDenetimMs : null,
      kurulan:
        typeof kurulan?.version === "string"
          ? {
              version: kurulan.version,
              notes: typeof kurulan.notes === "string" ? kurulan.notes : null,
            }
          : null,
    };
  } catch {
    // Storage can be turned off, or hold something else.
    return ILK;
  }
}

export function guncellemeyiKaydet(
  kayit: GuncellemeKaydi,
  depo: Pick<Storage, "setItem"> = localStorage,
): void {
  try {
    depo.setItem(KAYIT_ANAHTARI, JSON.stringify(kayit));
  } catch {
    // Without storage the choice lasts until the window closes.
  }
}
