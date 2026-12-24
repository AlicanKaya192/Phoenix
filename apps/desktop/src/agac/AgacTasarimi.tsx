import { useState } from "react";
import { DevirBaglami } from "../devir/baglam";
import { CevapEylemleri } from "../devir/CevapEylemleri";
import { type CatalBasi, catalBasi, type Oge } from "../durum/sohbet";
import type { AskedModel } from "../protokol/uretilen/AskedModel";
import type { SessionTree } from "../protokol/uretilen/SessionTree";
import { Akis } from "../sohbet/Akis";
import { useSohbetMetinleri } from "../sohbet/metinler";
import { SohbetEkrani } from "../sohbet/SohbetEkrani";
import { UstSerit } from "../sohbet/UstSerit";
import { YazmaKutusu } from "../sohbet/YazmaKutusu";
import { ORNEK_CEKIRDEK } from "../sorulanModel/ornekModeller";
import { SorulanModelSecimi } from "../sorulanModel/SorulanModelSecimi";
import { Cerceve } from "../uygulama/Cerceve";
import { KenarCubugu, type SatirGrubu } from "../uygulama/KenarCubugu";
import * as veri from "../uygulama/tasarimVerisi";
import { CatalBandi } from "./CatalBandi";
import { useAgacMetinleri } from "./metinler";
import { OturumAgaci } from "./OturumAgaci";

// v5d.py `tree`: a session with two branches, and the first of them opened.

const hicbirSey = () => {};
const saat = (dakika: number) => new Date(2026, 11, 18, 14, dakika).getTime();
const SIMDI = new Date(2026, 11, 18, 15, 0);
const CATAL = "catal-son-deger";
const CATAL_BASLIGI = "kaydırma için son değer";

const AGAC: SessionTree = {
  branches: [
    {
      session_id: veri.SECILI_OTURUM,
      title: veri.BASLIK,
      depth: 0,
      from_at_ms: null,
      messages: 18,
      removed: false,
      summary: null,
      summary_tokens: null,
    },
    {
      session_id: CATAL,
      title: CATAL_BASLIGI,
      depth: 1,
      from_at_ms: saat(52),
      messages: 6,
      removed: false,
      summary: {
        text: "Kaydırma yoksa son bilinen değer kullanıldı; 2 test eklendi, ikisi de geçti.",
        model: "claude-sonnet-5-5",
        tokens: 1_600,
        at_ms: saat(59),
        outdated: false,
      },
      summary_tokens: 1_600,
    },
    {
      session_id: "catal-ayri-tablo",
      title: "konumu ayrı tabloda tut",
      depth: 1,
      from_at_ms: saat(52),
      messages: 3,
      removed: false,
      summary: null,
      summary_tokens: 2_000,
    },
  ],
  lineage: [
    {
      session_id: veri.SECILI_OTURUM,
      agent: "claude",
      name: "Planlayıcı",
      depth: 0,
      at_ms: saat(51),
      started_by: { kind: "user" },
    },
    {
      session_id: "uygulayici",
      agent: "codex",
      name: "Uygulayıcı",
      depth: 1,
      at_ms: saat(52),
      started_by: { kind: "handoff", from_agent: "claude" },
    },
    {
      session_id: "belgeci",
      agent: "gemini",
      name: "Belgeci",
      depth: 1,
      at_ms: saat(54),
      started_by: { kind: "handoff", from_agent: "claude" },
    },
  ],
};

const SORUN =
  "Sorun `DersOynatici.geri_yukle()` içinde: konum yalnızca adım numarası olarak saklanıyor, satır ve kaydırma kayboluyor.";
const ISTEK =
  "Menüden açılan ekranlardan derse dönünce oynatıcı başa sarıyor. Codex düzeltsin, Claude incelesin.";

const ASIL_OGELER: Oge[] = [
  { tur: "kullanici", kimlik: 1, metin: ISTEK },
  {
    tur: "ajan",
    kimlik: 2,
    ajan: "claude",
    alt: "Opus 5.5 · planlıyor",
    parcalar: [{ tur: "metin", seq: 2, metin: `${SORUN} Düzeltmeyi Codex'e devrediyorum.` }],
  },
  { tur: "devir", kimlik: 3, kimden: "claude", kime: "codex", saat: "14:52" },
  {
    tur: "ajan",
    kimlik: 4,
    ajan: "codex",
    alt: "gpt-5-codex · uyguluyor",
    parcalar: [
      {
        tur: "metin",
        metin:
          "Konumu adım, satır ve kaydırmayla birlikte saklıyorum; `tests/test_geri_tusu.py` ekliyorum.",
      },
    ],
  },
];

const BASLANGIC: CatalBasi = {
  tur: "catal",
  kimlik: 1,
  ajan: "claude",
  anMs: saat(58),
  asil: veri.SECILI_OTURUM,
  mesajMs: saat(52),
  mesajlar: [
    { from: { kind: "user" }, text: ISTEK },
    { from: { kind: "agent", agent: "claude" }, text: SORUN },
  ],
  disaridaKalan: 0,
  kopya: true,
};

const CATAL_OGELERI: Oge[] = [
  BASLANGIC,
  {
    tur: "kullanici",
    kimlik: 2,
    metin: "Bu dalda kaydırma yoksa 0 yerine son bilinen değeri kullan.",
  },
  {
    tur: "ajan",
    kimlik: 3,
    ajan: "claude",
    alt: "Opus 5.5 · planlıyor",
    parcalar: [
      {
        tur: "metin",
        metin:
          "Son bilinen kaydırmayı `Durum.son_konum()` veriyor; boş dönerse dersin başına gideceğim. Asıl oturumdaki Codex işi bu daldan etkilenmez.",
      },
    ],
  },
];

/** The sidebar with the branch under the session it came from. */
const CATALLI_GRUPLAR: SatirGrubu[] = veri.OTURUM_GRUPLARI.map((grup) => ({
  ...grup,
  satirlar: grup.satirlar.flatMap((satir) =>
    satir.kimlik === veri.SECILI_OTURUM
      ? [
          satir,
          {
            kimlik: CATAL,
            baslik: `Çatal: ${CATAL_BASLIGI}`,
            ajanlar: ["claude" as const],
            rozet: null,
            catal: true,
            derinlik: 1,
          },
        ]
      : [satir],
  ),
}));

export function AgacTasarimi({ catal = false }: { catal?: boolean }) {
  const m = useSohbetMetinleri();
  const [ozetlenen, setOzetlenen] = useState<string | null>(null);
  const agacMetinleri = useAgacMetinleri();
  const [ozetleyen, setOzetleyen] = useState<AskedModel>({
    agent: "gemini",
    model: "gemini-4-flash",
  });
  const ogeler = catal ? CATAL_OGELERI : ASIL_OGELER;
  const bas = catalBasi({ ogeler });
  return (
    <DevirBaglami
      value={{
        sonuc: () => null,
        baslik: () => null,
        onAc: hicbirSey,
        onYenidenDevret: hicbirSey,
        simdi: SIMDI,
      }}
    >
      <Cerceve
        kenar={
          <KenarCubugu
            proje={veri.PROJE}
            gruplar={catal ? CATALLI_GRUPLAR : veri.OTURUM_GRUPLARI}
            seciliKimlik={catal ? CATAL : veri.SECILI_OTURUM}
            ajanOzeti={veri.AJAN_OZETI}
            telefonBagli
          />
        }
      >
        <SohbetEkrani
          ust={
            <UstSerit
              baslik={catal ? `Çatal: ${CATAL_BASLIGI}` : veri.BASLIK}
              dal={veri.DAL}
              ajanlar={["claude"]}
            />
          }
          ustAlt={bas && <CatalBandi catal={bas} onAsil={hicbirSey} simdi={SIMDI} />}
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
          <Akis
            ogeler={ogeler}
            blokEylemleri={(blok) =>
              blok.ajan === "claude" && (
                <CevapEylemleri onKopyala={hicbirSey} onCatalla={hicbirSey} />
              )
            }
          />
        </SohbetEkrani>
        {!catal && (
          <OturumAgaci
            agac={AGAC}
            secili={CATAL}
            ozetlenen={ozetlenen}
            onAc={hicbirSey}
            onOzetCikar={setOzetlenen}
            onKapat={hicbirSey}
            ozetleyen={
              <SorulanModelSecimi
                cekirdek={ORNEK_CEKIRDEK}
                etiket={agacMetinleri.ozetleyen}
                secili={ozetleyen}
                onSec={setOzetleyen}
              />
            }
            simdi={SIMDI}
          />
        )}
      </Cerceve>
    </DevirBaglami>
  );
}
