import type { Oge } from "../durum/sohbet";
import type { DraftRow } from "../protokol/uretilen/DraftRow";
import { Akis } from "../sohbet/Akis";
import { useSohbetMetinleri } from "../sohbet/metinler";
import { SohbetEkrani } from "../sohbet/SohbetEkrani";
import { UstSerit } from "../sohbet/UstSerit";
import { YazmaKutusu } from "../sohbet/YazmaKutusu";
import { Cerceve } from "../uygulama/Cerceve";
import { KenarCubugu } from "../uygulama/KenarCubugu";
import * as veri from "../uygulama/tasarimVerisi";
import { AyarTaslagiBaglami, type TaslakIslevleri } from "./taslakDurumu";

// v5d.py `draft_card`. Phoenix has no setting for the chat's width and counts the text's size in
// percent, so the design's first draft is told with the settings there are.

const hicbirSey = () => {};

const ISLEVLER: TaslakIslevleri = {
  simdi: {
    theme: { setting: "theme", value: "phoenix" },
    text_size: { setting: "text_size", value: 100 },
    density: { setting: "density", value: "balanced" },
    code_font: { setting: "code_font", value: "jetbrains_mono" },
    smooth_transitions: { setting: "smooth_transitions", value: true },
    ember_glow: { setting: "ember_glow", value: true },
    reduced_motion: { setting: "reduced_motion", value: false },
    glass: { setting: "glass", value: false },
  },
  yanitla: async () => {},
  sayfaAc: hicbirSey,
};

const KARMA: DraftRow[] = [
  { kind: "change", to: { setting: "text_size", value: 110 } },
  { kind: "change", to: { setting: "density", value: "airy" } },
  {
    kind: "locked",
    area: "permission_cards",
    name: "permission_cards",
    value: "Her seferinde sor",
  },
];

const LISTE_DISI: DraftRow[] = [
  { kind: "locked", area: "hooks", name: "hooks", value: "commit öncesi npm run lint" },
  { kind: "locked", area: "routines", name: "routines", value: "her gece 02:00 · pytest -q" },
];

const ogeler = (soru: string, cevap: string, satirlar: DraftRow[]): Oge[] => [
  { tur: "kullanici", kimlik: 1, metin: soru },
  {
    tur: "ajan",
    kimlik: 2,
    ajan: "claude",
    alt: "Opus 5.5 · ayar taslağı hazırladı",
    parcalar: [
      { tur: "metin", metin: cevap },
      {
        tur: "ayarTaslagi",
        taslakKimligi: "taslak-1",
        parmakIzi: "ornek",
        satirlar,
        sonuc: null,
        eskidi: false,
        yerineGecti: false,
      },
    ],
  },
];

const KARMA_SOHBETI = ogeler(
  "Yazıyı biraz büyüt, satırları seyrelt. Onay kartları da artık çıkmasın.",
  "Görünüm için iki değişiklik hazırladım. Onay kartlarını taslakla kapatamam.",
  KARMA,
);

const LISTE_DISI_SOHBETI = ogeler(
  "Her commit'ten önce lint çalıştıran bir kanca ekle, rutinlere de gece testini koy.",
  "İkisini de taslak olarak hazırladım ama taslakla kaydedilemiyor.",
  LISTE_DISI,
);

/** A draft with a locked row, or one with nothing that can be saved. */
export function TaslakTasarimi({ listeDisi = false }: { listeDisi?: boolean }) {
  return <OrnekSohbet ogeler={listeDisi ? LISTE_DISI_SOHBETI : KARMA_SOHBETI} />;
}

/** The window around a chat with these in it. */
export function OrnekSohbet({ ogeler }: { ogeler: Oge[] }) {
  const m = useSohbetMetinleri();
  return (
    <Cerceve
      kenar={
        <KenarCubugu
          proje={veri.PROJE}
          gruplar={veri.OTURUM_GRUPLARI}
          seciliKimlik={veri.SECILI_OTURUM}
          ajanOzeti={veri.AJAN_OZETI}
          telefonBagli
        />
      }
    >
      <SohbetEkrani
        ust={<UstSerit baslik={veri.BASLIK} dal={veri.DAL} ajanlar={["claude", "codex"]} />}
        yazmaKutusu={
          <YazmaKutusu
            metin=""
            onMetin={hicbirSey}
            onGonder={hicbirSey}
            ipucu={m.ipucu(veri.PROJE.ad)}
            baglam={veri.BAGLAM}
            model={veri.MODEL}
            cip={null}
          />
        }
      >
        <AyarTaslagiBaglami value={ISLEVLER}>
          <Akis ogeler={ogeler} />
        </AyarTaslagiBaglami>
      </SohbetEkrani>
    </Cerceve>
  );
}
