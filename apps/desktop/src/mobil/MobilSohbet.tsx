import { useEffect, useLayoutEffect, useMemo, useRef, useState } from "react";
import { AjanLogosu } from "../ortak/AjanLogosu";
import { klasorAdi, projeKlasoru } from "../ortak/projeKlasoru";
import { Simge } from "../ortak/Simge";
import type { SessionSummary } from "../protokol/uretilen/SessionSummary";
import { Akis } from "../sohbet/Akis";
import { sohbetHali, telefonIcin } from "./bekleyenler";
import type { MobilKabuk } from "./kabuk";
import { MobilYazma } from "./MobilYazma";
import { useMobilMetinleri } from "./metinler";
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
}

/** One chat, as it goes on at the computer (v4b.py `telefon_projeler`). */
export function MobilSohbet({ kabuk, bilgisayar, sohbet, onGeri }: MobilSohbetProps) {
  const m = useMobilMetinleri();
  const { kayitlar, kaydiGetir, cagir, yetki, hat } = bilgisayar;
  const kimlik = sohbet.session_id;
  const olaylar = kayitlar.get(kimlik);
  const durum = sohbetHali(sohbet, olaylar ?? YOK);
  const ogeler = useMemo(() => telefonIcin(durum.ogeler), [durum.ogeler]);
  const cevaplar = useCevaplar(kabuk, bilgisayar, kimlik);
  const [hata, setHata] = useState(false);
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
    setHata(false);
    try {
      await cagir(cagri);
      return true;
    } catch (sorun) {
      console.warn("phoenix: the computer did not take it", sorun);
      setHata(true);
      return false;
    }
  };

  return (
    <>
      <header className="mbl-ust">
        <button type="button" className="ibtn mbl-geri" aria-label={m.geri} onClick={onGeri}>
          <Simge ad="chevr" boyut={22} />
        </button>
        <div className="pcol mbl-genis">
          <h1 className="mbl-kisa">{sohbet.title}</h1>
          <span className={durum.turSuruyor ? "mbl-calisiyor" : undefined}>
            {sohbet.scratch ? m.projesiz : klasorAdi(projeKlasoru(sohbet.cwd))}
            {durum.turSuruyor && ` · ${m.calisiyor}`}
          </span>
        </div>
        <AjanLogosu tur={sohbet.agent ?? "claude"} boyut={30} halka="var(--bg)" />
      </header>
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
          {m.gonderilemedi}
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
          <span className="mbl-rozet">
            <Simge ad="shield" boyut={14} />
            <span className="mbl-kisalt">{m.siki}</span>
          </span>
        </MobilYazma>
      ) : (
        <p className="mbl-yazamaz">{m.yazamaz}</p>
      )}
    </>
  );
}

function sonaGit(kutu: HTMLElement | null, dipte: boolean): void {
  if (kutu && dipte) {
    kutu.scrollTop = kutu.scrollHeight;
  }
}
