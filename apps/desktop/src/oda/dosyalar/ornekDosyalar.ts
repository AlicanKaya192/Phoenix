/*
 * The design's sample files and worktrees (v4d.py `oda_worktree`, ekranlar.py
 * `room`), shown only in the design-data mode. Sample content stays in Turkish.
 */

import type { ChangedFile } from "../../protokol/uretilen/ChangedFile";
import type { ChangeKind } from "../../protokol/uretilen/ChangeKind";
import type { DiffLine } from "../../protokol/uretilen/DiffLine";
import type { WorktreeInfo } from "../../protokol/uretilen/WorktreeInfo";
import { KUYRUK_KAPALI } from "../birlestirme/ornekBirlestirme";
import type { DosyaIzi } from "./dosyaGecmisi";
import type { DosyaVerisi, Kim } from "./dosyaVerisi";

const saat = (dakika: number, saniye: number) =>
  new Date(2026, 11, 17, 14, dakika, saniye).getTime();

const PROJE = "C:\\Users\\Kullanıcı\\code\\odyssey";
const CODEX: Kim = { ajan: "codex", ad: null };
const BELGECI: Kim = { ajan: "claude", ad: "Belgeci" };
const hicbirSey = () => {};

const dosya = (path: string, kind: ChangeKind, added: number, removed: number): ChangedFile => ({
  path,
  old_path: null,
  kind,
  added,
  removed,
  binary: false,
  hidden: false,
});

const DEGISENLER = [
  dosya("CHANGELOG.md", "modified", 3, 0),
  dosya("app/ders/durum.py", "modified", 0, 2),
  dosya("app/ders/oynatici.py", "modified", 9, 2),
  dosya("tests/test_geri_tusu.py", "added", 31, 0),
];
const GIZLI: ChangedFile = { ...dosya(".env", "modified", 0, 0), hidden: true };

const satir = (kind: DiffLine["kind"], no: number, text: string): DiffLine => ({
  old_line: kind === "added" ? null : no,
  new_line: kind === "removed" ? null : no,
  kind,
  text,
});

const duzenledi = (kimlik: string, anMs: number, ajan: "claude" | "codex", ad: string | null) =>
  ({ kimlik, anMs, ajan, ad, eylem: "duzenledi", simge: "edit" }) satisfies DosyaIzi;
const IZLER: Record<string, DosyaIzi[]> = {
  "app/ders/oynatici.py": [
    duzenledi("d-1", saat(53, 39), "codex", null),
    {
      kimlik: "d-2",
      anMs: saat(51, 58),
      ajan: "claude",
      ad: null,
      eylem: "okudu",
      simge: "file",
    },
  ],
  "app/ders/durum.py": [duzenledi("d-3", saat(53, 20), "codex", null)],
  "tests/test_geri_tusu.py": [duzenledi("d-4", saat(53, 12), "codex", null)],
  "CHANGELOG.md": [duzenledi("d-5", saat(54, 2), "claude", "Belgeci")],
};

const WORKTREELER: WorktreeInfo[] = [
  {
    path: `${PROJE}\\.wt\\derse-don-konumu`,
    branch: "fix/derse-don-konumu",
    base: "main",
    changes: 4,
    ahead: 2,
    behind: 0,
    open_sessions: ["codex"],
  },
  {
    path: `${PROJE}\\.wt\\changelog-2-1-1`,
    branch: "docs/changelog-2-1-1",
    base: "main",
    changes: 2,
    ahead: 0,
    behind: 0,
    open_sessions: [],
  },
];
const [BAKILAN, KALDIRILAN] = WORKTREELER as [WorktreeInfo, WorktreeInfo];

export const DOSYALAR: DosyaVerisi = {
  klasor: BAKILAN.path,
  degisiklikler: {
    hata: false,
    deger: {
      root: BAKILAN.path,
      branch: BAKILAN.branch,
      base: BAKILAN.base,
      ahead: BAKILAN.ahead,
      behind: BAKILAN.behind,
      files: [GIZLI, ...DEGISENLER],
    },
  },
  worktreeler: { hata: false, deger: WORKTREELER },
  secili: "app/ders/oynatici.py",
  fark: {
    hata: false,
    deger: {
      file: dosya("app/ders/oynatici.py", "modified", 9, 2),
      truncated: false,
      hunks: [
        {
          old_start: 86,
          old_count: 4,
          new_start: 86,
          new_count: 5,
          heading: "class DersOynatici",
          lines: [
            satir("context", 86, "def geri_yukle(self, kayit):"),
            satir("removed", 88, "    self.konum = kayit.adim"),
            satir(
              "added",
              88,
              "    self.konum = Konum(kayit.adim, kayit.satir, kayit.kaydirma or 0)",
            ),
            satir("added", 89, "    self._durum.kaydet(self.konum)"),
            satir("context", 90, "    return self.konum"),
          ],
        },
      ],
    },
  },
  izler: ({ path }) => IZLER[path] ?? [],
  ajanlari: (klasor) =>
    klasor === BAKILAN.path ? [CODEX] : klasor === KALDIRILAN.path ? [BELGECI] : [],
  kaldirma: null,
  onDosya: hicbirSey,
  onKlasor: hicbirSey,
  onKaldir: hicbirSey,
  onKaldirmaOnayi: hicbirSey,
  onKaldirmaIptali: hicbirSey,
  birlestirme: { ...KUYRUK_KAPALI, acik: false, pencere: null },
  simdi: new Date(saat(54, 5)),
  onFarkiAc: () => {},
  tumu: true,
};

/** The agents' card in the design has no hidden file. */
export const KART_DOSYALARI: DosyaVerisi = {
  ...DOSYALAR,
  degisiklikler: {
    hata: false,
    deger: DOSYALAR.degisiklikler.deger && {
      ...DOSYALAR.degisiklikler.deger,
      files: DEGISENLER,
    },
  },
};

export const KALDIRMA: DosyaVerisi["kaldirma"] = {
  worktree: KALDIRILAN,
  durum: { tur: "soruluyor" },
};
