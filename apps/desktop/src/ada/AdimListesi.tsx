import { Simge } from "../ortak/Simge";
import type { SurenAdim } from "./adimlar";
import { useAdaMetinleri } from "./metinler";

export interface AdimSatiri {
  kimlik: string;
  metin: string;
  biter: boolean;
}

/** So many stand there at once; the rest is read in the chat. */
const GORUNEN = 3;
const SATIR_BOYU = 26;

interface AdimListesiProps {
  satirlar: readonly AdimSatiri[];
  /** Where it is on its own list; without one it is at the last of `satirlar`. */
  adim?: SurenAdim | null;
}

/**
 * Three steps at a time, with no way to scroll. Of its own list the next three come up together as
 * it reaches them, 4 5 6 after 1 2 3; of what it does one by one, each comes in from below.
 */
export function AdimListesi({ satirlar, adim }: AdimListesiProps) {
  const m = useAdaMetinleri();
  if (satirlar.length === 0) {
    return null;
  }
  const sonBas = Math.max(0, satirlar.length - GORUNEN);
  const ilk = adim ? Math.min(sonBas, sayfaBasi(adim.sira - 1)) : sonBas;
  const boy = Math.min(GORUNEN, satirlar.length) * SATIR_BOYU;
  // Those before are on their way out, and those after wait below.
  const bas = Math.max(0, ilk - GORUNEN);
  return (
    <div className="ada-adimlar">
      {adim ? (
        <span className="ada-kacinci mono">
          {adim.sira}/{adim.toplam}
        </span>
      ) : (
        // Nobody knows how many are still to come.
        satirlar.length > 1 && <span className="ada-kacinci">{m.kacinci(satirlar.length)}</span>
      )}
      <ol style={{ height: boy }}>
        {satirlar.slice(bas, ilk + 2 * GORUNEN).map(({ kimlik, metin, biter }, no) => {
          const yer = bas + no - ilk;
          const simdi = adim ? bas + no === adim.sira - 1 : !biter;
          return (
            <li
              key={kimlik}
              className={biter ? "bitti" : simdi ? "simdi" : undefined}
              style={{ translate: `0 ${yer * SATIR_BOYU}px` }}
              aria-hidden={yer < 0 || yer >= GORUNEN || undefined}
            >
              {biter ? (
                <Simge ad="check" boyut={13} kalinlik={2.4} />
              ) : (
                <i className="ada-adim-nokta" aria-hidden="true" />
              )}
              <span className="ada-adim-soz" title={metin}>
                {metin}
              </span>
            </li>
          );
        })}
      </ol>
    </div>
  );
}

/** Where the three begin that this one is among. */
function sayfaBasi(sira: number): number {
  return Math.floor(sira / GORUNEN) * GORUNEN;
}
