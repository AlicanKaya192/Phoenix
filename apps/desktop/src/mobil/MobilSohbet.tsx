import { type ReactNode, useEffect, useLayoutEffect, useMemo, useRef, useState } from "react";
import { useSecimMetinleri } from "../ajanSecimi/metinler";
import { AjanLogosu } from "../ortak/AjanLogosu";
import { AJAN_ADLARI } from "../ortak/ajanlar";
import { modelAdi } from "../ortak/modelAdi";
import { Simge } from "../ortak/Simge";
import type { SessionSummary } from "../protokol/uretilen/SessionSummary";
import { Akis } from "../sohbet/Akis";
import { AjanModelSayfasi } from "./AjanModelSayfasi";
import { sohbetHali, telefonIcin } from "./bekleyenler";
import { KullanimDugmesi, KullanimSayfasi } from "./KullanimSayfasi";
import { type MobilKabuk, sorunMu } from "./kabuk";
import { MobilYazma } from "./MobilYazma";
import { useMobilMetinleri } from "./metinler";
import { useYerAdi } from "./SohbetSatiri";
import { UstDugme } from "./UstDugme";
import type { Bilgisayar } from "./useBilgisayar";
import { useCevaplar } from "./useCevaplar";

const YOK: readonly never[] = [];
/** So close to the end the chat goes along with what comes. */
const DIPTE = 80;

interface MobilSohbetProps {
  kabuk: MobilKabuk;
  bilgisayar: Bilgisayar;
  sohbet: SessionSummary;
  onGeri: () => void;
  onMenu: () => void;
  /** The app's pages, below what is written. */
  cubuk: ReactNode;
}

/** One chat, as it goes on at the computer (v4b.py `telefon_projeler`). */
export function MobilSohbet({
  kabuk,
  bilgisayar,
  sohbet,
  onGeri,
  onMenu,
  cubuk,
}: MobilSohbetProps) {
  const m = useMobilMetinleri();
  const secim = useSecimMetinleri();
  const yeri = useYerAdi();
  const { kayitlar, kaydiGetir, cagir, yetki, hat } = bilgisayar;
  const kimlik = sohbet.session_id;
  const olaylar = kayitlar.get(kimlik);
  const durum = sohbetHali(sohbet, olaylar ?? YOK);
  const ogeler = useMemo(() => telefonIcin(durum.ogeler), [durum.ogeler]);
  const cevaplar = useCevaplar(kabuk, bilgisayar, kimlik);
  const [hata, setHata] = useState<string | null>(null);
  const [acik, setAcik] = useState<"ajan" | "kullanim" | null>(null);
  const kapat = () => setAcik(null);
  const { ajan } = durum;
  // A model just picked has the list's name until the agent says its own.
  const modelinAdi =
    bilgisayar.modeller.get(ajan)?.find(({ id }) => id === durum.model)?.name ??
    (durum.model ? modelAdi(durum.model) : "");
  const kaydir = useRef<HTMLElement>(null);
  const dipte = useRef(true);

  const eksik = olaylar === undefined && hat === "connected";
  useEffect(() => {
    if (eksik) {
      kaydiGetir(kimlik).catch((sorun: unknown) => {
        console.warn("phoenix: the chat was not read", sorun);
      });
    }
  }, [eksik, kaydiGetir, kimlik]);

  // biome-ignore lint/correctness/useExhaustiveDependencies: what came is what moves the end
  useLayoutEffect(() => sonaGit(kaydir.current, dipte.current), [olaylar]);

  // The keyboard takes half of the page away; the end stays in sight above it.
  useEffect(() => {
    const kutu = kaydir.current;
    if (!kutu || typeof ResizeObserver === "undefined") {
      return;
    }
    const gozcu = new ResizeObserver(() => sonaGit(kutu, dipte.current));
    gozcu.observe(kutu);
    return () => gozcu.disconnect();
  }, []);

  /** Whether the computer has taken it. */
  const yap = async (cagri: Parameters<typeof cagir>[0]): Promise<boolean> => {
    setHata(null);
    try {
      await cagir(cagri);
      return true;
    } catch (sorun) {
      console.warn("phoenix: the computer did not take it", sorun);
      const calisiyor = sorunMu(sorun) && sorun.kind === "refused" && sorun.why === "agent_at_work";
      setHata(calisiyor ? secim.calisiyor(AJAN_ADLARI[ajan].ad) : m.gonderilemedi);
      return false;
    }
  };

  return (
    <>
      <header className="mbl-ust">
        <UstDugme simge="solOk" etiket={m.geri} onClick={onGeri} />
        <div className="pcol mbl-genis">
          <h1 className="mbl-kisa">{sohbet.title}</h1>
          <span className={durum.turSuruyor ? "mbl-calisiyor" : undefined}>
            {[yeri(sohbet), durum.turSuruyor ? m.calisiyor : modelinAdi]
              .filter(Boolean)
              .join(" · ")}
          </span>
        </div>
        <div className="mbl-dugmeler">
          <KullanimDugmesi kota={bilgisayar.kotalar.get(ajan)} onAc={() => setAcik("kullanim")} />
          <UstDugme simge="dikNokta" etiket={m.sohbetMenusu} onClick={onMenu} />
        </div>
      </header>
      <div className="mbl-yuzey">
        <main
          className="mbl-kaydir mbl-akis"
          ref={kaydir}
          onScroll={({ currentTarget: k }) => {
            dipte.current = k.scrollHeight - k.scrollTop - k.clientHeight < DIPTE;
          }}
        >
          <Akis ogeler={ogeler} {...cevaplar} />
          {durum.kuyruk.map(({ kimlik: sira, metin }) => (
            <div key={sira} className="umsg mbl-sirada">
              {metin}
            </div>
          ))}
        </main>
        {hata && (
          <p className="mbl-hata mbl-altta" role="alert">
            <Simge ad="alert" boyut={16} />
            {hata}
          </p>
        )}
        {yetki.writes ? (
          <MobilYazma
            etiket={m.yaz}
            onGonder={(text) => {
              dipte.current = true;
              return yap({ do: "write", session_id: kimlik, text });
            }}
            onDurdur={
              durum.turSuruyor ? () => void yap({ do: "stop", session_id: kimlik }) : undefined
            }
          >
            <button
              type="button"
              className="mbl-kim"
              aria-label={`${m.ajanVeModel}: ${AJAN_ADLARI[ajan].ad} ${modelinAdi}`}
              onClick={() => setAcik("ajan")}
            >
              <AjanLogosu tur={ajan} boyut={26} halka="transparent" />
            </button>
          </MobilYazma>
        ) : (
          <p className="mbl-yazamaz">{m.yazamaz}</p>
        )}
        {cubuk}
      </div>
      {acik === "kullanim" && (
        <KullanimSayfasi
          bilgisayar={bilgisayar}
          sohbetin={{ ajan, baglam: durum.baglam }}
          onKapat={kapat}
        />
      )}
      {acik === "ajan" && (
        <AjanModelSayfasi
          bilgisayar={bilgisayar}
          ajan={ajan}
          model={durum.secilenModel}
          onModel={(secilen, { id, efforts }) =>
            void yap({
              do: "change_model",
              session_id: kimlik,
              ...(secilen !== ajan && { agent: secilen }),
              model: id,
              // How hard it works stays as it was, where the new one knows that.
              effort: durum.caba && efforts?.includes(durum.caba) ? durum.caba : null,
            })
          }
          onKapat={kapat}
        />
      )}
    </>
  );
}

function sonaGit(kutu: HTMLElement | null, dipte: boolean): void {
  if (kutu && dipte) {
    kutu.scrollTop = kutu.scrollHeight;
  }
}
