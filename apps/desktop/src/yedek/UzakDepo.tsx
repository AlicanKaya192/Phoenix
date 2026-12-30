import { type FormEvent, useId, useState } from "react";
import { Anahtar, Satir } from "../ayarlar/parcalar";
import type { BackupRemote } from "../protokol/uretilen/BackupRemote";
import { useYedekMetinleri } from "./metinler";
import { UyariSatiri } from "./UyariSatiri";

interface UzakDepoProps {
  uzak: BackupRemote;
  /** Backups are written so that anybody can read them; none of those is sent. */
  sifresiz: boolean;
  bekliyor: boolean;
  zaman: (ms: number) => string;
  onUzak: (address: string | null, on: boolean) => void;
}

/** Copies of the backups in a git repository on the network: which one, and whether at all. */
export function UzakDepo({ uzak, sifresiz, bekliyor, zaman, onUzak }: UzakDepoProps) {
  const m = useYedekMetinleri();
  const kimlik = useId();
  const [adres, setAdres] = useState(uzak.address ?? "");
  const yazilan = adres.trim();
  const degisti = yazilan !== (uzak.address ?? "");

  const kaydet = (olay: FormEvent) => {
    olay.preventDefault();
    if (degisti && !bekliyor) {
      onUzak(yazilan === "" ? null : yazilan, uzak.on);
    }
  };

  const aciklama =
    uzak.sent_at_ms === null
      ? m.uzakAciklama
      : `${m.uzakAciklama} ${m.sonGonderim(zaman(uzak.sent_at_ms))}`;
  return (
    <>
      <Satir ad={m.depoAdresi} aciklama={m.depoAciklama}>
        <form className="yed-depo" onSubmit={kaydet}>
          <input
            id={kimlik}
            className="inp mono"
            aria-label={m.depoAdresi}
            placeholder="https://github.com/…"
            spellCheck={false}
            autoComplete="off"
            value={adres}
            onChange={(olay) => setAdres(olay.target.value)}
          />
          {degisti && (
            <button type="submit" className="btn2" disabled={bekliyor}>
              {m.adresiKaydet}
            </button>
          )}
        </form>
      </Satir>
      <Satir ad={m.uzakGonder} aciklama={aciklama}>
        <Anahtar
          etiket={m.uzakGonder}
          acik={uzak.on}
          bekliyor={bekliyor}
          kapali={uzak.address === null}
          onDegistir={(acik) => onUzak(uzak.address, acik)}
        />
      </Satir>
      {uzak.address !== null && (
        <UyariSatiri metin={uzak.on && sifresiz ? m.gonderimSorunu.unencrypted : m.uzakUyari} />
      )}
    </>
  );
}
