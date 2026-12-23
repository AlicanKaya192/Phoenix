import { useCallback, useEffect, useState } from "react";
import { KayitHatasi } from "../ayarlar/GuvenlikSayfasi";
import { useAyarMetinleri } from "../ayarlar/metinler";
import { neden } from "../ayarlar/neden";
import { type EkipCekirdegi, useEkip } from "../ekip/useEkip";
import type { SessionSummary } from "../protokol/uretilen/SessionSummary";
import { DosyadanAl } from "./DosyadanAl";
import { type KuralKapsami, KurallarSayfasi } from "./KurallarSayfasi";
import { ayniKlasor, kuralProjeleri } from "./klasor";

/** The rules with the core behind them; the preview is the very text an agent would be given. */
export function CanliKurallar({ cekirdek }: { cekirdek: EkipCekirdegi }) {
  const a = useAyarMetinleri();
  const { ekip, hata, eylemler, oku } = useEkip(cekirdek);
  const [oturumlar, setOturumlar] = useState<readonly SessionSummary[]>([]);
  const [kapsam, setKapsam] = useState<KuralKapsami>("genel");
  const [secilenProje, setSecilenProje] = useState<string | null>(null);
  const [bakilan, setBakilan] = useState<string | null>(null);
  const [metin, setMetin] = useState("");
  const [okumaHatasi, setOkumaHatasi] = useState<string | null>(null);
  const [dosyadan, setDosyadan] = useState(false);

  useEffect(() => {
    cekirdek
      .istek({ method: "list_sessions" })
      .then((cevap) => {
        if (cevap.type === "sessions") {
          setOturumlar(cevap.sessions);
        }
      })
      .catch((sorun: unknown) => setOkumaHatasi(neden(sorun)));
  }, [cekirdek]);

  const projeler = kuralProjeleri(oturumlar, ekip?.kurallar ?? []);
  const proje =
    projeler.find((klasor) => secilenProje !== null && ayniKlasor(klasor, secilenProje)) ??
    projeler[0] ??
    null;
  const ajan = ekip?.tanimlar.some(({ id }) => id === bakilan) ? bakilan : null;
  const klasor = kapsam === "proje" ? (proje ?? "") : "";

  // biome-ignore lint/correctness/useExhaustiveDependencies: what the core holds has changed with `ekip`
  useEffect(() => {
    let eskidi = false;
    cekirdek
      .istek({ method: "preview_instructions", params: { definition_id: ajan, cwd: klasor } })
      .then((cevap) => {
        if (!eskidi && cevap.type === "instructions") {
          setMetin(cevap.text);
        }
      })
      .catch((sorun: unknown) => {
        if (!eskidi) {
          setOkumaHatasi(neden(sorun));
        }
      });
    return () => {
      eskidi = true;
    };
  }, [cekirdek, ajan, klasor, ekip]);

  const dosyayiOku = useCallback(
    async (path: string) => {
      const cevap = await cekirdek.istek({ method: "read_guideline_file", params: { path } });
      return cevap.type === "guideline_file" ? cevap.candidates : [];
    },
    [cekirdek],
  );

  const sorun = hata
    ? { baslik: hata.okurken ? a.okunamadi : a.kaydedilemedi, neden: hata.neden }
    : okumaHatasi !== null
      ? { baslik: a.okunamadi, neden: okumaHatasi }
      : null;
  const hataKarti = sorun && <KayitHatasi baslik={sorun.baslik} neden={sorun.neden} />;
  if (!ekip) {
    return hataKarti;
  }
  return (
    <KurallarSayfasi
      kurallar={ekip.kurallar}
      tanimlar={ekip.tanimlar}
      projeler={projeler}
      kapsam={kapsam}
      proje={proje}
      onizleme={{ ajan, metin }}
      hata={hataKarti}
      eylemler={{
        kapsamSec: setKapsam,
        projeSec: setSecilenProje,
        kaydet: eylemler.kuralKaydet,
        sil: eylemler.kuralSil,
        onizle: setBakilan,
        dosyadanAl: () => setDosyadan(true),
      }}
    >
      {dosyadan && proje !== null && (
        <DosyadanAl
          proje={proje}
          oku={dosyayiOku}
          al={async (path, texts) => {
            await cekirdek.istek({
              method: "import_guidelines",
              params: { path, project: proje, texts },
            });
            await oku();
            setKapsam("proje");
          }}
          onKapat={() => setDosyadan(false)}
        />
      )}
    </KurallarSayfasi>
  );
}
