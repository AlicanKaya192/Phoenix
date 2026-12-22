import { useEffect } from "react";
import { useDilSecimi } from "../dil/DilSaglayici";
import { DILLER, type Dil } from "../dil/dil";
import { oklarlaGez, useAcilirMenu } from "../ortak/acilirMenu";
import { Simge } from "../ortak/Simge";
import { useAyarMetinleri } from "./metinler";

/** Language names are written in their own language, whatever the interface speaks. */
const KENDI_ADLARI: Record<Dil, string> = {
  tr: "Türkçe",
  en: "English",
  zh: "中文",
  ko: "한국어",
  ja: "日本語",
  de: "Deutsch",
  "pt-BR": "Português (Brasil)",
  id: "Bahasa Indonesia",
  ru: "Русский",
  fr: "Français",
};

/** The language field and its list (v6b.py `dil_dugmesi`, `dil_listesi`). */
export function DilSecici({ ilkAcik }: { ilkAcik?: boolean }) {
  const m = useAyarMetinleri();
  const [dil, degistir] = useDilSecimi();
  const { acik, dugme, menu, degistir: acKapat, kapat } = useAcilirMenu(ilkAcik);
  const adlar = new Intl.DisplayNames(dil, { type: "language", languageDisplay: "standard" });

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
        className={acik ? "select dil-alan acik" : "select dil-alan"}
        aria-haspopup="listbox"
        aria-expanded={acik}
        aria-label={`${m.dil}: ${KENDI_ADLARI[dil]}`}
        onClick={acKapat}
        onKeyDown={(olay) => {
          if (!acik && (olay.key === "ArrowDown" || olay.key === "ArrowUp")) {
            olay.preventDefault();
            acKapat();
          }
        }}
      >
        <Simge ad="globe" boyut={15} />
        <span>{KENDI_ADLARI[dil]}</span>
        <span className="sp" />
        <Simge ad="chev" boyut={14} />
      </button>
      {acik && (
        <div
          ref={menu}
          className="acilir-kutu dil-liste"
          role="listbox"
          aria-label={m.dil}
          onKeyDown={(olay) => oklarlaGez(olay, "[role=option]")}
        >
          {DILLER.map((aday) => (
            <button
              key={aday}
              type="button"
              role="option"
              className="acilir-oge"
              aria-selected={aday === dil}
              onClick={() => {
                kapat();
                degistir(aday);
              }}
            >
              <b lang={aday}>{KENDI_ADLARI[aday]}</b>
              {aday === dil ? (
                <Simge ad="check" boyut={15} kalinlik={2.4} />
              ) : (
                <em>{adlar.of(aday)}</em>
              )}
            </button>
          ))}
        </div>
      )}
    </div>
  );
}
