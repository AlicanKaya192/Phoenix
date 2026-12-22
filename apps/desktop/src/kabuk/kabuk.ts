// The only module that talks to the desktop shell; the rest of the UI calls
// these typed functions instead of naming Rust commands itself. When the shell
// answers with an error, the promise rejects with the shell's message text.
import { invoke, isTauri } from "@tauri-apps/api/core";
import type { AjanTuru } from "../ortak/ajanlar";

export interface CekirdekBaglantisi {
  port: number;
  token: string;
}

/** The page runs in an ordinary browser, where the shell does not exist. */
export class KabukYokHatasi extends Error {
  constructor() {
    super("Bu işlem yalnızca Phoenix masaüstü uygulamasında yapılabilir.");
    this.name = "KabukYokHatasi";
  }
}

async function cagir<T>(komut: string, argumanlar?: Record<string, unknown>): Promise<T> {
  if (!isTauri()) {
    throw new KabukYokHatasi();
  }
  return invoke<T>(komut, argumanlar);
}

/** Port and token of the core; rejects when the core did not start. */
export function cekirdekBaglantisi(): Promise<CekirdekBaglantisi> {
  return cagir("core_connection");
}

/** Path of the chosen folder, or null when the user cancels. */
export function klasorSec(): Promise<string | null> {
  return cagir("pick_folder");
}

/** Opens an https address in the default browser; the shell refuses any other scheme. */
export function disaridaAc(url: string): Promise<void> {
  return cagir("open_external", { url });
}

/** Opens the agent CLI's own sign-in in a terminal; see `Kabuk`. */
export function girisTerminaliAc(ajan: AjanTuru): Promise<void> {
  return cagir("open_sign_in_terminal", { agent: ajan });
}

export function acilistaBaslat(): Promise<boolean> {
  return cagir("autostart_enabled");
}

export function acilistaBaslatAyarla(acik: boolean): Promise<void> {
  return cagir("set_autostart", { enabled: acik });
}
