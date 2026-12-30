// The only module that talks to the desktop shell; the rest of the UI calls
// these typed functions instead of naming Rust commands itself. When the shell
// answers with an error, the promise rejects with the shell's message text.

import { Channel, invoke, isTauri } from "@tauri-apps/api/core";
import { getCurrentWebview } from "@tauri-apps/api/webview";
import { getCurrentWindow, type Window } from "@tauri-apps/api/window";
import type { SorTusu } from "../ada/adaAyari";
import type { EkHaberi, EkKabugu } from "../adaEk/kabuk";
import type { GelenPaket, GuncellemeKabugu } from "../guncelleme/kabuk";
import type { OnizlemeHaberi, OnizlemeKabugu } from "../onizleme/kabuk";
import type { AjanTuru } from "../ortak/ajanlar";
import type { PencereDurumu } from "../pencere/usePencere";
import type { DikteHaberi, EkranCevabi, KulakHaberi, SesHaberi, SesliKabuk } from "../sesli/kabuk";
import type { TerminalHaberi, TerminalKabugu } from "../terminal/kabuk";
import type {
  AdaDikkati,
  AdaSecenekleri,
  ArkaPlanDosyasi,
  ArkaPlanSecimi,
  BildirimKabugu,
  DiscordDurumu,
  DosyaSecimi,
  EklenenDosyalar,
  EkranIsareti,
  IsaretKabugu,
  KlasorYeri,
  SaklananDosya,
  SorTusuBasisi,
  SorTusuDurumu,
  WebSayfasiKabugu,
} from "../uygulama/kabuk";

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

/** Whether the page is in Phoenix's own window, not in a browser. */
export function kabukVar(): boolean {
  return isTauri();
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

/** Copies files the user picks into a session's own folder; the shell refuses any other. */
export function dosyaEkle(klasorAdi: string): Promise<EklenenDosyalar> {
  return cagir("add_session_files", { folder: klasorAdi });
}

/** Opens an https address in the default browser; the shell refuses any other scheme. */
export function disaridaAc(url: string): Promise<void> {
  return cagir("open_external", { url });
}

/** See `WebSayfasiKabugu`. */
export const webSayfasi: WebSayfasiKabugu = {
  hazirla: () => cagir("prepare_web_page"),
  ac: (url) => cagir("open_web_page", { url }),
};

/** Opens the agent CLI's own sign-in in a terminal; see `Kabuk`. */
export function girisTerminaliAc(ajan: AjanTuru): Promise<void> {
  return cagir("open_sign_in_terminal", { agent: ajan });
}

/** The same for the CLI in a container the core has started; see `Kabuk`. */
export function kapsayicidaGirisAc(ajan: AjanTuru, kapsayici: string): Promise<void> {
  return cagir("open_container_sign_in", { agent: ajan, container: kapsayici });
}

/** Where a chat's folder can be opened on this computer. */
export function klasorYerleri(): Promise<KlasorYeri[]> {
  return cagir("folder_places");
}

/** The shell opens no file and nothing on another computer. */
export function klasoruAc(klasor: string, yer: KlasorYeri): Promise<void> {
  return cagir("open_folder", { folder: klasor, place: yer });
}

/** See `Kabuk`; the shell decides what may be opened and what is only shown. */
export function dosyayiAc(yol: string): Promise<void> {
  return cagir("open_file", { path: yol });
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

/** Names the lines of the menu beside the clock; the shell refuses an empty or long one. */
export function tepsiyiAdlandir(adlar: { show: string; quit: string }): Promise<void> {
  return cagir("name_tray", { labels: adlar });
}

/** Resolves to whether the file was written; the user may cancel the save dialog. */
export function tanilamaKaydet(metin: string): Promise<boolean> {
  return cagir("save_diagnostics", { text: metin });
}

/** See `Kabuk`; the file itself is read by the core alone. */
export function anahtarDosyasiSec(): Promise<string | null> {
  return cagir("pick_key_file");
}

export function yenidenBaslat(): Promise<void> {
  return cagir("restart_app");
}

/** See `GuncellemeKabugu`; the shell asks for the signature before it installs anything. */
export const guncelleme: GuncellemeKabugu = {
  bak: () => cagir("look_for_update"),
  indir: async (gelen) => {
    kabukGerekli();
    return cagir("fetch_update", { tell: new Channel<GelenPaket>(gelen) });
  },
  durdur: () => cagir("stop_fetching_update"),
  kur: () => cagir("install_update"),
};

/** See `AdaKabugu`; each window may call only its own. */
export function adaAyarla(secenekler: AdaSecenekleri | null): Promise<void> {
  return cagir("set_island", { options: secenekler });
}

export function adaYerlestir(
  boyut: { width: number; height: number } | null,
  dikkat: AdaDikkati,
): Promise<void> {
  return cagir("place_island", { size: boyut, attention: dikkat });
}

export function adaSorTusu(tus: Exclude<SorTusu, "kapali"> | null): Promise<SorTusuDurumu> {
  return cagir("set_ask_key", { key: tus });
}

export function adaSorulunca(haber: (basis: SorTusuBasisi) => void): Promise<void> {
  kabukGerekli();
  return cagir("hear_ask_key", { tell: new Channel<SorTusuBasisi>(haber) });
}

export function anaPencereyiGoster(): Promise<void> {
  return cagir("show_main_window");
}

/** See `IsaretKabugu`; each window may call only its own of the three. */
export const isaret: IsaretKabugu = {
  goster: (mark) => cagir("show_mark", { mark }),
  sil: () => cagir("clear_marks"),
  dinle: (haber) => {
    kabukGerekli();
    return cagir("hear_marks", { tell: new Channel<EkranIsareti>(haber) });
  },
};

/** The shell tells one after the other to `haber`. */
function dinle<T>(komut: string, haber: (olan: T) => void): Promise<void> {
  kabukGerekli();
  return cagir(komut, { tell: new Channel<T>(haber) });
}

/** See `SesliKabuk`; each window may call only its own part. */
export const sesli: SesliKabuk = {
  kulakAyarla: (language) => cagir("set_ear", { language }),
  kulagiDinle: (haber) => dinle<KulakHaberi>("hear_ear", haber),
  mikrofonTusu: async (key, basildi) => {
    kabukGerekli();
    return cagir("set_microphone_key", { key, tell: new Channel<null>(basildi) });
  },
  kulagaSoyle: (order) => cagir("order_ear", { order }),
  dikteBaslat: async (language, haber) => {
    kabukGerekli();
    return cagir("start_dictation", { language, tell: new Channel<DikteHaberi>(haber) });
  },
  dikteBitir: () => cagir("stop_dictation"),
  hazirla: (texts, style, language) => cagir("learn_to_say", { texts, style, language }),
  soyle: (text, style, language) => cagir("say", { text, style, language }),
  sus: () => cagir("be_quiet"),
  sozeDevam: () => cagir("speak_on"),
  hemenYap: (wish) => cagir("do_at_once", { wish }),
  sesiDinle: (haber) => dinle<SesHaberi>("hear_voice", haber),
  sesDosyalari: () => cagir("speech_files"),
  sesDosyalariniIndir: (part, gelen) => {
    kabukGerekli();
    return cagir("fetch_speech_files", { part, tell: new Channel<number>(gelen) });
  },
  indirmeyiDurdur: () => cagir("stop_fetching_speech_files"),
  cevabiGoster: (answer, hideFromCapture) => cagir("show_answer", { answer, hideFromCapture }),
  cevabiOrtala: () => cagir("centre_answer"),
  cevabiDinle: (haber) => dinle<EkranCevabi>("hear_answer", haber),
  cevabiYerlestir: (width, height) => cagir("place_answer", { width, height }),
  cevabiTasi: () => cagir("drag_answer"),
  cevabiKapat: () => cagir("close_answer"),
};

/** See `EkKabugu`; each window may call only its own part. */
export const ekler: EkKabugu = {
  izle: async (wanted, haber) => {
    kabukGerekli();
    return cagir("watch_extras", { wanted, tell: new Channel<EkHaberi>(haber) });
  },
  kopyala: (text) => cagir("copy_again", { text }),
  programlar: () => cagir("notifying_programs"),
};

function base64(veri: ArrayBuffer): Promise<string> {
  return new Promise((coz, reddet) => {
    const okuyucu = new FileReader();
    okuyucu.onload = () => coz(String(okuyucu.result).replace(/^[^,]*,/, ""));
    okuyucu.onerror = () => reddet(okuyucu.error);
    okuyucu.readAsDataURL(new Blob([veri]));
  });
}

/** See `OnizlemeKabugu`; the shell alone decides which addresses open. */
export const onizleme: OnizlemeKabugu = {
  ac: (address, place, haber) => {
    kabukGerekli();
    return cagir("open_preview", { address, place, tell: new Channel<OnizlemeHaberi>(haber) });
  },
  yanitla: (site, allow, place) => cagir("answer_preview", { site, allow, place }),
  yerlestir: (place) => cagir("place_preview", { place }),
  yenile: () => cagir("reload_preview"),
  ogeSec: (on) => cagir("pick_in_preview", { on }),
  isaretle: (marking) => cagir("mark_preview", { marking }),
  goruntu: async () => {
    const png = await cagir<ArrayBuffer>("picture_preview");
    return png.byteLength === 0 ? null : base64(png);
  },
  kapat: () => cagir("close_preview"),
};

/** See `BildirimKabugu`. */
export const bildirim: BildirimKabugu = {
  goster: (notice) => cagir("show_notice", { notice }),
  tiklaninca: (haber) => dinle<string>("hear_notices", haber),
};

/** See `TerminalKabugu`; only the main window may call these. */
export const terminal: TerminalKabugu = {
  ac: async (folder, size, haber) => {
    kabukGerekli();
    return cagir("open_terminal", { folder, size, tell: new Channel<TerminalHaberi>(haber) });
  },
  yaz: (id, text) => cagir("write_to_terminal", { id, text }),
  boyutla: (id, size) => cagir("resize_terminal", { id, size }),
  cizildi: (id, bytes) => cagir("terminal_took", { id, bytes }),
  calisanlar: (id) => cagir("running_in_terminal", { id }),
  kapat: (id) => cagir("close_terminal", { id }),
};

/** Scales everything in the window; 1 is the design's size. */
export async function yakinlastir(oran: number): Promise<void> {
  kabukGerekli();
  await getCurrentWebview().setZoom(oran);
}

/** See `CamKabugu`. */
export function arkaPlanSec(): Promise<ArkaPlanSecimi> {
  return cagir("pick_background_image");
}

export function arkaPlanOku(): Promise<ArkaPlanDosyasi> {
  return saklananiOku("background_image");
}

/** See `SesKabugu`. */
export function zilSec(): Promise<DosyaSecimi> {
  return cagir("pick_ringtone");
}

export function zilOku(): Promise<SaklananDosya> {
  return saklananiOku("ringtone");
}

type DosyaBasligi =
  | Exclude<SaklananDosya, { status: "ready" }>
  | { status: "ready"; name: string; media_type: string };

const SATIR_SONU = 0x0a;

/** The shell answers with a line of JSON and then, for a usable file, its bytes. */
async function saklananiOku(komut: string): Promise<SaklananDosya> {
  // Where the shell's own protocol cannot be used, the bytes come as a list of numbers.
  const cevap = new Uint8Array(await cagir<ArrayBuffer | number[]>(komut));
  const son = cevap.indexOf(SATIR_SONU);
  const baslik: DosyaBasligi = JSON.parse(new TextDecoder().decode(cevap.subarray(0, son)));
  if (baslik.status !== "ready") {
    return baslik;
  }
  const dosya = new Blob([cevap.subarray(son + 1)], { type: baslik.media_type });
  return { status: "ready", name: baslik.name, dosya };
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
