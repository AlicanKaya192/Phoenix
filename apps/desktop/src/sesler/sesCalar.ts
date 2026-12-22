import { EN_COK_DUZEY, type HazirSes } from "./sesAyari";

/** One tone of a sound: when it begins and how long it rings, in seconds. */
interface Nota {
  hz: number;
  bas: number;
  sure: number;
  /** Its loudest, of 1. */
  guc: number;
  /** How long it takes to get there; longer sounds softer. */
  giris: number;
  dalga: OscillatorType;
}

const can = (hz: number, sure: number, guc: number): Nota => ({
  hz,
  bas: 0,
  sure,
  guc,
  giris: 0.004,
  dalga: "sine",
});
const vurus = (bas: number): Nota => ({
  hz: 220,
  bas,
  sure: 0.18,
  guc: 0.8,
  giris: 0.005,
  dalga: "triangle",
});

export const NOTALAR: Record<HazirSes, readonly Nota[]> = {
  // A bell is its tone and the higher ones that die away sooner.
  "kisa-can": [can(1318.5, 0.9, 0.5), can(2637, 0.5, 0.2), can(3955.5, 0.25, 0.1)],
  yumusak: [
    { hz: 523.25, bas: 0, sure: 0.6, guc: 0.45, giris: 0.06, dalga: "sine" },
    { hz: 783.99, bas: 0.16, sure: 0.8, guc: 0.4, giris: 0.08, dalga: "sine" },
  ],
  "iki-vurus": [vurus(0), vurus(0.24)],
};

/** A long file is a song, not a signal; only its beginning is played. */
export const EN_UZUN_SANIYE = 10;
const EN_COK_KANAL = 2;
/** The last moments of a file that is cut fade out. */
const KAPANIS_SANIYE = 0.3;
const SESSIZ = 0.0001;
/** Without a press in the window yet the browser may keep quiet; a sound is not saved for later. */
const UYANMA_MS = 300;

/** Plays sounds; tests pass a fake. */
export interface SesCalar {
  /** Resolves to whether it could be heard. A new sound takes the place of the one before. */
  cal(ses: HazirSes | AudioBuffer, duzey: number): Promise<boolean>;
  sus(): void;
  /** Opens a sound file; rejects one that is broken. */
  coz(dosya: Blob): Promise<AudioBuffer>;
}

/** Heard loudness is not in step with the number; its square comes closer. */
function kazanc(duzey: number): number {
  return (duzey / EN_COK_DUZEY) ** 2;
}

interface SesAraclari {
  baglamAc: () => AudioContext;
  /** Opens files without a sound device. */
  cozucuAc: () => BaseAudioContext;
}

const TARAYICI_ARACLARI: SesAraclari = {
  baglamAc: () => new AudioContext(),
  cozucuAc: () => new OfflineAudioContext(1, 1, 48_000),
};

/** Phoenix's own sounds, made on the spot: no file is shipped, read or fetched. */
export function webSesCalar({ baglamAc, cozucuAc }: SesAraclari = TARAYICI_ARACLARI): SesCalar {
  let baglam: AudioContext | null = null;
  let durdur: (() => void) | null = null;
  let uyuma: Promise<void> = Promise.resolve();

  const uyandir = async (b: AudioContext): Promise<boolean> => {
    // Asked too early, it would say it runs and then fall silent.
    await uyuma;
    if (b.state !== "running") {
      await Promise.race([b.resume(), new Promise((tamam) => setTimeout(tamam, UYANMA_MS))]);
    }
    // The type checker does not know that the wait may have changed it.
    return (b.state as AudioContextState) === "running";
  };

  /** Goes up with every sound and every silence; a sound that was overtaken while waiting is not played. */
  let sira = 0;
  const sus = () => {
    sira += 1;
    durdur?.();
    durdur = null;
  };

  return {
    async cal(ses, duzey) {
      sus();
      const benimSiram = sira;
      baglam ??= baglamAc();
      const b = baglam;
      if (!(await uyandir(b)) || benimSiram !== sira) {
        return false;
      }
      const cikis = b.createGain();
      cikis.gain.value = kazanc(duzey);
      cikis.connect(b.destination);
      const kaynaklar =
        typeof ses === "string"
          ? NOTALAR[ses].map((nota) => notayiCal(b, cikis, nota))
          : [dosyayiCal(b, cikis, ses)];
      let calan = kaynaklar.length;
      const birak = () => {
        cikis.disconnect();
        // At rest it keeps no sound device busy.
        uyuma = b.suspend();
      };
      for (const kaynak of kaynaklar) {
        kaynak.onended = () => {
          calan -= 1;
          if (calan === 0 && durdur === kes) {
            durdur = null;
            birak();
          }
        };
      }
      const kes = () => {
        for (const kaynak of kaynaklar) {
          kaynak.onended = null;
          kaynak.stop();
        }
        cikis.disconnect();
      };
      durdur = kes;
      return true;
    },
    sus,
    async coz(dosya) {
      const b = cozucuAc();
      const cozulen = await b.decodeAudioData(await dosya.arrayBuffer());
      const uzunluk = Math.min(cozulen.length, Math.ceil(EN_UZUN_SANIYE * cozulen.sampleRate));
      if (uzunluk === 0) {
        throw new Error("the sound file is empty");
      }
      const kanal = Math.min(EN_COK_KANAL, cozulen.numberOfChannels);
      const kisa = b.createBuffer(kanal, uzunluk, cozulen.sampleRate);
      for (let no = 0; no < kanal; no += 1) {
        kisa.copyToChannel(cozulen.getChannelData(no).subarray(0, uzunluk), no);
      }
      return kisa;
    },
  };
}

function notayiCal(b: AudioContext, cikis: AudioNode, nota: Nota): AudioScheduledSourceNode {
  const { hz, sure, guc, giris, dalga } = nota;
  const bas = b.currentTime + nota.bas;
  const ses = b.createOscillator();
  ses.type = dalga;
  ses.frequency.value = hz;
  const zarf = b.createGain();
  zarf.gain.setValueAtTime(SESSIZ, bas);
  zarf.gain.exponentialRampToValueAtTime(guc, bas + giris);
  zarf.gain.exponentialRampToValueAtTime(SESSIZ, bas + sure);
  ses.connect(zarf).connect(cikis);
  ses.start(bas);
  ses.stop(bas + sure);
  return ses;
}

function dosyayiCal(
  b: AudioContext,
  cikis: AudioNode,
  tampon: AudioBuffer,
): AudioScheduledSourceNode {
  const ses = b.createBufferSource();
  ses.buffer = tampon;
  const zarf = b.createGain();
  const son = b.currentTime + tampon.duration;
  zarf.gain.setValueAtTime(1, Math.max(b.currentTime, son - KAPANIS_SANIYE));
  zarf.gain.linearRampToValueAtTime(0, son);
  ses.connect(zarf).connect(cikis);
  ses.start();
  return ses;
}
