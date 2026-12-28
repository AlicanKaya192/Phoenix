import type { Batch } from "../protokol/uretilen/Batch";
import type { Recipe } from "../protokol/uretilen/Recipe";
import type { RecipeListing } from "../protokol/uretilen/RecipeListing";
import type { RecipeRequest } from "../protokol/uretilen/RecipeRequest";
import type { Tarifler } from "./useTarifler";

const METIN = `ad: surum-notu
parametreler:
  surum: "2.1.1"
adimlar:
  - ajan: Belgeci
    gorev: "CHANGELOG.md için {surum} bölümünü yaz"
  - tarif: changelog-denetimi
  - ajan: İnceleyici
    gorev: "Bağlantıları ve tarihleri denetle"
    komut: "python scripts/baglanti_tara.py CHANGELOG.md"
`;

export const SURUM_NOTU: Recipe = {
  name: "surum-notu",
  text: METIN,
  fingerprint: "a",
  approved: true,
  parameters: [{ name: "surum", usual: "2.1.1" }],
  steps: [
    {
      kind: "work",
      agent: "Belgeci",
      task: "CHANGELOG.md için {surum} bölümünü yaz",
      command: null,
    },
    { kind: "recipe", name: "changelog-denetimi" },
    {
      kind: "work",
      agent: "İnceleyici",
      task: "Bağlantıları ve tarihleri denetle",
      command: "python scripts/baglanti_tara.py CHANGELOG.md",
    },
  ],
  step_count: 4,
  depth: 2,
  problem: null,
};

const tarif = (name: string, task: string, degisen: Partial<Recipe> = {}): Recipe => ({
  ...SURUM_NOTU,
  name,
  text: `ad: ${name}\nadimlar:\n  - ajan: Uygulayıcı\n    gorev: "${task}"\n`,
  parameters: [],
  steps: [{ kind: "work", agent: "Uygulayıcı", task, command: null }],
  step_count: 1,
  depth: 1,
  ...degisen,
});

export const TUR_IPUCU = tarif("tur-ipucu", "{dosya} dosyasına tür ipuçları ekle", {
  parameters: [{ name: "dosya", usual: "" }],
  steps: [
    {
      kind: "work",
      agent: "Uygulayıcı",
      task: "{dosya} dosyasına tür ipuçları ekle",
      command: "mypy {dosya}",
    },
  ],
});

const DERS = "app/ders";

const yigin = (degisen: Partial<Batch> & Pick<Batch, "id" | "tasks">): Batch => ({
  draft: {
    name: "Tür ipuçları ekle",
    project: "~/code/odyssey",
    recipe: "tur-ipucu",
    parameter: "dosya",
    values: degisen.tasks.map(({ value }) => value),
    rules: [{ kind: "read_files" }, { kind: "change_files" }],
    refuses_unnamed: false,
    spending_limit_micro_usd: 5_000_000,
  },
  at_ms: 0,
  state: "running",
  spent_micro_usd: 3_100_000,
  branch: "rutin/tur-ipuclari-ekle-1218",
  question: null,
  changes: null,
  ...degisen,
});

const gorev = (
  dosya: string,
  state: Batch["tasks"][number]["state"],
  tries: number,
  said: string | null = null,
) => ({
  value: `${DERS}/${dosya}`,
  state,
  tries,
  said,
  session_id: tries > 0 ? dosya : null,
});

export const SUREN_YIGIN = yigin({
  id: "ipucu",
  tasks: [
    gorev("oynatici.py", "done", 1),
    gorev("durum.py", "done", 1),
    gorev("konum.py", "done", 2),
    gorev("sinav.py", "skipped", 3, 'sinav.py:41: error: "None" has no attribute "puan"'),
    gorev("liste.py", "running", 1),
    gorev("arama.py", "waiting", 0),
  ],
});

/** What the design's frames show: four recipes and three batches. */
export const ORNEK_TARIFLER: RecipeListing = {
  allowed: true,
  depth: 3,
  folder: "~/AppData/Phoenix/recipes",
  recipes: [
    tarif("bagimlilik-raporu", "Güncel olmayan paketleri listele", { approved: false }),
    tarif("changelog-denetimi", "CHANGELOG.md biçimini denetle"),
    SURUM_NOTU,
    TUR_IPUCU,
  ],
  batches: [
    SUREN_YIGIN,
    yigin({
      id: "docstring",
      draft: { ...SUREN_YIGIN.draft, name: "Docstring'leri Türkçeleştir" },
      state: "over_limit",
      spent_micro_usd: 5_000_000,
      changes: { files: 4, lines: 38 },
      tasks: [gorev("oynatici.py", "done", 1), gorev("arama.py", "waiting", 0)],
    }),
    yigin({
      id: "test-adlari",
      draft: { ...SUREN_YIGIN.draft, name: "Test adlarını düzelt" },
      state: "finished",
      spent_micro_usd: 900_000,
      changes: { files: 7, lines: 21 },
      tasks: [gorev("durum.py", "done", 1), gorev("sinav.py", "skipped", 3)],
    }),
  ],
};

/** Answers every request with the sample, as nothing in the design's frames changes. */
export const ORNEK_ERISIM: Tarifler = {
  liste: ORNEK_TARIFLER,
  okunamadi: false,
  iste: async (istek: RecipeRequest) =>
    istek.kind === "preview"
      ? { kind: "preview", recipe: { ...SURUM_NOTU, approved: false }, replaces: false }
      : { kind: "listing", listing: ORNEK_TARIFLER },
  yenile: async () => {},
};
