import { DosyadanAl, type OkunanDosya } from "../kurallar/DosyadanAl";
import { KurallarSayfasi } from "../kurallar/KurallarSayfasi";
import { ORNEK_CEKIRDEK } from "../sorulanModel/ornekModeller";
import { EkipSayfasi } from "./EkipSayfasi";
import { ETKISIZ_EYLEMLER, ORNEK_EKIP } from "./ornekEkip";

const ETKISIZ = () => {};
const PROJE = "C:/kod/odyssey";

const ONIZLEME = `These are the user's rules. Where two conflict, the earlier section wins.

## General rules (3)
1. Cevaplar Türkçe; İngilizce terimin yanına Türkçesini yaz.
2. İzinsiz dosya silme yok; silmeden önce yolu ve nedeni yaz.
3. Sır, anahtar ve token hiçbir dosyaya ve mesaja yazılmaz.`;

const OKUNAN: OkunanDosya = {
  yol: `${PROJE}/AGENTS.md`,
  adaylar: [
    { text: "Testler pytest -q ile çalıştırılır.", revealed: null },
    { text: "Ders verisi app/ders/veri/ dışına yazılmaz.", revealed: null },
    { text: "Arayüz metinleri Türkçe; anahtarlar tr.json dosyasında durur.", revealed: null },
    { text: "Yeni ekranda geri tuşu davranışı test edilir.", revealed: null },
    {
      text: "Sürüm notunu\u200b CHANGELOG.md dosyasına ekle.",
      revealed: "Sürüm notunu<U+200B> CHANGELOG.md dosyasına ekle.",
    },
  ],
};

/** The design's frames of the agents, the roles and the rules, and of rules out of a file. */
export const EKIP_EKRANLARI = ["ajanlar", "roller", "kurallar", "kurallar-dosyadan"] as const;
export type EkipEkrani = (typeof EKIP_EKRANLARI)[number];

export function EkipTasarimi({ ekran }: { ekran: EkipEkrani }) {
  if (ekran === "ajanlar" || ekran === "roller") {
    return (
      <EkipSayfasi
        cekirdek={ORNEK_CEKIRDEK}
        ekip={ORNEK_EKIP}
        eylemler={ETKISIZ_EYLEMLER}
        ilkBolum={ekran}
      />
    );
  }
  return (
    <KurallarSayfasi
      kurallar={ORNEK_EKIP.kurallar}
      tanimlar={ORNEK_EKIP.tanimlar}
      projeler={[PROJE]}
      kapsam="genel"
      proje={PROJE}
      onizleme={{ ajan: null, metin: ONIZLEME }}
      eylemler={{
        kapsamSec: ETKISIZ,
        projeSec: ETKISIZ,
        kaydet: ETKISIZ,
        sil: ETKISIZ,
        onizle: ETKISIZ,
        dosyadanAl: ETKISIZ,
      }}
    >
      {ekran === "kurallar-dosyadan" && (
        <DosyadanAl
          proje={PROJE}
          oku={async () => OKUNAN.adaylar}
          al={async () => {}}
          onKapat={ETKISIZ}
          ilk={OKUNAN}
        />
      )}
    </KurallarSayfasi>
  );
}
