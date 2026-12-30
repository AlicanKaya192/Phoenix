import { useState } from "react";
import { tarayiciAdimi } from "../ajanTarayicisi/adim";
import { useTarayiciMetinleri } from "../ajanTarayicisi/metinler";
import { TarayiciIzni } from "../ajanTarayicisi/TarayiciIzni";
import { bilgisayarAdimi } from "../bilgisayar/adim";
import { BilgisayarIzni } from "../bilgisayar/BilgisayarIzni";
import { useBilgisayarMetinleri } from "../bilgisayar/metinler";
import type { Izin } from "../durum/sohbet";
import { useEkipOdasiMetinleri } from "../oda/ekipOdasi/metinler";
import { AJAN_ADLARI, type AjanTuru } from "../ortak/ajanlar";
import { Simge } from "../ortak/Simge";
import { OnaysizRozeti } from "../plan/PlanSatirlari";
import type { Decision } from "../protokol/uretilen/Decision";
import { telefonAdimi } from "../telefonIsi/adim";
import { useTelefonIsiMetinleri } from "../telefonIsi/metinler";
import { TelefonIzni } from "../telefonIsi/TelefonIzni";
import { useVaultMetinleri } from "../vault/metinler";
import { aracHedefi, komutMu, odaMesaji, yazilacakNot } from "./arac";
import { useSohbetMetinleri } from "./metinler";
import { useRakamTuslari } from "./useRakamTuslari";

interface IzinKartiProps {
  izin: Izin;
  ajan: AjanTuru;
  /** The waiting card that answers the 1, 2, 3 keys; only one at a time. */
  etkin: boolean;
  /** Absent where the session cannot be answered from, such as a read-only one. */
  onYanit?: (karar: Decision) => Promise<void>;
}

interface Secenek {
  karar: Decision;
  metin: string;
}

export function IzinKarti({ izin, ajan, etkin, onYanit }: IzinKartiProps) {
  const m = useSohbetMetinleri();
  const { izin: vaultMetni } = useVaultMetinleri();
  const { izin: odaMetni } = useEkipOdasiMetinleri();
  const ajanAdi = AJAN_ADLARI[ajan].ad;
  const not = yazilacakNot(izin.arac, izin.girdi);
  const oda = odaMesaji(izin.arac, izin.girdi);
  const { kart: bilgisayarMetni } = useBilgisayarMetinleri();
  const adim = bilgisayarAdimi(izin.arac, izin.girdi);
  const { kart: tarayiciMetni } = useTarayiciMetinleri();
  const gezinme = tarayiciAdimi(izin.arac, izin.girdi);
  const telefonMetni = useTelefonIsiMetinleri();
  const telefonda = telefonAdimi(izin.arac, izin.girdi);
  const ekranIsi = adim !== null || gezinme !== null;
  const komut = komutMu(izin.arac);
  const yikici = izin.risk === "destructive";
  // Codex starts every command from the same shell, so the core never remembers one.
  const yalnizBuKomut = ajan === "codex" && komut;
  const secenekler: Secenek[] = [
    { karar: "allow_once", metin: m.birKez },
    // The core names what the answer would cover; without a name the call is asked every time.
    ...(izin.oturumKapsami === null
      ? []
      : [
          {
            karar: "allow_for_session" as const,
            metin: m.oturumdaSorma(not === null ? izin.oturumKapsami : vaultMetni.kapsam),
          },
        ]),
    ...(izin.projeKapsami
      ? [{ karar: "allow_in_project" as const, metin: m.projedeSorma(izin.projeKapsami) }]
      : []),
    { karar: "deny", metin: m.hayir(ajanAdi) },
  ];
  // For a destructive call the refusal is the answer the keyboard starts on.
  const [vurgu, setVurgu] = useState(yikici ? secenekler.length - 1 : 0);
  const [gonderiliyor, setGonderiliyor] = useState(false);
  const yanitlanabilir = onYanit !== undefined && izin.karar === null && !gonderiliyor;

  const yanitla = async (karar: Decision) => {
    if (!yanitlanabilir) {
      return;
    }
    setGonderiliyor(true);
    try {
      await onYanit(karar);
    } catch (hata) {
      console.error("phoenix: the permission answer was not accepted", hata);
      setGonderiliyor(false);
    }
  };

  useRakamTuslari(etkin && yanitlanabilir, (sira) => {
    const secenek = secenekler[sira];
    if (secenek) {
      void yanitla(secenek.karar);
    }
    return secenek !== undefined;
  });

  const baslik =
    adim !== null && adim.eylem in bilgisayarMetni
      ? bilgisayarMetni[adim.eylem as keyof typeof bilgisayarMetni](ajanAdi, adim.uygulama)
      : telefonda !== null && telefonda.eylem in telefonMetni.kart
        ? telefonMetni.kart[telefonda.eylem as keyof typeof telefonMetni.kart](
            ajanAdi,
            telefonda.uygulama ?? telefonMetni.bilinmeyenUygulama,
          )
        : gezinme !== null && gezinme.eylem in tarayiciMetni
          ? tarayiciMetni[gezinme.eylem as keyof typeof tarayiciMetni](ajanAdi, gezinme.site ?? "?")
          : oda !== null
            ? odaMetni.baslik(ajanAdi, oda.kime)
            : not !== null
              ? vaultMetni.yazmak(ajanAdi)
              : komut
                ? m.komutIstiyor(ajanAdi)
                : m.aracIstiyor(ajanAdi, izin.arac);
  const cevaplandi = izin.karar !== null;
  // Its own word: the usual one speaks of a command.
  const riskli = useBilgisayarMetinleri().riskli;
  const secili = izin.karar ? secenekler.findIndex((s) => s.karar === izin.karar) : vurgu;

  return (
    <fieldset className={cevaplandi ? "perm cevaplandi" : "perm"} aria-label={baslik}>
      <div className="phead">
        <Simge ad="shield" boyut={16} renk={cevaplandi ? undefined : "var(--accent)"} />
        <b>{baslik}</b>
        <span className="sp" />
        {yikici && (
          <span className="x4a-flag">
            <Simge ad="alert" boyut={12} kalinlik={2} />
            {komut ? m.yikiciKomut : riskli}
          </span>
        )}
        {izin.telefonaGitti && (
          <span className="faint">
            <Simge ad="phone" boyut={13} /> {m.telefonaGitti}
          </span>
        )}
        {izin.kaynak === "timeout" && <span className="faint">{m.zamanAsimi}</span>}
        {izin.kaynak === "plan" && <OnaysizRozeti />}
      </div>
      {adim !== null ? (
        <BilgisayarIzni adim={adim} />
      ) : telefonda !== null ? (
        <TelefonIzni adim={telefonda} />
      ) : gezinme !== null ? (
        <TarayiciIzni adim={gezinme} />
      ) : oda === null ? (
        <div className="cmd mono">
          {komut && <span className="faint">$ </span>}
          {aracHedefi(izin.arac, izin.girdi)}
        </div>
      ) : (
        // biome-ignore lint/a11y/noNoninteractiveTabindex: a long message is scrolled with the keyboard
        <section className="cmd perm-not" aria-label={odaMetni.metin} tabIndex={0}>
          {oda.metin}
        </section>
      )}
      {not !== null && (
        // biome-ignore lint/a11y/noNoninteractiveTabindex: a long note is scrolled with the keyboard
        <section className="cmd mono perm-not" aria-label={vaultMetni.metin} tabIndex={0}>
          {not}
        </section>
      )}
      {izin.aciklama && <div className="x4a-desc">{izin.aciklama}</div>}
      {oda !== null && !cevaplandi && <div className="x4a-desc">{odaMetni.ilk(oda.kime)}</div>}
      <div className="opts">
        {secenekler.map((secenek, sira) =>
          cevaplandi && sira !== secili ? null : (
            <button
              key={secenek.karar}
              type="button"
              className={sira === secili ? "opt sel" : "opt"}
              disabled={!yanitlanabilir}
              onClick={() => void yanitla(secenek.karar)}
              onMouseEnter={() => setVurgu(sira)}
              onFocus={() => setVurgu(sira)}
            >
              <span className="k">{sira + 1}</span>
              {secenek.metin}
            </button>
          ),
        )}
        {!cevaplandi && ((yikici && !ekranIsi) || yalnizBuKomut) && (
          <div className="x4a-note">
            <Simge ad="info" boyut={13} />
            {!yikici ? m.yalnizBuKomut : komut ? m.yikiciNot : m.herSeferNot}
          </div>
        )}
      </div>
    </fieldset>
  );
}
