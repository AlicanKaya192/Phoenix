import { useEffect, useId, useRef } from "react";
import { SimgeDugmesi } from "../../ortak/Dugme";
import { Simge } from "../../ortak/Simge";
import type { DosyaVerisi, Kaldirma } from "./dosyaVerisi";
import { useDosyaMetinleri } from "./metinler";

const EN_COK_YOL = 6;

type KaldirmaPenceresiProps = Kaldirma & Pick<DosyaVerisi, "onKaldirmaOnayi" | "onKaldirmaIptali">;

/** Says exactly which folder goes and what stays, before a worktree is removed. */
export function KaldirmaPenceresi({
  worktree,
  durum,
  onKaldirmaOnayi,
  onKaldirmaIptali,
}: KaldirmaPenceresiProps) {
  const m = useDosyaMetinleri();
  const baslik = useId();
  const iptal = useRef<HTMLButtonElement>(null);
  useEffect(() => iptal.current?.focus(), []);
  const suruyor = durum.tur === "suruyor";
  const kapat = () => {
    // What becomes of a removal under way is still to be told.
    if (!suruyor) {
      onKaldirmaIptali();
    }
  };
  return (
    <div className="dos-perde">
      <div
        className="dos-pencere"
        role="dialog"
        aria-modal="true"
        aria-labelledby={baslik}
        onKeyDown={(olay) => {
          if (olay.key === "Escape") {
            kapat();
          }
        }}
      >
        <div className="dos-pbas">
          <Simge ad="branch" boyut={16} />
          <h2 id={baslik}>{m.kaldirilsinMi}</h2>
          <span className="sp" />
          <SimgeDugmesi simge="x" etiket={m.kapat} onClick={kapat} />
        </div>
        <div className="cmd mono">{worktree.path}</div>
        <div className="dos-olacaklar">
          <div className="dos-olacak">
            <Simge ad="branch" boyut={14} />
            {worktree.branch === null ? (
              <span>{m.dalYok}</span>
            ) : (
              <span>
                {m.dalKalir.once} <span className="mono">{worktree.branch}</span> {m.dalKalir.sonra}
              </span>
            )}
          </div>
          {worktree.changes !== 0 && (
            <div className="dos-olacak dos-uyari">
              <Simge ad="alert" boyut={14} />
              <span>
                {worktree.changes === null
                  ? m.kaydedilmemisBilinmiyor
                  : m.kaydedilmemis(worktree.changes)}
              </span>
            </div>
          )}
        </div>
        <Sonuc durum={durum} />
        <div className="dos-dugmeler">
          <button ref={iptal} type="button" className="btn2" onClick={kapat}>
            {m.iptal}
          </button>
          <button
            type="button"
            className="btn2 dos-onay"
            disabled={suruyor || worktree.open_sessions.length > 0}
            onClick={onKaldirmaOnayi}
          >
            {suruyor ? m.kaldiriliyor : m.kaldir}
          </button>
        </div>
      </div>
    </div>
  );
}

/** Why it is still there after the attempt; before it, what cannot be removed. */
function Sonuc({ durum }: Pick<Kaldirma, "durum">) {
  const m = useDosyaMetinleri();
  if (durum.tur === "hata") {
    return (
      <p className="dos-engel" role="alert">
        {m.kaldirilamadi(durum.neden)}
      </p>
    );
  }
  if (durum.tur !== "engellendi") {
    return (
      <span className="help dos-bilgi">
        <Simge ad="info" boyut={13} />
        {m.acikKaldirilamaz}
      </span>
    );
  }
  const yollar = "paths" in durum.engel ? durum.engel.paths : [];
  return (
    <div className="dos-engel" role="alert">
      <p>{m.engeller[durum.engel.outcome]}</p>
      {yollar.length > 0 && (
        <ul>
          {yollar.slice(0, EN_COK_YOL).map((yol) => (
            <li key={yol} className="mono">
              {yol}
            </li>
          ))}
          {yollar.length > EN_COK_YOL && <li>{m.dahaVar(yollar.length - EN_COK_YOL)}</li>}
        </ul>
      )}
    </div>
  );
}
