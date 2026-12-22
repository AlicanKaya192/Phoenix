// The only module that talks to the desktop shell; the rest of the UI calls
// these typed functions instead of naming Rust commands itself. When the shell
// answers with an error, the promise rejects with the shell's message text.
import { invoke, isTauri } from "@tauri-apps/api/core";
import { getCurrentWindow, type Window } from "@tauri-apps/api/window";
import type { AjanTuru } from "../ortak/ajanlar";
import type { PencereDurumu } from "../pencere/usePencere";
import type { DiscordDurumu } from "../uygulama/kabuk";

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

function kabukGerekli(): void {
  if (!isTauri()) {
    throw new KabukYokHatasi();
  }
}

async function cagir<T>(komut: string, argumanlar?: Record<string, unknown>): Promise<T> {
  kabukGerekli();
  return invoke<T>(komut, argumanlar);
}

/** Each window call used here also needs its permission in `capabilities/main.json`. */
async function pencereyle<T>(is: (pencere: Window) => Promise<T>): Promise<T> {
  kabukGerekli();
  return is(getCurrentWindow());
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

/** The shell takes only a numeric id and a line within Discord's limits. */
export function discordDurumu(durum: DiscordDurumu | null): Promise<void> {
  return cagir("set_discord_status", { status: durum });
}

export function pencereDurumu(): Promise<PencereDurumu> {
  return pencereyle(async (pencere) => {
    const [sistemCercevesi, kaplamis] = await Promise.all([
      pencere.isDecorated(),
      pencere.isMaximized(),
    ]);
    return { kendiCercevesi: !sistemCercevesi, kaplamis };
  });
}

export function pencereyiKucult(): Promise<void> {
  return pencereyle((pencere) => pencere.minimize());
}

/** Fills the screen, or brings the earlier size back. */
export function pencereyiKapla(): Promise<void> {
  return pencereyle((pencere) => pencere.toggleMaximize());
}

/** The shell only hides the window: the agents keep running, and the tray brings it back. */
export function pencereyiKapat(): Promise<void> {
  return pencereyle((pencere) => pencere.close());
}
