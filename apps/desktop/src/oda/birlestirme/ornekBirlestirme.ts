/*
 * The design's merge queue (v5e.py `DALLAR`, `_agac`, `birlestirme`), shown
 * only in the design-data mode and read by tests. Sample content stays in
 * Turkish.
 */

import type { MergeApproval } from "../../protokol/uretilen/MergeApproval";
import type { MergeBranch } from "../../protokol/uretilen/MergeBranch";
import type { MergeBranchState } from "../../protokol/uretilen/MergeBranchState";
import type { MergeQueue } from "../../protokol/uretilen/MergeQueue";
import type { MergeTrial } from "../../protokol/uretilen/MergeTrial";
import type { WorktreeInfo } from "../../protokol/uretilen/WorktreeInfo";
import type { Kim } from "../dosyalar/dosyaVerisi";
import type { BirlestirmeVerisi } from "./birlestirmeVerisi";

const hicbirSey = () => {};
const saat = (saatte: number, dakika: number) => new Date(2026, 11, 17, saatte, dakika).getTime();

const PROJE = "C:\\Users\\Kullanıcı\\code\\odyssey";
const KOMUT = "pytest -q";
const ANA_DAL = "main";
const ANA_COMMIT = "5d1f0c2ab7e94d36a1c80f27be4493d05c6a7e18";

const CODEX: Kim = { ajan: "codex", ad: null };
const SORUNLU = "feat/soru-karti-kaydirma";
const DALLAR = [
  { ad: "fix/derse-don-konumu", kim: CODEX, commit: "9b1e44c07d2f4a5e8c6b03917fa2d85e4470c1b2" },
  {
    ad: "docs/changelog-2-1-1",
    kim: { ajan: "claude", ad: "Belgeci" } satisfies Kim,
    commit: "41c7a90be3d85f260a1b7c94ed3f5062887ad4f9",
  },
  { ad: SORUNLU, kim: CODEX, commit: "e07d35f8a96b4c12bd50f3e7816c29a4530be96d" },
  {
    ad: "fix/sql-sema-yenileme",
    kim: { ajan: "claude", ad: null } satisfies Kim,
    commit: "c3f82e15d7094ba68e2f19c05ab7d64380917bea",
  },
] as const;

export const KUYRUK_WORKTREELERI: WorktreeInfo[] = DALLAR.map(({ ad }) => ({
  path: `${PROJE}\\.wt\\${ad.split("/")[1]}`,
  branch: ad,
  base: ANA_DAL,
  changes: 0,
  ahead: 1,
  behind: 0,
  open_sessions: [],
}));

export function kuyrukAjanlari(klasor: string): Kim[] {
  const sira = KUYRUK_WORKTREELERI.findIndex(({ path }) => path === klasor);
  const dal = DALLAR[sira];
  return dal ? [dal.kim] : [];
}

const dallar = (haller: readonly MergeBranchState["state"][], sirada = true): MergeBranch[] =>
  DALLAR.map(({ ad }, sira) => ({
    name: ad,
    at_ms: saat(13, 40 - sira),
    queued: sirada && haller[sira] !== "culprit",
    state: { state: haller[sira] ?? "ready" } as MergeBranchState,
  }));

const deneme = (
  label: string,
  branches: readonly string[],
  sonuc: "passed" | "failed" | "running",
  ek: Partial<MergeTrial> = {},
): MergeTrial => ({
  kind: "batch",
  label,
  depth: label === "" ? 0 : label.split("-").length,
  branches: [...branches],
  outcome: sonuc === "failed" ? { outcome: "failed", code: 1 } : { outcome: sonuc },
  finding: sonuc === "failed" ? "split" : null,
  took_ms: sonuc === "running" ? null : 48_000,
  output: "",
  output_cut: false,
  ...ek,
});

const CIKTI = "tests/test_soru_karti.py::test_uzun_sik FAILED\n1 başarısız, 212 geçti";
const [BIR, IKI, UC, DORT] = DALLAR.map(({ ad }) => ad) as [string, string, string, string];
const ORTAK_DENEMELER = [
  deneme("", [BIR, IKI, UC, DORT], "failed", { output: CIKTI }),
  deneme("", [], "passed", { kind: "target" }),
  deneme("a", [BIR, IKI], "passed"),
  deneme("b", [UC, DORT], "failed", { output: CIKTI }),
];

export const ORNEK_ONAY: MergeApproval = {
  fingerprint: "ornek",
  target: ANA_DAL,
  from: ANA_COMMIT,
  to: "7ac0915fd3b24e6d8f01e5c7a29b36d80e4f512c",
  branches: DALLAR.filter(({ ad }) => ad !== SORUNLU).map(({ ad, commit }) => ({
    name: ad,
    commit,
  })),
  current: true,
};

const kosu = (
  haller: readonly MergeBranchState["state"][],
  trials: MergeTrial[],
  approval: MergeApproval | null,
): MergeQueue["run"] => ({
  number: 4,
  target: ANA_DAL,
  target_commit: ANA_COMMIT,
  command: KOMUT,
  started_at_ms: saat(14, 50),
  end: approval === null ? null : "passed",
  branches: DALLAR.map(({ ad, commit }, sira) => ({
    name: ad,
    commit,
    state: { state: haller[sira] ?? "ready" } as MergeBranchState,
  })),
  trials,
  approval,
});

const KUYRUK: MergeQueue = {
  root: PROJE,
  on: true,
  allowed: true,
  setup: { target: ANA_DAL, command: KOMUT, limit_minutes: 10 },
  open_branch: ANA_DAL,
  branches: dallar([]),
  more: 0,
  run: null,
  left_folders: [],
  last: {
    target: ANA_DAL,
    from: "2f90b6d41c8e4a7db35f06e9c17a82d4405be3f6",
    to: ANA_COMMIT,
    branches: [],
    at_ms: saat(11, 40),
  },
};

const VERI: BirlestirmeVerisi = {
  acik: true,
  onBolum: hicbirSey,
  kuyruk: KUYRUK,
  okunamadi: false,
  pencere: null,
  onPencere: hicbirSey,
  engel: null,
  bekliyor: false,
  onKur: hicbirSey,
  onKapat: hicbirSey,
  onEkle: hicbirSey,
  onCikar: hicbirSey,
  onDene: hicbirSey,
  onDurdur: hicbirSey,
  onOnayla: hicbirSey,
};

/** Off, with the dialog that switches it on. */
export const KUYRUK_KAPALI: BirlestirmeVerisi = {
  ...VERI,
  kuyruk: { ...KUYRUK, on: false, branches: dallar([], false) },
  pencere: { tur: "kur" },
};

const BOLUNURKEN = ["passed", "passed", "trying", "waiting"] as const;
/** The second half failed; its first branch is being tried. */
export const KUYRUK_BOLUNUYOR: BirlestirmeVerisi = {
  ...VERI,
  kuyruk: {
    ...KUYRUK,
    branches: dallar(BOLUNURKEN),
    run: kosu(BOLUNURKEN, [...ORTAK_DENEMELER, deneme("b-1", [UC], "running")], null),
  },
};

const BITINCE = ["passed", "passed", "culprit", "passed"] as const;
/** The faulty branch was found, and the rest waits for the user's yes. */
export const KUYRUK_ONAY: BirlestirmeVerisi = {
  ...VERI,
  kuyruk: {
    ...KUYRUK,
    branches: dallar(BITINCE),
    run: kosu(
      BITINCE,
      [
        ...ORTAK_DENEMELER,
        deneme("b-1", [UC], "failed", { finding: "culprit", output: CIKTI }),
        deneme("b-2", [DORT], "passed"),
        deneme("", [BIR, IKI, DORT], "passed", { kind: "final" }),
      ],
      ORNEK_ONAY,
    ),
  },
  pencere: { tur: "onay", onay: ORNEK_ONAY },
};
