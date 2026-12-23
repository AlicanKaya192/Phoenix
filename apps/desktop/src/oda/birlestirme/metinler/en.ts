import type { BirlestirmeMetinleri } from "./tr";

const dal = (n: number) => (n === 1 ? "1 branch" : `${n} branches`);

export const en: BirlestirmeMetinleri = {
  bolum: "Part of the files tab",
  degisiklikler: "Changes",
  baslik: "Merge queue",
  alt: "tries branches together",

  hazirDal: (n) => `${dal(n)} ready to merge`,
  kuyruktaDal: (n) => `${dal(n)} in the queue`,
  kuyrukKapali: "queue is off",
  test: "test:",
  bulunanaKadar: (hedef) => `${hedef} does not change until the faulty branch is found`,
  onayindaDegisir: (hedef) => `${hedef} changes only when you approve`,
  onayBekliyor: (hedef) => `${hedef} is waiting for your approval`,

  acik: "On",
  kapali: "Off",
  politika: "The policy turns the merge queue off.",
  seninKomutun: "the command you wrote",
  enCok: (dakika) => `at most ${dakika} min`,
  degistir: "Change",
  dene: "Try",
  durdur: "Stop",
  durduruluyor: "Stopping…",

  dal: "Branch",
  ajan: "Agent",
  deneme: "Trial",
  durum: "State",
  durumlar: {
    ready: "ready",
    waiting: "waiting",
    trying: "being tried",
    passed: "passed",
    culprit: "causes the failure",
    conflicted: "conflicts",
    not_together: "fails together",
    nothing: "nothing new",
    missing: "branch not found",
  },
  kuyrugaKoy: "Add to queue",
  kuyrugaKoyDal: (dal) => `Add to queue: ${dal}`,
  cikar: "Take out",
  cikarDal: (dal) => `Take out of the queue: ${dal}`,
  hedefleCakisan: (hedef) => `Files that conflict with ${hedef}:`,
  oncekilerleCakisan: "Files that conflict with earlier branches in the queue:",
  ortakGecmisYok: (hedef) => `This branch shares no history with ${hedef}; it cannot be merged.`,
  cakismaNotu: "A conflict is never settled by itself.",
  dalYok: "No other branch has commits the main branch lacks.",
  dahaVar: (n) => `and ${n} more`,
  kapaliNotu: "While the queue is off, branches are merged by hand.",
  bosNotu: "The queue is empty. Add the branches you want to try.",

  agac: (no) => `Trial ${no} · a batch that fails is split in two`,
  dalSayisi: dal,
  tekBasina: (hedef) => `${hedef} alone`,
  sonDeneme: "last trial",
  sonuclar: {
    running: "running",
    passed: "passed",
    failed: "failed",
    timed_out: "out of time",
    stopped: "stopped",
    interrupted: "cut short",
    not_started: "could not run",
  },
  bulgular: {
    split: "split in two",
    culprit: "faulty branch",
    not_together: "fails together",
  },
  sure: (saniye) => `${saniye} s`,

  cikti: (ad) => `Test output · ${ad}`,
  ciktiYok: "The command wrote nothing.",
  ciktiKesik: "Only the end of the output is shown.",
  bolundu: (ad) => `It is not known yet which branch breaks it; ${ad} was split in two.`,
  suclu: (dal) => `${dal} fails on its own too; it was taken out of the queue.`,
  birlikte:
    "The branches pass one by one but fail together. No single branch is blamed; take one out of the queue and try again.",

  anaDal: "Main branch",
  degismedi: "unchanged",
  araniyor: "unchanged · looking for the faulty branch",
  onayBekleniyor: "awaiting approval",
  birlesti: "merged",
  sonBirlestirme: (an) => `last merge: ${an}`,
  oncekiCommit: (commit) => `The commit before it: ${commit}`,
  anaDalNotu:
    "Every merge that writes to the main branch needs your approval. You provide the test command.",
  incele: "Review and merge",
  bitisler: {
    nothing_left: "No branch is left that could be merged.",
    target_fails:
      "The command fails without the branches too, so no branch is blamed. Fix the command or the main branch first.",
    stopped: "The trial was stopped.",
    interrupted:
      "The trial was cut short because Phoenix closed. It does not go on by itself; try again.",
    broken: "The trial failed to run: git or the command could not be started.",
  },
  eskidi:
    "The main branch or one of the branches has moved on, so this trial can no longer be approved. Try again.",
  kalanKlasorler: "Trial folders that were not removed. They hold something kept nowhere else:",

  okunuyor: "Reading the queue…",
  okunamadi: "The queue could not be read. Phoenix tries again in a few seconds.",
  projeYok: "Choose a project folder first to use the merge queue.",
  depoDegil:
    "This folder is not a git repository with a commit. The merge queue does not work here.",

  kur: {
    ac: "Turn on the merge queue",
    ayarla: "Set up the merge queue",
    aciklama:
      "The queue merges the waiting branches in a separate folder of Phoenix's and runs the test command there. You are asked again before anything is written to the main branch.",
    uyari: "The command runs the code the agents wrote on this computer, with your rights.",
    komut: "Test command",
    komutNotu:
      "You write the command; the queue neither changes nor guesses it. Each trial starts in a clean folder: if something has to be installed, put it in the command.",
    sure: "Longest run, in minutes",
    anaDal: "Main branch",
    bunuKullan: (dal) => `Use instead: ${dal}`,
    dalsiz: "No branch is open in the project folder. Open your main branch first.",
    onay: "Turn on",
    kaydet: "Save",
  },
  onay: {
    baslik: "Merge into the main branch?",
    ozet: (hedef, n) => `${hedef} ← ${dal(n)}`,
    gecti: (komut) => `${komut} passed`,
    simdiki: (hedef, commit) => `${hedef} is at commit ${commit} now.`,
    cikarildi: (dal) => `${dal} is not included.`,
    onaylamazsan: (hedef) =>
      `If you do not approve, ${hedef} stays as it is. No branch is deleted.`,
    birlestir: "Merge",
    birlestiriliyor: "Merging…",
  },
  iptal: "Cancel",
  kapat: "Close",

  redler: {
    locked_by_policy: "The policy file of this computer does not allow the merge queue.",
    not_a_repository: "This folder is not a git repository.",
    off: "The merge queue is off.",
    invalid_command:
      "The command must be one line of at most 1,000 characters, not empty and without invisible characters.",
    invalid_limit: "The time must be between 1 and 240 minutes.",
    unknown_branch: "This branch is gone or cannot be added to the queue.",
    empty: "The queue is empty.",
    full: "The queue is full; it takes at most 20 branches.",
    running: "This cannot be done during a trial. Stop it first.",
    not_what_was_seen: "What you saw has changed since, so nothing was done. Look again.",
    moved: "The main branch or a branch has moved on; the approval no longer holds. Try again.",
    unfinished:
      "A merge or rebase is not finished in the project folder. Finish or cancel it first.",
    agent_working: "An agent is working in the project folder. Try again when its turn ends.",
  },
  kaydedilmemis: (n) =>
    n === 1
      ? "Not merged: the project folder has 1 unsaved file. Commit or move it first:"
      : `Not merged: the project folder has ${n} unsaved files. Commit or move them first:`,
  baskaYerde: (yol) => `Not merged: the main branch is open in another folder: ${yol}`,
  yapilamadi: (neden) => `It could not be done: ${neden}`,

  denetim: (n) =>
    n === 0
      ? "Merge queue is off"
      : n === 1
        ? "Merge queue is on in 1 project"
        : `Merge queue is on in ${n} projects`,
};
