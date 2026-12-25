import { type ReactNode, useEffect } from "react";
import { oklarlaGez, useAcilirMenu } from "../ortak/acilirMenu";
import { Simge } from "../ortak/Simge";

export interface AcilirSecenek<T extends string> {
  deger: T;
  ad: string;
  /** The language the name is written in, where it is not the page's. */
  dil?: string;
  /** Said after the name, while the option is not the chosen one. */
  not?: string;
}

interface AcilirSecimProps<T extends string> {
  etiket: string;
  secenekler: readonly AcilirSecenek<T>[];
  secili: T;
  onSec: (deger: T) => void;
  /** What the field shows in place of the chosen name, where there is little room. */
  alanYazisi?: string;
  /** Drawn at the start of the field. */
  simge?: ReactNode;
  mono?: boolean;
  ilkAcik?: boolean;
}

/** A field and the list it opens (v6b.py `dil_dugmesi`, `dil_listesi`). */
export function AcilirSecim<T extends string>({
  etiket,
  secenekler,
  secili,
  onSec,
  alanYazisi,
  simge,
  mono = false,
  ilkAcik,
}: AcilirSecimProps<T>) {
  const { acik, dugme, menu, degistir, kapat } = useAcilirMenu(ilkAcik);
  const seciliAd = secenekler.find((secenek) => secenek.deger === secili)?.ad;

  useEffect(() => {
    if (acik) {
      menu.current?.querySelector<HTMLElement>("[aria-selected=true]")?.focus();
    }
  }, [acik, menu]);

  return (
    <div className="dil">
      <button
        ref={dugme}
        type="button"
        className={["select dil-alan", mono && "mono", acik && "acik"].filter(Boolean).join(" ")}
        aria-haspopup="listbox"
        aria-expanded={acik}
        aria-label={`${etiket}: ${seciliAd}`}
        onClick={degistir}
        onKeyDown={(olay) => {
          if (!acik && (olay.key === "ArrowDown" || olay.key === "ArrowUp")) {
            olay.preventDefault();
            degistir();
          }
        }}
      >
        {simge}
        <span>{alanYazisi ?? seciliAd}</span>
        <span className="sp" />
        <Simge ad="chev" boyut={14} />
      </button>
      {acik && (
        <div
          ref={menu}
          className="acilir-kutu dil-liste"
          role="listbox"
          aria-label={etiket}
          onKeyDown={(olay) => {
            // In a dialog the key closes the list only.
            if (olay.key === "Escape") {
              olay.stopPropagation();
              kapat();
            }
            oklarlaGez(olay, "[role=option]");
          }}
        >
          {secenekler.map(({ deger, ad, dil, not }) => (
            <button
              key={deger}
              type="button"
              role="option"
              className="acilir-oge"
              aria-selected={deger === secili}
              onClick={() => {
                kapat();
                onSec(deger);
              }}
            >
              <b lang={dil}>{ad}</b>
              {deger === secili ? (
                <Simge ad="check" boyut={15} kalinlik={2.4} />
              ) : (
                not && <em>{not}</em>
              )}
            </button>
          ))}
        </div>
      )}
    </div>
  );
}
