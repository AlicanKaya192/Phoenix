import { type CSSProperties, type PointerEvent, type ReactNode, useState } from "react";
import { useAltSohbetMetinleri } from "../altSohbet/metinler";
import { kapaliAltlar, kapaliAltlariKaydet } from "../durum/kapaliAltlar";
import type { TarihGrubu } from "../durum/oturumlar";
import { useKisayolYazisi } from "../komutlar/kisayollar";
import { AjanAvatari } from "../ortak/Avatar";
import type { AjanTuru } from "../ortak/ajanlar";
import { SimgeDugmesi } from "../ortak/Dugme";
import { Simge } from "../ortak/Simge";
import { useProjesizMetinleri } from "../projesiz/metinler";
import { SimgeSecici } from "../sohbetSimgesi/SimgeSecici";
import { SohbetSimgesi } from "../sohbetSimgesi/SohbetSimgesi";
import { simgeOku } from "../sohbetSimgesi/simgeler";
import { useVaultMetinleri } from "../vault/metinler";
import { useYanYanaMetinleri } from "../yanYana/metinler";
import { BolmeNo } from "../yanYana/parcalar";
import { useUygulamaMetinleri } from "./metinler";
import { SesliIsareti } from "./SesliIsareti";
import { AdKutusu, type SohbetIsleri, SohbetMenusu, useSohbetMenusu } from "./SohbetMenusu";

/** Rows deeper than this are indented no further. */
const EN_DERIN = 3;

export interface OturumSatiri {
  kimlik: string;
  baslik: string;
  ajanlar: AjanTuru[];
  /** The design's markers: waiting for approval, or running. */
  rozet: "onay" | "calisiyor" | null;
  /** A branch, drawn under the session it came from. */
  catal?: boolean;
  /** How many sessions it stands under; the rows above it say which. */
  derinlik?: number;
  /** A chat can be opened under it. */
  altiAcilir?: boolean;
  /** The user wants to come back to it. */
  okunmamis?: boolean;
  /** The user began it with their voice. */
  sesli?: boolean;
  /** What the user has stand before its name. */
  simge?: string | null;
}

export interface SatirGrubu {
  grup: TarihGrubu | "sabit" | "kendi";
  /** The name of a group of the user's own. */
  ad?: string;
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
  /** Opens a new chat under the session. */
  onAltSohbet?: (kimlik: string) => void;
  /** What a click with the right button offers for the session. */
  sohbetIsleri?: (kimlik: string) => SohbetIsleri;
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
  onAltSohbet,
  sohbetIsleri,
  onOturumBasildi,
}: KenarCubuguProps) {
  const m = useUygulamaMetinleri();
  const sagTik = useSohbetMenusu(sohbetIsleri);
  const [kapali, setKapali] = useState(kapaliAltlar);
  const katla = (kimlik: string) => {
    const sonraki = new Set(kapali);
    if (!sonraki.delete(kimlik)) {
      sonraki.add(kimlik);
    }
    setKapali(sonraki);
    kapaliAltlariKaydet(sonraki);
  };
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
              key={`${grup.grup}-${grup.ad ?? ""}`}
              grup={grup}
              seciliKimlik={seciliKimlik}
              onOturumSec={onOturumSec}
              bolmeNumaralari={bolmeNumaralari}
              onAltSohbet={onAltSohbet}
              kapali={kapali}
              onKatla={katla}
              onOturumBasildi={onOturumBasildi}
              sagTik={sagTik}
            />
          ))
        )}
      </nav>
      {sagTik.menu && <SohbetMenusu key={sagTik.menu.kimlik} {...sagTik.menu} />}
      {sagTik.simge && <SimgeSecici key={sagTik.simge.kimlik} {...sagTik.simge} />}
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

interface SatirIsleri
  extends Pick<
    KenarCubuguProps,
    "seciliKimlik" | "onOturumSec" | "bolmeNumaralari" | "onAltSohbet" | "onOturumBasildi"
  > {
  /** The sessions whose sub-chats are folded away. */
  kapali: ReadonlySet<string>;
  onKatla: (kimlik: string) => void;
  sagTik: ReturnType<typeof useSohbetMenusu>;
}

function OturumGrubu({ grup, ...isler }: SatirIsleri & { grup: SatirGrubu }) {
  const m = useUygulamaMetinleri();
  return (
    <>
      <div className="grp">{grup.grup === "kendi" ? grup.ad : m.gruplar[grup.grup]}</div>
      <Satirlar satirlar={grup.satirlar} {...isler} />
    </>
  );
}

/** The buttons beside a title are told apart by it. */
function baslikKimligi({ kimlik }: OturumSatiri): string {
  return `oturum-${kimlik}`;
}

/** Each row with the ones that stand under it, which come right after it. */
function aileler(
  satirlar: readonly OturumSatiri[],
): { satir: OturumSatiri; alti: OturumSatiri[] }[] {
  const ilk = Math.min(...satirlar.map(({ derinlik = 0 }) => derinlik));
  const sonuc: { satir: OturumSatiri; alti: OturumSatiri[] }[] = [];
  for (const satir of satirlar) {
    const son = sonuc.at(-1);
    if (son && (satir.derinlik ?? 0) > ilk) {
      son.alti.push(satir);
    } else {
      sonuc.push({ satir, alti: [] });
    }
  }
  return sonuc;
}

function Satirlar({ satirlar, ...isler }: SatirIsleri & { satirlar: readonly OturumSatiri[] }) {
  const m = useAltSohbetMetinleri();
  return aileler(satirlar).map(({ satir, alti }) => {
    if (alti.length === 0) {
      return <Satir key={satir.kimlik} satir={satir} {...isler} />;
    }
    const acik = !isler.kapali.has(satir.kimlik);
    const etiket = acik ? m.gizle : m.goster;
    return (
      <div key={satir.kimlik} className="saile">
        <Satir
          satir={satir}
          {...isler}
          katlama={
            <button
              type="button"
              className="srow-katla"
              aria-expanded={acik}
              aria-label={etiket}
              aria-describedby={baslikKimligi(satir)}
              title={etiket}
              onClick={() => isler.onKatla(satir.kimlik)}
            >
              <Simge ad="chev" boyut={12} />
            </button>
          }
        />
        <div className="salt" inert={!acik}>
          <div>
            <Satirlar satirlar={alti} {...isler} />
          </div>
        </div>
      </div>
    );
  });
}

interface SatirProps extends SatirIsleri {
  satir: OturumSatiri;
  /** The button that folds what stands under the row. */
  katlama?: ReactNode;
}

function Satir({
  satir,
  katlama,
  seciliKimlik,
  onOturumSec,
  bolmeNumaralari,
  onAltSohbet,
  onOturumBasildi,
  sagTik,
}: SatirProps) {
  const m = useUygulamaMetinleri();
  const altMetni = useAltSohbetMetinleri();
  const bolmeMetni = useYanYanaMetinleri();
  const secili = satir.kimlik === seciliKimlik;
  const bolme = bolmeNumaralari?.get(satir.kimlik);
  const altiAcilir = satir.altiAcilir && onAltSohbet;
  const simge = simgeOku(satir.simge);
  if (sagTik.adlandirilan?.kimlik === satir.kimlik) {
    const { ne } = sagTik.adlandirilan;
    return <AdKutusu baslik={satir.baslik} ne={ne} onBitti={sagTik.adlandir} />;
  }
  return (
    <div
      className={altiAcilir ? "srow-yeri acilir" : "srow-yeri"}
      style={{ "--derinlik": Math.min(satir.derinlik ?? 0, EN_DERIN) } as CSSProperties}
    >
      <button
        type="button"
        className={[
          "srow",
          secili && "on",
          satir.catal && "catal",
          satir.okunmamis && "okunmamis",
          sagTik.menu?.kimlik === satir.kimlik && "menulu",
        ]
          .filter(Boolean)
          .join(" ")}
        onContextMenu={(olay) => sagTik.ac(satir, olay)}
        aria-current={secili ? "true" : undefined}
        onClick={() => onOturumSec?.(satir.kimlik)}
        onPointerDown={(olay) => onOturumBasildi?.(satir.kimlik, olay)}
      >
        {simge && <SohbetSimgesi simge={simge} />}
        {satir.sesli && <SesliIsareti />}
        {satir.catal && <Simge ad="catal" boyut={13} />}
        {bolme !== undefined && (
          <BolmeNo no={bolme} odakta={secili} mini etiket={bolmeMetni.bolmeNo(bolme)} />
        )}
        <span className="stitle" id={baslikKimligi(satir)}>
          {satir.baslik}
        </span>
        {satir.okunmamis && (
          <span className="okunmamis-nokta" role="img" aria-label={m.okunmamis} />
        )}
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
      {katlama}
      {altiAcilir && (
        <button
          type="button"
          className="srow-ekle"
          aria-label={altMetni.ac}
          aria-describedby={baslikKimligi(satir)}
          title={altMetni.ac}
          onClick={() => onAltSohbet(satir.kimlik)}
        >
          <Simge ad="plus" boyut={14} />
        </button>
      )}
    </div>
  );
}
