import { useEffect, useState } from "react";
import Markdown from "react-markdown";
import { useAyarMetinleri } from "../ayarlar/metinler";
import { Secim } from "../ayarlar/parcalar";
import { McpPencere } from "../mcp/McpPencere";
import { Simge } from "../ortak/Simge";
import { BaglantiAcBaglami, BILESENLER } from "../sohbet/AjanMesaji";
import { useHakkindaMetinleri } from "./metinler";
import hamPaketler from "./paketler.json";

/** A package's name, version and license; `tools/packages.mjs` writes them. */
export const PAKETLER = hamPaketler as [ad: string, surum: string, lisans: string][];

interface BildirimlerProps {
  onSayfaAc: (adres: string) => void;
  onKapat: () => void;
}

/** Every package that comes with Phoenix, and the notices of the code it took from others. */
export function Bildirimler({ onSayfaAc, onKapat }: BildirimlerProps) {
  const m = useHakkindaMetinleri();
  const { acikKaynak } = useAyarMetinleri();
  const [bolum, setBolum] = useState<"paketler" | "alinan">("paketler");
  const [aranan, setAranan] = useState("");
  const [alinan, setAlinan] = useState("");
  useEffect(() => {
    import("../../../../THIRD_PARTY_NOTICES.md?raw").then(
      ({ default: metin }) => setAlinan(metin),
      (hata) => console.error("phoenix: the notices could not be read", hata),
    );
  }, []);

  const soz = aranan.trim().toLowerCase();
  const bulunan = PAKETLER.filter(([ad, , lisans]) =>
    `${ad} ${lisans}`.toLowerCase().includes(soz),
  );
  return (
    <McpPencere
      simge="kitaplik"
      baslik={acikKaynak}
      genis
      kapatmaAdi={m.kapat}
      dugmeler={null}
      onKapat={onKapat}
    >
      <Secim
        etiket={acikKaynak}
        secenekler={[
          { deger: "paketler", ad: m.paketler(PAKETLER.length) },
          { deger: "alinan", ad: m.alinan },
        ]}
        secili={bolum}
        onSec={setBolum}
      />
      {bolum === "paketler" ? (
        <>
          <label className="hak-ara">
            <Simge ad="search" boyut={15} />
            <input
              type="text"
              autoComplete="off"
              spellCheck={false}
              placeholder={m.ara}
              aria-label={m.ara}
              value={aranan}
              onChange={(olay) => setAranan(olay.target.value)}
            />
          </label>
          {bulunan.length === 0 ? (
            <p className="hak-liste">{m.paketYok}</p>
          ) : (
            // biome-ignore lint/a11y/noNoninteractiveTabindex: a long list is scrolled with the keyboard
            <ul className="hak-liste" tabIndex={0} aria-label={m.paketler(bulunan.length)}>
              {bulunan.map(([ad, surum, lisans]) => (
                <li key={`${ad} ${surum}`}>
                  <b>{ad}</b>
                  <span>{surum}</span>
                  <span>{lisans}</span>
                </li>
              ))}
            </ul>
          )}
        </>
      ) : (
        <BaglantiAcBaglami value={onSayfaAc}>
          {/* biome-ignore lint/a11y/noNoninteractiveTabindex: a long text is scrolled with the keyboard */}
          <section className="hak-liste mdmetin" tabIndex={0} aria-label={m.alinan} lang="en">
            <Markdown components={BILESENLER}>{alinan}</Markdown>
          </section>
        </BaglantiAcBaglami>
      )}
    </McpPencere>
  );
}
