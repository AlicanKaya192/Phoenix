import { useState } from "react";
import { useKayitMetinleri } from "../kayit/metinler";
import { notBicimi } from "../kayit/notCevabi";
import { useYedekMetinleri } from "../yedek/metinler";
import type { AyarlarCekirdegi } from "./Ayarlar";
import { useAyarMetinleri } from "./metinler";
import { neden } from "./neden";
import { Satir } from "./parcalar";

interface GecmisAktarmaProps {
  cekirdek: AyarlarCekirdegi;
  klasorSec: () => Promise<string | null>;
}

/** Writes every chat on the list out, each as a note, into a folder the user picks. */
export function GecmisAktarma({ cekirdek, klasorSec }: GecmisAktarmaProps) {
  const m = useAyarMetinleri();
  const kayit = useKayitMetinleri();
  const { yer } = useYedekMetinleri();
  const [suruyor, setSuruyor] = useState(false);
  const [sonuc, setSonuc] = useState<string | null>(null);

  const aktar = async () => {
    const klasor = await klasorSec();
    if (!klasor) {
      return;
    }
    setSuruyor(true);
    setSonuc(null);
    try {
      const style = notBicimi(kayit, new Date());
      const cevap = await cekirdek.istek({
        method: "export_chats",
        params: { folder: klasor, style: { ...style, folder: `Phoenix - ${style.folder}` } },
      });
      if (cevap.type !== "chats_exported") {
        return;
      }
      switch (cevap.export.outcome) {
        case "written":
          setSonuc(m.aktarildi(cevap.export.chats, cevap.export.folder));
          break;
        case "nothing_said":
          setSonuc(m.aktarilacakYok);
          break;
        case "refused":
          setSonuc(`${m.aktarilamadi}: ${yer[cevap.export.problem]}`);
          break;
      }
    } catch (hata) {
      setSonuc(`${m.aktarilamadi}: ${neden(hata)}`);
    } finally {
      setSuruyor(false);
    }
  };

  return (
    <Satir
      ad={m.oturumGecmisi}
      aciklama={<span role="status">{suruyor ? m.aktariliyor : (sonuc ?? m.aktarAciklama)}</span>}
    >
      <button
        type="button"
        className="btn2"
        disabled={suruyor}
        aria-busy={suruyor || undefined}
        onClick={() => void aktar()}
      >
        {m.disaAktar}
      </button>
    </Satir>
  );
}
