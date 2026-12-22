import { type KeyboardEvent, useEffect, useId, useRef, useState } from "react";
import { Simge, type SimgeAdi } from "../ortak/Simge";
import { useKomutMetinleri } from "./metinler";
import { parcala, suz } from "./suz";
import { Tuslar } from "./Tuslar";
import "./palet.css";

export interface PaletSatiri<T extends string = string> {
  kimlik: T;
  simge: SimgeAdi;
  ad: string;
  /** Where the same command stands in the menus. */
  yer: string;
  /** Such as `["Ctrl", "N"]`; empty without a shortcut. */
  tuslar: readonly string[];
  /** Why it cannot run now; it is then drawn pale and Enter leaves it. */
  engel?: string;
}

interface KomutPaletiProps<T extends string> {
  satirlar: readonly PaletSatiri<T>[];
  ilkSorgu?: string;
  onCalistir: (kimlik: T) => void;
  onKapat: () => void;
}

/** Every command by its name (v5b.py `palet`). */
export function KomutPaleti<T extends string>({
  satirlar,
  ilkSorgu = "",
  onCalistir,
  onKapat,
}: KomutPaletiProps<T>) {
  const m = useKomutMetinleri();
  const [sorgu, setSorgu] = useState(ilkSorgu);
  const [istenen, setIstenen] = useState(0);
  const alan = useRef<HTMLInputElement>(null);
  const liste = useRef<HTMLDivElement>(null);
  const listeKimligi = useId();
  const satirKimligi = (sira: number) => `${listeKimligi}-${sira}`;
  const bulunanlar = suz(satirlar, sorgu);
  const secili = Math.min(istenen, Math.max(0, bulunanlar.length - 1));

  useEffect(() => alan.current?.focus(), []);
  useEffect(() => {
    // The page the tests draw on cannot scroll.
    liste.current?.children[secili]?.scrollIntoView?.({ block: "nearest" });
  }, [secili]);

  const calistir = (satir: PaletSatiri<T> | undefined) => {
    if (satir && satir.engel === undefined) {
      onCalistir(satir.kimlik);
    }
  };

  const tus = (olay: KeyboardEvent) => {
    // The keys of an input method choose its words, not a command.
    if (olay.nativeEvent.isComposing) {
      return;
    }
    if (olay.key === "ArrowDown" || olay.key === "ArrowUp") {
      olay.preventDefault();
      const adim = olay.key === "ArrowDown" ? 1 : -1;
      if (bulunanlar.length > 0) {
        setIstenen((secili + adim + bulunanlar.length) % bulunanlar.length);
      }
    } else if (olay.key === "Enter") {
      olay.preventDefault();
      if (!olay.repeat) {
        calistir(bulunanlar[secili]?.oge);
      }
    } else if (olay.key === "Escape") {
      olay.preventDefault();
      onKapat();
    } else if (olay.key === "Tab") {
      // The field is all there is to reach; behind it nothing may be.
      olay.preventDefault();
    }
  };

  return (
    // biome-ignore lint/a11y/noStaticElementInteractions: only keeps the focus and closes; Escape does the same
    <div
      className="pal-dim"
      onMouseDown={(olay) => {
        // The field keeps the focus, whatever in the palette is pressed; and a press beside
        // it must not take the focus from where closing puts it.
        if (olay.target !== alan.current) {
          olay.preventDefault();
        }
        if (olay.target === olay.currentTarget) {
          onKapat();
        }
      }}
    >
      <div
        className="pal-pencere"
        role="dialog"
        aria-modal="true"
        aria-label={m.palet}
        data-odak="icinde"
      >
        <div className="pal-alan">
          <Simge ad="komut" boyut={18} />
          <input
            ref={alan}
            type="text"
            role="combobox"
            aria-label={m.yerTutucu}
            aria-expanded={bulunanlar.length > 0}
            aria-controls={listeKimligi}
            aria-activedescendant={bulunanlar.length > 0 ? satirKimligi(secili) : undefined}
            aria-autocomplete="list"
            autoComplete="off"
            spellCheck={false}
            placeholder={m.yerTutucu}
            value={sorgu}
            onChange={(olay) => {
              setSorgu(olay.target.value);
              setIstenen(0);
            }}
            onKeyDown={tus}
          />
          <span className="kbd">Esc</span>
        </div>
        <div className="pal-bas" aria-hidden="true">
          <span>{m.komutlar}</span>
          <span className="sp" />
          <span>{m.menudekiYeri}</span>
        </div>
        {bulunanlar.length > 0 ? (
          <div
            ref={liste}
            id={listeKimligi}
            className="pal-liste"
            role="listbox"
            aria-label={m.komutlar}
          >
            {bulunanlar.map(({ oge, araliklar }, sira) => (
              // biome-ignore lint/a11y/useKeyWithClickEvents: the field keeps the focus and Enter runs the chosen row
              <div
                key={oge.kimlik}
                id={satirKimligi(sira)}
                className={sira === secili ? "pal-satir on" : "pal-satir"}
                role="option"
                aria-selected={sira === secili}
                aria-disabled={oge.engel !== undefined || undefined}
                tabIndex={-1}
                onPointerMove={() => sira !== secili && setIstenen(sira)}
                onClick={() => calistir(oge)}
              >
                <Simge ad={oge.simge} boyut={15} />
                <span className="pal-ad" title={oge.ad}>
                  {parcala(oge.ad, araliklar).map(({ metin, vurgulu, bas }) =>
                    vurgulu ? <mark key={bas}>{metin}</mark> : <span key={bas}>{metin}</span>,
                  )}
                </span>
                <span className="sp" />
                <span className="pal-yer">{oge.engel ?? oge.yer}</span>
                <span className="pal-tuslar">
                  <Tuslar adlar={oge.tuslar} />
                </span>
              </div>
            ))}
          </div>
        ) : (
          <p className="pal-yok" role="status">
            {m.yok}
          </p>
        )}
        <div className="pal-ayak">
          <Simge ad="shield" boyut={13} />
          <span>{m.onayNotu}</span>
          <span className="sp" />
          <span className="pal-gez" aria-hidden="true">
            ↑↓ {m.gez} · Enter {m.calistir}
          </span>
        </div>
      </div>
    </div>
  );
}
