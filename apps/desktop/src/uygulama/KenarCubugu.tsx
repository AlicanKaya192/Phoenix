import type { ReactNode } from "react";
import type { TarihGrubu } from "../durum/oturumlar";
import { AjanAvatari } from "../ortak/Avatar";
import type { AvatarTuru } from "../ortak/ajanlar";
import { SimgeDugmesi } from "../ortak/Dugme";
import { Logo } from "../ortak/Logo";
import { Simge } from "../ortak/Simge";
import { useUygulamaMetinleri } from "./metinler";

/** The brand's name is the same in every language. */
const MARKA = "Phoenix";

export interface OturumSatiri {
  kimlik: string;
  baslik: string;
  ajanlar: AvatarTuru[];
  /** The design's markers: waiting for approval, or running. */
  rozet: "onay" | "calisiyor" | null;
}

export interface SatirGrubu {
  /** Pinned sessions exist only in the design's sample data so far. */
  grup: TarihGrubu | "sabit";
  satirlar: OturumSatiri[];
}

export interface Proje {
  ad: string;
  yol: string;
}

interface KenarCubuguProps {
  proje: Proje | null;
  gruplar: SatirGrubu[];
  seciliKimlik: string | null;
  /** Shown after "Agents", such as "3 etkin"; nothing reports it outside the sample data. */
  ajanOzeti: string | null;
  /** Shown under the user's name; nothing reports it outside the sample data. */
  kullaniciOzeti: string | null;
  telefonBagli: boolean;
  /** The usage of each agent's account, above the user. */
  kullanim?: ReactNode;
  onProjeSec?: () => void;
  onOturumSec?: (kimlik: string) => void;
  onYeniOturum?: () => void;
  /** The menu; for now it opens the list of the agent CLI's own sessions. */
  onMenu?: () => void;
  onAyarlar?: () => void;
}

/**
 * The sidebar. Search, agents, accounts and phone are drawn as the design
 * has them but do nothing yet.
 */
export function KenarCubugu({
  proje,
  gruplar,
  seciliKimlik,
  ajanOzeti,
  kullaniciOzeti,
  telefonBagli,
  kullanim,
  onProjeSec,
  onOturumSec,
  onYeniOturum,
  onMenu,
  onAyarlar,
}: KenarCubuguProps) {
  const m = useUygulamaMetinleri();
  return (
    <aside className="side" aria-label={m.kenarCubugu}>
      <div className="brand">
        <Logo size={26} />
        <span className="word">{MARKA}</span>
        <span className="sp" />
        <SimgeDugmesi simge="dots" etiket={m.menu} onClick={onMenu} />
      </div>
      <button type="button" className="newbtn" onClick={onYeniOturum}>
        <Simge ad="plus" kalinlik={2} />
        <span>{m.yeniOturum}</span>
        <span className="kbd">{m.kisayolYeni}</span>
      </button>
      <nav className="nav">
        <button type="button" className="nitem">
          <Simge ad="search" />
          <span>{m.ara}</span>
          <span className="kbd">{m.kisayolAra}</span>
        </button>
        <button type="button" className="nitem">
          <Simge ad="bot" />
          <span>{m.ajanlar}</span>
          {ajanOzeti && <span className="cnt">{ajanOzeti}</span>}
        </button>
        <button type="button" className="nitem">
          <Simge ad="key" />
          <span>{m.hesaplar}</span>
        </button>
      </nav>
      <button type="button" className="proj" onClick={onProjeSec}>
        <span className="pdot" />
        <span className="pcol">
          <b>{proje ? proje.ad : m.projeSecilmedi}</b>
          {proje ? <span className="mono">{proje.yol}</span> : <span>{m.klasorSec}</span>}
        </span>
        <span className="sp" />
        <Simge ad="chev" boyut={14} />
      </button>
      <nav className="slist" aria-label={m.oturumlar}>
        {gruplar.length === 0 ? (
          <div className="x4a-empty">
            <Simge ad="chat" boyut={18} />
            <b>{m.bosBaslik}</b>
            <span>{m.bosAciklama}</span>
          </div>
        ) : (
          gruplar.map((grup) => (
            <OturumGrubu
              key={grup.grup}
              grup={grup}
              seciliKimlik={seciliKimlik}
              onOturumSec={onOturumSec}
            />
          ))
        )}
      </nav>
      {kullanim}
      <div className="me">
        <span className="av me-av" aria-hidden="true">
          {m.kullanici.charAt(0)}
        </span>
        <span className="pcol">
          <b>{m.kullanici}</b>
          {kullaniciOzeti && <span>{kullaniciOzeti}</span>}
        </span>
        <span className="sp" />
        <SimgeDugmesi simge="phone" etiket={telefonBagli ? m.telefonBagli : m.telefon}>
          {telefonBagli && <i className="dot okd" />}
        </SimgeDugmesi>
        <SimgeDugmesi simge="gear" etiket={m.ayarlar} onClick={onAyarlar} />
      </div>
    </aside>
  );
}

interface OturumGrubuProps {
  grup: SatirGrubu;
  seciliKimlik: string | null;
  onOturumSec?: (kimlik: string) => void;
}

function OturumGrubu({ grup, seciliKimlik, onOturumSec }: OturumGrubuProps) {
  const m = useUygulamaMetinleri();
  return (
    <>
      <div className="grp">{m.gruplar[grup.grup]}</div>
      {grup.satirlar.map((satir) => {
        const secili = satir.kimlik === seciliKimlik;
        return (
          <button
            type="button"
            key={satir.kimlik}
            className={secili ? "srow on" : "srow"}
            aria-current={secili ? "true" : undefined}
            onClick={() => onOturumSec?.(satir.kimlik)}
          >
            <span className="stitle">{satir.baslik}</span>
            {satir.rozet === "onay" && <span className="pill warnp">{m.onay}</span>}
            {satir.rozet === "calisiyor" && (
              <span className="pulse" role="img" aria-label={m.calisiyor} />
            )}
            <span className="stack">
              {satir.ajanlar.map((ajan) => (
                <AjanAvatari
                  key={ajan}
                  tur={ajan}
                  boyut={18}
                  halka={secili ? "var(--raised)" : "var(--side)"}
                />
              ))}
            </span>
          </button>
        );
      })}
    </>
  );
}
