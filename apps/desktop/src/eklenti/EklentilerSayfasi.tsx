import { useState } from "react";
import { Anahtar } from "../ayarlar/parcalar";
import { oklarlaGez, useAcilirMenu } from "../ortak/acilirMenu";
import { IkincilDugme, SimgeDugmesi } from "../ortak/Dugme";
import { Simge } from "../ortak/Simge";
import { KilitBaglami, KilitNedeni } from "../politika/KilitNedeni";
import { useKilitler } from "../politika/kilitler";
import { usePolitikaMetinleri } from "../politika/metinler";
import type { Istemci } from "../protokol/istemci";
import type { Plugin } from "../protokol/uretilen/Plugin";
import type { PluginOffer } from "../protokol/uretilen/PluginOffer";
import type { PluginReply } from "../protokol/uretilen/PluginReply";
import type { PluginRequest } from "../protokol/uretilen/PluginRequest";
import { EklentiIstekleri, type Izinler, retMetni } from "./EklentiIstekleri";
import { AcPenceresi, DegerPenceresi, KaldirPenceresi, KurPenceresi } from "./EklentiPencereleri";
import { useEklentiMetinleri } from "./metinler";
import { useEklentiler } from "./useEklentiler";
import "../mcp/mcp.css";
import "../rutin/rutin.css";
import "./eklenti.css";

/** The one dialog that is open. It holds the plugin as the user sees it there. */
type AcikPencere =
  | { tur: "kur"; klasor: string; teklif: PluginOffer | null }
  | { tur: "ac" | "deger" | "kaldir"; eklenti: Plugin };

interface EklentilerSayfasiProps {
  cekirdek: Pick<Istemci, "istek">;
  onKlasorSec?: () => Promise<string | null>;
  onMcp?: () => void;
  /** One was switched on or off, or is gone; it may have brought an agent. */
  onDegisti?: () => void;
  /** The dialog the design's sample shows open, over its first plugin. */
  ilkPencere?: AcikPencere;
}

const NEDEN = "ekl-kilit-nedeni";

/** The plugins taken in from folders of this computer (v5c.py `eklenti_liste`). */
export function EklentilerSayfasi({
  cekirdek,
  onKlasorSec,
  onMcp,
  onDegisti,
  ilkPencere,
}: EklentilerSayfasiProps) {
  const m = useEklentiMetinleri();
  const politika = usePolitikaMetinleri();
  const { eklenti: kilit } = useKilitler();
  const { liste, okunamadi, iste, yenile } = useEklentiler(cekirdek);
  const [pencere, setPencere] = useState<AcikPencere | null>(ilkPencere ?? null);
  const [suruyor, setSuruyor] = useState(false);
  const [sorun, setSorun] = useState<string | null>(null);

  /** `null` when nothing was changed, with the reason on the screen. */
  const dene = async (istek: PluginRequest): Promise<PluginReply | null> => {
    setSuruyor(true);
    setSorun(null);
    const cevap = await iste(istek);
    setSuruyor(false);
    if (cevap === null || cevap.kind === "refused") {
      setSorun(cevap === null ? m.olmadi : retMetni(m, politika.reddedildi, cevap.refusal));
      return null;
    }
    if (istek.kind !== "look_at") {
      onDegisti?.();
    }
    return cevap;
  };
  const ac = (yeni: AcikPencere) => {
    setSorun(null);
    setPencere(yeni);
  };
  const kapat = () => {
    setSorun(null);
    setPencere(null);
  };
  const yapVeKapat = async (istek: PluginRequest) => {
    if (await dene(istek)) {
      setPencere(null);
    }
  };

  const klasorSec = async () => {
    const klasor = await onKlasorSec?.();
    if (!klasor) {
      return;
    }
    ac({ tur: "kur", klasor, teklif: null });
    const cevap = await dene({ kind: "look_at", folder: klasor });
    if (cevap?.kind === "offer") {
      const teklif = cevap.offer;
      setPencere((acik) =>
        acik?.tur === "kur" && acik.klasor === klasor ? { tur: "kur", klasor, teklif } : acik,
      );
    }
  };
  const kur = async ({ folder, fingerprint, about }: PluginOffer) => {
    const cevap = await dene({ kind: "install", folder, fingerprint });
    if (cevap?.kind !== "plugins") {
      return;
    }
    // What comes next anyway: its values, or the question what it may do.
    const eklenti = cevap.plugins.find((biri) => biri.about.id === about.id);
    if (!eklenti) {
      setPencere(null);
    } else {
      setPencere({ tur: eksikMi(eklenti) ? "deger" : "ac", eklenti });
    }
  };
  const acma = (eklenti: Plugin, { okur, yazar }: Izinler): PluginRequest => ({
    kind: "switch_on",
    id: eklenti.about.id,
    fingerprint: eklenti.fingerprint,
    may_read: okur,
    may_write: yazar,
  });
  const degerleriKaydet = async (eklenti: Plugin, degerler: Record<string, string>) => {
    let son: PluginReply | null = null;
    for (const [name, value] of Object.entries(degerler)) {
      son = await dene({ kind: "set_value", id: eklenti.about.id, name, value });
      if (son === null) {
        return;
      }
    }
    const yeni =
      son?.kind === "plugins" && son.plugins.find((biri) => biri.about.id === eklenti.about.id);
    setPencere(yeni && !yeni.enabled && !eksikMi(yeni) ? { tur: "ac", eklenti: yeni } : null);
  };

  if (liste === null) {
    return okunamadi ? (
      <div role="alert">
        <p className="help">{m.okunamadi}</p>
        <IkincilDugme simge="yenile" onClick={() => void yenile()}>
          {m.yenidenDene}
        </IkincilDugme>
      </div>
    ) : (
      <p className="help" role="status">
        {m.okunuyor}
      </p>
    );
  }
  const ortak = { sorun, suruyor, onKapat: kapat };
  return (
    <>
      <div className="mcp-ust">
        <div>
          <h2>{m.baslik}</h2>
          <p>{m.ozet(liste.length, liste.filter(({ enabled }) => enabled).length)}</p>
          {kilit !== null && <KilitNedeni kimlik={NEDEN}>{kilit}</KilitNedeni>}
        </div>
        <span className="sp" />
        {onMcp && (
          <button type="button" className="btn2" onClick={onMcp}>
            <Simge ad="fis" boyut={15} />
            {m.mcpyeGit}
          </button>
        )}
        {onKlasorSec && (
          <button
            type="button"
            className="btn2 pri"
            disabled={kilit !== null}
            onClick={() => void klasorSec()}
          >
            <Simge ad="folder" boyut={14} />
            {m.klasordenKur}
          </button>
        )}
      </div>
      {!pencere && sorun && (
        <p className="dos-engel" role="alert">
          {sorun}
        </p>
      )}
      {liste.length === 0 ? (
        <div className="sgbox mcp-bos" role="status">
          <b>{m.bos}</b>
          <span>{m.bosAciklama}</span>
        </div>
      ) : (
        <ul className="sgbox ekl-liste">
          {liste.map((eklenti) => (
            <EklentiKarti
              key={eklenti.about.id}
              eklenti={eklenti}
              kilit={kilit}
              bekliyor={suruyor}
              onAnahtar={(acik) => {
                if (!acik) {
                  void dene({ kind: "switch_off", id: eklenti.about.id });
                } else {
                  ac({ tur: eksikMi(eklenti) ? "deger" : "ac", eklenti });
                }
              }}
              onYeniden={() =>
                void dene(acma(eklenti, { okur: eklenti.may_read, yazar: eklenti.may_write }))
              }
              onPencere={(tur) => ac({ tur, eklenti })}
            />
          ))}
        </ul>
      )}
      <div className="note2">
        <Simge ad="shield" boyut={14} />
        <span>{m.not}</span>
      </div>
      <span className="help">{m.kaynak}</span>
      {pencere?.tur === "kur" && (
        <KurPenceresi
          {...ortak}
          klasor={pencere.klasor}
          teklif={pencere.teklif}
          onBaska={onKlasorSec && (() => void klasorSec())}
          onKur={(teklif) => void kur(teklif)}
        />
      )}
      {pencere?.tur === "ac" && (
        <AcPenceresi
          {...ortak}
          eklenti={pencere.eklenti}
          onAc={(izinler) => void yapVeKapat(acma(pencere.eklenti, izinler))}
        />
      )}
      {pencere?.tur === "deger" && (
        <DegerPenceresi
          {...ortak}
          eklenti={pencere.eklenti}
          onKaydet={(degerler) => void degerleriKaydet(pencere.eklenti, degerler)}
        />
      )}
      {pencere?.tur === "kaldir" && (
        <KaldirPenceresi
          {...ortak}
          eklenti={pencere.eklenti}
          onKaldir={() => void yapVeKapat({ kind: "remove", id: pencere.eklenti.about.id })}
        />
      )}
    </>
  );
}

const eksikMi = ({ values }: Plugin) => values.some(({ has_value }) => !has_value);

interface EklentiKartiProps {
  eklenti: Plugin;
  kilit: string | null;
  bekliyor: boolean;
  onAnahtar: (acik: boolean) => void;
  onYeniden: () => void;
  onPencere: (tur: "ac" | "deger" | "kaldir") => void;
}

function EklentiKarti({
  eklenti,
  kilit,
  bekliyor,
  onAnahtar,
  onYeniden,
  onPencere,
}: EklentiKartiProps) {
  const m = useEklentiMetinleri();
  const { about, state, enabled, folder, values } = eklenti;
  const aciklama =
    state.kind === "ended"
      ? m.durumAciklama.ended(state.code)
      : state.kind === "changed"
        ? m.durumAciklama.changed(state.file)
        : state.kind === "not_started" || state.kind === "wrote_too_often"
          ? m.durumAciklama[state.kind]
          : null;
  const iyi = state.kind === "running" || state.kind === "ready";
  return (
    <li className="ekl-kart" aria-label={about.name}>
      <div className="ekl-bas">
        <span className="ekl-simge">
          <Simge ad="parca" boyut={18} />
        </span>
        <div className="ekl-ad">
          <b>{about.name}</b>
          <span title={folder}>
            {[about.version, about.publisher && m.yazan(about.publisher), folder]
              .filter(Boolean)
              .join(" · ")}
          </span>
        </div>
        <span className="sp" />
        <span className={iyi ? "pill mcp-onayli" : aciklama ? "pill mcp-onaysiz" : "ekl-kapali"}>
          {m.durum[state.kind]}
        </span>
        <EklentiMenusu eklenti={eklenti} onPencere={onPencere} />
        <KilitBaglami value={kilit === null ? null : NEDEN}>
          <Anahtar acik={enabled} etiket={about.name} bekliyor={bekliyor} onDegistir={onAnahtar} />
        </KilitBaglami>
      </div>
      {about.description && <p className="ekl-aciklama">{about.description}</p>}
      <EklentiIstekleri
        about={about}
        degerler={values.map(({ name }) => name)}
        izinler={enabled ? { okur: eklenti.may_read, yazar: eklenti.may_write } : null}
      />
      {aciklama && (
        <div className="ekl-uyari">
          <Simge ad="alert" boyut={14} />
          <span className="ekl-neden">{aciklama}</span>
          {enabled && state.kind !== "changed" && (
            <button type="button" className="btn2 mcp-kucuk" onClick={onYeniden}>
              {m.yenidenBaslat}
            </button>
          )}
        </div>
      )}
    </li>
  );
}

interface EklentiMenusuProps {
  eklenti: Plugin;
  onPencere: (tur: "ac" | "deger" | "kaldir") => void;
}

function EklentiMenusu({ eklenti, onPencere }: EklentiMenusuProps) {
  const m = useEklentiMetinleri();
  const { acik, dugme, menu, degistir, kapat } = useAcilirMenu();
  const { about, enabled, values } = eklenti;
  const izinSorar = about.listener?.reads || about.listener?.writes;
  const ogeler = [
    ...(enabled && izinSorar
      ? [{ simge: "shield", ad: m.izinleriDegistir, tur: "ac" } as const]
      : []),
    ...(values.length > 0 ? [{ simge: "lock", ad: m.degerleriGir, tur: "deger" } as const] : []),
    { simge: "cop", ad: m.kaldir, tur: "kaldir" } as const,
  ];
  return (
    <div className="rtn-menu">
      <SimgeDugmesi
        ref={dugme}
        simge="dots"
        boyut={15}
        etiket={m.secenekler(about.name)}
        onClick={degistir}
      />
      {acik && (
        <div
          ref={menu}
          className="acilir-kutu"
          role="menu"
          aria-label={m.secenekler(about.name)}
          onKeyDown={(olay) => oklarlaGez(olay, "[role=menuitem]")}
        >
          {ogeler.map((oge) => (
            <button
              key={oge.tur}
              type="button"
              role="menuitem"
              className="acilir-oge"
              onClick={() => {
                kapat();
                onPencere(oge.tur);
              }}
            >
              <Simge ad={oge.simge} boyut={15} />
              <span>{oge.ad}</span>
            </button>
          ))}
        </div>
      )}
    </div>
  );
}
