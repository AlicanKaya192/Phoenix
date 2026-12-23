import { type ReactNode, useContext, useEffect, useRef } from "react";
import { Secim } from "../ayarlar/parcalar";
import { DilBaglami } from "../dil/dil";
import { AJAN_ADLARI } from "../ortak/ajanlar";
import { IkincilDugme, SimgeDugmesi } from "../ortak/Dugme";
import { Simge } from "../ortak/Simge";
import { useSurukleme } from "../pencere/usePencere";
import type { VaultNote } from "../protokol/uretilen/VaultNote";
import type { VaultStructure } from "../protokol/uretilen/VaultStructure";
import { klasoru, notAdi } from "./agac";
import { useVaultMetinleri } from "./metinler";
import { NotMetni } from "./NotYazisi";
import { baslikVeKalan, govde } from "./notMetni";

export interface NotDuzenleme {
  metin: string;
  /** A note just made: the user goes on after its title. */
  yeni?: boolean;
  degisti: boolean;
  kaydediliyor: boolean;
}

export interface NotEkraniProps {
  /** The screen's tabs, at the start of the header. */
  bas: ReactNode;
  not: VaultNote;
  /** What became of the last action, or a question; above the note. */
  bildirim?: ReactNode;
  duzenleme: NotDuzenleme | null;
  yapi: VaultStructure | null;
  onYapi?: (yapi: VaultStructure) => void;
  onSec: (yol: string) => void;
  onDuzenle?: () => void;
  onMetin?: (metin: string) => void;
  onKaydet?: () => void;
  onVazgec?: () => void;
  onCopeTasi?: () => void;
  /** The design's transfer controls, in place of the ones that work. */
  tasarim?: { dugmeler: ReactNode; kart: ReactNode };
}

/** One note: its text or its editor, what links to it and who may shape the vault. */
export function NotEkrani({
  bas,
  not,
  bildirim,
  duzenleme,
  yapi,
  onYapi,
  onSec,
  onDuzenle,
  onMetin,
  onKaydet,
  onVazgec,
  onCopeTasi,
  tasarim,
}: NotEkraniProps) {
  const m = useVaultMetinleri();
  const surukleme = useSurukleme();
  const klasor = klasoru(not.path);
  return (
    <>
      <header className="top vlt-top" {...surukleme}>
        {bas}
        <div className="ttl-yazi">
          <Simge ad="note" boyut={15} />
          <span title={not.path}>{notAdi(not.path)}</span>
        </div>
        {klasor && (
          <span className="meta">
            <span>{klasor.replaceAll("/", " / ")}</span>
          </span>
        )}
        <span className="sp" />
        {tasarim ? (
          tasarim.dugmeler
        ) : duzenleme ? (
          <>
            <IkincilDugme onClick={onVazgec}>{m.vazgec}</IkincilDugme>
            <IkincilDugme
              cesit="birincil"
              devreDisi={!duzenleme.degisti || duzenleme.kaydediliyor}
              onClick={onKaydet}
            >
              {m.kaydet}
            </IkincilDugme>
          </>
        ) : (
          <>
            <IkincilDugme simge="edit" devreDisi={not.secret_line !== null} onClick={onDuzenle}>
              {m.duzenle}
            </IkincilDugme>
            <SimgeDugmesi simge="cop" etiket={m.copeTasi} onClick={onCopeTasi} />
          </>
        )}
      </header>
      {bildirim}
      {not.secret_line !== null && <Bildirim cesit="uyari">{m.sirGizli(not.secret_line)}</Bildirim>}
      <div className="vlt-govde">
        {duzenleme ? (
          <Duzenleyici {...duzenleme} onMetin={onMetin} />
        ) : (
          <NotGovdesi not={not} onSec={onSec} />
        )}
        <aside className="vlt-yan">
          {tasarim?.kart}
          <section className="vlt-kart" aria-label={m.baglananlar}>
            <h2>{m.baglananlar}</h2>
            {not.linked_from.length === 0 && <p className="help">{m.baglananYok}</p>}
            {not.linked_from.map((yol) => (
              <button
                key={yol}
                type="button"
                className="vlt-baglanan"
                title={yol}
                onClick={() => onSec(yol)}
              >
                <Simge ad="bag" boyut={14} />
                <span className="vlt-ad">{notAdi(yol)}</span>
              </button>
            ))}
          </section>
          {yapi && (
            <section className="vlt-kart" aria-label={m.yapi}>
              <h2>{m.yapi}</h2>
              <div className="vlt-yapi">
                <span>{m.yapiyiKimKuruyor}</span>
                <Secim
                  etiket={m.yapiyiKimKuruyor}
                  secenekler={[
                    { deger: "user", ad: m.ben },
                    { deger: "agents_propose", ad: m.ajanlar },
                  ]}
                  secili={yapi}
                  onSec={onYapi}
                />
              </div>
              <p className="help">{m.yapiAciklama}</p>
            </section>
          )}
        </aside>
      </div>
    </>
  );
}

function NotGovdesi({ not, onSec }: { not: VaultNote; onSec: (yol: string) => void }) {
  const m = useVaultMetinleri();
  const dil = useContext(DilBaglami);
  const { baslik, kalan } = baslikVeKalan(govde(not.text));
  const tarih = new Intl.DateTimeFormat(dil, { dateStyle: "long" }).format(not.modified_at_ms);
  return (
    // Keyed by the note, so that a new one is read from its start.
    <article key={not.path} className="vlt-not">
      {baslik ? (
        <NotMetni metin={baslik} baglar={not.links} onSec={onSec} />
      ) : (
        <h1>{notAdi(not.path)}</h1>
      )}
      <div className="vlt-etiketler">
        {not.tags.map((etiket) => (
          <span key={etiket} className="pill">
            {etiket}
          </span>
        ))}
        {not.author && (
          <span className="pill warnp" title={not.author.session_id}>
            {m.ajanYazdi(ajanAdi(not.author.agent))}
          </span>
        )}
        <span className="faint">{tarih}</span>
      </div>
      <NotMetni metin={kalan} baglar={not.links} onSec={onSec} />
    </article>
  );
}

/** The agent's name as the rest of the window writes it; the note may hold any word. */
function ajanAdi(ajan: string): string {
  return ajan === "claude" || ajan === "codex" || ajan === "gemini" ? AJAN_ADLARI[ajan].ad : ajan;
}

function Duzenleyici({
  metin,
  yeni = false,
  onMetin,
}: Pick<NotDuzenleme, "metin" | "yeni"> & Pick<NotEkraniProps, "onMetin">) {
  const m = useVaultMetinleri();
  const alan = useRef<HTMLTextAreaElement>(null);
  useEffect(() => {
    const oge = alan.current;
    oge?.focus();
    if (yeni) {
      oge?.setSelectionRange(oge.value.length, oge.value.length);
    }
  }, [yeni]);
  return (
    <textarea
      ref={alan}
      className="vlt-duzenleyici"
      aria-label={m.notMetni}
      value={metin}
      onChange={(olay) => onMetin?.(olay.target.value)}
    />
  );
}

interface BildirimProps {
  cesit: "bilgi" | "uyari";
  /** What the user can do about it. */
  eylemler?: ReactNode;
  onKapat?: () => void;
  children: ReactNode;
}

/** One line above the note: what happened, and the way back from it. */
export function Bildirim({ cesit, eylemler, onKapat, children }: BildirimProps) {
  const m = useVaultMetinleri();
  return (
    <div
      className={cesit === "uyari" ? "vlt-bildirim uyari" : "vlt-bildirim"}
      role={cesit === "uyari" ? "alert" : "status"}
    >
      <Simge ad={cesit === "uyari" ? "alert" : "info"} boyut={15} />
      <p>{children}</p>
      {eylemler}
      {onKapat && <SimgeDugmesi simge="x" boyut={14} etiket={m.kapat} onClick={onKapat} />}
    </div>
  );
}
