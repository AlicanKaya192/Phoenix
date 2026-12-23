import type { PlanMetinleri } from "./tr";

const adimlar = (sayi: number) => (sayi === 1 ? "1 step" : `${sayi} steps`);

export const en: PlanMetinleri = {
  oncePlan: "Ask for a plan first",
  planIsteme: "Stop asking for a plan",
  bekliyor: "Plan · waiting for approval",
  degisti: "The plan changed and needs a new approval",
  onaylandi: "Plan approved",
  reddedildi: "Plan declined",
  onaylanmadi: "Plan not approved",
  geriCekildi: "Plan no longer valid",
  adimSayisi: adimlar,
  oncekiGecersiz: "The earlier approval no longer holds.",
  degistirilemedi: "The wish for a plan could not be changed; it stays as it was.",
  reddet: "Decline",
  onayla: "Approve",
  yenidenOnayla: "Approve again",
  ozetKaydedilir: "When you approve, a summary of the plan is saved.",
  adimdanSonrasi: (no) => `Until you approve again, step ${no} and later ones do not run.`,
  kabuk:
    "Approval only allows writing to the files named in the steps. Shell commands cannot be tied to a step: unless one of your permission rules covers it, every command that does more than read is asked about, even on the loosest setting.",
  dosyaYazmaz: "writes no file",
  klasorunTamami: "the whole folder",
  onaylananOzet: (saat) => `Approved summary · ${saat}`,
  isaret: { added: "added", removed: "removed", finished: "done" },
  onayAyraci: (sayi) => `Plan approved · ${adimlar(sayi)} · summary saved`,
  adim: (no) => `Step ${no}`,
  adimBitti: (no) => `Step ${no} done`,
  onaysiz: "not approved, not run",
  ipucu: {
    isteniyor: (proje) => `${proje} · a plan is wanted first · unapproved steps do not run`,
    izliyor: (proje) => `${proje} · bound to the main session's plan · unapproved steps do not run`,
    bekliyor: (proje) => `${proje} · plan waiting for approval · unapproved steps do not run`,
    yeniden: (proje) => `${proje} · plan waiting for a new approval · unapproved steps do not run`,
  },
};
