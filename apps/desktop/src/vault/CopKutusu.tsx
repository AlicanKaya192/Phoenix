import { type ReactNode, useCallback, useEffect, useState } from "react";
import { KayitHatasi } from "../ayarlar/GuvenlikSayfasi";
import { neden } from "../ayarlar/neden";
import { Grup, Satir } from "../ayarlar/parcalar";
import { SimgeDugmesi } from "../ortak/Dugme";
import { Simge } from "../ortak/Simge";
import type { VaultVersion } from "../protokol/uretilen/VaultVersion";
import { useTarihMetni } from "../uygulama/tarihMetni";
import { klasoru, notAdi } from "./agac";
import { useVaultMetinleri } from "./metinler";
import type { VaultCekirdegi } from "./useVault";

interface CopKutusuProps {
  surumler: readonly VaultVersion[];
  onGeriGetir?: (surum: VaultVersion) => void;
  /** Deletes them for good. */
  onSil?: (surumler: readonly VaultVersion[]) => void;
  onGeri?: () => void;
  bekliyor?: boolean;
  /** What happened last. */
  durum?: string | null;
  hata?: ReactNode;
  simdi: Date;
}

/** Every note removed or written over, the last one first. */
export function CopKutusu({
  surumler,
  onGeriGetir,
  onSil,
  onGeri,
  bekliyor = false,
  durum = null,
  hata,
  simdi,
}: CopKutusuProps) {
  const m = useVaultMetinleri();
  const tarih = useTarihMetni(simdi);
  /** The one to be deleted; it waits for a second press. */
  const [sorulan, setSorulan] = useState<VaultVersion | null>(null);
  const sor = (soru: string, surum: VaultVersion) => (
    <div className="cop-soru" role="alertdialog" aria-label={soru}>
      <p>{soru}</p>
      <button
        type="button"
        className="btn2"
        // biome-ignore lint/a11y/noAutofocus: the question came from a press right here
        autoFocus
        onClick={() => setSorulan(null)}
      >
        {m.vazgec}
      </button>
      <button
        type="button"
        className="btn2 danger"
        onClick={() => {
          setSorulan(null);
          onSil?.([surum]);
        }}
      >
        {m.kaliciSil}
      </button>
    </div>
  );
  return (
    <>
      <button type="button" className="lnk ay-geri" onClick={onGeri}>
        <span className="ay-geri-ok">
          <Simge ad="arrow" boyut={13} />
        </span>
        {m.vault}
      </button>
      {hata}
      <p className="help" role="status">
        {durum ?? m.copAciklama}
      </p>
      <Grup
        baslik={m.copKutusu}
        ek={
          surumler.length > 0 && (
            // At once, as the user asked for it: what is here was removed once already.
            <button
              type="button"
              className="btn2 danger cop-hepsi"
              disabled={bekliyor}
              onClick={() => {
                setSorulan(null);
                onSil?.(surumler);
              }}
            >
              <Simge ad="cop" boyut={14} />
              {m.hepsiniSil}
            </button>
          )
        }
      >
        {surumler.length === 0 && <p className="ay-bos">{m.copBos}</p>}
        {surumler.map((surum) => {
          const ad = notAdi(surum.path);
          const ne = [
            klasoru(surum.path),
            surum.reason === "removed" ? m.silindi : m.uzerineYazildi,
            tarih(surum.at_ms),
          ]
            .filter(Boolean)
            .join(" · ");
          return sorulan === surum ? (
            <div key={surum.id}>{sor(m.copSilSoru(ad), surum)}</div>
          ) : (
            <Satir key={surum.id} ad={ad} aciklama={ne}>
              <button
                type="button"
                className="btn2"
                disabled={bekliyor}
                aria-label={`${m.geriGetir}: ${ad}, ${ne}`}
                onClick={() => onGeriGetir?.(surum)}
              >
                {m.geriGetir}
              </button>
              <SimgeDugmesi
                simge="cop"
                etiket={`${m.kaliciSil}: ${ad}, ${ne}`}
                devreDisi={bekliyor}
                onClick={() => setSorulan(surum)}
              />
            </Satir>
          );
        })}
      </Grup>
    </>
  );
}

interface CanliCopKutusuProps {
  cekirdek: VaultCekirdegi;
  onGeri: () => void;
  /** A note is back in its place. */
  onDegisti?: () => void;
  simdi: () => Date;
}

/** The trash with the core behind it, in the settings and in the vault itself. */
export function CanliCopKutusu({ cekirdek, onGeri, onDegisti, simdi }: CanliCopKutusuProps) {
  const m = useVaultMetinleri();
  const [surumler, setSurumler] = useState<readonly VaultVersion[] | null>(null);
  const [durum, setDurum] = useState<string | null>(null);
  const [bekliyor, setBekliyor] = useState(false);
  const [hata, setHata] = useState<string | null>(null);

  const oku = useCallback(async () => {
    const cevap = await cekirdek.istek({ method: "list_vault_versions" });
    if (cevap.type === "vault_versions") {
      setSurumler(cevap.versions);
    }
  }, [cekirdek]);

  useEffect(() => {
    oku().catch((sorun: unknown) => setHata(neden(sorun)));
  }, [oku]);

  /** Whatever became of it, the list then shows what is there. */
  const dene = async (is: () => Promise<void>) => {
    setBekliyor(true);
    setHata(null);
    try {
      await is();
    } catch (sorun) {
      setHata(neden(sorun));
    }
    await oku().catch((sorun: unknown) => setHata(neden(sorun)));
    setBekliyor(false);
  };

  const geriGetir = ({ id }: VaultVersion) =>
    dene(async () => {
      const cevap = await cekirdek.istek({ method: "restore_vault_version", params: { id } });
      if (cevap.type === "vault_restore" && cevap.path !== null) {
        setDurum(m.geriGeldi(notAdi(cevap.path)));
        onDegisti?.();
      }
    });

  const sil = (silinen: readonly VaultVersion[]) =>
    dene(async () => {
      const ids = silinen.map(({ id }) => id);
      await cekirdek.istek({ method: "delete_vault_versions", params: { ids } });
      setDurum(m.kaliciSilindi(silinen.length));
    });

  const hataKarti = hata !== null && <KayitHatasi baslik={m.yapilamadi} neden={hata} />;
  if (!surumler) {
    return hataKarti;
  }
  return (
    <CopKutusu
      surumler={surumler}
      onGeriGetir={(surum) => void geriGetir(surum)}
      onSil={(silinen) => void sil(silinen)}
      onGeri={onGeri}
      bekliyor={bekliyor}
      durum={durum}
      hata={hataKarti}
      simdi={simdi()}
    />
  );
}
