import { useCallback, useEffect, useMemo, useState } from "react";
import { klasorAdi, projeKlasoru } from "../ortak/projeKlasoru";
import type { Istemci } from "../protokol/istemci";
import type { SessionSummary } from "../protokol/uretilen/SessionSummary";
import { useDosyaVerisi } from "./dosyalar/useDosyaVerisi";
import { bekleyenKartlar, type EkipVerisi, ekipKenarlari, sonMesajlar } from "./ekip";
import { CanliEkipOdasi } from "./ekipOdasi/CanliEkipOdasi";
import { odaHareketi } from "./ekipOdasi/odaVerisi";
import { KontrolOdasi, type OdaSekmesi } from "./KontrolOdasi";
import { KullanimSekmesi, useHarcama } from "./KullanimSekmesi";
import { ajanlarArasi, ajanSatirlari, etkinlikler, type OturumOlaylari } from "./odaDurumu";
import { CanliPano } from "./pano/CanliPano";
import { useBilgisayar } from "./useBilgisayar";

interface CanliOdaProps
  extends Pick<EkipVerisi, "izinYanitla" | "sirYanitla" | "soruYanitla" | "planYanitla" | "simdi"> {
  cekirdek: Pick<Istemci, "istek" | "olaylariTamamla">;
  proje: string | null;
  /** The chat's folder: its files are followed and its disk measured. */
  klasor: string | null;
  /** Phoenix's own sessions, as the core listed them last. */
  oturumlar: readonly SessionSummary[];
  olaylar: OturumOlaylari;
  /** Asked whenever it is another one: it has to stay the same between two drawings. */
  onListeyiYenile: () => Promise<unknown>;
  onKapat: () => void;
  /** Opens a file's difference in the chat; absent where no chat is open. */
  onFarkiAc?: (yol: string) => void;
  /** Leaves the room for a session's chat. */
  onOturumuAc?: (kimlik: string) => void;
}

/** The control room fed by the core. */
export function CanliOda({
  cekirdek,
  proje,
  klasor,
  oturumlar,
  olaylar,
  onListeyiYenile,
  onKapat,
  onFarkiAc,
  onOturumuAc,
  ...eylemler
}: CanliOdaProps) {
  const [sinir, setSinir] = useState<number | null>(null);
  const [durduruldu, setDurduruldu] = useState(false);
  const olcumler = useBilgisayar(cekirdek, klasor);
  const [sekme, setSekme] = useState<OdaSekmesi | null>(null);
  const bitenTur = useMemo(
    () => [...olaylar.values()].flat().filter((olay) => olay.type === "turn_finished").length,
    [olaylar],
  );
  const dosyalar = useDosyaVerisi(cekirdek, {
    klasor,
    oturumlar,
    olaylar,
    gorunen: sekme === "dosyalar" ? "sekme" : sekme === null || sekme === "ajanlar" ? "kart" : null,
    simdi: eylemler.simdi,
    onFarkiAc,
  });
  const harcama = useHarcama(cekirdek, sekme === "kullanim", bitenTur, eylemler.simdi);

  const sinirlariOku = useCallback(async () => {
    const cevap = await cekirdek.istek({ method: "get_agent_limits" });
    if (cevap.type === "agent_limits") {
      setSinir(cevap.limits.max_running_turns);
      setDurduruldu(cevap.paused);
    }
  }, [cekirdek]);

  useEffect(() => {
    void sinirlariOku();
  }, [sinirlariOku]);

  // The list says which sessions run; a start seen since then makes it old.
  const baslangicSayisi = useMemo(
    () => [...olaylar.values()].flat().filter((olay) => olay.type === "session_started").length,
    [olaylar],
  );
  // biome-ignore lint/correctness/useExhaustiveDependencies: a new start is the reason to ask again
  useEffect(() => {
    void onListeyiYenile();
  }, [onListeyiYenile, baslangicSayisi]);

  // The window may have opened after these sessions began.
  const calisanlar = oturumlar
    .filter((oturum) => oturum.running)
    .map((oturum) => oturum.session_id)
    .sort()
    .join(" ");
  useEffect(() => {
    for (const kimlik of calisanlar.split(" ").filter(Boolean)) {
      void cekirdek.olaylariTamamla(kimlik);
    }
  }, [cekirdek, calisanlar]);

  const hareket = useMemo(() => odaHareketi(olaylar), [olaylar]);

  const hepsineSoyle = async (method: "pause_all" | "resume_all") => {
    await cekirdek.istek({ method });
    await sinirlariOku();
  };

  const ajanlar = ajanSatirlari(oturumlar, olaylar);
  // A chat without a project has a temporary folder, which is no project either.
  const gecici = oturumlar.some((oturum) => oturum.scratch && oturum.cwd === klasor);
  const projesi = klasor === null || gecici ? null : projeKlasoru(klasor);
  const ekip: EkipVerisi = {
    ...eylemler,
    kenarlar: ekipKenarlari(
      ajanlar.map((ajan) => ajan.kimlik),
      olaylar,
    ),
    ayrinti: (kimlik) => ({
      mesajlar: sonMesajlar(kimlik, oturumlar, olaylar),
      kartlar: bekleyenKartlar(olaylar.get(kimlik) ?? [], "claude"),
    }),
    olayAnlari: (kimlik) => (olaylar.get(kimlik) ?? []).map((olay) => olay.at_ms),
  };

  return (
    <KontrolOdasi
      proje={proje}
      ajanlar={ajanlar}
      ekip={ekip}
      ekipOdasi={(secici) => (
        <CanliEkipOdasi
          key={projesi}
          cekirdek={cekirdek}
          secici={secici}
          klasor={projesi}
          proje={projesi && klasorAdi(projesi)}
          hareket={hareket}
          simdi={eylemler.simdi}
        />
      )}
      dosyalar={dosyalar}
      olcumler={olcumler}
      kullanim={
        <KullanimSekmesi
          harcama={harcama}
          oturumAjani={(kimlik) =>
            oturumlar.find((oturum) => oturum.session_id === kimlik)?.agent ?? null
          }
          simdi={eylemler.simdi()}
        />
      }
      pano={
        <CanliPano
          key={projesi}
          cekirdek={cekirdek}
          klasor={projesi}
          proje={projesi && klasorAdi(projesi)}
          calisanlar={ajanlar}
          oturumlar={oturumlar}
          onListeyiYenile={onListeyiYenile}
          onOturumuAc={onOturumuAc}
        />
      }
      onSekme={setSekme}
      mesajlar={ajanlarArasi(oturumlar, olaylar)}
      etkinlikler={etkinlikler(oturumlar, olaylar)}
      sinir={sinir}
      durduruldu={durduruldu}
      onHepsiniDurdur={() => void hepsineSoyle("pause_all")}
      onSurdur={() => void hepsineSoyle("resume_all")}
      onKapat={onKapat}
    />
  );
}
