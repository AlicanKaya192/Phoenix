import { useCallback, useEffect, useState } from "react";
import { IstekHatasi, type Istemci } from "../protokol/istemci";
import type { VaultSettings } from "../protokol/uretilen/VaultSettings";
import type { VaultVersion } from "../protokol/uretilen/VaultVersion";
import type { VaultWay } from "../protokol/uretilen/VaultWay";
import { useVaultMetinleri } from "../vault/metinler";
import { ObsidianPenceresi } from "../vault/ObsidianPenceresi";
import { KayitHatasi } from "./GuvenlikSayfasi";
import { useAyarMetinleri } from "./metinler";
import { neden } from "./neden";
import { CopKutusu, VaultSayfasi } from "./VaultSayfasi";

interface CanliVaultSayfasiProps {
  cekirdek: Pick<Istemci, "istek">;
  /** Asks the user for a folder; `null` when they cancel. */
  klasorSec?: () => Promise<string | null>;
  /** Leaves the settings for the vault's screen. */
  onVaultAc?: () => void;
  simdi?: () => Date;
}

interface Hata {
  baslik: string;
  neden: string;
}

/** The vault's page with the core behind it; it shows what the core holds, never the unsaved choice. */
export function CanliVaultSayfasi({
  cekirdek,
  klasorSec,
  onVaultAc,
  simdi = () => new Date(),
}: CanliVaultSayfasiProps) {
  const m = useAyarMetinleri();
  const v = useVaultMetinleri();
  const [ayar, setAyar] = useState<{ ayar: VaultSettings; klasor: string } | null>(null);
  const [surumler, setSurumler] = useState<VaultVersion[] | null>(null);
  const [geriGelen, setGeriGelen] = useState<string | null>(null);
  const [yon, setYon] = useState<VaultWay | null>(null);
  const [obsidianVaultlari, setObsidianVaultlari] = useState<readonly string[]>([]);
  const [bekliyor, setBekliyor] = useState(false);
  const [hata, setHata] = useState<Hata | null>(null);

  const ayariOku = useCallback(async () => {
    const cevap = await cekirdek.istek({ method: "get_vault_settings" });
    if (cevap.type === "vault_settings") {
      setAyar({ ayar: cevap.settings, klasor: cevap.folder });
    }
  }, [cekirdek]);

  useEffect(() => {
    ayariOku().catch((sorun: unknown) => setHata({ baslik: m.okunamadi, neden: neden(sorun) }));
  }, [ayariOku, m.okunamadi]);

  useEffect(() => {
    cekirdek.istek({ method: "list_obsidian_vaults" }).then(
      (cevap) => {
        if (cevap.type === "obsidian_vaults") {
          setObsidianVaultlari(cevap.folders);
        }
      },
      // Without the list the user still picks the folder.
      (sorun: unknown) => console.error("phoenix: Obsidian's vaults could not be listed", sorun),
    );
  }, [cekirdek]);

  const dene = async (baslik: string, is: () => Promise<void>) => {
    setBekliyor(true);
    try {
      await is();
      setHata(null);
    } catch (sorun) {
      setHata({ baslik, neden: neden(sorun) });
    } finally {
      setBekliyor(false);
    }
  };

  const kaydet = (yeni: VaultSettings) =>
    dene(m.kaydedilemedi, async () => {
      await cekirdek.istek({ method: "set_vault_settings", params: { settings: yeni } });
      await ayariOku();
    });

  const klasoruYaz = (settings: VaultSettings) =>
    dene(m.kaydedilemedi, async () => {
      try {
        await cekirdek.istek({ method: "set_vault_settings", params: { settings } });
      } catch (sorun) {
        // The core refuses a folder that holds more than notes; the rule is said in the user's words.
        if (sorun instanceof IstekHatasi && sorun.kod === "invalid_request") {
          throw new Error(v.ayar.klasorOlmazNeden);
        }
        throw sorun;
      }
      await ayariOku();
    });

  const klasorDegistir = async () => {
    const klasor = await klasorSec?.();
    if (klasor && ayar) {
      await klasoruYaz({ ...ayar.ayar, folder: klasor });
    }
  };

  /** Agents were let into the notes that were there, not into the ones of another vault. */
  const bagla = async (folder: string | null) => {
    if (ayar) {
      const kapali = { agents_read: false, shell_agents_read: false, agents_write: false };
      await klasoruYaz({ ...ayar.ayar, ...kapali, on: true, folder });
    }
  };

  const surumleriOku = async () => {
    const cevap = await cekirdek.istek({ method: "list_vault_versions" });
    if (cevap.type === "vault_versions") {
      setSurumler(cevap.versions);
    }
  };

  const geriGetir = ({ id }: VaultVersion) =>
    dene(v.yapilamadi, async () => {
      const cevap = await cekirdek.istek({ method: "restore_vault_version", params: { id } });
      if (cevap.type === "vault_restore") {
        setGeriGelen(cevap.path);
      }
      await surumleriOku();
    });

  const hataKarti = hata && <KayitHatasi baslik={hata.baslik} neden={hata.neden} />;
  if (!ayar) {
    return hataKarti;
  }
  if (surumler) {
    return (
      <CopKutusu
        surumler={surumler}
        onGeriGetir={(surum) => void geriGetir(surum)}
        onGeri={() => {
          setSurumler(null);
          setGeriGelen(null);
          setHata(null);
        }}
        bekliyor={bekliyor}
        geriGelen={geriGelen}
        hata={hataKarti}
        simdi={simdi()}
      />
    );
  }
  return (
    <>
      <VaultSayfasi
        ayar={ayar.ayar}
        klasor={ayar.klasor}
        onAyar={(yeni) => void kaydet(yeni)}
        onKlasorSec={() => void klasorDegistir()}
        onVaultAc={ayar.ayar.on ? onVaultAc : undefined}
        onCopKutusu={ayar.ayar.on ? () => void dene(m.okunamadi, surumleriOku) : undefined}
        obsidian={{
          vaultlar: obsidianVaultlari,
          onBagla: (yol) => void bagla(yol),
          onKes: () => void bagla(null),
          onKlasorSec: async () => {
            const yol = await klasorSec?.();
            if (yol) {
              await bagla(yol);
            }
          },
        }}
        onAktar={ayar.ayar.on ? setYon : undefined}
        bekliyor={bekliyor}
        hata={hataKarti}
        tumu={false}
      />
      {yon && (
        <ObsidianPenceresi
          cekirdek={cekirdek}
          yon={yon}
          vaultKlasoru={ayar.klasor}
          klasorSec={klasorSec}
          onKapat={() => setYon(null)}
        />
      )}
    </>
  );
}
