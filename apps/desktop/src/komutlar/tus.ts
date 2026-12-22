/** A key and what is held with it. */
export interface Kisayol {
  /** Cmd on a Mac. */
  ctrl: boolean;
  alt: boolean;
  shift: boolean;
  /** A small letter, a digit or a sign as the keyboard writes it, or the name of another key. */
  tus: string;
}

/** Any of the digits one to nine; which one was pressed is told to the command. */
export const RAKAM = "1-9";
const BOSLUK = "Space";

/** Why some keys cannot be a shortcut. */
export type KisayolEngeli = "yalin" | "ayrilmis" | "sistem" | "duzenleme" | "taninmadi";

const DEGISTIRICILER = new Set([
  "Control",
  "Shift",
  "Alt",
  "AltGraph",
  "Meta",
  "OS",
  "Fn",
  "CapsLock",
  "NumLock",
  "ScrollLock",
]);
/** An accent waiting for its letter, a key an input method took, and one without a name. */
const HENUZ_BELIRSIZ = new Set(["Dead", "Process", "Unidentified", ""]);

const MAC = /mac/i.test(navigator.platform);

function harfMi(yazi: string): boolean {
  return /^\p{L}$/u.test(yazi);
}

function tekKarakter(yazi: string): boolean {
  return [...yazi].length === 1;
}

/** Whether Ctrl and Alt together are AltGr, which writes characters on many keyboards. */
function altGrMi(olay: KeyboardEvent): boolean {
  if (olay.getModifierState("AltGraph")) {
    return true;
  }
  return (
    olay.ctrlKey &&
    olay.altKey &&
    tekKarakter(olay.key) &&
    olay.key !== " " &&
    !/^[a-z0-9]$/i.test(olay.key)
  );
}

function tusAdi({ key, code }: KeyboardEvent): string {
  const rakam = /^Digit([0-9])$/.exec(code)?.[1];
  if (rakam) {
    return rakam;
  }
  if (key === " ") {
    return BOSLUK;
  }
  if (!harfMi(key)) {
    return key;
  }
  if (!/^\p{Script=Latin}$/u.test(key)) {
    return /^Key([A-Z])$/.exec(code)?.[1]?.toLowerCase() ?? key;
  }
  // In small letters "İ" would become two characters.
  return key === "İ" ? "i" : key.toLowerCase();
}

/**
 * The keys of a press; `null` while there is no more than Ctrl, Shift or Alt,
 * and for a press that writes a character through AltGr.
 */
export function tusBirlesimi(olay: KeyboardEvent): Kisayol | "sistem" | null {
  if (DEGISTIRICILER.has(olay.key) || HENUZ_BELIRSIZ.has(olay.key) || altGrMi(olay)) {
    return null;
  }
  if (olay.metaKey && !MAC) {
    return "sistem";
  }
  return {
    ctrl: olay.ctrlKey || olay.metaKey,
    alt: olay.altKey,
    shift: olay.shiftKey,
    tus: tusAdi(olay),
  };
}

const AYRILMIS = new Set(["Enter", "Escape", "Tab"]);
const DUZENLEME_TUSLARI = new Set([
  "ArrowLeft",
  "ArrowRight",
  "ArrowUp",
  "ArrowDown",
  "Home",
  "End",
  "PageUp",
  "PageDown",
  "Backspace",
  "Delete",
  "Insert",
]);
const PANO_HARFLERI = new Set(["a", "c", "v", "x", "y", "z"]);

function sistemMi({ ctrl, alt, shift, tus }: Kisayol): boolean {
  return (
    tus === "PrintScreen" ||
    (tus === "F4" && alt) ||
    (tus === "Delete" && ctrl && alt) ||
    // The window's own menu, and what switches between Chinese and English.
    (tus === BOSLUK && alt !== ctrl && !shift)
  );
}

function duzenlemeMi({ ctrl, alt, tus }: Kisayol): boolean {
  return DUZENLEME_TUSLARI.has(tus) || (ctrl && !alt && PANO_HARFLERI.has(tus));
}

/** Why these keys cannot be a shortcut; `null` when they can. */
export function kisayolEngeli(kisayol: Kisayol): KisayolEngeli | null {
  const { ctrl, alt, tus } = kisayol;
  if (AYRILMIS.has(tus)) {
    return "ayrilmis";
  }
  if (sistemMi(kisayol)) {
    return "sistem";
  }
  if (duzenlemeMi(kisayol)) {
    return "duzenleme";
  }
  if (/^F([1-9]|1[0-2])$/.test(tus)) {
    return null;
  }
  if (!tekKarakter(tus) && tus !== BOSLUK && tus !== RAKAM) {
    return "taninmadi";
  }
  return ctrl || alt ? null : "yalin";
}

/** Whether the digits one to nine stand for `tus`. */
export function rakamMi(tus: string): boolean {
  return /^[1-9]$/.test(tus);
}

function ayniTus(bir: string, iki: string): boolean {
  return bir === iki || (bir === RAKAM && rakamMi(iki)) || (iki === RAKAM && rakamMi(bir));
}

/** Whether one press could mean both. */
export function ayniMi(bir: Kisayol, iki: Kisayol): boolean {
  return (
    bir.ctrl === iki.ctrl &&
    bir.alt === iki.alt &&
    bir.shift === iki.shift &&
    ayniTus(bir.tus, iki.tus)
  );
}

/** Whether a press is this shortcut. */
export function basildiMi(olay: KeyboardEvent, kisayol: Kisayol | null): boolean {
  const basilan = tusBirlesimi(olay);
  return kisayol !== null && basilan !== null && basilan !== "sistem" && ayniMi(basilan, kisayol);
}

export interface TusAdlari {
  ctrl: string;
  alt: string;
  shift: string;
  bosluk: string;
}

/** The keys one by one, as the interface writes them. */
export function kisayolMetni(kisayol: Kisayol, adlar: TusAdlari, dil: string): string[] {
  const { ctrl, alt, shift, tus } = kisayol;
  const son =
    tus === RAKAM
      ? "1–9"
      : tus === BOSLUK
        ? adlar.bosluk
        : tekKarakter(tus)
          ? buyuk(tus, dil)
          : tus;
  return [ctrl && adlar.ctrl, alt && adlar.alt, shift && adlar.shift, son].filter(
    (parca) => parca !== false,
  );
}

/** "ß" and the like have no capital of one letter. */
function buyuk(harf: string, dil: string): string {
  const buyugu = harf.toLocaleUpperCase(dil);
  return tekKarakter(buyugu) ? buyugu : harf;
}
