import type { PointerEvent, ReactNode } from "react";
import type { TarihGrubu } from "../durum/oturumlar";
import { useKayitMetinleri } from "../kayit/metinler";
import { useKisayolYazisi } from "../komutlar/kisayollar";
import { AjanAvatari } from "../ortak/Avatar";
import type { AjanTuru } from "../ortak/ajanlar";
import { SimgeDugmesi } from "../ortak/Dugme";
import { Simge } from "../ortak/Simge";
import { useProjesizMetinleri } from "../projesiz/metinler";
import { useVaultMetinleri } from "../vault/metinler";
import { useYanYanaMetinleri } from "../yanYana/metinler";
import { BolmeNo } from "../yanYana/parcalar";
import { useUygulamaMetinleri } from "./metinler";

export interface OturumSatiri {
  kimlik: string;
  baslik: string;
  ajanlar: AjanTuru[];
  /** The design's markers: waiting for approval, or running. */
  rozet: "onay" | "calisiyor" | null;
  /** A branch, drawn under the session it came from. */
  catal?: boolean;
  /** On no disk; gone when Phoenix closes. */
  kayitsiz?: boolean;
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
  /** The session shown, or about to start, has no project. */
  projesiz?: boolean;
  gruplar: SatirGrubu[];
  /** The sessions are not known yet, so nothing is said about them. */
  okunuyor?: boolean;
  seciliKimlik: string | null;
  /** Shown after "Agents", such as "3 etkin"; nothing reports it outside the sample data. */
  ajanOzeti: string | null;
  telefonBagli: boolean;
  /** The usage of each agent's account, above the settings. */
  kullanim?: ReactNode;
  onProjeSec?: () => void;
  onOturumSec?: (kimlik: string) => void;
  onYeniOturum?: () => void;
  onAyarlar?: () => void;
  onAra?: () => void;
  /** Opens the control room, where the agents are. */
  onAjanlar?: () => void;
  /** Opens the settings on the accounts. */
  onHesaplar?: () => void;
  /** Opens the vault; absent while it is off, as it is until the user turns it on. */
  onVault?: () => void;
  /** The number of the pane each open session is in, with more than one pane. */
  bolmeNumaralari?: ReadonlyMap<string, number>;
  /** A press on a session's row, which may become a drag. */
  onOturumBasildi?: (kimlik: string, olay: PointerEvent) => void;
}

/**
 * The sidebar. The phone is drawn as the design has it but does
 * nothing yet.
 */
export function KenarCubugu({
  proje,
  projesiz = false,
  gruplar,
  okunuyor = false,
  seciliKimlik,
  ajanOzeti,
  telefonBagli,
  kullanim,
  onProjeSec,
  onOturumSec,
  onYeniOturum,
  onAyarlar,
  onAra,
  onAjanlar,
  onHesaplar,
  onVault,
  bolmeNumaralari,
  onOturumBasildi,
}: KenarCubuguProps) {
  const m = useUygulamaMetinleri();
  const { vault } = useVaultMetinleri();
  const projesizMetni = useProjesizMetinleri();
  const kisayolYeni = useKisayolYazisi("yeni-oturum");
  const kisayolAra = useKisayolYazisi("ara");
  return (
    <aside className="side" aria-label={m.kenarCubugu}>
      <button type="button" className="newbtn" onClick={onYeniOturum}>
        <Simge ad="plus" kalinlik={2} />
        <span>{m.yeniOturum}</span>
        {kisayolYeni && <span className="kbd">{kisayolYeni}</span>}
      </button>
      <nav className="nav">
        <button type="button" className="nitem" onClick={onAra}>
          <Simge ad="search" />
          <span>{m.ara}</span>
          {kisayolAra && <span className="kbd">{kisayolAra}</span>}
        </button>
        <button type="button" className="nitem" onClick={onAjanlar}>
          <Simge ad="bot" />
          <span>{m.ajanlar}</span>
          {ajanOzeti && <span className="cnt">{ajanOzeti}</span>}
        </button>
        <button type="button" className="nitem" onClick={onHesaplar}>
          <Simge ad="key" />
          <span>{m.hesaplar}</span>
        </button>
        {onVault && (
          <button type="button" className="nitem" onClick={onVault}>
            <Simge ad="note" />
            <span>{vault}</span>
          </button>
        )}
      </nav>
      <button type="button" className="proj" onClick={onProjeSec}>
        <span className="pdot" />
        {projesiz ? (
          <span className="pcol">
            <b>{projesizMetni.projesiz}</b>
            <span>{projesizMetni.geciciKlasor}</span>
          </span>
        ) : (
          <span className="pcol">
            <b>{proje ? proje.ad : m.projeSecilmedi}</b>
            {proje ? <span className="mono">{proje.yol}</span> : <span>{m.klasorSec}</span>}
          </span>
        )}
        <span className="sp" />
        <Simge ad="chev" boyut={14} />
      </button>
      <nav className="slist" aria-label={m.oturumlar}>
        {okunuyor ? null : gruplar.length === 0 ? (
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
              bolmeNumaralari={bolmeNumaralari}
              onOturumBasildi={onOturumBasildi}
            />
          ))
        )}
      </nav>
      {kullanim}
      <div className="me">
        <button type="button" className="nitem" onClick={onAyarlar}>
          <Simge ad="gear" />
          <span>{m.ayarlar}</span>
        </button>
        <SimgeDugmesi simge="phone" boyut={18} etiket={telefonBagli ? m.telefonBagli : m.telefon}>
          {telefonBagli && <i className="dot okd" />}
        </SimgeDugmesi>
      </div>
    </aside>
  );
}

interface OturumGrubuProps
  extends Pick<
    KenarCubuguProps,
    "seciliKimlik" | "onOturumSec" | "bolmeNumaralari" | "onOturumBasildi"
  > {
  grup: SatirGrubu;
}

function OturumGrubu({
  grup,
  seciliKimlik,
  onOturumSec,
  bolmeNumaralari,
  onOturumBasildi,
}: OturumGrubuProps) {
  const m = useUygulamaMetinleri();
  const bolmeMetni = useYanYanaMetinleri();
  const kayit = useKayitMetinleri();
  return (
    <>
      <div className="grp">{m.gruplar[grup.grup]}</div>
      {grup.satirlar.map((satir) => {
        const secili = satir.kimlik === seciliKimlik;
        const bolme = bolmeNumaralari?.get(satir.kimlik);
        return (
          <button
            type="button"
            key={satir.kimlik}
            className={["srow", secili && "on", satir.catal && "catal"].filter(Boolean).join(" ")}
            aria-current={secili ? "true" : undefined}
            onClick={() => onOturumSec?.(satir.kimlik)}
            onPointerDown={(olay) => onOturumBasildi?.(satir.kimlik, olay)}
          >
            {satir.catal && <Simge ad="catal" boyut={13} />}
            {satir.kayitsiz && (
              <span className="srow-kayitsiz" role="img" aria-label={kayit.kayitsiz}>
                <Simge ad="kayitsiz" boyut={13} />
              </span>
            )}
            {bolme !== undefined && (
              <BolmeNo no={bolme} odakta={secili} mini etiket={bolmeMetni.bolmeNo(bolme)} />
            )}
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
