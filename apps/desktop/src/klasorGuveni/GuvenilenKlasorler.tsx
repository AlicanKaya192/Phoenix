import { useCallback, useEffect, useState } from "react";
import { KayitHatasi } from "../ayarlar/GuvenlikSayfasi";
import { neden } from "../ayarlar/neden";
import { Grup, Satir } from "../ayarlar/parcalar";
import { klasorAdi } from "../ortak/projeKlasoru";
import type { Istemci } from "../protokol/istemci";
import { useSekme } from "../webSayfasi/sekme";
import { useKlasorGuveniMetinleri } from "./metinler";

interface GuvenilenKlasorlerProps {
  cekirdek: Pick<Istemci, "istek">;
}

/** The folders the user trusts, each with the way to take that back; the window's alone. */
export function GuvenilenKlasorler({ cekirdek }: GuvenilenKlasorlerProps) {
  const { sekmede } = useSekme();
  return sekmede ? null : <Liste cekirdek={cekirdek} />;
}

function Liste({ cekirdek }: GuvenilenKlasorlerProps) {
  const m = useKlasorGuveniMetinleri();
  const [klasorler, setKlasorler] = useState<readonly string[]>([]);
  const [suruyor, setSuruyor] = useState(false);
  const [okunamadi, setOkunamadi] = useState(false);
  const [hata, setHata] = useState<string | null>(null);

  const oku = useCallback(async () => {
    const cevap = await cekirdek.istek({ method: "list_trusted_folders" });
    if (cevap.type === "trusted_folders") {
      setKlasorler(cevap.folders);
    }
  }, [cekirdek]);

  useEffect(() => {
    oku().catch((sorun: unknown) => {
      console.error("phoenix: the trusted folders could not be read", sorun);
      setOkunamadi(true);
    });
  }, [oku]);

  const kaldir = async (folder: string) => {
    setSuruyor(true);
    setHata(null);
    try {
      await cekirdek.istek({ method: "distrust_folder", params: { folder } });
      await oku();
    } catch (sorun) {
      setHata(neden(sorun));
    } finally {
      setSuruyor(false);
    }
  };

  return (
    <>
      {/* Nobody asked for the list, so it does not interrupt whoever listens to the page. */}
      {okunamadi && <p className="note2">{m.okunamadi}</p>}
      {hata && <KayitHatasi baslik={m.kaldirilamadi} neden={hata} />}
      {klasorler.length > 0 && (
        <Grup baslik={m.guvenilenler}>
          <p className="gd-not">{m.aciklama}</p>
          {klasorler.map((klasor) => (
            <Satir key={klasor} ad={klasorAdi(klasor)} aciklama={klasor}>
              <button
                type="button"
                className="btn2 danger"
                aria-label={`${m.kaldir}: ${klasor}`}
                disabled={suruyor}
                onClick={() => void kaldir(klasor)}
              >
                {m.kaldir}
              </button>
            </Satir>
          ))}
        </Grup>
      )}
    </>
  );
}
