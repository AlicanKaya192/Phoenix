/*
 * The design's sample data (ekranlar.py `chat`, `sidebar`; v4a.py `first_run`,
 * `agent_states`, `import_sessions`, `ask_secret`), shown only in the design-data mode so
 * the screens can be compared with the design. It is sample content, not interface text, so it
 * stays in Turkish whatever the interface language is.
 */

import type { ModelListesi } from "../ajanSecimi/modelListeleri";
import type { DisaAktarim } from "../aktarma/SohbetAktarma";
import { YEREL_MODELLER as HESAP_MODELLERI } from "../ayarlar/ornekVeri";
import type { Baglam } from "../baglam/dokum";
import type { Alici } from "../devir/DevirPenceresi";
import type { DevirSonucu } from "../durum/devir";
import type { AjanBlogu, Arac, DevredilenIs, Oge, Rol, SiradakiMesaj } from "../durum/sohbet";
import type { Kota } from "../kullanim/kota";
import type { AjanTuru } from "../ortak/ajanlar";
import type { AgentHistoryEntry } from "../protokol/uretilen/AgentHistoryEntry";
import type { AgentModel } from "../protokol/uretilen/AgentModel";
import type { AgentReport } from "../protokol/uretilen/AgentReport";
import type { LocalModels } from "../protokol/uretilen/LocalModels";
import type { Ek } from "../sohbet/Ekler";
import type { AjanSatiri } from "../sohbet/IlkAcilis";
import type { Proje, SatirGrubu } from "./KenarCubugu";

export const BASLIK = "Geri tuşu derse dönerken konumu kaybediyor";
export const DAL = "fix/derse-don-konumu";
export const PROJE: Proje = { ad: "Odyssey", yol: "~/code/odyssey" };
export const MODEL = "Claude Opus 5.5";
export const BAGLAM: Baglam = { yuzde: 41, kullanilan: 82_000, pencere: 200_000 };
export const AJAN_OZETI = "3 etkin";
export const ILK_ACILIS_AJAN_OZETI = "1 hazır";
export const CIP = "@codex";

/** v6a.py `KABUL`: one account with two windows, one the CLI said nothing about yet. */
export const KULLANIM_SIMDI = new Date(2026, 11, 22, 14, 54);
export const KULLANIM_RAPORLARI: AgentReport[] = [
  { agent: "claude", state: { status: "ready" }, version: null },
  { agent: "codex", state: { status: "ready" }, version: null },
];
/** Every agent there is, as the menu has to have room for them all. */
export const MENU_RAPORLARI: AgentReport[] = [
  ...KULLANIM_RAPORLARI,
  { agent: "gemini", state: { status: "ready" }, version: null },
];
export const KOTALAR: ReadonlyMap<AjanTuru, Kota> = new Map([
  [
    "claude",
    {
      anMs: KULLANIM_SIMDI.getTime(),
      pencereler: [
        {
          name: "five_hour",
          utilization: 45,
          resets_at_ms: new Date(2026, 11, 22, 19, 40).getTime(),
          duration_mins: 300,
        },
        {
          name: "seven_day",
          utilization: 31,
          resets_at_ms: new Date(2026, 11, 25, 9, 0).getTime(),
          duration_mins: 10_080,
        },
      ],
    },
  ],
]);

const CABALAR = ["low", "medium", "high", "xhigh", "max"];

function ornekModeller(
  ...satirlar: [id: string, ad: string, aciklama: string, cabalar?: string[]][]
): ModelListesi {
  const modeller = satirlar.map(
    ([id, name, description, efforts], sira): AgentModel => ({
      id,
      name,
      description,
      is_default: sira === 0,
      ...(efforts && { efforts }),
    }),
  );
  return { durum: "hazir", modeller };
}

/** What the CLIs listed in December 2026; a real list comes from them. */
export const MODEL_LISTELERI: ReadonlyMap<AjanTuru, ModelListesi> = new Map([
  [
    "claude",
    ornekModeller(
      ["default", "Default (recommended)", "Opus 5.5 · Best for everyday, complex tasks", CABALAR],
      ["fable", "Fable 5.2", "Hardest and longest tasks", CABALAR],
      ["haiku", "Haiku 5.5", "Fastest for quick answers", CABALAR],
      ["opus", "Opus 5.5", "Best for everyday, complex tasks", CABALAR],
      ["sonnet", "Sonnet 5.5", "Efficient for routine tasks", CABALAR],
      ["claude-haiku-4-5-20251001", "Haiku 4.5", ""],
      ["claude-opus-4-6", "Opus 4.6", "", CABALAR.filter((caba) => caba !== "xhigh")],
    ),
  ],
  [
    "codex",
    ornekModeller(
      ["gpt-6-luna", "GPT-6-Luna", "Fast and affordable", CABALAR],
      ["gpt-5.6-luna", "GPT-5.6-Luna", "", CABALAR],
    ),
  ],
  [
    "gemini",
    ornekModeller(
      ["gemini-helium", "Gemini Helium", "", CABALAR.filter((caba) => caba !== "max")],
      ["gemini-4-hydrogen", "Gemini Hydrogen", "", CABALAR.filter((caba) => caba !== "max")],
    ),
  ],
]);

const SECILI = "geri-tusu";
export const SECILI_OTURUM = SECILI;

export const OTURUM_GRUPLARI: SatirGrubu[] = [
  {
    grup: "sabit",
    satirlar: [
      {
        kimlik: "asama-0",
        baslik: "Phoenix: Aşama 0 denemeleri",
        ajanlar: ["claude"],
        rozet: null,
      },
    ],
  },
  {
    grup: "bugun",
    satirlar: [
      { kimlik: SECILI, baslik: BASLIK, ajanlar: ["claude", "codex"], rozet: "onay" },
      {
        kimlik: "sql",
        baslik: "Canlı şema: SQL dersleri",
        ajanlar: ["claude"],
        rozet: "calisiyor",
      },
      {
        kimlik: "changelog",
        baslik: "CHANGELOG 2.1.1 taslağı",
        ajanlar: ["claude"],
        rozet: "calisiyor",
        aktarilan: "claude_code",
      },
    ],
  },
  {
    grup: "dun",
    satirlar: [
      { kimlik: "surum", baslik: "2.1.0 sürüm notu ve etiket", ajanlar: ["codex"], rozet: null },
      { kimlik: "soru", baslik: "Soru kalitesi denetimi", ajanlar: ["local"], rozet: null },
    ],
  },
  {
    grup: "son7",
    satirlar: [
      {
        kimlik: "mac",
        baslik: "Mac derlemesi CI'da düşüyor",
        ajanlar: ["claude", "codex"],
        rozet: null,
      },
      { kimlik: "kopya", baslik: "Kopya kâğıdım paneli", ajanlar: ["claude"], rozet: null },
    ],
  },
];

/** The same sessions with nothing running or waiting, as when no agent is connected. */
export const KOPUK_GRUPLAR: SatirGrubu[] = OTURUM_GRUPLARI.map((grup) => ({
  ...grup,
  satirlar: grup.satirlar.map((satir) => ({ ...satir, rozet: null })),
}));

const ILK_MESAJ =
  "Menüden açılan ekranlardan derse dönünce oynatıcı başa sarıyor. Codex düzeltsin, Claude incelesin; testler geçmeden birleştirme yok.";

export const SOHBET: Oge[] = [
  {
    tur: "kullanici",
    kimlik: 1,
    metin: ILK_MESAJ,
  },
  {
    tur: "ajan",
    kimlik: 2,
    ajan: "claude",
    alt: "Opus 5.5 · planlıyor",
    parcalar: [
      {
        tur: "araclar",
        araclar: [
          // The design hides this call; its content is never drawn.
          {
            kimlik: "t1",
            ad: "Glob",
            girdi: { pattern: "app/ders/**" },
            bitti: true,
            hatali: false,
            ozet: null,
          },
          {
            kimlik: "t2",
            ad: "Read",
            girdi: { file_path: "app/ders/oynatici.py" },
            bitti: true,
            hatali: false,
            ozet: "214 satır okundu",
          },
          {
            kimlik: "t3",
            ad: "Grep",
            girdi: { pattern: "konum_kaydet" },
            bitti: true,
            hatali: false,
            ozet: "6 eşleşme",
          },
        ],
        sureMs: 4_000,
      },
      {
        tur: "metin",
        metin:
          "Sorun `DersOynatici.geri_yukle()` içinde: konum yalnızca adım numarası olarak saklanıyor, satır ve kaydırma kayboluyor. Düzeltmeyi Codex'e devrediyorum; farkı ben inceleyeceğim.",
      },
    ],
  },
  { tur: "devir", kimlik: 3, kimden: "claude", kime: "codex", saat: "14:52" },
  {
    tur: "ajan",
    kimlik: 4,
    ajan: "codex",
    alt: "gpt-5-codex · uyguluyor",
    parcalar: [
      {
        tur: "fark",
        dosya: "app/ders/oynatici.py",
        eklenen: 9,
        silinen: 2,
        satirlar: [
          { no: 86, isaret: " ", metin: "def geri_yukle(self, kayit):" },
          { no: 88, isaret: "-", metin: "    self.konum = kayit.adim" },
          {
            no: 88,
            isaret: "+",
            metin: "    self.konum = Konum(kayit.adim, kayit.satir, kayit.kaydirma or 0)",
          },
          { no: 89, isaret: "+", metin: "    self._durum.kaydet(self.konum)" },
        ],
      },
      {
        tur: "izin",
        istekKimligi: "tasarim",
        parmakIzi: "tasarim",
        arac: "Bash",
        girdi: { command: "pytest tests/test_geri_tusu.py -q" },
        risk: "normal",
        oturumKapsami: "pytest",
        karar: null,
        kaynak: null,
        telefonaGitti: true,
      },
    ],
  },
];

export const ILK_ACILIS_AJANLARI: Omit<AjanSatiri, "terminalDugmesi">[] = [
  {
    ajan: "claude",
    ad: "Claude Code",
    surum: "2.1.x · bulundu",
    durum: "ok",
    durumMetni: "Giriş yapıldı",
  },
  {
    ajan: "codex",
    ad: "Codex CLI",
    surum: "0.13x · bulundu",
    durum: "wait",
    durumMetni: "Giriş gerekiyor",
  },
  {
    ajan: "gemini",
    ad: "Gemini CLI",
    surum: "kurulu değil",
    durum: "idle",
    durumMetni: "Bulunamadı",
  },
];

/** v6a.py `ilk_acilis`: a sign-in to do and a missing CLI; then an old version instead. */
const GIRIS_GEREKEN: AgentReport = {
  agent: "claude",
  state: { status: "login_required" },
  version: "2.1.332",
};
export const BAGLANTI_RAPORLARI: AgentReport[] = [
  GIRIS_GEREKEN,
  { agent: "codex", state: { status: "cli_missing" }, version: null },
];
export const KOPUK_RAPORLARI: AgentReport[] = [
  GIRIS_GEREKEN,
  {
    agent: "codex",
    state: { status: "version_unsupported", installed: "0.118.4", minimum: "0.179.0" },
    version: "0.118.4",
  },
];
/** v6a.py `kart_panosu`: the two states the other two screens do not have. */
export const KALAN_DURUMLAR: AgentReport[] = [
  { agent: "claude", state: { status: "ready" }, version: "2.1.332" },
  {
    agent: "codex",
    state: { status: "version_untested", installed: "0.184.0", newest_known: "0.179.0" },
    version: "0.184.0",
  },
];
/** v6b.py `menu_yerel`: two servers, one of them with a long name. */
export const YEREL_MODELLER: LocalModels = {
  ...HESAP_MODELLERI,
  models: HESAP_MODELLERI.models.map((model) =>
    model.server === "lm_studio"
      ? { ...model, name: "deepseek-r1-distill-qwen-14b-instruct-q4_k_m" }
      : model,
  ),
};
/** The search is on and no model server runs. */
export const YEREL_BULUNAMADI: LocalModels = { find: true, models: [], locked_by_policy: false };

/** Codex CLI is the row that waits for a sign-in in the design. */
export const GIRIS_BEKLEYEN = "Codex CLI";

/** The agent-state blocks; an empty `alt` is the interface's own "başlatılamadı". */
export const AJAN_DURUMLARI: AjanBlogu[] = [
  {
    tur: "ajan",
    kimlik: 1,
    ajan: "codex",
    alt: null,
    parcalar: [{ tur: "ajanDurumu", durum: { status: "cli_missing" } }],
  },
  {
    tur: "ajan",
    kimlik: 2,
    ajan: "claude",
    alt: null,
    parcalar: [{ tur: "ajanDurumu", durum: { status: "login_required" } }],
  },
  {
    tur: "ajan",
    kimlik: 3,
    ajan: "codex",
    alt: null,
    parcalar: [
      {
        tur: "ajanDurumu",
        durum: { status: "version_unsupported", installed: "0.118.4", minimum: "0.130.0" },
      },
    ],
  },
  {
    tur: "ajan",
    kimlik: 4,
    ajan: "codex",
    alt: "gpt-5-codex · uyarıyla çalışıyor",
    parcalar: [
      {
        tur: "ajanDurumu",
        durum: { status: "version_untested", installed: "0.141.0", newest_known: "0.136.2" },
      },
    ],
  },
];

/** The import dialog's sample: the design's day and its chats, two chosen. */
export const SOHBET_AKTARMA_SIMDI = new Date(2026, 11, 18, 12, 0);
const aktarmaGirdisi = (
  kimlik: string,
  title: string,
  cwd: string,
  an: Date,
  taken_over = false,
  agent: AjanTuru = "claude",
): AgentHistoryEntry => ({
  agent,
  agent_session_id: kimlik,
  title,
  cwd,
  last_active_ms: an.getTime(),
  in_list: false,
  taken_over,
});
export const SOHBET_AKTARMA: AgentHistoryEntry[] = [
  aktarmaGirdisi(
    "arama",
    "Ders listesinde arama kutusu",
    "~/code/odyssey",
    new Date(2026, 11, 18, 11, 20),
  ),
  aktarmaGirdisi(
    "sql",
    "SQL dersleri için örnek veri",
    "~/code/odyssey",
    new Date(2026, 11, 17, 18, 5),
  ),
  aktarmaGirdisi(
    "kopya",
    "Kopya kâğıdım paneli",
    "~/code/odyssey",
    new Date(2026, 11, 15, 10),
    true,
  ),
  aktarmaGirdisi(
    "giris",
    "Giriş ekranı erişilebilirlik denetimi",
    "~/code/odyssey-web",
    new Date(2026, 11, 14, 10),
  ),
  aktarmaGirdisi(
    "readme",
    "README kurulum bölümü",
    "~/code/odyssey/docs",
    new Date(2026, 11, 11, 10),
  ),
  aktarmaGirdisi("mac", "Mac derlemesi imza hatası", "~/code/odyssey", new Date(2026, 11, 2, 10)),
  aktarmaGirdisi(
    "sema",
    "Veritabanı şemasını böl",
    "~/code/odyssey",
    new Date(2026, 11, 9, 15),
    false,
    "codex",
  ),
];
export const SOHBET_AKTARMA_SECILI = ["arama", "sql"];
export const DISA_AKTARIM: DisaAktarim = {
  problem: null,
  chats: [
    {
      source: "chat_gpt",
      agent: "codex",
      id: "tarif",
      title: "Haftalık yemek planı",
      last_active_ms: new Date(2026, 11, 16, 20, 10).getTime(),
      messages: 14,
      taken_over: false,
    },
    {
      source: "claude_app",
      agent: "claude",
      id: "tez",
      title: "Tez özetini kısalt",
      last_active_ms: new Date(2026, 11, 12, 9, 30).getTime(),
      messages: 6,
      taken_over: true,
    },
  ],
};

/** v4a `queue_goal`: a running turn, a side question and two waiting messages. */
export const HEDEF =
  "Derse dönünce oynatıcı kaldığı satırdan sürsün; testler geçmeden birleştirme yok.";

export const KUYRUK_SOHBETI: Oge[] = [
  { tur: "kullanici", kimlik: 1, metin: ILK_MESAJ },
  {
    tur: "ajan",
    kimlik: 2,
    ajan: "codex",
    alt: "gpt-5-codex · uyguluyor",
    parcalar: [
      {
        tur: "araclar",
        araclar: [
          {
            kimlik: "k1",
            ad: "Edit",
            girdi: { file_path: "app/ders/oynatici.py" },
            bitti: true,
            hatali: false,
            ozet: "+9 −2",
          },
          {
            kimlik: "k2",
            ad: "Bash",
            girdi: { command: "pytest -q" },
            bitti: true,
            hatali: false,
            ozet: "7 / 12",
          },
        ],
        sureMs: 38_000,
      },
    ],
  },
  {
    tur: "yanSoru",
    kimlik: 3,
    soru: "kaydirma alanı neden None gelebiliyor?",
    ajan: "claude",
    cevap:
      "Eski kayıtlarda bu alan yok; 2.0 öncesinde kaydedilen dersler kaydırmasız geliyor. Düzeltme bu durumda 0 kullanıyor.",
  },
  { tur: "ajan", kimlik: 4, ajan: "codex", alt: "gpt-5-codex · test çalışıyor", parcalar: [] },
];

export const KUYRUK: SiradakiMesaj[] = [
  { kimlik: "q1", metin: "Testler geçince farkı İnceleyici'ye gönder" },
  { kimlik: "q2", metin: "CHANGELOG.md'ye 2.1.1 için tek satır ekle" },
];

/** v4a `warnings`: a destructive command and a command run again and again. */
export const UYARILAR: Oge[] = [
  {
    tur: "kullanici",
    kimlik: 1,
    metin: "Dalı origin/main ile eşitle, sonra testleri yeniden çalıştır.",
  },
  {
    tur: "ajan",
    kimlik: 2,
    ajan: "codex",
    alt: "gpt-5-codex · uyguluyor",
    parcalar: [
      {
        tur: "izin",
        istekKimligi: "tasarim-yikici",
        parmakIzi: "tasarim",
        arac: "Bash",
        girdi: { command: "git reset --hard origin/main" },
        risk: "destructive",
        oturumKapsami: null,
        karar: null,
        kaynak: null,
        telefonaGitti: false,
        aciklama: "Kaydedilmemiş değişiklikler geri gelmez.",
      },
    ],
  },
  {
    tur: "ajan",
    kimlik: 3,
    ajan: "codex",
    alt: "gpt-5-codex · test çalıştırıyor",
    parcalar: [
      {
        tur: "tekrar",
        arac: "Bash",
        girdi: { command: "pytest tests/test_geri_tusu.py -q" },
        sayi: 3,
        durdurOner: true,
        ozet: [
          { metin: "Üçü de aynı hatayla bitti: ", kod: false },
          { metin: "test_kaydirma_yok", kod: true },
          { metin: ".", kod: false },
        ],
      },
    ],
  },
];

/** v4a `ask_secret`: a question with choices and a request for a value, both by a role. */
const UYGULAYICI: Rol = { ad: "Uygulayıcı", harf: "U" };

export const SORU_SIR: Oge[] = [
  { tur: "kullanici", kimlik: 1, metin: "Oynatıcının uçtan uca testini de çalıştır." },
  {
    tur: "ajan",
    kimlik: 2,
    ajan: "codex",
    rol: UYGULAYICI,
    alt: "gpt-5-codex · soru soruyor",
    parcalar: [
      {
        tur: "soru",
        istekKimligi: "tasarim-soru",
        parmakIzi: "tasarim",
        sorular: [
          {
            question: "Kayıtta kaydırma değeri yoksa oynatıcı nereye dönsün?",
            header: "Kaydırma",
            options: ["Adımın başına", "Son okunan satıra", "Dersin başına"].map((label) => ({
              label,
              description: "",
            })),
            multi_select: false,
          },
        ],
        yanitlar: null,
        kaynak: null,
      },
    ],
  },
  {
    tur: "ajan",
    kimlik: 3,
    ajan: "codex",
    rol: UYGULAYICI,
    alt: "gpt-5-codex · komut hazırlıyor",
    parcalar: [
      {
        tur: "sir",
        istekKimligi: "tasarim-sir",
        parmakIzi: "tasarim",
        komut: "npm run e2e",
        adlar: ["ODYSSEY_E2E_TOKEN"],
        verildi: null,
        kaynak: null,
      },
    ],
  },
];

/** A made-up value of the design's length (fourteen marks), so the field looks typed in. */
export const SIR_ORNEGI = "test-degeri-00";

export const SORU_SIR_YAZILAN = "Ekran görüntüsündeki hatayı da incele";

export const SORU_SIR_EKLERI: Ek[] = [
  { tur: "gorsel" },
  { tur: "dosya", ad: "hata-kaydi.txt", boyut: "4,8 KB" },
];

/*
 * v6b.py `devir`. The design also hands work to a local model; the core
 * runs none yet, so Codex stands in for it.
 */
export const DEVIR_SIMDI = new Date(2026, 11, 22, 15, 0);
const devirAni = (saat: number, dakika: number) => new Date(2026, 11, 22, saat, dakika).getTime();
export const DEVIR_NOTU =
  "Geri tuşu düzeltmesini 2.1.1 sürüm notuna tek satır olarak ekle, sonra etiketi hazırla.";
export const DEVIR_CEVABI =
  "Düzeltme tamam. `DersOynatici.geri_yukle()` artık konumu adım, satır ve kaydırmayla birlikte saklıyor; `tests/test_geri_tusu.py` içindeki 12 test geçti.";
export const DEVIR_ALICISI = "2.1.0 sürüm notu ve etiket";

const ornekArac = (kimlik: string, ad: string, girdi: Arac["girdi"], ozet: string): Arac => ({
  kimlik,
  ad,
  girdi,
  bitti: true,
  hatali: false,
  ozet,
});

const BITEN_CEVAP: AjanBlogu = {
  tur: "ajan",
  kimlik: 2,
  ajan: "claude",
  alt: "Opus 5.5 · turu bitirdi",
  parcalar: [{ tur: "metin", metin: DEVIR_CEVABI }],
};

export const DEVIR_SOHBETI: Oge[] = [
  {
    tur: "kullanici",
    kimlik: 1,
    metin:
      "Menüden açılan ekranlardan derse dönünce oynatıcı başa sarıyor. Düzelt ve testleri çalıştır.",
  },
  {
    ...BITEN_CEVAP,
    parcalar: [
      {
        tur: "araclar",
        araclar: [
          ornekArac("d1", "Edit", { file_path: "app/ders/oynatici.py" }, "+9 −2"),
          ornekArac("d2", "Bash", { command: "pytest -q" }, "12 / 12"),
        ],
        sureMs: 134_000,
      },
      ...BITEN_CEVAP.parcalar,
    ],
  },
];

export const DEVIR_ALICILARI: Alici[] = [
  {
    kimlik: "surum",
    baslik: DEVIR_ALICISI,
    ajan: "codex",
    model: "gpt-5-codex",
    hal: "durmus",
  },
  {
    kimlik: "changelog",
    baslik: "CHANGELOG 2.1.1 taslağı",
    ajan: "claude",
    model: "Sonnet 5.5",
    hal: "calisiyor",
  },
  {
    kimlik: "sql",
    baslik: "Canlı şema: SQL dersleri",
    ajan: "claude",
    model: "Opus 5.5",
    hal: "calisiyor",
  },
];

const gidenDevir = (
  kimlik: number,
  devirKimligi: string,
  kime: AjanTuru,
  alici: string,
  anMs: number,
): Oge => ({ tur: "gidenDevir", kimlik, devirKimligi, kimden: "claude", kime, alici, anMs });

export const DEVIR_GONDEREN_SOHBETI: Oge[] = [
  BITEN_CEVAP,
  gidenDevir(3, "teslim", "codex", "surum", devirAni(14, 52)),
  gidenDevir(4, "hata", "codex", "soru", devirAni(14, 55)),
  gidenDevir(5, "bekliyor", "claude", "changelog", devirAni(14, 57)),
];

export const DEVIR_SONUCLARI: Record<string, DevirSonucu> = {
  teslim: {
    durum: "teslim",
    not: DEVIR_NOTU,
    teslimMs: devirAni(14, 52),
    surduruldu: true,
  },
  hata: {
    durum: "hata",
    not: "Geri tuşu testlerinin açıklamalarını sade Türkçeyle yeniden yaz.",
    teslimMs: null,
    surduruldu: true,
  },
  bekliyor: {
    durum: "bekliyor",
    not: "2.1.1 başlığının altına bu düzeltmenin tek cümlelik özetini ekle.",
    teslimMs: null,
    surduruldu: false,
  },
};

export const DEVREDILEN: DevredilenIs = {
  devirKimligi: "teslim",
  kimden: "claude",
  kime: "codex",
  gonderen: SECILI,
  not: DEVIR_NOTU,
  cevap: DEVIR_CEVABI,
};

export const DEVIR_ALICI_SOHBETI: Oge[] = [
  {
    tur: "ajan",
    kimlik: 1,
    ajan: "codex",
    alt: "gpt-5-codex · dün 17:42",
    parcalar: [
      {
        tur: "metin",
        metin: "2.1.0 sürüm notu `CHANGELOG.md` dosyasına eklendi, `v2.1.0` etiketi atıldı.",
      },
    ],
  },
  { tur: "gelenDevir", kimlik: 2, anMs: devirAni(14, 52), ...DEVREDILEN },
  {
    tur: "ajan",
    kimlik: 3,
    ajan: "codex",
    alt: "gpt-5-codex · uyguluyor",
    parcalar: [
      {
        tur: "araclar",
        araclar: [
          ornekArac("a1", "Read", { file_path: "CHANGELOG.md" }, "64 satır okundu"),
          ornekArac("a2", "Edit", { file_path: "CHANGELOG.md" }, "+1"),
        ],
        sureMs: 18_000,
      },
      {
        tur: "metin",
        metin:
          "2.1.1 bölümüne düzeltmeyi tek satır olarak ekledim. Etiketten önce sürüm numarasını güncelliyorum.",
      },
    ],
  },
];

export const DEVIR_SIRADA_SOHBETI: Oge[] = [
  {
    tur: "kullanici",
    kimlik: 1,
    metin: "2.1.1 için sürüm numarasını pyproject.toml ve __init__.py içinde güncelle.",
  },
  {
    tur: "ajan",
    kimlik: 2,
    ajan: "codex",
    alt: "gpt-5-codex · uyguluyor",
    parcalar: [
      {
        tur: "araclar",
        araclar: [
          ornekArac("s1", "Edit", { file_path: "pyproject.toml" }, "+1 −1"),
          ornekArac("s2", "Bash", { command: "pytest -q" }, "7 / 12"),
        ],
        sureMs: 41_000,
      },
    ],
  },
];

/** v4d.py `sohbet_arama`; one agent for each session, as only one runs in it. */
const ARAMA_BULUNAN = { text: "kaydırma", hit: true };
const yazi = (text: string) => ({ text, hit: false });
export const ARAMA = {
  sorgu: "kaydırma",
  durum: "hazir" as const,
  secili: 0,
  proje: PROJE.ad,
  yalnizProje: true,
  ajan: null,
  simdi: new Date(2026, 11, 18, 15, 0),
  sonuclar: [
    {
      kimlik: "1",
      seq: 1,
      baslik: BASLIK,
      ajan: "claude" as const,
      anMs: new Date(2026, 11, 18, 14, 53).getTime(),
      parcalar: [
        yazi("Test geçince farkı bana gönder. "),
        ARAMA_BULUNAN,
        yazi(" None gelebilir, kontrol et."),
      ],
    },
    {
      kimlik: "2",
      seq: 2,
      baslik: "Canlı şema: SQL dersleri",
      ajan: "claude" as const,
      anMs: new Date(2026, 11, 18, 11, 40).getTime(),
      parcalar: [
        yazi("Uzun tablolarda "),
        ARAMA_BULUNAN,
        yazi(" konumu sayfa yenilenince sıfırlanıyor."),
      ],
    },
    {
      kimlik: "3",
      seq: 3,
      baslik: "Soru kalitesi denetimi",
      ajan: "codex" as const,
      anMs: new Date(2026, 11, 17, 16, 12).getTime(),
      parcalar: [yazi("Soru kartında uzun şıklar yatay "), ARAMA_BULUNAN, yazi(" çubuğu açıyor.")],
    },
    {
      kimlik: "4",
      seq: 4,
      baslik: "Mac derlemesi CI'da düşüyor",
      ajan: "codex" as const,
      anMs: new Date(2026, 11, 12, 9, 5).getTime(),
      parcalar: [
        yazi("ODYSSEY_E2E_TOKEN=•••••••• ile "),
        ARAMA_BULUNAN,
        yazi(" testini yeniden çalıştırdım."),
      ],
    },
    {
      kimlik: "5",
      seq: 5,
      baslik: "Kopya kâğıdım paneli",
      ajan: "claude" as const,
      anMs: new Date(2026, 11, 10, 18, 20).getTime(),
      parcalar: [yazi("Panelde "), ARAMA_BULUNAN, yazi(" çubuğu tema rengini almıyor.")],
    },
  ],
};
