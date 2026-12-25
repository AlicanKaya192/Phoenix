import { AjanModelMenusu } from "../ajanSecimi/AjanModelMenusu";
import { DevirBaglami } from "../devir/baglam";
import type { Oge } from "../durum/sohbet";
import type { PlanLine } from "../protokol/uretilen/PlanLine";
import { Akis } from "../sohbet/Akis";
import { SohbetEkrani } from "../sohbet/SohbetEkrani";
import { UstSerit } from "../sohbet/UstSerit";
import { type AjanSecici, YazmaKutusu } from "../sohbet/YazmaKutusu";
import { Cerceve } from "../uygulama/Cerceve";
import { KenarCubugu } from "../uygulama/KenarCubugu";
import * as veri from "../uygulama/tasarimVerisi";
import { gosterilenPlan, PlanPaneliBaglami } from "./acikPlan";
import { planIpucu, usePlanMetinleri } from "./metinler";
import { PlanPaneli } from "./PlanPaneli";

// v5d.py `plan_gate`.

const hicbirSey = () => {};
const hicbirSeyYapma = async () => {};
const ONAY_ANI = new Date(2026, 11, 17, 14, 52);

const ISLEVLER = {
  sonuc: () => null,
  baslik: () => null,
  onAc: hicbirSey,
  onYenidenDevret: hicbirSey,
  simdi: new Date(2026, 11, 17, 15, 4),
};

const satir = (text: string, yol: string, mark: PlanLine["mark"]): PlanLine => ({
  text,
  paths: [yol],
  mark,
});

const KONUM = ["Konum sınıfına satır ve kaydırma alanlarını ekle", "app/ders/konum.py"] as const;
const OYNATICI = ["geri_yukle() konumu eksiksiz saklasın", "app/ders/oynatici.py"] as const;
const TEST = ["Derse dönüş senaryosunu test et", "tests/test_geri_tusu.py"] as const;
const GUNLUK = ["CHANGELOG.md'ye 2.1.1 için tek satır ekle", "CHANGELOG.md"] as const;
const GOC = [
  "Eski kayıtlara kaydırma alanını ekleyen göç betiği yaz",
  "scripts/kayit_gocu.py",
] as const;

const ILK_PLAN = [
  satir(...KONUM, "new"),
  satir(...OYNATICI, "new"),
  satir(...TEST, "new"),
  satir(...GUNLUK, "new"),
];

const BEKLEYEN: Oge[] = [
  { tur: "kullanici", kimlik: 1, metin: "Geri tuşu sorununu çöz; önce planı göster." },
  {
    tur: "ajan",
    kimlik: 2,
    ajan: "claude",
    alt: "Opus 5.5 · plan hazırladı",
    parcalar: [
      {
        tur: "plan",
        istekKimligi: "plan-1",
        parmakIzi: "ornek",
        satirlar: ILK_PLAN,
        not: null,
        onceki: null,
        onay: null,
        kaynak: null,
      },
    ],
  },
  {
    tur: "ajan",
    kimlik: 3,
    ajan: "codex",
    alt: "gpt-5-codex · onay bekliyor",
    parcalar: [
      {
        tur: "onaysiz",
        arac: "fileChange",
        girdi: { changes: [{ path: "app/ders/konum.py" }] },
        adim: 1,
      },
    ],
  },
];

const arac = (yol: string, ozet: string) => ({
  kimlik: yol,
  ad: "fileChange",
  girdi: { changes: [{ path: yol }] },
  bitti: true,
  hatali: false,
  ozet,
});

const DEGISEN: Oge[] = [
  { tur: "planOnayi", kimlik: 1, adim: ILK_PLAN.length, anMs: ONAY_ANI.getTime() },
  {
    tur: "ajan",
    kimlik: 2,
    ajan: "codex",
    alt: "gpt-5-codex · 2 adım bitti",
    parcalar: [
      {
        tur: "araclar",
        araclar: [arac("app/ders/konum.py", "+6"), arac("app/ders/oynatici.py", "+9 −2")],
        sureMs: null,
      },
    ],
  },
  {
    tur: "ajan",
    kimlik: 3,
    ajan: "claude",
    alt: "Opus 5.5 · planı değiştirdi",
    parcalar: [
      {
        tur: "plan",
        istekKimligi: "plan-2",
        parmakIzi: "ornek",
        satirlar: [
          satir(...KONUM, "finished"),
          satir(...OYNATICI, "finished"),
          satir(...GOC, "added"),
          satir(...TEST, "kept"),
          satir(...GUNLUK, "kept"),
        ],
        not: "Codex eski kayıtlarda kaydırma alanı olmadığını buldu; Claude plana bir adım ekledi.",
        onceki: { satirlar: ILK_PLAN, anMs: ONAY_ANI.getTime() },
        onay: null,
        kaynak: null,
      },
    ],
  },
];

const SECICI: AjanSecici = {
  etiket: veri.MODEL,
  caba: null,
  menu: () => (
    <AjanModelMenusu
      raporlar={veri.MENU_RAPORLARI.filter(({ agent }) => agent === "claude")}
      secilenAjan="claude"
      secilenModel={null}
      secilenCaba={null}
      listeler={veri.MODEL_LISTELERI}
      onAjan={hicbirSey}
      onModel={hicbirSey}
      onCaba={hicbirSey}
      onBak={hicbirSey}
      onListele={hicbirSey}
      onYenidenTara={hicbirSey}
      onHesaplar={hicbirSey}
    />
  ),
};

/** The step that was added to the plan, as `bloklar.ts` names its row. */
const SECILEN_ADIM = {
  blok: `${GOC.join(" | ")} | eklendi`,
  metin: `3 | ${GOC.join(" | ")} | eklendi`,
};

interface PlanTasarimiProps {
  degisti?: boolean;
  /** The plan is open beside the chat, there with a comment being written on a step. */
  panel?: "acik" | "yorum";
}

/** A plan that waits for its first yes, or one that changed after it. */
export function PlanTasarimi({ degisti = false, panel }: PlanTasarimiProps) {
  const m = usePlanMetinleri();
  const hal = degisti ? "yeniden" : "bekliyor";
  const ogeler = degisti ? DEGISEN : BEKLEYEN;
  const plan = panel ? gosterilenPlan(ogeler, null) : null;
  return (
    <DevirBaglami value={ISLEVLER}>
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
              ipucu={planIpucu(m, hal, false, veri.PROJE.ad) ?? ""}
              baglam={veri.BAGLAM}
              model={veri.MODEL}
              cip={null}
            />
          }
        >
          <PlanPaneliBaglami value={{ acik: plan?.istekKimligi ?? null, ac: hicbirSey }}>
            <Akis ogeler={ogeler} planYanitla={hicbirSeyYapma} />
          </PlanPaneliBaglami>
        </SohbetEkrani>
        {plan && (
          <PlanPaneli
            plan={plan}
            onKapat={hicbirSey}
            yorum={{
              ajan: "claude",
              onGonder: hicbirSeyYapma,
              secici: SECICI,
              calisiyor: panel === "yorum",
            }}
            ilkSecim={panel === "yorum" ? SECILEN_ADIM : undefined}
          />
        )}
      </Cerceve>
    </DevirBaglami>
  );
}
