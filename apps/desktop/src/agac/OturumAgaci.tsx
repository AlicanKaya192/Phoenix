import type { ReactNode } from "react";
import { usePanelGenisligi } from "../belge/PanelKenari";
import { useZamanYazisi } from "../devir/baglam";
import { AjanLogosu } from "../ortak/AjanLogosu";
import { Avatar } from "../ortak/Avatar";
import { AJAN_ADLARI } from "../ortak/ajanlar";
import { SimgeDugmesi } from "../ortak/Dugme";
import { modelAdi } from "../ortak/modelAdi";
import { Simge } from "../ortak/Simge";
import { kisaSayiOndalikli } from "../ortak/sayi";
import type { Branch } from "../protokol/uretilen/Branch";
import type { LineageEntry } from "../protokol/uretilen/LineageEntry";
import type { SessionTree } from "../protokol/uretilen/SessionTree";
import type { Starter } from "../protokol/uretilen/Starter";
import { useAgacMetinleri } from "./metinler";
import type { AgacMetinleri } from "./metinler/tr";
import "../sohbet/sohbet.css";
import "./agac.css";

/** How far each step of the family tree stands in; more would cut who started whom short. */
const ADIM_PX = 14;
const ILK_ADIM_PX = 6;
/** Deeper steps stand where the last of these does: the names need the room. */
const EN_DERIN = 5;

interface OturumAgaciProps {
  /** `null` while it is read. */
  agac: SessionTree | null;
  okunamadi?: boolean;
  secili: string;
  /** The branch a summary is being written of. */
  ozetlenen?: string | null;
  /** The branch whose summary could not be written. */
  ozetiOlmayan?: string | null;
  onAc: (oturum: string) => void;
  onOzetCikar: (oturum: string) => void;
  onKapat: () => void;
  /** The choice of the model that writes the summaries. */
  ozetleyen?: ReactNode;
  simdi: Date;
}

/** The branches of a session and who started whom, beside the chat (v5d.py `tree`). */
export function OturumAgaci({
  agac,
  okunamadi = false,
  secili,
  ozetlenen = null,
  ozetiOlmayan = null,
  onAc,
  onOzetCikar,
  onKapat,
  ozetleyen,
  simdi,
}: OturumAgaciProps) {
  const m = useAgacMetinleri();
  const { stil, kenar } = usePanelGenisligi("agac");
  const catallar = agac?.branches.filter((dal) => dal.depth > 0).length ?? 0;
  return (
    <aside className="yan-panel aga-panel" aria-label={m.agac} style={stil}>
      {kenar}
      <div className="aga-bas">
        <b>{m.agac}</b>
        <span className="sp" />
        {catallar > 0 && <span className="faint">{m.catalSayisi(catallar)}</span>}
        <SimgeDugmesi simge="x" boyut={15} etiket={m.kapat} onClick={onKapat} />
      </div>
      <div className="aga-govde">
        {agac === null ? (
          <p className="aga-bos" role={okunamadi ? "alert" : undefined}>
            {okunamadi ? m.okunamadi : m.okunuyor}
          </p>
        ) : (
          <>
            <h3>{m.dallar}</h3>
            {agac.branches.map((dal) => (
              <Dal
                key={dal.session_id}
                dal={dal}
                secili={dal.session_id === secili}
                ozetleniyor={dal.session_id === ozetlenen}
                // One summary is written at a time.
                bekle={ozetlenen !== null}
                olmadi={dal.session_id === ozetiOlmayan}
                onAc={() => onAc(dal.session_id)}
                onOzetCikar={() => onOzetCikar(dal.session_id)}
                simdi={simdi}
              />
            ))}
            <h3>{m.soyagaci}</h3>
            <Soyagaci girdiler={agac.lineage} simdi={simdi} />
          </>
        )}
      </div>
      <div className="aga-alt">
        {ozetleyen && catallar > 0 && (
          <div className="aga-ozetleyen">
            <span>{m.ozetleyen}</span>
            {ozetleyen}
          </div>
        )}
        <span className="help">{m.kayitDegismez}</span>
        <span className="help">{m.dosyalarOrtak}</span>
        <span className="help">{m.desteklenmeyen}</span>
      </div>
    </aside>
  );
}

interface DalProps {
  dal: Branch;
  secili: boolean;
  ozetleniyor: boolean;
  bekle: boolean;
  olmadi: boolean;
  onAc: () => void;
  onOzetCikar: () => void;
  simdi: Date;
}

function Dal({ dal, secili, ozetleniyor, bekle, olmadi, onAc, onOzetCikar, simdi }: DalProps) {
  const m = useAgacMetinleri();
  const zaman = useZamanYazisi(simdi);
  const alt =
    dal.from_at_ms === null
      ? m.asil(dal.messages)
      : m.ayrildi(zaman(new Date(dal.from_at_ms)), dal.messages);
  return (
    <div className={dal.depth > 0 ? "aga-dal-yeri icerde" : "aga-dal-yeri"}>
      <button
        type="button"
        className={secili ? "aga-dal on" : "aga-dal"}
        aria-current={secili ? "true" : undefined}
        onClick={onAc}
      >
        <Simge ad={dal.depth > 0 ? "catal" : "chat"} boyut={14} />
        <span className="pcol">
          <b>{dal.depth > 0 ? m.catal(dal.title) : dal.title}</b>
          <span>{alt}</span>
          {dal.removed && <span>{m.listedeDegil}</span>}
        </span>
      </button>
      {(dal.summary !== null || dal.summary_tokens !== null) && (
        <div className="aga-ozet">
          {dal.summary ? (
            <>
              <span className="aga-ozet-metni">{dal.summary.text}</span>
              <span className="faint">
                {m.ozetKunyesi(modelAdi(dal.summary.model), kisaSayiOndalikli(dal.summary.tokens))}
              </span>
              {dal.summary.outdated && <span className="faint">{m.ozetEskidi}</span>}
            </>
          ) : (
            <span className="faint">{m.ozetYok}</span>
          )}
          {olmadi && (
            <span className="aga-olmadi" role="alert">
              {m.ozetOlmadi}
            </span>
          )}
          {dal.summary_tokens !== null && (dal.summary === null || dal.summary.outdated) && (
            <div className="aga-ozet-cikar">
              <span className="faint">{m.yaklasik(kisaSayiOndalikli(dal.summary_tokens))}</span>
              <button type="button" className="btn2" disabled={bekle} onClick={onOzetCikar}>
                {ozetleniyor ? m.ozetCikiyor : dal.summary ? m.yenidenOzet : m.ozetCikar}
              </button>
            </div>
          )}
        </div>
      )}
    </div>
  );
}

/** Nothing is said of a session whose record does not say who started it. */
function baslatan(m: AgacMetinleri, kim: Starter): string {
  switch (kim.kind) {
    case "user":
      return m.senin;
    case "handoff":
      return m.devirle(AJAN_ADLARI[kim.from_agent].ad);
    case "move":
      return m.tasimayla(AJAN_ADLARI[kim.from_agent].ad);
    case "fork":
      return m.catalIle(AJAN_ADLARI[kim.from_agent].ad);
  }
}

function Soyagaci({ girdiler, simdi }: { girdiler: readonly LineageEntry[]; simdi: Date }) {
  const m = useAgacMetinleri();
  const zaman = useZamanYazisi(simdi);
  const [ilk] = girdiler;
  const kullanicidan = ilk?.started_by.kind === "user";
  const girinti = (derinlik: number) => ({
    paddingLeft: ILK_ADIM_PX + Math.min(derinlik, EN_DERIN) * ADIM_PX,
  });
  return (
    <ol className="aga-soy">
      {ilk && kullanicidan && (
        <li className="aga-kisi aga-sen" style={girinti(0)}>
          <Avatar harf={m.sen.charAt(0)} renk="var(--raised)" boyut={18} halka="var(--side)" />
          <b className="aga-ad">{m.sen}</b>
          <span className="aga-nasil">{m.oturumuActi}</span>
          <span className="mono faint">{zaman(new Date(ilk.at_ms))}</span>
        </li>
      )}
      {girdiler.map((girdi) => {
        const derinlik = girdi.depth + (kullanicidan ? 1 : 0);
        const { ad } = AJAN_ADLARI[girdi.agent];
        return (
          <li key={girdi.session_id} className="aga-kisi" style={girinti(derinlik)}>
            {derinlik > 0 && <Simge ad="chevr" boyut={12} renk="var(--faint)" />}
            <AjanLogosu tur={girdi.agent} boyut={18} halka="var(--side)" />
            <b className="aga-ad">{girdi.name === null ? ad : `${ad} · ${girdi.name}`}</b>
            <span className="aga-nasil">{baslatan(m, girdi.started_by)}</span>
            <span className="mono faint">{zaman(new Date(girdi.at_ms))}</span>
          </li>
        );
      })}
    </ol>
  );
}
