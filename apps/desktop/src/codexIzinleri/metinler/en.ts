import type { CodexIzinMetinleri } from "./tr";

export const en: CodexIzinMetinleri = {
  grupNotu: "Phoenix cannot check what Codex does not ask about",
  neZamanSorsun: "When Codex asks",
  nereyeYazabilsin: "Where Codex can write",
  onay: {
    every_action: {
      ad: "Ask before every action",
      aciklama: "Asks you before running a command or changing a file.",
    },
    when_needed: {
      ad: "Ask when it sees a need",
      aciklama: "Codex decides when to ask; some actions are not asked.",
    },
    never: { ad: "Never ask", aciklama: "No action is asked, and Phoenix cannot check it either." },
  },
  yazma: {
    read_only: { ad: "Read only", aciklama: "Reads files and cannot change any." },
    project_folder: {
      ad: "Write in the project folder",
      aciklama: "Changes files only in the selected project's folder.",
    },
    everywhere: {
      ad: "Write anywhere",
      aciklama: "Can change files in every folder you can reach on this computer.",
    },
  },
  varsayilan: "default",
  varsayilanaDon: "Back to default",
  kabukNotu: (secenek) => `Except Codex: "${secenek}" is selected below.`,
  uyariSatiri: "Loosening warning",
  uyariSatiriAciklama: (secenek) =>
    `Off for "${secenek}". If you turn it on, it is shown again when you switch to that option.`,
  uyariyiAc: "Turn the warning back on",
  gevsetme: {
    when_needed: {
      baslik: "Let Codex ask less?",
      ne: "With this setting Codex decides for itself which actions to ask you about.",
      risk: "In Phoenix's tests some commands and file changes ran with this setting without ever reaching an approval card. Phoenix cannot check an action that is not asked: your deny rules and the warning for destructive commands do not apply either.",
    },
    never: {
      baslik: "Let Codex never ask?",
      ne: "Codex runs commands and changes files without asking you.",
      risk: "No action reaches an approval card and Phoenix can check none of them: your deny rules and the warning for destructive commands do not apply either. You see a wrong command only after it has run.",
    },
    everywhere: {
      baslik: "Let Codex write anywhere?",
      ne: "Codex can also change files outside the project folder.",
      risk: "That includes your documents, your settings files and your other projects. A change outside the project cannot be undone from the project's Git history.",
    },
  },
  degismeyenler: "What stays the same",
  sorulanOnaydanGecer: "Every action Codex asks about still needs your approval",
  yazmaYeriDegismez: "Where Codex can write does not change",
  komutlarGorunur: "Commands that run still appear in the chat",
  sormaZamaniDegismez: "When Codex asks does not change",
  geriDonebilirsin: (secenek) => `You can go back to the default at any time: "${secenek}"`,
  birDahaGosterme: "Don't show this warning again",
  birDahaGostermeAciklama: "Only for this option. You can turn it back on from the security page.",
  iptal: "Cancel",
  yineDeDegistir: "Change anyway",
  kapat: "Close",
};
