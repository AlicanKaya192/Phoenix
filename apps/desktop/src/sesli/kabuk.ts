import type { Dil } from "../dil/dil";
import type { SorTusuDurumu } from "../uygulama/kabuk";
import type { HemenIstek, HemenSonuc } from "./anlikEmir";
import type { MikrofonTusu, SesAdi, SesliDil } from "./sesliAyari";

/** What the ear tells, one after the other. */
export type KulakHaberi =
  | { told: "ready" }
  /** Somebody said the name; what they want is still to come. */
  | { told: "called" }
  /** The name was all that was said, and it listens to what comes next. */
  | { told: "waits" }
  /** This was said so far; without a `take` it waits whether more follows. */
  | { told: "so_far"; text: string; nameless?: boolean }
  /**
   * `nameless`: said without the name while a question stands. It may be the answer; if it is none,
   * it was said to somebody else.
   */
  | { told: "wants"; text: string; nameless?: boolean }
  /** Nothing came after the name. */
  | { told: "nothing" }
  /**
   * Somebody calls Phoenix while it speaks, or answers it. It is quiet by now; what they say
   * follows, or `nobody`.
   */
  | { told: "over" }
  | { told: "nobody" }
  /** Who was heard is not any more, and nothing came of it. */
  | { told: "idle" }
  | { told: "deaf"; why: SagirlikNedeni };

export type SagirlikNedeni = "no_microphone" | "not_allowed" | "no_model" | "unsupported" | "gone";

/** What becomes of a dictation. */
export type DikteHaberi =
  /** The microphone is open, and what is said is written down. */
  | { told: "writes" }
  /** These words come after those before. */
  | { told: "written"; text: string }
  /** These were all; the microphone is let go. */
  | { told: "wrote" }
  | { told: "deaf"; why: SagirlikNedeni };

/** The voice speaks, has said everything, or cannot speak. */
export type SesHaberi = { told: "speaking" | "quiet" | "mute" };

/** What became of the wish to be heard; whether it listens, the ear itself tells. */
export type KulakDurumu = "off" | "started" | "no_files" | "unsupported";

/** What is fetched at once. `on_card` listens on the graphics card, and is not needed. */
/** `chinese` is said by a voice of its own; the other languages share one. */
export type SesParcasi = "hearing" | "speaking" | "chinese" | "on_card";
export interface SesDosyasi {
  is_there: boolean;
  bytes: number;
}
export interface SesDosyalari {
  hearing: SesDosyasi;
  speaking: SesDosyasi;
  chinese: SesDosyasi;
  /** `null` without a card worth it. */
  on_card: SesDosyasi | null;
}
export type IndirmeSonu = "done" | "stopped" | "unreachable" | "wrong" | "not_kept";

/** What was said to Phoenix and its answer, as far as it goes. */
export interface EkranCevabi {
  question: string;
  text: string;
  is_whole: boolean;
  /** It ends in a question, and stays until that is answered. */
  asks: boolean;
}

/** Speaking with Phoenix, as the desktop shell does it; each window may call only its own part. */
export interface SesliKabuk {
  /** Listens for the name in that language; `null` listens to nobody. */
  kulakAyarla(dil: SesliDil | null): Promise<KulakDurumu>;
  kulagiDinle(haber: (olan: KulakHaberi) => void): Promise<void>;
  /** Takes the keys that switch the microphone; `null` takes none. */
  mikrofonTusu(
    tus: Exclude<MikrofonTusu, "kapali"> | null,
    basildi: () => void,
  ): Promise<SorTusuDurumu>;
  /**
   * `open`: the next thing said is meant, without the name. `ask`: what is said may be the answer
   * to a yes or no, until `forget`. While Phoenix speaks itself, the ear hears only who calls it,
   * or who answers.
   */
  kulagaSoyle(emir: "open" | "ask" | "forget" | "take"): Promise<void>;
  /**
   * Writes down what is said from now on, in that language, and tells it to `haber`; none of it
   * is a wish. Begun again, it goes on in the other language.
   */
  dikteBaslat(dil: Dil, haber: (olan: DikteHaberi) => void): Promise<KulakDurumu>;
  /** Nothing more of it; what was said until then is still told. */
  dikteBitir(): Promise<void>;
  /** Has these ready, to be said at once when they are asked for. `false`: it cannot. */
  hazirla(metinler: readonly string[], ses: SesAdi, dil: SesliDil): Promise<boolean>;
  /** Says a text after those before it. `false`: it cannot. */
  soyle(metin: string, ses: SesAdi, dil: SesliDil): Promise<boolean>;
  sus(): Promise<void>;
  /** Goes on where it stopped when somebody seemed to speak over it. */
  sozeDevam(): Promise<void>;
  /** What needs no agent: the loudness, the music, a program of the start menu. */
  hemenYap(istek: HemenIstek): Promise<HemenSonuc>;
  sesiDinle(haber: (olan: SesHaberi) => void): Promise<void>;
  sesDosyalari(): Promise<SesDosyalari>;
  /** Fetches the models of a part; `gelen` hears how many bytes are there. */
  sesDosyalariniIndir(parca: SesParcasi, gelen: (bayt: number) => void): Promise<IndirmeSonu>;
  indirmeyiDurdur(): Promise<void>;
  /** Shows the answer over the other windows; `null` takes it away. */
  cevabiGoster(cevap: EkranCevabi | null, paylasimdaGizle: boolean): Promise<void>;
  cevabiOrtala(): Promise<void>;
  /** The four of the answer's own window. */
  cevabiDinle(haber: (cevap: EkranCevabi) => void): Promise<void>;
  cevabiYerlestir(en: number, boy: number): Promise<void>;
  cevabiTasi(): Promise<void>;
  cevabiKapat(): Promise<void>;
}
