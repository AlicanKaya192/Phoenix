import type { AgentDefinition } from "../protokol/uretilen/AgentDefinition";
import type { Routine } from "../protokol/uretilen/Routine";
import type { RoutineDraft } from "../protokol/uretilen/RoutineDraft";
import type { RoutineListing } from "../protokol/uretilen/RoutineListing";
import type { RoutineRun } from "../protokol/uretilen/RoutineRun";
import { BOS_TASLAK } from "./RutinFormu";

// The design's sample (v5a.py `RUTINLER`, `gecmis`), in the time of whoever looks.

const an = (ay: number, gun: number, saat: number, dakika = 0) =>
  new Date(2026, ay - 1, gun, saat, dakika).getTime();
const DOLAR = 1_000_000;
const PROJE = "C:/projeler/odyssey";
const YETKILER = { read_files: true, write_files: true, run_commands: true, use_web: true };

const tanim = (id: string, name: string): AgentDefinition => ({
  id,
  name,
  role: "",
  role_id: null,
  permissions: YETKILER,
});
export const ORNEK_TANIMLAR = [
  tanim("uygulayici", "Uygulayıcı"),
  tanim("inceleyici", "İnceleyici"),
  tanim("belgeci", "Belgeci"),
];
export const ORNEK_PROJELER = [PROJE];

const taslak = (yeni: Partial<RoutineDraft>): RoutineDraft => ({
  ...BOS_TASLAK,
  project: PROJE,
  spending_limit_micro_usd: 2 * DOLAR,
  ...yeni,
});

export const YAZILAN_RUTIN = taslak({
  name: "Bağımlılık denetimi",
  definition_id: "inceleyici",
  task: "Güncel olmayan paketleri listele, sürüm notlarındaki kırıcı değişiklikleri özetle. Hiçbir paketi yükseltme.",
  hours: { from: 540, to: 1140 },
  rules: [
    { kind: "read_files" },
    { kind: "command", pattern: "pip list --outdated", decision: "allow" },
    { kind: "command", pattern: "git log *", decision: "allow" },
    { kind: "command", pattern: "git push *", decision: "deny" },
  ],
  spending_limit_micro_usd: 1.5 * DOLAR,
});

const GECE: Routine = {
  id: "gece",
  draft: taslak({
    name: "Gece testleri",
    definition_id: "uygulayici",
    task: "pytest ve lint çalıştır, sonucu özetle",
    schedule: { kind: "daily", at: 120 },
  }),
  on: true,
  next_ms: an(12, 19, 2),
  missed: null,
};
const DENETIM: Routine = {
  id: "denetim",
  draft: YAZILAN_RUTIN,
  on: true,
  next_ms: an(12, 25, 9),
  missed: { due_ms: an(12, 18, 9), while_closed: true },
};
const BAGLANTI: Routine = {
  id: "baglanti",
  draft: taslak({
    name: "Ders bağlantıları",
    definition_id: "uygulayici",
    task: "Kırık bağlantıları tara",
    schedule: { kind: "every", minutes: 360 },
  }),
  on: true,
  next_ms: an(12, 18, 15, 30),
  missed: null,
};
export const KAPALI_RUTIN: Routine = {
  id: "surum",
  draft: taslak({
    name: "Haftalık sürüm notu",
    definition_id: "belgeci",
    task: "Haftanın commit'lerinden sürüm notu taslağı yaz",
    schedule: { kind: "cron", expression: "0 18 * * 5" },
    rules: [{ kind: "command", pattern: "git log *", decision: "allow" }],
    spending_limit_micro_usd: DOLAR,
  }),
  on: false,
  next_ms: null,
  missed: null,
};

const calistirma = (
  rutin: Routine,
  at_ms: number,
  yeni: Partial<RoutineRun> & Pick<RoutineRun, "outcome">,
): RoutineRun => ({
  id: `${rutin.id}-${at_ms}`,
  routine_id: rutin.id,
  name: rutin.draft.name,
  at_ms,
  spent_micro_usd: null,
  spending_limit_micro_usd: rutin.draft.spending_limit_micro_usd,
  branch: null,
  session_id: null,
  question: null,
  quota: null,
  said: null,
  ...yeni,
});

export const ORNEK_LISTE: RoutineListing = {
  routines: [GECE, DENETIM, BAGLANTI, KAPALI_RUTIN],
  runs: [
    calistirma(BAGLANTI, an(12, 18, 9, 30), {
      outcome: "running",
      session_id: "s-5",
      branch: "rutin/ders-baglantilari-1218",
    }),
    calistirma(GECE, an(12, 18, 2), {
      outcome: "finished",
      spent_micro_usd: 0.38 * DOLAR,
      session_id: "s-4",
      branch: "rutin/gece-testleri-1218",
    }),
    calistirma(GECE, an(12, 17, 2), {
      outcome: "needs_user",
      spent_micro_usd: 0.21 * DOLAR,
      session_id: "s-3",
      branch: "rutin/gece-testleri-1217",
      question: {
        request_id: "i-1",
        fingerprint: "iz",
        tool: "Bash",
        about: "git push origin rutin/gece-testleri-1217",
      },
    }),
    calistirma(GECE, an(12, 16, 2), {
      outcome: "over_limit",
      spent_micro_usd: 2 * DOLAR,
      session_id: "s-2",
      branch: "rutin/gece-testleri-1216",
    }),
    calistirma(GECE, an(12, 15, 2), { outcome: "spending_unknown" }),
    calistirma(DENETIM, an(12, 11, 19, 20), { outcome: "outside_hours" }),
  ],
  opened_ms: an(12, 18, 9, 40),
  agents: ["claude"],
  agents_without_limit: ["claude", "codex", "gemini"],
  contained: false,
  allowed: true,
};

export const ORNEK_SONRAKILER = [an(12, 25, 9), new Date(2027, 0, 1, 9).getTime()];
