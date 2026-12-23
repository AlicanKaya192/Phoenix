import type { BirlestirmeMetinleri } from "./tr";

const zweige = (n: number) => (n === 1 ? "1 Branch" : `${n} Branches`);

export const de: BirlestirmeMetinleri = {
  bolum: "Bereich der Dateien",
  degisiklikler: "Änderungen",
  baslik: "Merge-Warteschlange",
  alt: "probiert Branches gemeinsam",

  hazirDal: (n) => `${zweige(n)} bereit zum Mergen`,
  kuyruktaDal: (n) => `${zweige(n)} in der Warteschlange`,
  kuyrukKapali: "Warteschlange ist aus",
  test: "Test:",
  bulunanaKadar: (hedef) => `${hedef} bleibt unverändert, bis der fehlerhafte Branch gefunden ist`,
  onayindaDegisir: (hedef) => `${hedef} ändert sich nur mit Ihrer Zustimmung`,
  onayBekliyor: (hedef) => `${hedef} wartet auf Ihre Zustimmung`,

  acik: "Ein",
  kapali: "Aus",
  politika: "Die Richtlinie schaltet die Merge-Warteschlange ab.",
  seninKomutun: "Ihr eigener Befehl",
  enCok: (dakika) => `höchstens ${dakika} Min.`,
  degistir: "Ändern",
  dene: "Probieren",
  durdur: "Stoppen",
  durduruluyor: "Wird gestoppt…",

  dal: "Branch",
  ajan: "Agent",
  deneme: "Versuch",
  durum: "Status",
  durumlar: {
    ready: "bereit",
    waiting: "wartet",
    trying: "wird probiert",
    passed: "bestanden",
    culprit: "verursacht den Fehler",
    conflicted: "Konflikt",
    not_together: "scheitert gemeinsam",
    nothing: "nichts Neues",
    missing: "Branch nicht gefunden",
  },
  kuyrugaKoy: "Einreihen",
  kuyrugaKoyDal: (dal) => `Einreihen: ${dal}`,
  cikar: "Entfernen",
  cikarDal: (dal) => `Aus der Warteschlange nehmen: ${dal}`,
  hedefleCakisan: (hedef) => `Dateien, die mit ${hedef} in Konflikt stehen:`,
  oncekilerleCakisan: "Dateien, die mit früheren Branches der Warteschlange in Konflikt stehen:",
  ortakGecmisYok: (hedef) =>
    `Dieser Branch hat keine gemeinsame Vorgeschichte mit ${hedef}; er lässt sich nicht mergen.`,
  cakismaNotu: "Ein Konflikt wird nie von selbst gelöst.",
  dalYok: "Kein anderer Branch hat Commits, die dem Hauptbranch fehlen.",
  dahaVar: (n) => `und ${n} weitere`,
  kapaliNotu: "Solange die Warteschlange aus ist, werden Branches von Hand gemergt.",
  bosNotu: "Die Warteschlange ist leer. Reihen Sie die Branches ein, die probiert werden sollen.",

  agac: (no) => `Versuch ${no} · was gemeinsam scheitert, wird halbiert`,
  dalSayisi: zweige,
  tekBasina: (hedef) => `${hedef} allein`,
  sonDeneme: "letzter Versuch",
  sonuclar: {
    running: "läuft",
    passed: "bestanden",
    failed: "gescheitert",
    timed_out: "Zeit abgelaufen",
    stopped: "gestoppt",
    interrupted: "abgebrochen",
    not_started: "nicht ausführbar",
  },
  bulgular: {
    split: "halbiert",
    culprit: "fehlerhafter Branch",
    not_together: "scheitert gemeinsam",
  },
  sure: (saniye) => `${saniye} s`,

  cikti: (ad) => `Testausgabe · ${ad}`,
  ciktiYok: "Der Befehl hat nichts ausgegeben.",
  ciktiKesik: "Nur das Ende der Ausgabe wird gezeigt.",
  bolundu: (ad) => `Welcher Branch den Fehler verursacht, ist noch offen; ${ad} wurde halbiert.`,
  suclu: (dal) => `${dal} scheitert auch allein und wurde aus der Warteschlange genommen.`,
  birlikte:
    "Einzeln bestehen die Branches, gemeinsam nicht. Kein einzelner Branch ist schuld; nehmen Sie einen heraus und probieren Sie es erneut.",

  anaDal: "Hauptbranch",
  degismedi: "unverändert",
  araniyor: "unverändert · fehlerhafter Branch wird gesucht",
  onayBekleniyor: "wartet auf Zustimmung",
  birlesti: "gemergt",
  sonBirlestirme: (an) => `letzter Merge: ${an}`,
  oncekiCommit: (commit) => `Der Commit davor: ${commit}`,
  anaDalNotu:
    "Jeder Merge in den Hauptbranch braucht Ihre Zustimmung. Den Testbefehl geben Sie vor.",
  incele: "Prüfen und mergen",
  bitisler: {
    nothing_left: "Es ist kein Branch übrig, der gemergt werden könnte.",
    target_fails:
      "Der Befehl scheitert auch ohne die Branches, deshalb wird keiner beschuldigt. Korrigieren Sie zuerst den Befehl oder den Hauptbranch.",
    stopped: "Der Versuch wurde gestoppt.",
    interrupted:
      "Der Versuch wurde abgebrochen, weil Phoenix geschlossen wurde. Er läuft nicht von selbst weiter; probieren Sie es erneut.",
    broken: "Der Versuch war nicht möglich: git oder der Befehl ließ sich nicht starten.",
  },
  eskidi:
    "Der Hauptbranch oder ein Branch ist weitergerückt; dieser Versuch lässt sich nicht mehr freigeben. Probieren Sie es erneut.",
  kalanKlasorler:
    "Nicht entfernte Versuchsordner. Sie enthalten etwas, das nirgends sonst gespeichert ist:",

  okunuyor: "Warteschlange wird gelesen…",
  okunamadi:
    "Die Warteschlange konnte nicht gelesen werden. Phoenix versucht es in einigen Sekunden erneut.",
  projeYok: "Wählen Sie zuerst einen Projektordner, um die Merge-Warteschlange zu nutzen.",
  depoDegil:
    "Dieser Ordner ist kein Git-Repository mit einem Commit. Die Merge-Warteschlange funktioniert hier nicht.",

  kur: {
    ac: "Merge-Warteschlange einschalten",
    ayarla: "Merge-Warteschlange einrichten",
    aciklama:
      "Die Warteschlange führt die wartenden Branches in einem eigenen Ordner von Phoenix zusammen und startet dort den Testbefehl. Bevor in den Hauptbranch geschrieben wird, werden Sie noch einmal gefragt.",
    uyari:
      "Der Befehl führt den von den Agenten geschriebenen Code auf diesem Computer mit Ihren Rechten aus.",
    komut: "Testbefehl",
    komutNotu:
      "Sie schreiben den Befehl; die Warteschlange ändert und errät ihn nicht. Jeder Versuch beginnt in einem sauberen Ordner: Muss etwas installiert werden, gehört es in den Befehl.",
    sure: "Längste Laufzeit in Minuten",
    anaDal: "Hauptbranch",
    bunuKullan: (dal) => `Stattdessen verwenden: ${dal}`,
    dalsiz: "Im Projektordner ist kein Branch geöffnet. Öffnen Sie zuerst Ihren Hauptbranch.",
    onay: "Einschalten",
    kaydet: "Speichern",
  },
  onay: {
    baslik: "In den Hauptbranch mergen?",
    ozet: (hedef, n) => `${hedef} ← ${zweige(n)}`,
    gecti: (komut) => `${komut} bestanden`,
    simdiki: (hedef, commit) => `${hedef} steht jetzt auf Commit ${commit}.`,
    cikarildi: (dal) => `${dal} ist nicht dabei.`,
    onaylamazsan: (hedef) =>
      `Ohne Ihre Zustimmung bleibt ${hedef}, wie er ist. Kein Branch wird gelöscht.`,
    birlestir: "Mergen",
    birlestiriliyor: "Wird gemergt…",
  },
  iptal: "Abbrechen",
  kapat: "Schließen",

  redler: {
    locked_by_policy:
      "Die Richtliniendatei dieses Computers erlaubt die Merge-Warteschlange nicht.",
    not_a_repository: "Dieser Ordner ist kein Git-Repository.",
    off: "Die Merge-Warteschlange ist aus.",
    invalid_command:
      "Der Befehl muss eine einzige Zeile mit höchstens 1000 Zeichen sein, nicht leer und ohne unsichtbare Zeichen.",
    invalid_limit: "Die Zeit muss zwischen 1 und 240 Minuten liegen.",
    unknown_branch: "Dieser Branch existiert nicht mehr oder kann nicht eingereiht werden.",
    empty: "Die Warteschlange ist leer.",
    full: "Die Warteschlange ist voll; sie nimmt höchstens 20 Branches auf.",
    running: "Während eines Versuchs geht das nicht. Stoppen Sie ihn zuerst.",
    not_what_was_seen:
      "Was Sie gesehen haben, hat sich geändert; es wurde nichts getan. Sehen Sie noch einmal nach.",
    moved:
      "Der Hauptbranch oder ein Branch ist weitergerückt; die Zustimmung gilt nicht mehr. Probieren Sie es erneut.",
    unfinished:
      "Im Projektordner ist ein Merge oder Rebase nicht abgeschlossen. Beenden oder verwerfen Sie ihn zuerst.",
    agent_working:
      "Im Projektordner arbeitet ein Agent. Versuchen Sie es erneut, wenn sein Zug endet.",
  },
  kaydedilmemis: (n) =>
    n === 1
      ? "Nicht gemergt: Im Projektordner liegt 1 nicht gesicherte Datei. Committen oder verschieben Sie sie zuerst:"
      : `Nicht gemergt: Im Projektordner liegen ${n} nicht gesicherte Dateien. Committen oder verschieben Sie sie zuerst:`,
  baskaYerde: (yol) =>
    `Nicht gemergt: Der Hauptbranch ist in einem anderen Ordner geöffnet: ${yol}`,
  yapilamadi: (neden) => `Das war nicht möglich: ${neden}`,

  denetim: (n) =>
    n === 0
      ? "Merge-Warteschlange ist aus"
      : n === 1
        ? "Merge-Warteschlange ist in 1 Projekt eingeschaltet"
        : `Merge-Warteschlange ist in ${n} Projekten eingeschaltet`,
};
