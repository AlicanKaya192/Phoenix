import type { SorTusu } from "../ada/adaAyari";
import type { EkKabugu } from "../adaEk/kabuk";
import type { GuncellemeKabugu } from "../guncelleme/kabuk";
import type { OnizlemeKabugu } from "../onizleme/kabuk";
import type { AjanTuru } from "../ortak/ajanlar";
import type { PencereKabugu } from "../pencere/usePencere";
import type { CekirdekBaglantisi } from "../protokol/istemci";
import type { SesliKabuk } from "../sesli/kabuk";
import type { TerminalKabugu } from "../terminal/kabuk";

export interface DiscordDurumu {
  client_id: string;
  text: string;
}

/** The picked files by name, never by path; both lists are empty when the user cancelled. */
export interface EklenenDosyalar {
  names: string[];
  refused: { name: string; problem: "secret" | "not_copied" }[];
}

/** The programs a folder can be opened in. */
export type KlasorYeri = "files" | "terminal" | "vs_code";

/**
 * What the interface needs from the desktop shell. `src/kabuk/kabuk.ts`
 * provides it; tests pass a fake.
 */
export interface Kabuk extends PencereKabugu {
  cekirdekBaglantisi(): Promise<CekirdekBaglantisi>;
  /** The folder the user picked, or `null` if they cancelled. */
  klasorSec(): Promise<string | null>;
  /**
   * Lets the user pick files and copies them into the folder of a session without a project,
   * which is named without its path. Where it is absent no file can be added.
   */
  dosyaEkle?(klasorAdi: string): Promise<EklenenDosyalar>;
  disaridaAc(url: string): Promise<void>;
  /** Where a chat's folder can be opened; both are absent where that cannot be done. */
  klasorYerleri?(): Promise<KlasorYeri[]>;
  klasoruAc?(klasor: string, yer: KlasorYeri): Promise<void>;
  /**
   * Opens a file of this computer in the program for it, or shows it in its folder where opening
   * it would run it; rejects when it is gone. Absent where no file can be opened.
   */
  dosyayiAc?(yol: string): Promise<void>;
  /**
   * Opens the agent CLI's own sign-in in a terminal window. Resolves when that
   * window closes, or at once where the system does not tell.
   */
  girisTerminaliAc(ajan: AjanTuru): Promise<void>;
  /** Opens the sign-in of the CLI in a container of Phoenix's; absent in a tab of the browser. */
  kapsayicidaGirisAc?(ajan: AjanTuru, kapsayici: string): Promise<void>;
  /** Whether Phoenix starts when the user signs in to the computer; absent where a page cannot say. */
  acilistaBaslat?(): Promise<boolean>;
  acilistaBaslatAyarla?(acik: boolean): Promise<void>;
  /** Shows the line on the user's Discord profile while Discord runs; `null` takes it off. */
  discordDurumu(durum: DiscordDurumu | null): Promise<void>;
  /**
   * Asks the user where to put the diagnostic package and writes it there; `false` when they
   * cancel. Where it is absent the package is not offered.
   */
  tanilamaKaydet?(metin: string): Promise<boolean>;
  /**
   * The place of the key file the user picked, or `null` if they cancelled. Only the core
   * reads the file.
   */
  anahtarDosyasiSec?(): Promise<string | null>;
  /** The page of the user's own server beside the chat; absent where no page can be laid over the window. */
  onizleme?: OnizlemeKabugu;
  /** Notifications of the system's own; absent where none can be shown. */
  bildirim?: BildirimKabugu;
  /** The user's own shell under the chat; absent in a tab of the browser. */
  terminal?: TerminalKabugu;
  /** The marks of the agents over other programs; absent where no window can lie over the screen. */
  isaret?: Pick<IsaretKabugu, "goster" | "sil">;
  /** Phoenix in the user's browser; absent in a tab there: only the window lets one in. */
  webSayfasi?: WebSayfasiKabugu;
  /** Starts Phoenix anew once the core has finished; resolves when it is about to go. */
  yenidenBaslat?(): Promise<void>;
  /** Newer versions of Phoenix; absent in a tab of the browser. */
  guncelleme?: GuncellemeKabugu;
}

/** A chat the user is told of while Phoenix is behind another window. */
export interface Bildirim {
  title: string;
  text: string;
  session_id: string;
  silent: boolean;
}

export interface BildirimKabugu {
  /** Resolves to whether it was shown: not while the window is in front of the user. */
  goster(bildirim: Bildirim): Promise<boolean>;
  /** Tells the chat of the one that was clicked, after the window came forward. */
  tiklaninca(haber: (oturum: string) => void): Promise<void>;
}

/** What opening Phoenix in the user's browser needs from the desktop shell. */
export interface WebSayfasiKabugu {
  /** Puts the page's files where the core gives them out from. */
  hazirla(): Promise<void>;
  /** Opens the core's own address in the browser; the shell refuses any other. */
  ac(url: string): Promise<void>;
}

/** How the shell keeps the island's window. */
export interface AdaSecenekleri {
  screen: "primary" | "pointer";
  hide_from_capture: boolean;
  hide_in_full_screen: boolean;
}

/** Whether Phoenix has the keys: another program may, or the system gives none. */
export type SorTusuDurumu = "off" | "held" | "taken" | "unsupported";

/**
 * Why the island is there: by itself, because the user spoke to it, or because they write on it.
 * It then stands before everything else, and only with the last it has their keys.
 */
export type AdaDikkati = "none" | "called" | "asking";

/** Pressed for a moment one writes; as long as they are held one speaks. */
export type SorTusuBasisi = "short" | "held" | "let_go";

/** What the island needs from the desktop shell: changing it and its keys from the main window, the rest from its own. */
export interface AdaKabugu {
  /** Opens or changes the island; `null` closes it. */
  adaAyarla(secenekler: AdaSecenekleri | null): Promise<void>;
  /** The room the island needs; `null` hides it. */
  adaYerlestir(boyut: { width: number; height: number } | null, dikkat: AdaDikkati): Promise<void>;
  /** Takes the keys that call the island to ask on it; `null` takes none. */
  adaSorTusu(tus: Exclude<SorTusu, "kapali"> | null): Promise<SorTusuDurumu>;
  /** Tells `haber` how those keys are pressed. */
  adaSorulunca(haber: (basis: SorTusuBasisi) => void): Promise<void>;
  anaPencereyiGoster(): Promise<void>;
  /** Speaking with Phoenix; absent where it cannot be done. */
  sesli?: SesliKabuk;
  /** What the island shows beside the agents; absent where it cannot. */
  ekler?: EkKabugu;
}

/**
 * Where an agent points and what it says there: in pixels of all of the screen for the shell, in
 * the page's own for the window of the marks. Without a size it is one place.
 */
export interface EkranIsareti {
  left: number;
  top: number;
  width: number;
  height: number;
  /** The agent's name; what stands on the screen is not to be taken for the system's word. */
  who: string;
  text: string;
}

/** The marks over the screen: shown from the main window, drawn in one of their own. */
export interface IsaretKabugu {
  /** Takes the place of the one before and goes by itself after a while. */
  goster(isaret: EkranIsareti): Promise<void>;
  sil(): Promise<void>;
  dinle(haber: (isaret: EkranIsareti) => void): Promise<void>;
}

/** What the look needs from the desktop shell. */
export interface GorunumKabugu {
  /** Scales everything in the window; 1 is the design's size. */
  yakinlastir(oran: number): Promise<void>;
}

/** Why a file the user picked cannot be used; the user is told which. */
export type DosyaEngeli = "missing" | "unreadable" | "too_large" | "unsupported";

export type DosyaSecimi =
  | { status: "cancelled" }
  | { status: "stored" }
  | { status: "refused"; name: string; problem: DosyaEngeli };

/** A file the shell keeps the place of, read again: its name and bytes, never its path. */
export type SaklananDosya =
  | { status: "none" }
  | { status: "unusable"; name: string; problem: DosyaEngeli }
  | { status: "ready"; name: string; dosya: Blob };

export type ArkaPlanSorunu = DosyaEngeli;
export type ArkaPlanSecimi = DosyaSecimi;
export type ArkaPlanDosyasi = SaklananDosya;

/** What the notification sounds need from the desktop shell; as with the picture, no path. */
export interface SesKabugu {
  /** Opens the file dialog and keeps the picked sound, if it can be one. */
  zilSec(): Promise<DosyaSecimi>;
  /** The kept sound, read again from its place. */
  zilOku(): Promise<SaklananDosya>;
}

/**
 * What the glass needs from the desktop shell. Only the shell knows where the
 * picture is: the page asks for the dialog and gets a name and bytes.
 */
export interface CamKabugu {
  /** Opens the file dialog and keeps the picked picture, if it can be shown. */
  arkaPlanSec(): Promise<ArkaPlanSecimi>;
  /** The kept picture, read again from its place. */
  arkaPlanOku(): Promise<ArkaPlanDosyasi>;
}
