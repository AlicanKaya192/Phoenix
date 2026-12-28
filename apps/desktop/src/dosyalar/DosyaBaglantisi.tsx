import { createContext, type MouseEvent, type ReactNode, useContext, useState } from "react";
import { useDosyaMetinleri } from "./metinler";
import "./dosyalar.css";

/** Opens a file of this computer; rejects when it cannot. `null` where no file can be opened. */
export const DosyaAcBaglami = createContext<((yol: string) => Promise<void>) | null>(null);

/** Opens the file, and remembers when it was not there. */
export function useDosyaAcma(yol: string) {
  const dosyaAc = useContext(DosyaAcBaglami);
  const [acilmadi, setAcilmadi] = useState(false);
  const ac =
    dosyaAc &&
    (() =>
      dosyaAc(yol).then(
        () => setAcilmadi(false),
        () => setAcilmadi(true),
      ));
  return { ac, acilmadi };
}

/** A path in an answer: pressed, it opens the file. */
export function DosyaBaglantisi({ yol, children }: { yol: string; children?: ReactNode }) {
  const m = useDosyaMetinleri();
  const { ac, acilmadi } = useDosyaAcma(yol);
  if (!ac) {
    return children;
  }
  const tikla = (olay: MouseEvent) => {
    olay.preventDefault();
    void ac();
  };
  return (
    <>
      <a className="dosya-bag" href={`file:///${encodeURI(yol)}`} title={yol} onClick={tikla}>
        {children}
      </a>
      {acilmadi && (
        <span className="dosya-yok" role="status">
          {m.acilmadi}
        </span>
      )}
    </>
  );
}
