import { type FormEvent, useState } from "react";
import { odagiIcerideTut, useIlkOdak } from "../ortak/pencereOdagi";
import { Simge } from "../ortak/Simge";
import type { PhoneCall } from "../protokol/uretilen/PhoneCall";
import type { SessionSummary } from "../protokol/uretilen/SessionSummary";
import { useUygulamaMetinleri } from "../uygulama/metinler";
import { AltSayfa } from "./AltSayfa";
import { geriGit, useGeri } from "./geri";
import { useMobilMetinleri } from "./metinler";
import type { Bilgisayar } from "./useBilgisayar";

interface SohbetMenusuProps {
  bilgisayar: Bilgisayar;
  sohbet: SessionSummary;
  /** It is gone, here and at the computer. */
  onSilindi: () => void;
  onKapat: () => void;
}

/** What can be done with a chat as a whole. */
export function SohbetMenusu({ bilgisayar, sohbet, onSilindi, onKapat }: SohbetMenusuProps) {
  const m = useMobilMetinleri();
  const [sayfa, setSayfa] = useState<"menu" | "ad" | "sil">("menu");
  const [gidiyor, setGidiyor] = useState(false);
  const [hata, setHata] = useState(false);
  const yap = async (cagri: PhoneCall, sonra: () => void) => {
    setGidiyor(true);
    setHata(false);
    try {
      await bilgisayar.cagir(cagri);
      sonra();
    } catch (sorun) {
      console.warn("phoenix: the chat was not changed", sorun);
      setHata(true);
      setGidiyor(false);
    }
  };
  const isaretle = (isaret: { title?: string; pinned?: boolean }) =>
    yap({ do: "mark", session_id: sohbet.session_id, ...isaret }, geriGit);
  const olmadi = (metin: string) =>
    hata && (
      <p className="mbl-hata" role="alert">
        <Simge ad="alert" boyut={16} />
        {metin}
      </p>
    );

  if (sayfa === "ad") {
    return (
      <AltSayfa baslik={m.sohbetinAdi} onKapat={onKapat}>
        <AdFormu
          ilk={sohbet.title}
          gidiyor={gidiyor}
          onKaydet={(title) => void isaretle({ title })}
        >
          {olmadi(m.degismedi)}
        </AdFormu>
      </AltSayfa>
    );
  }
  if (sayfa === "sil") {
    return (
      <AltSayfa baslik={m.silinsinMi} onKapat={onKapat}>
        <div className="mbl-soru-kutusu">
          <p>
            <b>{sohbet.title}</b>
          </p>
          <p>{m.silAciklama}</p>
          {olmadi(m.silinemedi)}
          <div className="mbl-iki">
            <button type="button" className="mbl-dugme" onClick={geriGit}>
              {m.vazgec}
            </button>
            <button
              type="button"
              className="mbl-dugme mbl-siler"
              disabled={gidiyor}
              onClick={() => void yap({ do: "delete", session_id: sohbet.session_id }, onSilindi)}
            >
              {m.sil}
            </button>
          </div>
        </div>
      </AltSayfa>
    );
  }
  return (
    <AcilirMenu baslik={sohbet.title} onKapat={onKapat}>
      {bilgisayar.yetki.writes ? (
        <>
          <Secenekler
            sabit={sohbet.pinned === true}
            onSabitle={(pinned) => void isaretle({ pinned })}
            onAdlandir={() => setSayfa("ad")}
          />
          <hr />
          <button type="button" className="mbl-secenek mbl-silme" onClick={() => setSayfa("sil")}>
            <Simge ad="cop" boyut={20} />
            <span className="mbl-kisalt">{m.sohbetiSil}</span>
          </button>
          {olmadi(m.degismedi)}
        </>
      ) : (
        <p className="mbl-alt-not">{m.yazamaz}</p>
      )}
    </AcilirMenu>
  );
}

interface SeceneklerProps {
  sabit: boolean;
  onSabitle: (sabit: boolean) => void;
  onAdlandir: () => void;
}

function Secenekler({ sabit, onSabitle, onAdlandir }: SeceneklerProps) {
  const { sohbetMenusu: s } = useUygulamaMetinleri();
  return (
    <>
      <button type="button" className="mbl-secenek" onClick={() => onSabitle(!sabit)}>
        <Simge ad="igne" boyut={20} />
        <span className="mbl-kisalt">{sabit ? s.birak : s.sabitle}</span>
      </button>
      <button type="button" className="mbl-secenek" onClick={onAdlandir}>
        <Simge ad="edit" boyut={20} />
        <span className="mbl-kisalt">{s.adlandir}</span>
      </button>
    </>
  );
}

interface AdFormuProps {
  ilk: string;
  gidiyor: boolean;
  onKaydet: (ad: string) => void;
  children: React.ReactNode;
}

function AdFormu({ ilk, gidiyor, onKaydet, children }: AdFormuProps) {
  const m = useMobilMetinleri();
  const [ad, setAd] = useState(ilk);
  const kaydet = (olay: FormEvent) => {
    olay.preventDefault();
    onKaydet(ad.trim());
  };
  return (
    <form className="mbl-soru-kutusu" onSubmit={kaydet}>
      <input
        className="mbl-kutu"
        aria-label={m.sohbetinAdi}
        value={ad}
        onChange={(olay) => setAd(olay.target.value)}
      />
      {children}
      <button
        type="submit"
        className="mbl-dugme mbl-ana"
        disabled={gidiyor || ad.trim() === "" || ad.trim() === ilk}
      >
        {m.kaydet}
      </button>
    </form>
  );
}

interface AcilirMenuProps {
  baslik: string;
  onKapat: () => void;
  children: React.ReactNode;
}

/** Hangs from the head's last button. */
function AcilirMenu({ baslik, onKapat, children }: AcilirMenuProps) {
  const menu = useIlkOdak<HTMLDivElement>();
  useGeri(true, onKapat);
  return (
    <div className="mbl-perde">
      {/* biome-ignore lint/a11y/noStaticElementInteractions: the way back closes it as well */}
      {/* biome-ignore lint/a11y/useKeyWithClickEvents: Escape does the same */}
      <div className="mbl-perde-arka mbl-perde-acik" onClick={geriGit} />
      <div
        ref={menu}
        className="mbl-menu"
        role="dialog"
        aria-modal="true"
        aria-label={baslik}
        tabIndex={-1}
        onKeyDown={(olay) => {
          odagiIcerideTut(olay);
          if (olay.key === "Escape") {
            geriGit();
          }
        }}
      >
        {children}
      </div>
    </div>
  );
}
