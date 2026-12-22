import { useEffect, useState } from "react";
import type { AjanTuru } from "../ortak/ajanlar";
import type { Istemci } from "../protokol/istemci";
import type { FileDifference } from "../protokol/uretilen/FileDifference";
import { useTarihMetni } from "../uygulama/tarihMetni";
import { FarkGorunumu } from "./FarkGorunumu";
import { useFarkMetinleri } from "./metinler";
import type { Degisiklikler } from "./useDegisiklikler";
import { ayniYer, type FarkYorumu, yorumMesaji, yorumuYaz } from "./yorum";

interface CanliFarkProps {
  cekirdek: Pick<Istemci, "istek">;
  klasor: string;
  /** The file to begin with; otherwise the first one that has lines. */
  ilkDosya?: string | null;
  degisiklikler: Degisiklikler;
  ajan: AjanTuru;
  /** Kept by the caller, so that they outlive the view. */
  yorumlar: readonly FarkYorumu[];
  onYorumlar: (yorumlar: FarkYorumu[]) => void;
  /** Sends the comments to the session's agent; absent for a read-only one. */
  onGonder?: (mesaj: string) => Promise<void>;
  simdi: () => Date;
}

/** The difference of a session's folder, as the core reads it. */
export function CanliFark({
  cekirdek,
  klasor,
  ilkDosya = null,
  degisiklikler,
  ajan,
  yorumlar,
  onYorumlar,
  onGonder,
  simdi,
}: CanliFarkProps) {
  const m = useFarkMetinleri();
  const saat = useTarihMetni(simdi());
  const [istenen, setIstenen] = useState<string | null>(ilkDosya);
  const [fark, setFark] = useState<{ yol: string; icerik: FileDifference | null } | null>(null);
  const [gonderiliyor, setGonderiliyor] = useState(false);
  const [gonderilemedi, setGonderilemedi] = useState(false);

  const proje = degisiklikler.durum === "hazir" ? degisiklikler.proje : null;
  const dosyalar = proje?.files ?? [];
  // A file that is as it was again leaves the list; the first one with lines takes its place.
  const secili =
    dosyalar.find((dosya) => dosya.path === istenen) ??
    dosyalar.find((dosya) => !dosya.hidden && !dosya.binary) ??
    dosyalar[0] ??
    null;
  const yol = secili && !secili.hidden && !secili.binary ? secili.path : null;

  // biome-ignore lint/correctness/useExhaustiveDependencies: a new look at the folder makes the lines old
  useEffect(() => {
    if (yol === null) {
      return;
    }
    let gecerli = true;
    cekirdek.istek({ method: "file_difference", params: { folder: klasor, path: yol } }).then(
      (cevap) => {
        if (gecerli && cevap.type === "file_difference") {
          setFark({ yol, icerik: cevap.difference });
        }
      },
      () => {
        // The next change of the folder reads it again.
      },
    );
    return () => {
      gecerli = false;
    };
  }, [cekirdek, klasor, yol, proje]);

  const bos =
    degisiklikler.durum !== "hazir"
      ? m[degisiklikler.durum]
      : dosyalar.length === 0
        ? m.degisiklikYok
        : null;

  const gonder = async () => {
    if (!onGonder) {
      return;
    }
    setGonderiliyor(true);
    setGonderilemedi(false);
    try {
      await onGonder(yorumMesaji(yorumlar, { baslik: m.mesajBasligi, satir: m.mesajSatiri }));
    } catch {
      setGonderilemedi(true);
    }
    setGonderiliyor(false);
  };

  return (
    <FarkGorunumu
      dosyalar={dosyalar}
      secili={secili?.path ?? null}
      onSec={setIstenen}
      fark={fark && fark.yol === yol ? fark.icerik : null}
      ajan={ajan}
      yorumlar={yorumlar}
      onYorum={
        onGonder &&
        ((yer, metin) => {
          if (secili) {
            onYorumlar(
              yorumuYaz(yorumlar, {
                ...yer,
                dosya: secili.path,
                metin,
                anMs: simdi().getTime(),
              }),
            );
          }
        })
      }
      onYorumuSil={(silinen) =>
        onYorumlar(yorumlar.filter((yorum) => !ayniYer(yorum, silinen.dosya, silinen)))
      }
      onGonder={onGonder && (() => void gonder())}
      gonderiliyor={gonderiliyor}
      bos={bos}
      hata={gonderilemedi ? m.gonderilemedi : null}
      saat={saat}
    />
  );
}
