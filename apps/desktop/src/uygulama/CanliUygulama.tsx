import { useCallback, useEffect, useState } from "react";
import { oturumGruplari } from "../durum/oturumlar";
import { type Izin, sohbetDurumu } from "../durum/sohbet";
import { AJAN_ADLARI } from "../ortak/ajanlar";
import { Simge } from "../ortak/Simge";
import { IstekHatasi, type Istemci } from "../protokol/istemci";
import type { AgentState } from "../protokol/uretilen/AgentState";
import type { Decision } from "../protokol/uretilen/Decision";
import type { Event } from "../protokol/uretilen/Event";
import type { SessionSummary } from "../protokol/uretilen/SessionSummary";
import { AjanDurumuKarti, hazirDegilMi } from "../sohbet/AjanDurumuKarti";
import { BaglantiAcBaglami } from "../sohbet/AjanMesaji";
import { Akis } from "../sohbet/Akis";
import { claudeSatiri, IlkAcilis } from "../sohbet/IlkAcilis";
import { Kim } from "../sohbet/Kim";
import { useSohbetMetinleri } from "../sohbet/metinler";
import { SohbetEkrani } from "../sohbet/SohbetEkrani";
import { UstSerit } from "../sohbet/UstSerit";
import { YazmaKutusu } from "../sohbet/YazmaKutusu";
import { Cerceve } from "./Cerceve";
import { KenarCubugu, type SatirGrubu } from "./KenarCubugu";
import type { Kabuk } from "./kabuk";

/** The part of the client the window uses; tests pass a fake core. */
export type Cekirdek = Pick<Istemci, "baslat" | "istek" | "olaylariDinle" | "olaylariTamamla">;

/** Only Claude can be started today. */
const AJAN = "claude";

interface CanliUygulamaProps {
  cekirdek: Cekirdek;
  kabuk: Kabuk;
  simdi?: () => Date;
}

/** The last part of a folder path, as the sidebar names a project. */
function klasorAdi(yol: string): string {
  return yol.split(/[\\/]/).filter(Boolean).at(-1) ?? yol;
}

function olayEkle(onceki: Map<string, Event[]>, olay: Event): Map<string, Event[]> {
  const sonraki = new Map(onceki);
  sonraki.set(olay.session_id, [...(onceki.get(olay.session_id) ?? []), olay]);
  return sonraki;
}

/** The interface connected to the core. */
export function CanliUygulama({ cekirdek, kabuk, simdi = () => new Date() }: CanliUygulamaProps) {
  const m = useSohbetMetinleri();
  const [proje, setProje] = useState<string | null>(null);
  const [oturumlar, setOturumlar] = useState<SessionSummary[]>([]);
  const [olaylar, setOlaylar] = useState(new Map<string, Event[]>());
  const [secili, setSecili] = useState<string | null>(null);
  // Sessions started from this window can be written to; older ones are only read.
  const [kendiOturumlari, setKendiOturumlari] = useState<ReadonlySet<string>>(new Set());
  const [baslatmaHatasi, setBaslatmaHatasi] = useState<IstekHatasi | null>(null);
  const [metin, setMetin] = useState("");
  const [ajanDurumu, setAjanDurumu] = useState<AgentState | null>(null);

  const listeyiYenile = useCallback(async () => {
    const cevap = await cekirdek.istek({ method: "list_sessions" });
    if (cevap.type === "sessions") {
      setOturumlar(cevap.sessions);
    }
  }, [cekirdek]);

  const ajanlariTara = useCallback(async () => {
    const cevap = await cekirdek.istek({ method: "agent_status" });
    if (cevap.type === "agent_status") {
      setAjanDurumu(cevap.state);
    }
  }, [cekirdek]);

  useEffect(() => {
    const birak = cekirdek.olaylariDinle((olay) => setOlaylar((onceki) => olayEkle(onceki, olay)));
    const hazirla = () => Promise.all([listeyiYenile(), ajanlariTara()]);
    cekirdek.baslat().then(hazirla, (hata: unknown) => {
      console.error("phoenix: could not connect to the core", hata);
    });
    return birak;
  }, [cekirdek, listeyiYenile, ajanlariTara]);

  const durum = secili ? sohbetDurumu(olaylar.get(secili) ?? []) : null;
  const oturum = oturumlar.find((aday) => aday.session_id === secili);
  const yazilabilir = secili === null || (kendiOturumlari.has(secili) && !durum?.bitti);

  const oturumBaslat = async (istem: string) => {
    if (!proje) {
      return;
    }
    try {
      const cevap = await cekirdek.istek({
        method: "start_session",
        params: { cwd: proje, prompt: istem },
      });
      if (cevap.type === "session_started") {
        setKendiOturumlari((onceki) => new Set(onceki).add(cevap.session_id));
        setSecili(cevap.session_id);
        setBaslatmaHatasi(null);
        setMetin("");
        void listeyiYenile();
      }
    } catch (hata) {
      if (!(hata instanceof IstekHatasi)) {
        throw hata;
      }
      setBaslatmaHatasi(hata);
    }
  };

  const gonder = async () => {
    if (secili === null) {
      await oturumBaslat(metin);
      return;
    }
    // A message written while a turn runs waits for it; an idle session takes it at once.
    await cekirdek.istek({
      method: "send_message",
      params: { session_id: secili, text: metin, delivery: "queue" },
    });
    setMetin("");
  };

  const izinYanitla = async (izin: Izin, karar: Decision) => {
    await cekirdek.istek({
      method: "answer_permission",
      params: { request_id: izin.istekKimligi, fingerprint: izin.parmakIzi, decision: karar },
    });
  };

  const klasorSec = async () => {
    const yol = await kabuk.klasorSec();
    if (yol) {
      setProje(yol);
    }
  };

  const oturumSec = (kimlik: string) => {
    setSecili(kimlik);
    setBaslatmaHatasi(null);
    void cekirdek.olaylariTamamla(kimlik);
  };

  const gruplar: SatirGrubu[] = oturumGruplari(oturumlar, simdi()).map((grup) => ({
    grup: grup.grup,
    satirlar: grup.oturumlar.map((aday) => ({
      kimlik: aday.session_id,
      baslik: aday.title,
      ajanlar: [AJAN],
      rozet: null,
    })),
  }));
  const projeAdi = oturum ? klasorAdi(oturum.cwd) : proje ? klasorAdi(proje) : m.projeSecilmedi;

  return (
    <BaglantiAcBaglami value={(adres) => void kabuk.disaridaAc(adres)}>
      <Cerceve
        kenar={
          <KenarCubugu
            proje={proje ? { ad: klasorAdi(proje), yol: proje } : null}
            gruplar={gruplar}
            seciliKimlik={secili}
            ajanOzeti={null}
            kullaniciOzeti={null}
            telefonBagli={false}
            onProjeSec={() => void klasorSec()}
            onOturumSec={oturumSec}
            onYeniOturum={() => {
              setSecili(null);
              setBaslatmaHatasi(null);
            }}
          />
        }
      >
        <SohbetEkrani
          ust={
            <UstSerit
              baslik={oturum?.title ?? m.yeniOturum}
              dal={null}
              ajanlar={secili ? [AJAN] : []}
            />
          }
          yazmaKutusu={
            <YazmaKutusu
              metin={metin}
              onMetin={setMetin}
              onGonder={yazilabilir && (secili || proje) ? () => void gonder() : undefined}
              ipucu={yazilabilir ? m.ipucu(projeAdi) : m.ipucuSaltOkunur(projeAdi)}
              baglam={durum?.baglam ?? null}
              model={durum?.model ?? AJAN_ADLARI[AJAN].ad}
              cip={null}
            />
          }
        >
          {durum ? (
            <Akis ogeler={durum.ogeler} izinYanitla={yazilabilir ? izinYanitla : undefined} />
          ) : baslatmaHatasi ? (
            <BaslatmaHatasi hata={baslatmaHatasi} onYeniden={() => void oturumBaslat(metin)} />
          ) : (
            <IlkAcilis
              ajanlar={ajanDurumu ? [claudeSatiri(ajanDurumu, m)] : null}
              onKlasorSec={() => void klasorSec()}
              onYenidenTara={() => void ajanlariTara()}
            />
          )}
        </SohbetEkrani>
      </Cerceve>
    </BaglantiAcBaglami>
  );
}

function BaslatmaHatasi({ hata, onYeniden }: { hata: IstekHatasi; onYeniden: () => void }) {
  const m = useSohbetMetinleri();
  const ajanDurumu = hata.ajanDurumu;
  return (
    <div className="amsg">
      <Kim ajan={AJAN} alt={m.baslatilamadi} />
      {ajanDurumu && hazirDegilMi(ajanDurumu) ? (
        <AjanDurumuKarti ajan={AJAN} durum={ajanDurumu} onYeniden={onYeniden} />
      ) : (
        <div className="perm x4a-err" role="alert">
          <div className="phead">
            <Simge ad="alert" boyut={16} renk="var(--err)" />
            <b>{m.oturumBaslatilamadi}</b>
          </div>
          <div className="x4a-act">
            <span>{hata.message}</span>
          </div>
        </div>
      )}
    </div>
  );
}
