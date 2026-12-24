import { useOnizlemeMetinleri } from "./metinler";
import { ogeliMesajiAyir } from "./oge";
import "./onizleme.css";

/** What the user wrote, with an element of the preview apart from it as the data it is. */
export function KullaniciMetni({ metin }: { metin: string }) {
  const m = useOnizlemeMetinleri();
  const ayrilmis = ogeliMesajiAyir(metin);
  if (!ayrilmis) {
    return metin;
  }
  return (
    <>
      {ayrilmis.istek}
      <div className="onz-veri">
        <span className="onz-veri-ad">{m.disMetin}</span>
        <span className="mono">{ayrilmis.oge}</span>
      </div>
    </>
  );
}
