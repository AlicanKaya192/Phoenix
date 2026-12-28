/** How many panes the header offers. Closing one can leave a number in between. */
export const DUZENLER = [1, 2, 4, 6] as const;
export type DuzenSayisi = (typeof DUZENLER)[number];

const EN_COK_BOLME = Math.max(...DUZENLER);

export interface Bolme {
  /** Never reused, so nothing meant for a closed pane reaches a new one. */
  readonly kimlik: number;
  /** The session it shows; `null` for an empty pane. */
  readonly oturum: string | null;
  /** An empty pane where a new session is about to be written, rather than one picked. */
  readonly yeni?: true;
}

/** The panes side by side and the one the user writes in. */
export interface Duzen {
  readonly bolmeler: readonly Bolme[];
  /** The identity of the focused pane. */
  readonly odak: number;
  readonly sonrakiKimlik: number;
}

/** One empty pane; the panes of this layout are counted from `kimlik`. */
export const bosDuzen = (kimlik: number): Duzen => ({
  bolmeler: [{ kimlik, oturum: null }],
  odak: kimlik,
  sonrakiKimlik: kimlik + 1,
});

export const ILK_DUZEN: Duzen = bosDuzen(1);

export function odaktaki(duzen: Duzen): Bolme {
  const bolme = duzen.bolmeler.find((aday) => aday.kimlik === duzen.odak);
  if (!bolme) {
    throw new Error("the focused pane is not among the panes");
  }
  return bolme;
}

export function bolmeyeOdaklan(duzen: Duzen, kimlik: number): Duzen {
  const varMi = duzen.bolmeler.some((bolme) => bolme.kimlik === kimlik);
  return varMi && kimlik !== duzen.odak ? { ...duzen, odak: kimlik } : duzen;
}

function oturumuDegistir(duzen: Duzen, kimlik: number, oturum: string | null): Duzen {
  return {
    ...duzen,
    bolmeler: duzen.bolmeler.map((bolme) => (bolme.kimlik === kimlik ? { kimlik, oturum } : bolme)),
  };
}

/** Turns an empty pane from the list of sessions to a new one, and focuses it. */
export function yeniyeAyir(duzen: Duzen, kimlik: number): Duzen {
  return bolmeyeOdaklan(
    {
      ...duzen,
      bolmeler: duzen.bolmeler.map((bolme) =>
        bolme.kimlik === kimlik && bolme.oturum === null ? { ...bolme, yeni: true } : bolme,
      ),
    },
    kimlik,
  );
}

function acikBolme(duzen: Duzen, oturum: string): Bolme | undefined {
  return duzen.bolmeler.find((bolme) => bolme.oturum === oturum);
}

/** Shows a session in a pane, the focused one unless told; one already open only gets the focus. */
export function oturumAc(duzen: Duzen, oturum: string, kimlik: number = duzen.odak): Duzen {
  const acik = acikBolme(duzen, oturum);
  return acik
    ? bolmeyeOdaklan(duzen, acik.kimlik)
    : bolmeyeOdaklan(oturumuDegistir(duzen, kimlik, oturum), kimlik);
}

/**
 * Puts a session that has just started into the empty pane it was started
 * from. The user may have moved on by then; their focus and choice stay.
 */
export function oturumuYerlestir(duzen: Duzen, kimlik: number, oturum: string): Duzen {
  const bolme = duzen.bolmeler.find((aday) => aday.kimlik === kimlik);
  return bolme?.oturum === null && !acikBolme(duzen, oturum)
    ? oturumuDegistir(duzen, kimlik, oturum)
    : duzen;
}

/** Splits the window: what is open stays on the left, `oturum` opens on the right. */
export function yanaAc(duzen: Duzen, oturum: string): Duzen {
  if (acikBolme(duzen, oturum)) {
    return oturumAc(duzen, oturum);
  }
  const kimlik = duzen.sonrakiKimlik;
  return {
    bolmeler: [...duzen.bolmeler, { kimlik, oturum }],
    odak: kimlik,
    sonrakiKimlik: kimlik + 1,
  };
}

/** The pane a new session starts in: an empty one, or else the focused one, emptied. */
export function yeniOturumBolmesi(duzen: Duzen): Duzen {
  if (odaktaki(duzen).oturum === null) {
    return duzen;
  }
  const bos = duzen.bolmeler.find((bolme) => bolme.oturum === null);
  return bos ? bolmeyeOdaklan(duzen, bos.kimlik) : bosalt(duzen, duzen.odak);
}

/** Takes the session out of a pane, which then offers the others; the session goes on. */
export function bosalt(duzen: Duzen, kimlik: number): Duzen {
  return bolmeyeOdaklan(oturumuDegistir(duzen, kimlik, null), kimlik);
}

/** The session is in no pane any more; the focus stays where it is. */
export function oturumuCikar(duzen: Duzen, oturum: string): Duzen {
  const bolme = acikBolme(duzen, oturum);
  return bolme ? oturumuDegistir(duzen, bolme.kimlik, null) : duzen;
}

/** Closes a pane, not its session. The only pane stays. */
export function bolmeKapat(duzen: Duzen, kimlik: number): Duzen {
  const sira = duzen.bolmeler.findIndex((bolme) => bolme.kimlik === kimlik);
  if (sira === -1 || duzen.bolmeler.length === 1) {
    return duzen;
  }
  const bolmeler = duzen.bolmeler.filter((bolme) => bolme.kimlik !== kimlik);
  const komsu = bolmeler[sira] ?? bolmeler[sira - 1];
  return {
    ...duzen,
    bolmeler,
    odak: kimlik === duzen.odak && komsu ? komsu.kimlik : duzen.odak,
  };
}

export function tekBasina(duzen: Duzen, kimlik: number): Duzen {
  const bolmeler = duzen.bolmeler.filter((bolme) => bolme.kimlik === kimlik);
  return bolmeler.length === 1 ? { ...duzen, bolmeler, odak: kimlik } : duzen;
}

/** The number of panes: new ones open empty, and the empty ones are the first to go. */
export function duzenSec(duzen: Duzen, sayi: DuzenSayisi): Duzen {
  let sonuc = duzen;
  while (sonuc.bolmeler.length > sayi) {
    sonuc = bolmeKapat(sonuc, ilkGidecek(sonuc).kimlik);
  }
  if (sonuc.bolmeler.length === sayi) {
    return sonuc;
  }
  const eklenen = Array.from({ length: sayi - sonuc.bolmeler.length }, (_, sira) => ({
    kimlik: sonuc.sonrakiKimlik + sira,
    oturum: null,
  }));
  const bolmeler = [...sonuc.bolmeler, ...eklenen];
  const ilkBos = bolmeler.find((bolme) => bolme.oturum === null);
  return {
    bolmeler,
    odak: ilkBos?.kimlik ?? sonuc.odak,
    sonrakiKimlik: sonuc.sonrakiKimlik + eklenen.length,
  };
}

function ilkGidecek(duzen: Duzen): Bolme {
  const sondan = [...duzen.bolmeler].reverse();
  return (
    sondan.find((bolme) => bolme.oturum === null) ??
    sondan.find((bolme) => bolme.kimlik !== duzen.odak) ??
    odaktaki(duzen)
  );
}

const STORAGE_KEY = "phoenix.bolmeler";
/** The panes of the chats without a project are kept apart. */
export const SOHBET_DUZENI = "phoenix.bolmeler.sohbet";

/** What is kept between starts: the session of each pane, and which one had the focus. */
export interface DuzenKaydi {
  oturumlar: (string | null)[];
  odak: number;
}

function duzenKaydiMi(deger: unknown): deger is DuzenKaydi {
  if (typeof deger !== "object" || deger === null) {
    return false;
  }
  const { oturumlar, odak } = deger as Partial<DuzenKaydi>;
  return (
    Array.isArray(oturumlar) &&
    oturumlar.length <= EN_COK_BOLME &&
    oturumlar.every((oturum) => oturum === null || typeof oturum === "string") &&
    typeof odak === "number" &&
    odak in oturumlar
  );
}

/** The panes of the last time; `null` when nothing usable was kept. */
export function kayitliDuzen(
  storage: Storage = localStorage,
  anahtar = STORAGE_KEY,
): DuzenKaydi | null {
  try {
    const deger: unknown = JSON.parse(storage.getItem(anahtar) ?? "null");
    return duzenKaydiMi(deger) ? deger : null;
  } catch {
    // Storage can be turned off or hold something else; one empty pane still works.
    return null;
  }
}

/** Keeps the panes for the next start; losing them only costs the layout. */
export function duzeniKaydet(
  duzen: Duzen,
  storage: Storage = localStorage,
  anahtar = STORAGE_KEY,
): void {
  const kayit: DuzenKaydi = {
    oturumlar: duzen.bolmeler.map((bolme) => bolme.oturum),
    odak: duzen.bolmeler.findIndex((bolme) => bolme.kimlik === duzen.odak),
  };
  try {
    storage.setItem(anahtar, JSON.stringify(kayit));
  } catch {
    // Without storage the panes last until the window closes.
  }
}

/** The kept panes; a session that is no longer there leaves its pane empty. */
export function geriYukle(
  kayit: DuzenKaydi,
  varMi: (oturum: string) => boolean,
  ilkKimlik = 1,
): Duzen {
  const bolmeler = kayit.oturumlar.map((oturum, sira) => {
    const acilabilir = oturum !== null && varMi(oturum) && kayit.oturumlar.indexOf(oturum) === sira;
    return { kimlik: ilkKimlik + sira, oturum: acilabilir ? oturum : null };
  });
  return {
    bolmeler,
    odak: ilkKimlik + kayit.odak,
    sonrakiKimlik: ilkKimlik + bolmeler.length,
  };
}
