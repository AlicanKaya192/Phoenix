import { type KeyboardEvent, useEffect, useId, useRef } from "react";
import { AjanLogosu } from "../ortak/AjanLogosu";
import { oklarlaGez, useAcilirMenu } from "../ortak/acilirMenu";
import { AJAN_ADLARI, type AjanTuru } from "../ortak/ajanlar";
import { Simge } from "../ortak/Simge";
import type { SnippetPart } from "../protokol/uretilen/SnippetPart";
import { useUygulamaMetinleri } from "../uygulama/metinler";
import { useTarihMetni } from "../uygulama/tarihMetni";
import { useAramaMetinleri } from "./metinler";
import "./arama.css";

/** What the store writes in place of a secret (`MASK` in phoenix-store). */
const MASKE = "••••••••";
const OGE = "[role=menuitemradio]";

export interface AramaSonucu {
  kimlik: string;
  /** The event of the message that was found. */
  seq: number;
  baslik: string;
  ajan: AjanTuru;
  anMs: number;
  parcalar: SnippetPart[];
}

export type AramaDurumu = "bos" | "araniyor" | "hazir" | "hata";

interface AramaPenceresiProps {
  sorgu: string;
  onSorgu: (sorgu: string) => void;
  durum: AramaDurumu;
  sonuclar: readonly AramaSonucu[];
  /** The result Enter opens. */
  secili: number;
  onSecili: (sira: number) => void;
  /** The open project's name; `null` when there is none to narrow down to. */
  proje: string | null;
  yalnizProje: boolean;
  onYalnizProje: (yalniz: boolean) => void;
  /** `null` for every agent. */
  ajan: AjanTuru | null;
  onAjan: (ajan: AjanTuru | null) => void;
  onAc: (sonuc: AramaSonucu) => void;
  onKapat: () => void;
  simdi: Date;
}

/** Searches the messages of every session (v4d.py `sohbet_arama`). */
export function AramaPenceresi({
  sorgu,
  onSorgu,
  durum,
  sonuclar,
  secili,
  onSecili,
  proje,
  yalnizProje,
  onYalnizProje,
  ajan,
  onAjan,
  onAc,
  onKapat,
  simdi,
}: AramaPenceresiProps) {
  const m = useAramaMetinleri();
  const u = useUygulamaMetinleri();
  const tarih = useTarihMetni(simdi);
  const alan = useRef<HTMLInputElement>(null);
  const liste = useRef<HTMLDivElement>(null);
  const listeKimligi = useId();
  const satirKimligi = (sira: number) => `${listeKimligi}-${sira}`;

  useEffect(() => alan.current?.focus(), []);
  useEffect(() => {
    // The page the tests draw on cannot scroll.
    liste.current?.children[secili]?.scrollIntoView?.({ block: "nearest" });
  }, [secili]);

  const tus = (olay: KeyboardEvent) => {
    if (olay.key === "ArrowDown" || olay.key === "ArrowUp") {
      olay.preventDefault();
      const adim = olay.key === "ArrowDown" ? 1 : -1;
      if (sonuclar.length > 0) {
        onSecili((secili + adim + sonuclar.length) % sonuclar.length);
      }
    } else if (olay.key === "Enter" && !olay.nativeEvent.isComposing) {
      const sonuc = sonuclar[secili];
      if (sonuc) {
        olay.preventDefault();
        onAc(sonuc);
      }
    }
  };

  return (
    <div
      className="ara-dim"
      onPointerDown={(olay) => {
        if (olay.target === olay.currentTarget) {
          onKapat();
        }
      }}
    >
      <div
        className="ara-pencere"
        role="dialog"
        aria-modal="true"
        aria-label={u.ara}
        onKeyDown={(olay) => {
          if (olay.key === "Escape" && !olay.defaultPrevented) {
            onKapat();
          }
        }}
      >
        <div className="ara-alan">
          <Simge ad="search" boyut={18} />
          <input
            ref={alan}
            type="text"
            role="combobox"
            aria-label={m.yerTutucu}
            aria-expanded={sonuclar.length > 0}
            aria-controls={listeKimligi}
            aria-activedescendant={sonuclar.length > 0 ? satirKimligi(secili) : undefined}
            aria-autocomplete="list"
            placeholder={m.yerTutucu}
            value={sorgu}
            onChange={(olay) => onSorgu(olay.target.value)}
            onKeyDown={tus}
          />
          <span className="kbd">Esc</span>
        </div>
        {durum !== "bos" && (
          <div className="ara-suzgec">
            {proje !== null && (
              <>
                <Cip secili={!yalnizProje} onBas={() => onYalnizProje(false)}>
                  {m.tumProjeler}
                </Cip>
                <Cip secili={yalnizProje} onBas={() => onYalnizProje(true)}>
                  {proje}
                </Cip>
              </>
            )}
            <AjanSuzgeci ajan={ajan} onSec={onAjan} />
            <span className="sp" />
            <span className="faint" role="status">
              {durum === "araniyor"
                ? m.araniyor
                : durum === "hazir"
                  ? m.sonuc(sonuclar.length)
                  : null}
            </span>
          </div>
        )}
        <div
          ref={liste}
          id={listeKimligi}
          className="ara-liste"
          role="listbox"
          aria-label={u.ara}
          hidden={sonuclar.length === 0}
        >
          {sonuclar.map((sonuc, sira) => (
            // biome-ignore lint/a11y/useKeyWithClickEvents: the field keeps the focus and Enter opens the chosen row
            <div
              key={sonuc.kimlik}
              id={satirKimligi(sira)}
              className={sira === secili ? "ara-sonuc on" : "ara-sonuc"}
              role="option"
              aria-selected={sira === secili}
              tabIndex={-1}
              onPointerMove={() => sira !== secili && onSecili(sira)}
              onClick={() => onAc(sonuc)}
            >
              <div className="ara-ust">
                <AjanLogosu tur={sonuc.ajan} boyut={18} halka="var(--surface)" />
                <b>{sonuc.baslik}</b>
                <span className="sp" />
                <span className="faint">{tarih(sonuc.anMs)}</span>
              </div>
              <div className="ara-alt">
                <Parcalar parcalar={sonuc.parcalar} maskelendi={m.maskelendi} />
              </div>
            </div>
          ))}
        </div>
        {(durum === "hata" || (durum === "hazir" && sonuclar.length === 0)) && (
          <p className="ara-yok" role={durum === "hata" ? "alert" : undefined}>
            {durum === "hata" ? m.hata : m.yok}
          </p>
        )}
        <div className="ara-ayak">
          <Simge ad="lock" boyut={13} />
          <span>{m.yerel}</span>
          <span className="sp" />
          <span aria-hidden="true">
            ↑↓ {m.gez} · Enter {m.ac}
          </span>
        </div>
      </div>
    </div>
  );
}

interface CipProps {
  secili: boolean;
  onBas: () => void;
  children: string;
}

function Cip({ secili, onBas, children }: CipProps) {
  return (
    <button
      type="button"
      className={secili ? "ara-cip on" : "ara-cip"}
      aria-pressed={secili}
      onClick={onBas}
    >
      {children}
    </button>
  );
}

interface AjanSuzgeciProps {
  ajan: AjanTuru | null;
  onSec: (ajan: AjanTuru | null) => void;
}

function AjanSuzgeci({ ajan, onSec }: AjanSuzgeciProps) {
  const m = useAramaMetinleri();
  const { acik, dugme, menu, degistir, kapat } = useAcilirMenu();
  const ad = (secenek: AjanTuru | null) => (secenek ? AJAN_ADLARI[secenek].ad : m.hepsi);
  const secenekler: readonly (AjanTuru | null)[] = [null, "claude", "codex", "gemini", "local"];
  return (
    // biome-ignore lint/a11y/noStaticElementInteractions: only keeps Escape from closing the search behind the list
    <span
      className="ara-ajan"
      onKeyDown={(olay) => {
        if (acik && olay.key === "Escape") {
          olay.preventDefault();
        }
      }}
    >
      <button
        ref={dugme}
        type="button"
        className={ajan ? "ara-cip on" : "ara-cip"}
        aria-haspopup="menu"
        aria-expanded={acik}
        onClick={degistir}
      >
        {m.ajan(ad(ajan))}
        <Simge ad="chev" boyut={13} />
      </button>
      {acik && (
        <div
          ref={menu}
          className="acilir-kutu ara-ajan-menusu"
          role="menu"
          onKeyDown={(olay) => oklarlaGez(olay, OGE)}
        >
          {secenekler.map((secenek) => (
            <button
              key={secenek ?? "hepsi"}
              type="button"
              className="acilir-oge"
              role="menuitemradio"
              aria-checked={secenek === ajan}
              onClick={() => {
                onSec(secenek);
                kapat();
              }}
            >
              {ad(secenek)}
              <span className="sp" />
              {secenek === ajan && <Simge ad="check" boyut={14} renk="var(--accent)" />}
            </button>
          ))}
        </div>
      )}
    </span>
  );
}

export function Parcalar({
  parcalar,
  maskelendi,
}: {
  parcalar: SnippetPart[];
  maskelendi: string;
}) {
  const dugumler = parcalar.flatMap((parca) =>
    parca.hit
      ? [<mark key="">{parca.text}</mark>]
      : parca.text.split(MASKE).flatMap((metin, sira) => [
          ...(sira > 0
            ? [
                <span key="" className="ara-maske mono">
                  •••• {maskelendi}
                </span>,
              ]
            : []),
          metin,
        ]),
  );
  // The pieces of one line of text never change places.
  // biome-ignore lint/suspicious/noArrayIndexKey: see above
  return dugumler.map((dugum, sira) => <span key={sira}>{dugum}</span>);
}
