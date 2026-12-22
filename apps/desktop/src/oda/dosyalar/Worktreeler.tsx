import { useId } from "react";
import { klasorAdi, klasorAnahtari, projeKlasoru } from "../../ortak/projeKlasoru";
import { Simge } from "../../ortak/Simge";
import type { WorktreeInfo } from "../../protokol/uretilen/WorktreeInfo";
import { ajanAdi, OdaAvatari } from "../parcalar";
import type { DosyaVerisi, Kim } from "./dosyaVerisi";
import { useDosyaMetinleri } from "./metinler";

/** The project, `.wt` and the worktree's own name. */
const GOSTERILEN_PARCA = 3;

interface WorktreelerProps extends Pick<DosyaVerisi, "ajanlari" | "onKlasor" | "kaldirma"> {
  /** The folder looked at. */
  klasor: string;
  worktreeler: readonly WorktreeInfo[];
  /** `dugme` was pressed; not every system gives it the focus. */
  onKaldir: (worktree: WorktreeInfo, dugme: HTMLElement) => void;
}

/** The project's working folders: which one is looked at, and which can go. */
export function Worktreeler({
  klasor,
  worktreeler,
  ajanlari,
  onKlasor,
  onKaldir,
  kaldirma,
}: WorktreelerProps) {
  const m = useDosyaMetinleri();
  const baslik = useId();
  const proje = projeKlasoru(klasor);
  const acikOturum = worktreeler.reduce(
    (sayi, { open_sessions }) => sayi + open_sessions.length,
    0,
  );
  const bakilan = klasorAnahtari(klasor);
  // The dialog's worktree is marked while it is open, as the design draws it.
  const vurgulu = klasorAnahtari(kaldirma?.worktree.path ?? klasor);
  const satirSinifi = (yol: string) =>
    klasorAnahtari(yol) === vurgulu ? "dos-wsatir dos-vurgulu" : "dos-wsatir";
  return (
    <section className="card dos-wt" aria-labelledby={baslik}>
      <div className="ch">
        <h2 id={baslik}>{m.worktreeler}</h2>
        <span className="faint">
          {`${m.worktreeSayisi(worktreeler.length)} · ${m.acikOturum(acikOturum)}`}
        </span>
      </div>
      <div className="dos-wsatir dos-wbas" aria-hidden="true">
        <span className="dos-hucreler">
          <span>{m.dal}</span>
          <span>{m.ajan}</span>
          <span>{m.yol}</span>
          <span>{m.durum}</span>
        </span>
      </div>
      <ul className="dos-wliste">
        <li className={satirSinifi(proje)}>
          <KlasorDugmesi
            yol={proje}
            ad={m.projeKlasoru}
            ajanlar={ajanlari(proje, null)}
            bakilan={klasorAnahtari(proje) === bakilan}
            onKlasor={onKlasor}
          />
        </li>
        {worktreeler.map((worktree) => {
          const { path, branch, open_sessions } = worktree;
          const ad = branch ?? klasorAdi(path);
          const acik = open_sessions.length > 0;
          return (
            <li className={satirSinifi(path)} key={path}>
              <KlasorDugmesi
                yol={path}
                ad={ad}
                dal
                ajanlar={ajanlari(path, open_sessions)}
                acik={acik}
                bakilan={klasorAnahtari(path) === bakilan}
                onKlasor={onKlasor}
              />
              <button
                type="button"
                className="btn2 danger dos-kaldir"
                aria-label={m.worktreeKaldir(ad)}
                title={acik ? m.acikKaldirilamaz : undefined}
                disabled={acik}
                onClick={(olay) => onKaldir(worktree, olay.currentTarget)}
              >
                {m.kaldir}
              </button>
            </li>
          );
        })}
      </ul>
      <p className="help dos-alt">{m.sandboxDegil}</p>
    </section>
  );
}

interface KlasorDugmesiProps extends Pick<DosyaVerisi, "onKlasor"> {
  yol: string;
  ad: string;
  /** `ad` is the name of a branch. */
  dal?: boolean;
  ajanlar: readonly Kim[];
  /** Whether a session is open in it; the project's own folder does not say. */
  acik?: boolean;
  bakilan: boolean;
}

function KlasorDugmesi({
  yol,
  ad,
  dal = false,
  ajanlar,
  acik,
  bakilan,
  onKlasor,
}: KlasorDugmesiProps) {
  const m = useDosyaMetinleri();
  const [ilk, ...digerleri] = ajanlar;
  return (
    <button
      type="button"
      className="dos-hucreler dos-klasor"
      aria-pressed={bakilan}
      onClick={() => onKlasor(yol)}
    >
      <span className="dos-dal">
        <Simge ad={dal ? "branch" : "folder"} boyut={13} />
        <span className={dal ? "mono dos-ad" : "dos-ad"} title={ad}>
          {ad}
        </span>
      </span>
      <span className="acell">
        {ilk ? (
          <>
            <OdaAvatari ajan={ilk.ajan} ad={ilk.ad} boyut={18} />
            <span className="dos-ad">
              {ajanAdi(ilk.ajan, ilk.ad)}
              {digerleri.length > 0 && ` +${digerleri.length}`}
            </span>
          </>
        ) : (
          <span className="faint">—</span>
        )}
      </span>
      <span className="mono faint dos-ad" title={yol}>
        {kisaYol(yol, dal ? GOSTERILEN_PARCA : GOSTERILEN_PARCA - 1)}
      </span>
      <span className={acik ? "st st-ok" : "st st-idle"}>
        {acik !== undefined && (
          <>
            <i />
            {acik ? m.oturumAcik : m.oturumYok}
          </>
        )}
      </span>
    </button>
  );
}

/** The end of a path, which tells folders apart; the whole is in the tooltip. */
function kisaYol(yol: string, parca: number): string {
  const parcalar = yol.split(/[\\/]/).filter(Boolean);
  return parcalar.length > parca ? `…/${parcalar.slice(-parca).join("/")}` : yol;
}
