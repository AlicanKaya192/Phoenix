import { type ReactNode, useState } from "react";
import { GevsetildiIsareti } from "../ayarlar/GevsetildiIsareti";
import { Anahtar, Grup, Satir } from "../ayarlar/parcalar";
import { useOncekiMetinleri } from "../onceki/metinler";
import { useKilitler } from "../politika/kilitler";
import type { Istemci } from "../protokol/istemci";
import type { MemoryEntry } from "../protokol/uretilen/MemoryEntry";
import type { MemoryFinding } from "../protokol/uretilen/MemoryFinding";
import type { MemoryListing } from "../protokol/uretilen/MemoryListing";
import type { MemorySettings } from "../protokol/uretilen/MemorySettings";
import { DenetimBolumu } from "./DenetimBolumu";
import { AcmaPenceresi, SilmePenceresi } from "./HafizaPencereleri";
import { KayitBolumu } from "./KayitBolumu";
import { useHafizaMetinleri } from "./metinler";
import "./hafiza.css";

/** What the page asks for; each names the one memory it is about. */
export interface HafizaEylemleri {
  ayarla: (ayar: MemorySettings) => void;
  projeSec: (klasor: string) => void;
  cevapla: (kayit: MemoryEntry, kaydet: boolean) => void;
  sil: (kayit: MemoryEntry) => void;
  geriGetir: (kayit: MemoryEntry) => void;
  birlesmeyiGeriAl: (kayit: MemoryEntry) => void;
  denetle: () => void;
  /** Leaves the settings for the message; absent where there is no chat to go to. */
  mesajaGit?: (oturum: string, seq: number) => void;
}

interface HafizaSayfasiProps {
  cekirdek: Pick<Istemci, "istek">;
  liste: MemoryListing;
  eylemler: HafizaEylemleri;
  simdi: Date;
  /** What the last check found; `null` before the first. */
  bulgular?: readonly MemoryFinding[] | null;
  /** While a change is being saved, the buttons wait. */
  bekliyor?: boolean;
  hata?: ReactNode;
  /** The design's frames show one half of the page each. */
  yalniz?: "kayitlar" | "denetim";
  ilkAcikKayit?: string;
  ilkUyari?: boolean;
}

/** What the agents remember (v5f.py `hafiza_liste`, `hafiza_denetim`, `hafiza_uyari`). */
export function HafizaSayfasi({
  cekirdek,
  liste,
  eylemler,
  simdi,
  bulgular = null,
  bekliyor = false,
  hata,
  yalniz,
  ilkAcikKayit,
  ilkUyari = false,
}: HafizaSayfasiProps) {
  const m = useHafizaMetinleri();
  const o = useOncekiMetinleri();
  const { hafiza: kilit } = useKilitler();
  const [silinecek, setSilinecek] = useState<MemoryEntry | null>(null);
  const [uyari, setUyari] = useState(ilkUyari);
  const { settings: ayar } = liste;
  return (
    <>
      {hata}
      {yalniz !== "denetim" && (
        <>
          <Grup baslik={m.hafiza}>
            <Satir
              ad={m.kullan}
              aciklama={m.kullanAciklama}
              kilit={kilit}
              isaret={ayar.on && <GevsetildiIsareti />}
            >
              <Anahtar
                acik={ayar.on}
                etiket={m.kullan}
                bekliyor={bekliyor}
                // The rest hangs on it, and does not come back unasked.
                onDegistir={(on) =>
                  eylemler.ayarla(
                    on ? { ...ayar, on } : { ...ayar, on, merge_on: false, past_sessions: false },
                  )
                }
              />
            </Satir>
            {ayar.on && (
              <Satir
                ad={o.ayar}
                aciklama={o.ayarAciklama}
                kilit={kilit}
                isaret={ayar.past_sessions && <GevsetildiIsareti />}
              >
                <Anahtar
                  acik={ayar.past_sessions}
                  etiket={o.ayar}
                  bekliyor={bekliyor}
                  onDegistir={(past_sessions) => eylemler.ayarla({ ...ayar, past_sessions })}
                />
              </Satir>
            )}
          </Grup>
          <p className="help hfz-not">{m.yeniOturumda}</p>
          <KayitBolumu
            liste={liste}
            eylemler={eylemler}
            simdi={simdi}
            bekliyor={bekliyor}
            ilkAcikKayit={ilkAcikKayit}
            onSil={setSilinecek}
          />
        </>
      )}
      {yalniz !== "kayitlar" && (
        <DenetimBolumu
          cekirdek={cekirdek}
          liste={liste}
          eylemler={eylemler}
          simdi={simdi}
          bulgular={bulgular}
          bekliyor={bekliyor}
          kilit={kilit}
          onBirlestirmeyiAc={() => setUyari(true)}
        />
      )}
      {silinecek && (
        <SilmePenceresi
          kayit={silinecek}
          onKapat={() => setSilinecek(null)}
          onSil={() => {
            setSilinecek(null);
            eylemler.sil(silinecek);
          }}
        />
      )}
      {uyari && (
        <AcmaPenceresi
          onKapat={() => setUyari(false)}
          onAc={() => {
            setUyari(false);
            eylemler.ayarla({ ...ayar, merge_on: true });
          }}
        />
      )}
    </>
  );
}
