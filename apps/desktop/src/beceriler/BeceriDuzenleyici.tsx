import type { ReactNode } from "react";
import { useAyarMetinleri } from "../ayarlar/metinler";
import { FarkSatirlari } from "../fark/FarkSatirlari";
import { Simge } from "../ortak/Simge";
import type { LibraryPreview } from "../protokol/uretilen/LibraryPreview";
import { useBeceriMetinleri } from "./metinler";
import "./beceriler.css";

/** What saving would change, as the core worked it out. */
export type BeceriFarki = Extract<LibraryPreview, { outcome: "ready" }>;

interface BeceriDuzenleyiciProps {
  ad: string;
  yol: string;
  metin: string;
  onMetin?: (metin: string) => void;
  /** The file is marked as read-only. */
  saltOkunur?: boolean;
  /** The difference of exactly this text; without it there is nothing to save yet. */
  fark: BeceriFarki | null;
  /** Whether the text is another one than the file's. */
  degisti: boolean;
  onFark?: () => void;
  onKaydet?: () => void;
  onIptal?: () => void;
  /** The user wants to leave and has not saved: the buttons ask what to do. */
  birakmaSorusu?: { onBirak: () => void; onDon: () => void } | null;
  bekliyor?: boolean;
  /** Drawn by the buttons, where the user looks: what went wrong, or that it is saved. */
  haber?: ReactNode;
}

/** One file's text, and what saving it would change (v5c.py `beceri_duzenle`). */
export function BeceriDuzenleyici({
  ad,
  yol,
  metin,
  onMetin,
  saltOkunur = false,
  fark,
  degisti,
  onFark,
  onKaydet,
  onIptal,
  birakmaSorusu,
  bekliyor = false,
  haber,
}: BeceriDuzenleyiciProps) {
  const m = useBeceriMetinleri();
  const ayar = useAyarMetinleri();
  return (
    <>
      <button type="button" className="lnk bcr-geri" onClick={onIptal}>
        <Simge ad="chevr" boyut={14} />
        {ayar.sayfalar.komutlar}
      </button>
      <div className="bcr-baslik">
        <div>
          <h2>{ad}</h2>
          <p className="mono bcr-yol">{yol}</p>
        </div>
        <span className="sp" />
        <span className="pill">{m.yerelDosya}</span>
      </div>
      {saltOkunur && (
        <p className="bcr-uyari" role="note">
          <Simge ad="lock" boyut={15} />
          <span>{m.sorun.read_only}</span>
        </p>
      )}
      <MetinAlani
        etiket={m.metni(ad)}
        metin={metin}
        onMetin={onMetin}
        saltOkunur={saltOkunur || bekliyor}
      />
      {fark && <Fark fark={fark} />}
      {haber}
      {birakmaSorusu ? (
        <div className="bcr-dugmeler" role="alert">
          <span>{m.kaydedilmedi}</span>
          <span className="sp" />
          <button type="button" className="btn2 danger" onClick={birakmaSorusu.onBirak}>
            {m.birak}
          </button>
          <button type="button" className="btn2 pri" onClick={birakmaSorusu.onDon}>
            {m.duzenlemeyeDon}
          </button>
        </div>
      ) : (
        <div className="bcr-dugmeler">
          <button type="button" className="btn2" disabled={bekliyor} onClick={onIptal}>
            {m.iptal}
          </button>
          {fark ? (
            <button type="button" className="btn2 pri" disabled={bekliyor} onClick={onKaydet}>
              {m.kaydet}
            </button>
          ) : (
            <button
              type="button"
              className="btn2 pri"
              disabled={bekliyor || !degisti || saltOkunur}
              onClick={onFark}
            >
              {m.farkiGor}
            </button>
          )}
        </div>
      )}
    </>
  );
}

interface MetinAlaniProps {
  etiket: string;
  metin: string;
  onMetin?: (metin: string) => void;
  saltOkunur: boolean;
}

/**
 * The text with its lines numbered. The field lies over a copy of the text
 * that wraps the same way, holds the numbers and gives the field its height,
 * so neither scrolls sideways and the page alone scrolls down.
 */
function MetinAlani({ etiket, metin, onMetin, saltOkunur }: MetinAlaniProps) {
  return (
    <div className="bcr-metin mono">
      <div className="bcr-satirlar" aria-hidden="true">
        {metin.split("\n").map((satir, sira) => (
          // A line is its place; nothing else tells two equal lines apart.
          // biome-ignore lint/suspicious/noArrayIndexKey: see above
          <div key={sira} className="bcr-metin-satiri">
            <span className="ln">{sira + 1}</span>
            <span className="bcr-golge">{satir === "" ? "\u200b" : satir}</span>
          </div>
        ))}
      </div>
      <textarea
        aria-label={etiket}
        value={metin}
        readOnly={saltOkunur}
        spellCheck={false}
        autoCapitalize="off"
        autoCorrect="off"
        onChange={(olay) => onMetin?.(olay.target.value)}
      />
    </div>
  );
}

function Fark({ fark }: { fark: BeceriFarki }) {
  const m = useBeceriMetinleri();
  return (
    <>
      <section className="diff bcr-fark" aria-label={m.fark}>
        <div className="dhead">
          <Simge ad="edit" boyut={14} />
          <span>{m.fark}</span>
          <span className="okc">+{fark.added}</span>
          <span className="errc">−{fark.removed}</span>
        </div>
        <div className="dbody mono">
          <FarkSatirlari hunks={fark.hunks} />
        </div>
        {fark.left_out > 0 && <p className="bcr-eksik">{m.farkEksik(fark.left_out)}</p>}
      </section>
      {fark.secret_line !== null && (
        <p className="bcr-uyari" role="alert">
          <Simge ad="alert" boyut={15} />
          <span>{m.sirVar(fark.secret_line)}</span>
        </p>
      )}
    </>
  );
}
