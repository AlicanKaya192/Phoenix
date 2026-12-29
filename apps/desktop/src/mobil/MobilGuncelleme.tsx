import { useContext } from "react";
import { useAyarMetinleri } from "../ayarlar/metinler";
import { DilBaglami } from "../dil/dil";
import { GuncellemeBaglami } from "../guncelleme/baglam";
import { useGuncellemeMetinleri } from "../guncelleme/metinler";
import { inenYuzde } from "../guncelleme/paket";
import type { Guncelleme } from "../guncelleme/useGuncelleme";
import { Simge } from "../ortak/Simge";
import { useMobilMetinleri } from "./metinler";

interface Durum {
  yazi: string;
  dugme?: { ad: string; yap: () => void };
}

/** What there is to say of a newer version of the app, and what can be done about it. */
function useDurum(g: Guncelleme): Durum | null {
  const m = useGuncellemeMetinleri();
  const dil = useContext(DilBaglami);
  const { hal, surum } = g;
  if (!surum) {
    return null;
  }
  switch (hal.tur) {
    case "hazir":
      return { yazi: m.hazir(surum.version), dugme: { ad: m.guncelle, yap: g.indir } };
    case "iniyor":
      return {
        yazi: [m.iniyor(surum.version), inenYuzde(hal.paket, dil)].filter(Boolean).join(" "),
        dugme: { ad: m.goster, yap: () => g.arkadaSursun(false) },
      };
    case "olmadi":
      return { yazi: m.neden[hal.neden], dugme: { ad: m.yenidenDene, yap: g.yenidenDene } };
    case "yarim":
      return { yazi: m.yarim(surum.version), dugme: { ad: m.yenidenDene, yap: g.yenidenDene } };
    case "guncellendi":
      return { yazi: m.guncellendi(surum.version) };
    default:
      return null;
  }
}

/** Over the list of the chats, until it is waved away. */
export function GuncellemeHaberi() {
  const g = useContext(GuncellemeBaglami);
  return g && <Haber {...g} />;
}

function Haber(g: Guncelleme) {
  const m = useMobilMetinleri();
  const durum = useDurum(g);
  if (!durum) {
    return null;
  }
  return (
    <div className="mbl-yeni-surum" role="status">
      <span className="mbl-genis">{durum.yazi}</span>
      {durum.dugme && (
        <button type="button" className="mbl-dugme mbl-ana" onClick={durum.dugme.yap}>
          {durum.dugme.ad}
        </button>
      )}
      {g.hal.tur !== "iniyor" && (
        <button type="button" className="ibtn" aria-label={m.kapat} onClick={g.kapat}>
          <Simge ad="x" boyut={18} />
        </button>
      )}
    </div>
  );
}

/** The version that runs and the search for a newer one, in the settings. */
export function SurumSatiri({ surum }: { surum: string }) {
  const g = useContext(GuncellemeBaglami);
  return g && <Satir surum={surum} g={g} />;
}

function Satir({ surum, g }: { surum: string; g: Guncelleme }) {
  const m = useMobilMetinleri();
  const gm = useGuncellemeMetinleri();
  const { guncellemeleriDenetle } = useAyarMetinleri();
  const durum = useDurum(g);
  const denetim = {
    bos: null,
    suruyor: gm.bakiliyor,
    guncel: gm.enYeni,
    ulasilamadi: gm.ulasilamadi,
  }[g.denetim];
  return (
    <div className="mbl-kart">
      <b>{`${m.surum} ${surum}`}</b>
      <p aria-live="polite">{durum?.yazi ?? denetim ?? gm.imza}</p>
      <button
        type="button"
        className={durum?.dugme ? "mbl-dugme mbl-ana" : "mbl-dugme"}
        disabled={g.denetim === "suruyor"}
        onClick={durum?.dugme?.yap ?? g.denetle}
      >
        {durum?.dugme?.ad ?? guncellemeleriDenetle}
      </button>
    </div>
  );
}
