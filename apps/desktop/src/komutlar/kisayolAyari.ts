import { KOMUT_KIMLIKLERI, type KomutKimligi, komutTanimi } from "./komutlar";
import { ayniMi, type Kisayol, type KisayolEngeli, kisayolEngeli, RAKAM, rakamMi } from "./tus";

/** What the user changed; `null` is a shortcut taken off. What is absent has its default. */
export type KisayolKaydi = Partial<Record<KomutKimligi, Kisayol | null>>;
/** The shortcut each command has now. */
export type Kisayollar = Record<KomutKimligi, Kisayol | null>;

/** The one command that takes a row of digits. */
const RAKAMLA_CALISAN: KomutKimligi = "bolmeye-gec";

export type KisayolSonucu =
  { kisayol: Kisayol } | { cakisan: KomutKimligi } | { engel: KisayolEngeli | "rakam" };

export function varsayilanKisayol(kimlik: KomutKimligi): Kisayol | null {
  return komutTanimi(kimlik).kisayol ?? null;
}

function komutaUygun(
  kimlik: KomutKimligi,
  kisayol: Kisayol,
): Exclude<KisayolSonucu, { cakisan: KomutKimligi }> {
  const engel = kisayolEngeli(kisayol);
  if (engel) {
    return { engel };
  }
  if (kimlik === RAKAMLA_CALISAN) {
    return kisayol.tus === RAKAM || rakamMi(kisayol.tus)
      ? { kisayol: { ...kisayol, tus: RAKAM } }
      : { engel: "rakam" };
  }
  return kisayol.tus === RAKAM ? { engel: "taninmadi" } : { kisayol };
}

function sahibi(
  kisayollar: Partial<Kisayollar>,
  kisayol: Kisayol,
  disinda: KomutKimligi,
): KomutKimligi | null {
  const bulunan = KOMUT_KIMLIKLERI.find((aday) => {
    const oteki = kisayollar[aday];
    return aday !== disinda && oteki && ayniMi(oteki, kisayol);
  });
  return bulunan ?? null;
}

/** Whether a command can have these keys, given what the others have. */
export function kisayolDene(
  kisayollar: Partial<Kisayollar>,
  kimlik: KomutKimligi,
  istenen: Kisayol,
): KisayolSonucu {
  const uygun = komutaUygun(kimlik, istenen);
  if ("engel" in uygun) {
    return uygun;
  }
  const cakisan = sahibi(kisayollar, uygun.kisayol, kimlik);
  return cakisan ? { cakisan } : uygun;
}

/** The user's choices over the defaults; a default the user gave to another command is gone. */
export function kullanilanKisayollar(kayit: KisayolKaydi): Kisayollar {
  const sonuc: Partial<Kisayollar> = { ...kayit };
  for (const kimlik of KOMUT_KIMLIKLERI) {
    if (sonuc[kimlik] === undefined) {
      const varsayilan = varsayilanKisayol(kimlik);
      sonuc[kimlik] = varsayilan && !sahibi(sonuc, varsayilan, kimlik) ? varsayilan : null;
    }
  }
  return sonuc as Kisayollar;
}

const KAYIT_ANAHTARI = "phoenix.kisayollar";

function kisayolMu(deger: unknown): deger is Kisayol {
  if (typeof deger !== "object" || deger === null) {
    return false;
  }
  const { ctrl, alt, shift, tus } = deger as Partial<Record<keyof Kisayol, unknown>>;
  return (
    typeof ctrl === "boolean" &&
    typeof alt === "boolean" &&
    typeof shift === "boolean" &&
    typeof tus === "string"
  );
}

/** The kept changes; one that makes no sense, or that two commands claim, is dropped. */
export function kayitliKisayollar(depo: Pick<Storage, "getItem"> = localStorage): KisayolKaydi {
  try {
    const ham: unknown = JSON.parse(depo.getItem(KAYIT_ANAHTARI) ?? "null");
    if (typeof ham !== "object" || ham === null) {
      return {};
    }
    const girdiler = ham as Partial<Record<KomutKimligi, unknown>>;
    const kayit: KisayolKaydi = {};
    for (const kimlik of KOMUT_KIMLIKLERI) {
      const deger = girdiler[kimlik];
      if (deger === null) {
        kayit[kimlik] = null;
      } else if (kisayolMu(deger)) {
        const sonuc = kisayolDene(kayit, kimlik, deger);
        if ("kisayol" in sonuc) {
          kayit[kimlik] = sonuc.kisayol;
        }
      }
    }
    return kayit;
  } catch {
    // Storage can be turned off or hold something else.
    return {};
  }
}

export function kisayollariKaydet(
  kayit: KisayolKaydi,
  depo: Pick<Storage, "setItem"> = localStorage,
): void {
  try {
    depo.setItem(KAYIT_ANAHTARI, JSON.stringify(kayit));
  } catch {
    // Without storage the choice lasts until the window closes.
  }
}
