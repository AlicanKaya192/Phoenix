import { KullaniciMetni } from "../onizleme/KullaniciMetni";
import { Simge } from "../ortak/Simge";
import { alintiliMesajiAyir } from "./alinti";
import { useAlintiMetinleri } from "./metinler";
import "./alinti.css";

/** A message of the user's; what it quotes stands over the words, as plain text. */
export function AlintiliMetin({ metin }: { metin: string }) {
  const { alintilar, soz } = alintiliMesajiAyir(metin);
  return (
    <>
      {alintilar.map((alinti, sira) => (
        // The message is sent: its quotes neither move nor change.
        // biome-ignore lint/suspicious/noArrayIndexKey: see above
        <blockquote key={sira} className="aln-kutu" title={alinti}>
          {alinti}
        </blockquote>
      ))}
      <KullaniciMetni metin={soz} />
    </>
  );
}

/** The same on the one line it has while it waits behind a turn. */
export function SiradakiMetin({ metin }: { metin: string }) {
  const m = useAlintiMetinleri();
  const { alintilar, soz } = alintiliMesajiAyir(metin);
  return (
    <>
      {alintilar.length > 0 && (
        <span className="aln-sirada" role="img" aria-label={m.alinti} title={alintilar.join("\n")}>
          <Simge ad="alinti" boyut={13} />
        </span>
      )}
      {soz}
    </>
  );
}
