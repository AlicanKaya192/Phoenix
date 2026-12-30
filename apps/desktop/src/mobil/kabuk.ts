// What the phone's shell does for the page (apps/mobile/src-tauri).
import { invoke } from "@tauri-apps/api/core";
import { listen } from "@tauri-apps/api/event";
import type { PhoneAnswer } from "../protokol/uretilen/PhoneAnswer";
import type { PhoneCall } from "../protokol/uretilen/PhoneCall";
import type { PhoneDenial } from "../protokol/uretilen/PhoneDenial";
import type { PhoneMessage } from "../protokol/uretilen/PhoneMessage";

/** As `LineState` of `phoenix-phone` names them. */
export type Hat =
  "not_paired" | "calling" | "connected" | "sent_away" | "phone_too_old" | "computer_too_old";

export type Haber = { kind: "line"; state: Hat } | { kind: "message"; message: PhoneMessage };

/** Why the shell did not do something. */
export type Sorun =
  | { kind: "bad_code" }
  | { kind: "other_digits" }
  | { kind: "no_answer" }
  | { kind: "not_kept" }
  | { kind: "refused"; why: PhoneDenial };

export interface MobilKabuk {
  durum: () => Promise<{ line: Hat; computer: string | null }>;
  /** Gives the code the user has to compare. */
  eslesmeyeBasla: (kod: string) => Promise<string>;
  /** Whether the user has said on both screens that the codes are the same. */
  eslesmeyiBitir: (ayni: boolean) => Promise<boolean>;
  cagir: (cagri: PhoneCall) => Promise<PhoneAnswer>;
  /** Asks for the fingerprint or the phone's own lock. */
  sahibiMi: (neden: string) => Promise<boolean>;
  uyandir: () => Promise<void>;
  unut: () => Promise<void>;
  dinle: (haber: (haber: Haber) => void) => Promise<() => void>;
}

/** What `MainActivity.kt` gives the page. */
interface EkranKilidi {
  isSet: () => boolean;
}

declare global {
  interface Window {
    PhoenixLock?: EkranKilidi;
    PhoenixDevice?: {
      name: () => string;
      /** Only pages of Phoenix's own. */
      open: (address: string) => void;
    };
  }
}

/** A phone without any lock has nothing to ask for; whoever holds it is taken for its owner. */
async function sahibiMi(reason: string): Promise<boolean> {
  if (window.PhoenixLock && !window.PhoenixLock.isSet()) {
    return true;
  }
  try {
    await invoke("plugin:biometric|authenticate", { reason, allowDeviceCredential: true });
    return true;
  } catch (hata) {
    console.warn("phoenix: the owner did not confirm", hata);
    return false;
  }
}

/** The phone's own name with its model, so that the user can tell their phones apart. */
export function telefonunAdi(): string | undefined {
  return window.PhoenixDevice?.name();
}

/** Whether the agents can work on this phone with the app it has. */
export function telefonunElleriVar(): boolean {
  const uzakta = window.PhoenixAway;
  return uzakta !== undefined && JSON.parse(uzakta.state()).hasHands === true;
}

export const mobilKabuk: MobilKabuk = {
  durum: () => invoke("phone_state"),
  eslesmeyeBasla: (code) => invoke("begin_pairing", { code, name: telefonunAdi() }),
  eslesmeyiBitir: (same) => invoke("finish_pairing", { same }),
  cagir: (call) => invoke("phone_call", { call }),
  sahibiMi,
  uyandir: () => invoke("wake_phone"),
  unut: () => invoke("forget_computer"),
  dinle: (haber) => listen<Haber>("phone-told", ({ payload }) => haber(payload)),
};

export function sorunMu(hata: unknown): hata is Sorun {
  return typeof hata === "object" && hata !== null && "kind" in hata;
}
