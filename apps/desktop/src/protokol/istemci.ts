import { readEvent } from "./olayOku";
import type { AgentState } from "./uretilen/AgentState";
import type { ErrorCode } from "./uretilen/ErrorCode";
import type { Event } from "./uretilen/Event";
import type { Request } from "./uretilen/Request";
import type { ResponseBody } from "./uretilen/ResponseBody";
import type { RpcError } from "./uretilen/RpcError";
import type { ServerMessage } from "./uretilen/ServerMessage";
import type { UntrustedFolder } from "./uretilen/UntrustedFolder";

/** The core accepts only this sub-protocol, followed by the window's token. */
const ALT_PROTOKOL = "phoenix.v1";
const PROTOKOL_SURUMU = 2;
/** The number of an event that is in no record: it cannot be missed, and none is replayed for it. */
const YALNIZ_GECEN = 0;
const ILK_BEKLEME_MS = 500;
const EN_UZUN_BEKLEME_MS = 5_000;

/** Where the core listens and the token that admits the window. */
export interface CekirdekBaglantisi {
  port: number;
  token: string;
  /** The path a tab of the user's browser talks at; the window needs none. */
  yol?: string;
}

export interface SoketOlaylari {
  acildi(): void;
  mesaj(veri: string): void;
  kapandi(): void;
}

export interface SoketBaglantisi {
  gonder(veri: string): void;
  kapat(): void;
}

/** Opens a WebSocket; tests pass a fake. */
export type SoketAc = (
  adres: string,
  protokoller: string[],
  olaylar: SoketOlaylari,
) => SoketBaglantisi;

/** The core answered a request with an error. */
export class IstekHatasi extends Error {
  readonly kod: ErrorCode;
  /** Why the agent cannot start, with `agent_not_ready`. */
  readonly ajanDurumu: AgentState | null;
  /** What the user has to trust first, with `folder_not_trusted`. */
  readonly guvenilmeyen: UntrustedFolder | null;

  constructor(hata: RpcError) {
    super(hata.message);
    this.name = "IstekHatasi";
    this.kod = hata.code;
    this.ajanDurumu = hata.agent_state;
    this.guvenilmeyen = hata.untrusted_folder ?? null;
  }
}

/** Asks the user about a folder; whether they trust it now. */
export type GuvenSoran = (klasor: UntrustedFolder) => Promise<boolean>;

/** The connection dropped before the answer came. */
export class BaglantiKoptu extends Error {
  constructor() {
    super("the connection to the core dropped before the answer came");
    this.name = "BaglantiKoptu";
  }
}

const tarayiciSoketi: SoketAc = (adres, protokoller, olaylar) => {
  const soket = new WebSocket(adres, protokoller);
  soket.onopen = () => olaylar.acildi();
  soket.onmessage = (mesaj) => {
    if (typeof mesaj.data === "string") {
      olaylar.mesaj(mesaj.data);
    }
  };
  soket.onclose = () => olaylar.kapandi();
  return { gonder: (veri) => soket.send(veri), kapat: () => soket.close() };
};

interface Bekleyen {
  coz(cevap: ResponseBody): void;
  reddet(hata: Error): void;
}

/** Settles once the core has accepted the protocol version. */
interface Hazirlik {
  promise: Promise<void>;
  coz(): void;
  reddet(hata: Error): void;
  tamam: boolean;
}

// Promise.withResolvers is not in the ES2022 library the project targets.
function sozVer<T>(): { promise: Promise<T>; resolve(deger: T): void; reject(hata: Error): void } {
  let resolve: (deger: T) => void = () => {};
  let reject: (hata: Error) => void = () => {};
  const promise = new Promise<T>((coz, reddet) => {
    resolve = coz;
    reject = reddet;
  });
  return { promise, resolve, reject };
}

function yeniHazirlik(): Hazirlik {
  const { promise, resolve, reject } = sozVer<void>();
  const hazirlik: Hazirlik = {
    promise,
    coz: () => {
      hazirlik.tamam = true;
      resolve();
    },
    reddet: reject,
    tamam: false,
  };
  return hazirlik;
}

/**
 * The window's connection to the core.
 *
 * It keeps the connection open, reconnecting when it drops, and makes sure
 * no event is missed or seen twice: for each session it remembers the last
 * sequence number and asks the core for whatever came after it.
 */
export class Istemci {
  readonly #baglantiAl: () => Promise<CekirdekBaglantisi>;
  readonly #soketAc: SoketAc;
  readonly #dinleyiciler = new Set<(olay: Event) => void>();
  readonly #bekleyenler = new Map<number, Bekleyen>();
  readonly #sonSeq = new Map<string, number>();
  readonly #tamamlanan = new Set<string>();
  #guvenSoran: GuvenSoran | null = null;
  #soket: SoketBaglantisi | null = null;
  #hazirlik = yeniHazirlik();
  #sonrakiKimlik = 1;
  #bekleme = ILK_BEKLEME_MS;
  #kapatildi = false;
  #basladi = false;

  constructor(baglantiAl: () => Promise<CekirdekBaglantisi>, soketAc: SoketAc = tarayiciSoketi) {
    this.#baglantiAl = baglantiAl;
    this.#soketAc = soketAc;
  }

  /** Connects; resolves once the core has accepted the protocol version. */
  baslat(): Promise<void> {
    // React's strict mode runs effects twice; a second start must not open
    // a second connection.
    if (!this.#basladi) {
      this.#basladi = true;
      void this.#baglan();
    }
    return this.#hazirlik.promise;
  }

  /**
   * Sends a request once connected; rejects with the core's error. One that waits for the user's
   * trust in a folder is sent again when they give it.
   */
  async istek(istek: Request): Promise<ResponseBody> {
    await this.#hazirlik.promise;
    try {
      return await this.#gonder(istek);
    } catch (hata) {
      const klasor = hata instanceof IstekHatasi ? hata.guvenilmeyen : null;
      // Whoever asks the user hears themselves why their yes was not taken.
      if (klasor && istek.method !== "trust_folder" && (await this.#guvenSoran?.(klasor))) {
        return this.istek(istek);
      }
      throw hata;
    }
  }

  /** Has `soran` ask the user about folders they do not trust yet; returns the way to end that. */
  guveniSor(soran: GuvenSoran): () => void {
    this.#guvenSoran = soran;
    return () => {
      this.#guvenSoran = null;
    };
  }

  /** Calls `dinleyici` for every event, in order; returns the unsubscribe. */
  olaylariDinle(dinleyici: (olay: Event) => void): () => void {
    this.#dinleyiciler.add(dinleyici);
    return () => this.#dinleyiciler.delete(dinleyici);
  }

  /** Fetches the events of a session not seen yet and hands them to the listeners. */
  async olaylariTamamla(oturum: string): Promise<void> {
    this.#tamamlanan.add(oturum);
    try {
      const cevap = await this.istek({
        method: "replay_events",
        params: { session_id: oturum, after_seq: this.#sonSeq.get(oturum) ?? 0 },
      });
      if (cevap.type === "events") {
        // The replay is the core's whole record after that point, so gaps
        // in it are real and must not trigger another replay.
        for (const olay of [...cevap.events].sort((a, b) => a.seq - b.seq)) {
          this.#al(olay, true);
        }
      }
    } finally {
      this.#tamamlanan.delete(oturum);
    }
  }

  kapat(): void {
    this.#kapatildi = true;
    this.#soket?.kapat();
  }

  async #baglan(): Promise<void> {
    let baglanti: CekirdekBaglantisi;
    try {
      baglanti = await this.#baglantiAl();
    } catch (hata) {
      console.error("phoenix: the core's address is not available", hata);
      this.#yenidenDene();
      return;
    }
    this.#soket = this.#soketAc(
      `ws://127.0.0.1:${baglanti.port}/${baglanti.yol ?? ""}`,
      [ALT_PROTOKOL, baglanti.token],
      {
        acildi: () => void this.#tanis(),
        mesaj: (veri) => this.#isle(veri),
        kapandi: () => this.#koptu(),
      },
    );
  }

  async #tanis(): Promise<void> {
    try {
      await this.#gonder({ method: "hello", params: { protocol_version: PROTOKOL_SURUMU } });
    } catch (hata) {
      if (hata instanceof IstekHatasi) {
        // Another version will not change its mind on reconnect.
        this.kapat();
        this.#hazirlik.reddet(hata);
      }
      return;
    }
    this.#bekleme = ILK_BEKLEME_MS;
    this.#hazirlik.coz();
    await Promise.all([...this.#sonSeq.keys()].map((oturum) => this.olaylariTamamla(oturum)));
  }

  #gonder(istek: Request): Promise<ResponseBody> {
    const soket = this.#soket;
    if (!soket) {
      return Promise.reject(new BaglantiKoptu());
    }
    const id = this.#sonrakiKimlik++;
    const { promise, resolve, reject } = sozVer<ResponseBody>();
    this.#bekleyenler.set(id, { coz: resolve, reddet: reject });
    soket.gonder(JSON.stringify({ id, ...istek }));
    return promise;
  }

  #isle(veri: string): void {
    const mesaj = JSON.parse(veri) as ServerMessage;
    if (mesaj.kind === "event") {
      this.#al(mesaj.event, false);
      return;
    }
    const bekleyen = this.#bekleyenler.get(mesaj.id);
    this.#bekleyenler.delete(mesaj.id);
    if (mesaj.error) {
      bekleyen?.reddet(new IstekHatasi(mesaj.error));
    } else if (mesaj.result) {
      bekleyen?.coz(mesaj.result);
    }
  }

  #al(ham: unknown, tekrarOynatma: boolean): void {
    const { seq, session_id: oturum, event } = readEvent(ham);
    if (seq === YALNIZ_GECEN) {
      this.#dagit(event);
      return;
    }
    const son = this.#sonSeq.get(oturum) ?? 0;
    if (seq <= son) {
      return;
    }
    if (!tekrarOynatma && son > 0 && seq > son + 1) {
      // Something was missed; the replay brings this event too.
      if (!this.#tamamlanan.has(oturum)) {
        void this.olaylariTamamla(oturum);
      }
      return;
    }
    this.#sonSeq.set(oturum, seq);
    this.#dagit(event);
  }

  /** `null` is an event this version does not know. */
  #dagit(olay: Event | null): void {
    if (olay) {
      for (const dinleyici of this.#dinleyiciler) {
        dinleyici(olay);
      }
    }
  }

  #koptu(): void {
    this.#soket = null;
    for (const bekleyen of this.#bekleyenler.values()) {
      bekleyen.reddet(new BaglantiKoptu());
    }
    this.#bekleyenler.clear();
    // Whoever waits on a connection that never became ready keeps waiting
    // for the next attempt instead of being forgotten.
    if (this.#hazirlik.tamam) {
      this.#hazirlik = yeniHazirlik();
    }
    this.#yenidenDene();
  }

  #yenidenDene(): void {
    if (this.#kapatildi) {
      return;
    }
    setTimeout(() => void this.#baglan(), this.#bekleme);
    this.#bekleme = Math.min(this.#bekleme * 2, EN_UZUN_BEKLEME_MS);
  }
}
