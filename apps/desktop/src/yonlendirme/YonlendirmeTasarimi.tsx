import { DevirBaglami } from "../devir/baglam";
import type { Oge } from "../durum/sohbet";
import type { RoutingConditions } from "../protokol/uretilen/RoutingConditions";
import type { RoutingHeld } from "../protokol/uretilen/RoutingHeld";
import type { RoutingSettings } from "../protokol/uretilen/RoutingSettings";
import { Akis } from "../sohbet/Akis";
import { useSohbetMetinleri } from "../sohbet/metinler";
import { SohbetEkrani } from "../sohbet/SohbetEkrani";
import { UstSerit } from "../sohbet/UstSerit";
import { YazmaKutusu } from "../sohbet/YazmaKutusu";
import { Cerceve } from "../uygulama/Cerceve";
import { KenarCubugu } from "../uygulama/KenarCubugu";
import * as veri from "../uygulama/tasarimVerisi";
import type { Bilinenler } from "./kural";
import { YonlendirmeGruplari } from "./YonlendirmeGruplari";
import { TutulanKarti } from "./YukseltmeKarti";

// v5e.py `yonlendirme`: the page and the question in the chat.

const SONNET = "claude-sonnet-5-5";
const OPUS = "claude-opus-5-5";

const KOSULSUZ: RoutingConditions = {
  any_words: [],
  all_words: [],
  min_chars: null,
  max_chars: null,
  min_files: null,
  max_files: null,
  plan_first: false,
};

/** The design writes the conditions as names only; the fields below are what would fit them. */
const AYAR: RoutingSettings = {
  on: false,
  rules: [
    {
      id: "k1",
      name: "Tek dosya ve 50 satırdan az değişiklik",
      when: { ...KOSULSUZ, max_chars: 200, max_files: 1, all_words: ["küçük"] },
      to: { tier: "light", agent: "local", model: "ollama/qwen3-coder:30b" },
    },
    {
      id: "k2",
      name: "Test yazma ya da test düzeltme",
      when: { ...KOSULSUZ, any_words: ["test", "deneme"] },
      to: { tier: "medium", agent: "claude", model: SONNET },
    },
    {
      id: "k3",
      name: "Birden çok modül ya da plan gerekiyor",
      when: { ...KOSULSUZ, any_words: ["bütün", "modül", "plan"] },
      to: { tier: "heavy", agent: "claude", model: OPUS },
    },
  ],
  fallback: { tier: "medium", agent: "claude", model: SONNET },
  whole_words: false,
  goes_up_unasked: false,
};

const BILINENLER: Bilinenler = {
  raporlar: null,
  yerel: null,
  listeler: new Map(),
  politika: null,
};

export function YonlendirmeSayfasiTasarimi() {
  return (
    <YonlendirmeGruplari
      ayar={AYAR}
      bilinenler={BILINENLER}
      deneme={{
        metin: "tests/test_geri_tusu.py dosyasına iki test ekle",
        plan: false,
        sonuc: {
          rule: { id: "k2", number: 2, name: "Test yazma ya da test düzeltme" },
          to: { tier: "medium", agent: "claude", model: SONNET },
          files: 1,
          asks: false,
        },
      }}
      ornek
    />
  );
}

const OGELER: Oge[] = [
  { tur: "kullanici", kimlik: 1, metin: "Geri tuşu testlerini düzelt." },
  {
    tur: "ajan",
    kimlik: 2,
    ajan: "claude",
    alt: "Sonnet 5.5",
    kural: { no: 2, ad: "Test yazma ya da test düzeltme", sonuc: "picked" },
    parcalar: [
      {
        tur: "araclar",
        sureMs: 6000,
        araclar: [
          {
            kimlik: "a1",
            ad: "Grep",
            girdi: { pattern: "geri_yukle" },
            bitti: true,
            hatali: false,
            ozet: "3 modülde 7 eşleşme",
          },
        ],
      },
      { tur: "metin", metin: "Testler düzeldi: `ders`, `sinav` ve `ozet` yeşil." },
    ],
  },
];

const SORU: RoutingHeld = {
  why: "asks",
  question: {
    fingerprint: "ornek",
    rule: { id: "k3", number: 3, name: "Birden çok modül ya da plan gerekiyor" },
    from: { agent: "claude", model: SONNET, tier: "medium" },
    to: { tier: "heavy", agent: "claude", model: OPUS },
  },
};

const hicbirSey = () => {};

const DEVIRSIZ = {
  sonuc: () => null,
  baslik: () => null,
  onAc: hicbirSey,
  onYenidenDevret: hicbirSey,
  simdi: new Date(2026, 11, 17, 15, 4),
};

/** The message waits in the composer; the design's agent asks in the middle of its turn. */
export function YukseltmeTasarimi() {
  const m = useSohbetMetinleri();
  return (
    <DevirBaglami value={DEVIRSIZ}>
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
          ust={<UstSerit baslik={veri.BASLIK} dal={veri.DAL} ajanlar={["claude"]} />}
          yazmaKutusu={
            <YazmaKutusu
              metin="Konum kaydını app/ders/ altındaki bütün ekranlara yay; menü, sınav ve özet ekranları da aynı davransın."
              onMetin={hicbirSey}
              onGonder={hicbirSey}
              ipucu={m.ipucu(veri.PROJE.ad)}
              baglam={veri.BAGLAM}
              model="Claude Sonnet 5.5 · kural 02"
              cip={null}
            />
          }
        >
          <Akis ogeler={OGELER} />
          <div className="amsg">
            <TutulanKarti tutulan={SORU} yeni={false} etkin={false} onYanit={async () => {}} />
          </div>
        </SohbetEkrani>
      </Cerceve>
    </DevirBaglami>
  );
}
