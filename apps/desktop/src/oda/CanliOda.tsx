import { useCallback, useEffect, useMemo, useState } from "react";
import type { Istemci } from "../protokol/istemci";
import type { SessionSummary } from "../protokol/uretilen/SessionSummary";
import { KontrolOdasi } from "./KontrolOdasi";
import { ajanlarArasi, ajanSatirlari, etkinlikler, type OturumOlaylari } from "./odaDurumu";

interface CanliOdaProps {
  cekirdek: Pick<Istemci, "istek" | "olaylariTamamla">;
  proje: string | null;
  /** Phoenix's own sessions, as the core listed them last. */
  oturumlar: readonly SessionSummary[];
  olaylar: OturumOlaylari;
  onListeyiYenile: () => Promise<void>;
  onKapat: () => void;
}

/** The control room fed by the core. */
export function CanliOda({
  cekirdek,
  proje,
  oturumlar,
  olaylar,
  onListeyiYenile,
  onKapat,
}: CanliOdaProps) {
  const [sinir, setSinir] = useState<number | null>(null);
  const [durduruldu, setDurduruldu] = useState(false);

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

  const hepsineSoyle = async (method: "pause_all" | "resume_all") => {
    await cekirdek.istek({ method });
    await sinirlariOku();
  };

  return (
    <KontrolOdasi
      proje={proje}
      ajanlar={ajanSatirlari(oturumlar, olaylar)}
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
