import { klasorAdi, klasorAnahtari } from "../ortak/projeKlasoru";
import { useVaultMetinleri } from "../vault/metinler";
import { Satir } from "./parcalar";

export interface ObsidianBaglantisi {
  /** The vaults Obsidian has on this computer. */
  vaultlar: readonly string[];
  /** Makes the folder Phoenix's own vault. */
  onBagla: (yol: string) => void;
  /** Goes back to Phoenix's own folder. */
  onKes: () => void;
  /** Asks the user for a folder and connects it. */
  onKlasorSec: () => void;
}

interface ObsidianBaglamaProps extends ObsidianBaglantisi {
  /** Where the vault is; `null` while it is off. */
  vaultKlasoru: string | null;
  bekliyor: boolean;
}

/** The rows that let Phoenix and Obsidian use one vault. */
export function ObsidianBaglama({
  vaultlar,
  vaultKlasoru,
  bekliyor,
  onBagla,
  onKes,
  onKlasorSec,
}: ObsidianBaglamaProps) {
  const m = useVaultMetinleri().obsidian;
  const bagliAnahtar = vaultKlasoru === null ? null : klasorAnahtari(vaultKlasoru);
  return (
    <>
      <Satir ad={m.baglan} aciklama={vaultlar.length === 0 ? m.bulunamadi : m.baglanAciklama}>
        <button type="button" className="btn2" disabled={bekliyor} onClick={onKlasorSec}>
          {vaultlar.length === 0 ? m.klasorSec : m.baskaKlasor}
        </button>
      </Satir>
      {vaultlar.map((yol) => {
        const bagli = klasorAnahtari(yol) === bagliAnahtar;
        const ad = klasorAdi(yol);
        return (
          <Satir key={yol} ad={ad} aciklama={bagli ? m.kesAciklama : yol}>
            {bagli && <span className="pill">{m.bagli}</span>}
            <button
              type="button"
              className="btn2"
              disabled={bekliyor}
              aria-label={`${bagli ? m.kes : m.bagla}: ${ad}`}
              onClick={() => (bagli ? onKes() : onBagla(yol))}
            >
              {bagli ? m.kes : m.bagla}
            </button>
          </Satir>
        );
      })}
    </>
  );
}
