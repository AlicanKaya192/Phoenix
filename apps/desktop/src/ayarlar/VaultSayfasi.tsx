import type { ReactNode } from "react";
import { Simge } from "../ortak/Simge";
import { useKilitler } from "../politika/kilitler";
import type { VaultSettings } from "../protokol/uretilen/VaultSettings";
import type { VaultVersion } from "../protokol/uretilen/VaultVersion";
import type { VaultWay } from "../protokol/uretilen/VaultWay";
import { useTarihMetni } from "../uygulama/tarihMetni";
import { klasoru, notAdi } from "../vault/agac";
import { useVaultMetinleri } from "../vault/metinler";
import { GevsetildiIsareti } from "./GevsetildiIsareti";
import { ObsidianBaglama, type ObsidianBaglantisi } from "./ObsidianBaglama";
import { Acilir, Anahtar, GecisSatiri, Grup, Satir, Secim } from "./parcalar";

interface VaultSayfasiProps {
  ayar: VaultSettings;
  /** Where the notes are, or would be. */
  klasor: string;
  onAyar?: (ayar: VaultSettings) => void;
  onKlasorSec?: () => void;
  /** Opens the vault's screen; absent while the vault is off. */
  onVaultAc?: () => void;
  /** Opens the trash; absent while the vault is off. */
  onCopKutusu?: () => void;
  /** Connects a vault of Obsidian's; absent where it cannot be done. */
  obsidian?: ObsidianBaglantisi;
  /** Copies the vault from or to an Obsidian folder; absent while the vault is off. */
  onAktar?: (yon: VaultWay) => void;
  /** While a change is being saved, the switches wait. */
  bekliyor?: boolean;
  hata?: ReactNode;
  /** Also what the design has and this version does not: syncing between devices. */
  tumu: boolean;
}

/** The vault's settings (v3b.py `vault_page`); the core keeps to them. */
export function VaultSayfasi({
  ayar,
  klasor,
  onAyar,
  onKlasorSec,
  onVaultAc,
  onCopKutusu,
  obsidian,
  onAktar,
  bekliyor = false,
  hata,
  tumu,
}: VaultSayfasiProps) {
  const m = useVaultMetinleri();
  const a = m.ayar;
  const { vault: kilit } = useKilitler();
  const degistir = (yeni: Partial<VaultSettings>) => onAyar?.({ ...ayar, ...yeni });
  const okunur = ayar.on && ayar.agents_read;
  return (
    <>
      {hata}
      <Grup
        baslik={m.vault}
        ek={
          onVaultAc && (
            <button type="button" className="lnk ay-ek" onClick={onVaultAc}>
              {a.vaultuAc}
              <Simge ad="arrow" boyut={13} />
            </button>
          )
        }
      >
        <Satir ad={a.kullan} aciklama={a.kullanAciklama}>
          <Anahtar
            acik={ayar.on}
            etiket={a.kullan}
            bekliyor={bekliyor}
            onDegistir={(on) => degistir({ on })}
          />
        </Satir>
        <Satir ad={a.konum} aciklama={a.konumAciklama}>
          <button
            type="button"
            className="select mono ay-klasor"
            aria-label={a.konumDegistir(klasor)}
            title={klasor}
            disabled={bekliyor}
            onClick={onKlasorSec}
          >
            <span className="ay-klasor-yolu">{klasor}</span>
            <Simge ad="chev" boyut={14} />
          </button>
        </Satir>
        <Satir ad={a.yapi}>
          <Secim
            etiket={a.yapi}
            secenekler={[
              { deger: "user", ad: m.ben },
              { deger: "agents_propose", ad: a.yapiAjanlar },
            ]}
            secili={ayar.structure}
            bekliyor={bekliyor}
            onSec={(structure) => structure !== ayar.structure && degistir({ structure })}
          />
        </Satir>
        {onCopKutusu && (
          <GecisSatiri ad={m.copKutusu} aciklama={m.copAciklama} onClick={onCopKutusu} />
        )}
      </Grup>
      {(obsidian || onAktar) && (
        <Grup baslik="Obsidian">
          {obsidian && (
            <ObsidianBaglama
              {...obsidian}
              vaultKlasoru={ayar.on ? klasor : null}
              bekliyor={bekliyor}
            />
          )}
          {onAktar && (
            <>
              <GecisSatiri
                ad={m.obsidian.icAd}
                aciklama={m.obsidian.icAciklama}
                onClick={() => onAktar("in")}
              />
              <GecisSatiri
                ad={m.obsidian.disAd}
                aciklama={m.obsidian.disAciklama}
                onClick={() => onAktar("out")}
              />
            </>
          )}
        </Grup>
      )}
      <Grup baslik={a.ajanlar}>
        <Satir ad={a.oku} aciklama={a.okuAciklama} kilit={kilit}>
          <Anahtar
            acik={ayar.agents_read}
            etiket={a.oku}
            bekliyor={bekliyor}
            kapali={!ayar.on}
            onDegistir={(agents_read) =>
              // What rests on reading goes with it, and does not come back unasked.
              degistir(
                agents_read
                  ? { agents_read }
                  : { agents_read, shell_agents_read: false, agents_write: false },
              )
            }
          />
        </Satir>
        <Satir ad={a.kabuk} aciklama={a.kabukAciklama} kilit={kilit}>
          <Anahtar
            acik={ayar.shell_agents_read}
            etiket={a.kabuk}
            bekliyor={bekliyor}
            kapali={!okunur}
            onDegistir={(shell_agents_read) => degistir({ shell_agents_read })}
          />
        </Satir>
        <Satir ad={a.yaz} aciklama={a.yazAciklama} kilit={kilit}>
          <Anahtar
            acik={ayar.agents_write}
            etiket={a.yaz}
            bekliyor={bekliyor}
            kapali={!okunur}
            onDegistir={(agents_write) => degistir({ agents_write })}
          />
        </Satir>
        <Satir
          ad={a.sir}
          aciklama={a.sirAciklama}
          isaret={ayar.keeps_secrets && <GevsetildiIsareti />}
        >
          <Anahtar
            acik={!ayar.keeps_secrets}
            etiket={a.sir}
            bekliyor={bekliyor}
            onDegistir={(taransin) => degistir({ keeps_secrets: !taransin })}
          />
        </Satir>
      </Grup>
      {tumu ? (
        <Grup baslik={a.aktarim}>
          <Satir ad={a.esitleme} aciklama={a.esitlemeAciklama}>
            <Anahtar acik={false} etiket={a.esitleme} />
          </Satir>
          <Satir ad={a.eslesmis} aciklama={a.eslesmisAciklama}>
            <Anahtar acik etiket={a.eslesmis} />
          </Satir>
          <Satir ad={a.toplu} aciklama={a.topluAciklama}>
            <Anahtar acik etiket={a.toplu} />
          </Satir>
          <Satir ad={m.copKutusu} aciklama={a.copKisa}>
            <Acilir deger={a.otuzGun} />
          </Satir>
        </Grup>
      ) : (
        <p className="help">{a.yeniOturumda}</p>
      )}
    </>
  );
}

interface CopKutusuProps {
  surumler: readonly VaultVersion[];
  onGeriGetir?: (surum: VaultVersion) => void;
  onGeri?: () => void;
  bekliyor?: boolean;
  /** What came back last. */
  geriGelen?: string | null;
  hata?: ReactNode;
  simdi: Date;
}

/** Every note removed or written over, the last one first. */
export function CopKutusu({
  surumler,
  onGeriGetir,
  onGeri,
  bekliyor = false,
  geriGelen = null,
  hata,
  simdi,
}: CopKutusuProps) {
  const m = useVaultMetinleri();
  const tarih = useTarihMetni(simdi);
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
        {geriGelen === null ? m.copAciklama : m.geriGeldi(notAdi(geriGelen))}
      </p>
      <Grup baslik={m.copKutusu}>
        {surumler.length === 0 && <p className="ay-bos">{m.copBos}</p>}
        {surumler.map((surum) => {
          const neden = surum.reason === "removed" ? m.silindi : m.uzerineYazildi;
          const ne = [klasoru(surum.path), neden, tarih(surum.at_ms)].filter(Boolean).join(" · ");
          return (
            <Satir key={surum.id} ad={notAdi(surum.path)} aciklama={ne}>
              <button
                type="button"
                className="btn2"
                disabled={bekliyor}
                aria-label={`${m.geriGetir}: ${notAdi(surum.path)}, ${ne}`}
                onClick={() => onGeriGetir?.(surum)}
              >
                {m.geriGetir}
              </button>
            </Satir>
          );
        })}
      </Grup>
    </>
  );
}
