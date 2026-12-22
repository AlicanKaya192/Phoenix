import { type ReactNode, useEffect, useId, useRef, useState } from "react";
import { AjanAvatari } from "../ortak/Avatar";
import { useAcilirMenu } from "../ortak/acilirMenu";
import { AJAN_ADLARI, type AjanTuru } from "../ortak/ajanlar";
import { IkincilDugme, SimgeDugmesi } from "../ortak/Dugme";
import { Simge } from "../ortak/Simge";
import { VeriKutusu } from "./DevirSatirlari";
import "./devir.css";
import { useDevirMetinleri } from "./metinler";

/** A session the work can go to. */
export interface Alici {
  kimlik: string;
  baslik: string;
  ajan: AjanTuru;
  model: string | null;
  hal: "calisiyor" | "bosta" | "durmus";
}

export type Hedef =
  { tur: "oturum"; kimlik: string; ajan: AjanTuru } | { tur: "yeni"; ajan: AjanTuru };

interface DevirPenceresiProps {
  proje: string;
  gonderen: AjanTuru;
  /** The sender's last finished reply; `null` when it has none. */
  cevap: string | null;
  alicilar: readonly Alici[];
  /** The agents a new session can be opened with. */
  yeniAjanlar: readonly AjanTuru[];
  /** The last attempt was refused. */
  gonderilemedi: boolean;
  onDevret: (hedef: Hedef, not: string) => void;
  onKapat: () => void;
  /** The note the dialog opens with; the design's sample has one. */
  ilkNot?: string;
}

function ilkHedef(alicilar: readonly Alici[], yeniAjanlar: readonly AjanTuru[]): Hedef | null {
  const [alici] = alicilar;
  if (alici) {
    return { tur: "oturum", kimlik: alici.kimlik, ajan: alici.ajan };
  }
  const [ajan] = yeniAjanlar;
  return ajan ? { tur: "yeni", ajan } : null;
}

/** Picks who gets the work, takes the note and shows exactly what will go. */
export function DevirPenceresi({
  proje,
  gonderen,
  cevap,
  alicilar,
  yeniAjanlar,
  gonderilemedi,
  onDevret,
  onKapat,
  ilkNot = "",
}: DevirPenceresiProps) {
  const m = useDevirMetinleri();
  const baslik = useId();
  const notKimligi = useId();
  const notAlani = useRef<HTMLTextAreaElement>(null);
  const [secim, setSecim] = useState<Hedef | null>(null);
  const [yeniAjan, setYeniAjan] = useState<AjanTuru | undefined>(yeniAjanlar[0]);
  const [not, setNot] = useState(ilkNot);
  useEffect(() => notAlani.current?.focus(), []);

  const hedef = secim ?? ilkHedef(alicilar, yeniAjanlar);
  const notVar = not.trim() !== "";
  const seciliAlici = alicilar.find(
    ({ kimlik }) => hedef?.tur === "oturum" && kimlik === hedef.kimlik,
  );
  const yeniSec = (ajan: AjanTuru) => {
    setYeniAjan(ajan);
    setSecim({ tur: "yeni", ajan });
  };

  return (
    <div className="x4a-dim">
      <div
        className="dev-pencere"
        role="dialog"
        aria-modal="true"
        aria-labelledby={baslik}
        onKeyDown={(olay) => {
          if (olay.key === "Escape") {
            onKapat();
          }
        }}
      >
        <div className="dev-pbas">
          <Simge ad="devret" boyut={16} />
          <h2 id={baslik}>{m.baslik}</h2>
          <span className="sp" />
          <SimgeDugmesi simge="x" etiket={m.kapat} onClick={onKapat} />
        </div>
        <div className="dev-govde">
          <div className="dev-sol">
            <div className="dev-kime">
              <span className="dev-etiket">{m.alici(proje)}</span>
              <div className="dev-alicilar" role="radiogroup" aria-label={m.alici(proje)}>
                {alicilar.length > 0 && (
                  <div className="dev-oturumlar">
                    {alicilar.map((alici) => (
                      <AliciSatiri
                        key={alici.kimlik}
                        alici={alici}
                        secili={alici === seciliAlici}
                        onSec={() =>
                          setSecim({ tur: "oturum", kimlik: alici.kimlik, ajan: alici.ajan })
                        }
                      />
                    ))}
                  </div>
                )}
                {yeniAjan && (
                  <div className={hedef?.tur === "yeni" ? "dev-yeni on" : "dev-yeni"}>
                    <Secenek
                      ad={m.yeniOturum}
                      secili={hedef?.tur === "yeni"}
                      onSec={() => yeniSec(yeniAjan)}
                    >
                      <span className="dev-arti">
                        <Simge ad="plus" boyut={14} kalinlik={2} />
                      </span>
                      <span className="dev-ad">
                        <b>{m.yeniOturum}</b>
                        <span>{m.yeniOturumAciklama}</span>
                      </span>
                    </Secenek>
                    <AjanSecici ajan={yeniAjan} ajanlar={yeniAjanlar} onSec={yeniSec} />
                  </div>
                )}
              </div>
              <span className="dev-yardim">
                {seciliAlici?.hal === "durmus" &&
                  `${m.durmusNotu(AJAN_ADLARI[seciliAlici.ajan].ad)} `}
                {m.calisanNotu}
              </span>
            </div>
            <div className="dev-not">
              <label className="dev-etiket" htmlFor={notKimligi}>
                {m.not}
              </label>
              <textarea
                ref={notAlani}
                id={notKimligi}
                className="inp dev-yazi"
                rows={2}
                value={not}
                onChange={(olay) => setNot(olay.target.value)}
              />
              <span className="dev-yardim">{m.notYardimi}</span>
            </div>
          </div>
          <Onizleme gonderen={gonderen} cevap={cevap} notVar={notVar} />
        </div>
        <div className="dev-alt">
          {gonderilemedi ? (
            <span className="dev-yardim dev-kilit dev-red" role="alert">
              <Simge ad="alert" boyut={13} />
              {m.gonderilemedi}
            </span>
          ) : (
            <span className="dev-yardim dev-kilit">
              <Simge ad="lock" boyut={13} />
              {m.onceKayit}
            </span>
          )}
          <span className="sp" />
          <IkincilDugme onClick={onKapat}>{m.iptal}</IkincilDugme>
          {hedef && (
            <button
              type="button"
              className="btn2 pri"
              disabled={!notVar && cevap === null}
              onClick={() => onDevret(hedef, not)}
            >
              <AjanAvatari tur={hedef.ajan} boyut={16} halka="var(--accent)" />
              {m.ajanaDevret(AJAN_ADLARI[hedef.ajan].ad)}
            </button>
          )}
        </div>
      </div>
    </div>
  );
}

interface SecenekProps {
  ad: string;
  secili: boolean;
  onSec: () => void;
  children: ReactNode;
}

/** The real radio button is read by assistive tools; the design's mark is drawn. */
function Secenek({ ad, secili, onSec, children }: SecenekProps) {
  return (
    <label className={secili ? "dev-secenek on" : "dev-secenek"}>
      <input
        type="radio"
        className="x4a-cb-girdi"
        name="devir-alicisi"
        aria-label={ad}
        checked={secili}
        onChange={onSec}
      />
      <i className="dev-isaret" aria-hidden="true" />
      {children}
    </label>
  );
}

interface AliciSatiriProps {
  alici: Alici;
  secili: boolean;
  onSec: () => void;
}

function AliciSatiri({ alici, secili, onSec }: AliciSatiriProps) {
  const m = useDevirMetinleri();
  const { baslik, ajan, model, hal } = alici;
  const { ad } = AJAN_ADLARI[ajan];
  const durum = { calisiyor: m.calisiyor, bosta: m.bosta, durmus: m.durmus }[hal];
  return (
    <Secenek ad={`${baslik}, ${ad}, ${durum}`} secili={secili} onSec={onSec}>
      <AjanAvatari tur={ajan} boyut={24} halka={secili ? "var(--raised)" : "var(--bg)"} />
      <span className="dev-ad">
        <b>{baslik}</b>
        <span>{model ? `${ad} · ${model}` : ad}</span>
      </span>
      <span className="dev-hal">
        {hal === "calisiyor" ? <span className="pulse" /> : <i />}
        {durum}
      </span>
    </Secenek>
  );
}

interface AjanSeciciProps {
  ajan: AjanTuru;
  ajanlar: readonly AjanTuru[];
  onSec: (ajan: AjanTuru) => void;
}

function AjanSecici({ ajan, ajanlar, onSec }: AjanSeciciProps) {
  const m = useDevirMetinleri();
  const { acik, dugme, menu, degistir, kapat } = useAcilirMenu();
  return (
    <span className="dev-secici">
      <button
        ref={dugme}
        type="button"
        className="select"
        aria-label={`${m.aliciAjan}: ${AJAN_ADLARI[ajan].ad}`}
        aria-expanded={acik}
        onClick={degistir}
      >
        {AJAN_ADLARI[ajan].ad}
        <Simge ad="chev" boyut={14} />
      </button>
      {acik && (
        <div ref={menu} className="dev-ajanlar">
          {ajanlar.map((aday) => (
            <button
              key={aday}
              type="button"
              aria-pressed={aday === ajan}
              onClick={() => {
                onSec(aday);
                kapat();
              }}
            >
              <AjanAvatari tur={aday} boyut={18} halka="var(--surface)" />
              {AJAN_ADLARI[aday].ad}
            </button>
          ))}
        </div>
      )}
    </span>
  );
}

interface OnizlemeProps {
  gonderen: AjanTuru;
  cevap: string | null;
  notVar: boolean;
}

/** The parts in the order the core puts them, and what stays behind. */
function Onizleme({ gonderen, cevap, notVar }: OnizlemeProps) {
  const m = useDevirMetinleri();
  const { ad } = AJAN_ADLARI[gonderen];
  const parcalar: { baslik: string; aciklama?: string; veri?: string }[] = [];
  if (notVar) {
    parcalar.push({ baslik: m.notun, aciklama: m.notunYeri });
  }
  parcalar.push({ baslik: m.gonderenSatiri, aciklama: m.gonderenAciklama(ad) });
  if (cevap !== null) {
    parcalar.push({ baslik: m.sonCevap(ad), veri: cevap });
    if (notVar) {
      parcalar.push({ baslik: m.notunYine });
    }
  }
  return (
    <div className="dev-onizleme">
      <span className="dev-etiket">{m.gidecek}</span>
      <ol className="dev-parcalar">
        {parcalar.map(({ baslik, aciklama, veri }) => (
          <li key={baslik}>
            <b>{baslik}</b>
            {aciklama && <span className="dev-aciklama">{aciklama}</span>}
            {veri !== undefined && <VeriKutusu metin={veri} />}
          </li>
        ))}
      </ol>
      <span className="dev-etiket dev-ayrac">{m.gitmeyenler}</span>
      <ul className="dev-gitmez">
        {[m.gitmeyenMesajlar, m.gitmeyenDosyalar, m.gitmeyenYarim].map((madde) => (
          <li key={madde}>
            <Simge ad="x" boyut={13} kalinlik={2} />
            {madde}
          </li>
        ))}
      </ul>
    </div>
  );
}
