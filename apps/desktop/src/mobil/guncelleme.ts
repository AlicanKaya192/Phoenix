import type { BulunanSurum, GelenPaket, GuncellemeKabugu } from "../guncelleme/kabuk";

/** What `Updates.kt` gives the page; it answers with events. */
interface TelefonGuncellemesi {
  version: () => string;
  look: () => void;
  fetch: () => void;
  stop: () => void;
  install: () => void;
}

declare global {
  interface Window {
    PhoenixUpdates?: TelefonGuncellemesi;
  }
}

type Haber =
  | { kind: "none" | "fetched" }
  | { kind: "found"; version: string; notes: string }
  | ({ kind: "come" } & GelenPaket)
  | { kind: "trouble"; why: string };

const HABER = "phoenix-updates";
/** The shell says it whenever the app is in front again. */
const ONDE = "phoenix-network";

/** Has the phone do `is` and waits until `bitir` gives something else than `undefined`. */
function bekle<T>(
  is: (telefon: TelefonGuncellemesi) => void,
  bitir: (haber: Haber) => T | undefined,
  vazgecilince = false,
): Promise<T> {
  const telefon = window.PhoenixUpdates;
  if (!telefon) {
    return Promise.reject("unreachable");
  }
  return new Promise((olur, olmaz) => {
    const birak = () => {
      window.removeEventListener(HABER, dinle);
      window.removeEventListener(ONDE, dondu);
    };
    const dinle = (olay: Event) => {
      const haber = (olay as CustomEvent<Haber>).detail;
      if (haber.kind === "trouble") {
        birak();
        olmaz(haber.why);
        return;
      }
      const sonuc = bitir(haber);
      if (sonuc !== undefined) {
        birak();
        olur(sonuc);
      }
    };
    const dondu = () => {
      birak();
      olmaz("stopped");
    };
    window.addEventListener(HABER, dinle);
    if (vazgecilince) {
      window.addEventListener(ONDE, dondu);
    }
    is(telefon);
  });
}

/** The phone's own updates; `null` where the page is in no phone. */
export function telefonGuncellemesi(): { kabuk: GuncellemeKabugu; surum: string } | null {
  const telefon = window.PhoenixUpdates;
  return (
    (telefon && {
      surum: telefon.version(),
      kabuk: { bak, indir, durdur: async () => telefon.stop(), kur },
    }) ??
    null
  );
}

const bak = () =>
  bekle<{ surum: BulunanSurum | null }>(
    (telefon) => telefon.look(),
    (haber) =>
      haber.kind === "none"
        ? { surum: null }
        : haber.kind === "found"
          ? { surum: { version: haber.version, notes: haber.notes || null } }
          : undefined,
  ).then(({ surum }) => surum);

const indir = (gelen: (paket: GelenPaket) => void) =>
  bekle<true>(
    (telefon) => telefon.fetch(),
    (haber) => {
      if (haber.kind === "come") {
        gelen({ bytes: haber.bytes, of: haber.of });
      }
      return haber.kind === "fetched" ? true : undefined;
    },
  ).then(() => {});

/** The app is gone once it is installed; whoever is back in it has said no to Android. */
const kur = () =>
  bekle<never>(
    (telefon) => telefon.install(),
    () => undefined,
    true,
  );
