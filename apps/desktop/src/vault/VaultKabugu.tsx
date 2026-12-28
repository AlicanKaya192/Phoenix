import { type FormEvent, type ReactNode, type RefObject, useEffect, useRef, useState } from "react";
import { Parcalar } from "../arama/AramaPenceresi";
import { useAramaMetinleri } from "../arama/metinler";
import { IkincilDugme, SimgeDugmesi } from "../ortak/Dugme";
import { Simge } from "../ortak/Simge";
import { Pencere } from "../pencere/Pencere";
import type { VaultHit } from "../protokol/uretilen/VaultHit";
import { klasoru, notAdi } from "./agac";
import { useVaultMetinleri } from "./metinler";
import { NotAgaci } from "./NotAgaci";
import { type SilinenSatir, useNotMenusu } from "./notMenusu";
import "../uygulama/cerceve.css";
import "../sohbet/sohbet.css";
import "../arama/arama.css";
import "./vault.css";

export type VaultSekmesi = "notlar" | "harita";

export interface VaultAramasi {
  sorgu: string;
  /** `null` while nothing is looked for or no answer has come yet. */
  sonuclar: readonly VaultHit[] | null;
}

export interface VaultKenariProps {
  notlar: readonly string[];
  klasorler: readonly string[];
  disarida: number;
  secili: string | null;
  arama: VaultAramasi;
  onArama: (sorgu: string) => void;
  aramaRef?: RefObject<HTMLInputElement | null>;
  /** The form for a new note, with the name it starts from; `null` while it is closed. */
  yeniNot: { ad: string; sorun: string | null } | null;
  onYeniNotFormu: (acik: boolean) => void;
  onOlustur: (ad: string) => void;
  onSec: (yol: string) => void;
  onSil?: (satir: SilinenSatir) => void;
  /** Opens the trash, or goes back from it. */
  onCopKutusu?: () => void;
  onSohbeteDon?: () => void;
  /** The design's line about the last sync, which this version does not have. */
  esitleme?: ReactNode;
}

interface VaultKabuguProps {
  /** Absent while there are no notes to list: the vault is off, or its folder is gone. */
  kenar?: ReactNode;
  sekme: VaultSekmesi;
  onSohbeteDon?: () => void;
  children: ReactNode;
}

/** The vault's screen under the title bar: the notes on the left, one of them or the map beside. */
export function VaultKabugu({ kenar, sekme, onSohbeteDon, children }: VaultKabuguProps) {
  const m = useVaultMetinleri();
  return (
    <Pencere yerlesim="sohbet">
      <div className={`cerceve vlt vlt-${sekme}`}>
        {kenar ?? (
          <aside className="side" aria-label={m.vault}>
            <KenarBasligi />
            <span className="sp" />
            <KenarAyagi onSohbeteDon={onSohbeteDon} />
          </aside>
        )}
        <main className="main">{children}</main>
      </div>
    </Pencere>
  );
}

function KenarBasligi({ children }: { children?: ReactNode }) {
  const m = useVaultMetinleri();
  return (
    <div className="vlt-baslik">
      <span className="word">{m.vault}</span>
      <span className="sp" />
      {children}
    </div>
  );
}

function KenarAyagi({
  onSohbeteDon,
  children,
}: Pick<VaultKabuguProps, "onSohbeteDon"> & { children?: ReactNode }) {
  const m = useVaultMetinleri();
  return (
    <div className="me vlt-ayak">
      {children}
      {onSohbeteDon && (
        <button type="button" className="nitem" onClick={onSohbeteDon}>
          <Simge ad="chat" boyut={15} />
          <span>{m.sohbeteDon}</span>
        </button>
      )}
    </div>
  );
}

export function VaultKenari({
  notlar,
  klasorler,
  disarida,
  secili,
  arama,
  onArama,
  aramaRef,
  yeniNot,
  onYeniNotFormu,
  onOlustur,
  onSec,
  onSil,
  onCopKutusu,
  onSohbeteDon,
  esitleme,
}: VaultKenariProps) {
  const m = useVaultMetinleri();
  return (
    <aside className="side" aria-label={m.vault}>
      <KenarBasligi>
        {onCopKutusu && <SimgeDugmesi simge="cop" etiket={m.copKutusu} onClick={onCopKutusu} />}
        <SimgeDugmesi
          simge="plus"
          kalinlik={2}
          etiket={m.yeniNot}
          onClick={() => onYeniNotFormu(yeniNot === null)}
        />
      </KenarBasligi>
      <label className="vlt-ara">
        <Simge ad="search" boyut={15} />
        <input
          ref={aramaRef}
          type="text"
          autoComplete="off"
          spellCheck={false}
          placeholder={m.notlardaAra}
          aria-label={m.notlardaAra}
          value={arama.sorgu}
          onChange={(olay) => onArama(olay.target.value)}
          onKeyDown={(olay) => {
            const ilk = arama.sonuclar?.[0];
            if (olay.key === "Escape" && arama.sorgu !== "") {
              olay.preventDefault();
              onArama("");
            } else if (olay.key === "Enter" && ilk && !olay.nativeEvent.isComposing) {
              onSec(ilk.path);
            }
          }}
        />
        <span className="kbd">{m.kisayolAra}</span>
      </label>
      {yeniNot && (
        <YeniNotFormu
          key={yeniNot.ad}
          {...yeniNot}
          onOlustur={onOlustur}
          onVazgec={() => onYeniNotFormu(false)}
        />
      )}
      <nav className="slist vlt-liste" aria-label={m.notlar}>
        {arama.sorgu.trim() !== "" ? (
          <Sonuclar arama={arama} secili={secili} onSec={onSec} onSil={onSil} />
        ) : notlar.length === 0 && klasorler.length === 0 ? (
          <p className="vlt-yok">{m.henuzNotYok}</p>
        ) : (
          <NotAgaci
            notlar={notlar}
            klasorler={klasorler}
            secili={secili}
            onSec={onSec}
            onSil={onSil}
          />
        )}
      </nav>
      {disarida > 0 && (
        <p className="vlt-disarida" title={m.disaridaKalanNeden}>
          <Simge ad="info" boyut={13} />
          <span>
            {m.disaridaKalan(disarida)}
            <span className="vlt-okur"> {m.disaridaKalanNeden}</span>
          </span>
        </p>
      )}
      <KenarAyagi onSohbeteDon={onSohbeteDon}>
        <span className="pill">{m.notSayisi(notlar.length)}</span>
        {esitleme && (
          <>
            <span className="sp" />
            {esitleme}
          </>
        )}
      </KenarAyagi>
    </aside>
  );
}

function Sonuclar({
  arama: { sorgu, sonuclar },
  secili,
  onSec,
  onSil,
}: Pick<VaultKenariProps, "arama" | "secili" | "onSec" | "onSil">) {
  const m = useVaultMetinleri();
  const { menu, menuAc } = useNotMenusu(onSec, onSil);
  const { maskelendi } = useAramaMetinleri();
  return (
    <>
      <p className="vlt-yok" role="status">
        {sonuclar && (sonuclar.length ? m.sonuclar(sonuclar.length) : m.sonucYok(sorgu.trim()))}
      </p>
      {sonuclar?.map(({ path, snippet }) => (
        <button
          key={path}
          type="button"
          className={path === secili ? "vlt-sonuc on" : "vlt-sonuc"}
          onClick={() => onSec(path)}
          onContextMenu={(olay) => menuAc({ yol: path, klasorMu: false }, olay)}
        >
          <b>{notAdi(path)}</b>
          {klasoru(path) && <span className="vlt-yer">{klasoru(path)}</span>}
          <span className="vlt-parca">
            <Parcalar parcalar={snippet} maskelendi={maskelendi} />
          </span>
        </button>
      ))}
      {menu}
    </>
  );
}

interface YeniNotFormuProps {
  ad: string;
  sorun: string | null;
  onOlustur: (ad: string) => void;
  onVazgec: () => void;
}

function YeniNotFormu({ ad: ilkAd, sorun, onOlustur, onVazgec }: YeniNotFormuProps) {
  const m = useVaultMetinleri();
  const [ad, setAd] = useState(ilkAd);
  const alan = useRef<HTMLInputElement>(null);
  useEffect(() => {
    alan.current?.focus();
    alan.current?.setSelectionRange(ilkAd.length, ilkAd.length);
  }, [ilkAd]);
  // What is typed after the last folder names the note.
  const adVar = notAdi(ad.trim()) !== "";
  const gonder = (olay: FormEvent) => {
    olay.preventDefault();
    if (adVar) {
      onOlustur(ad.trim());
    }
  };
  return (
    <form
      className="vlt-yeni"
      aria-label={m.yeniNot}
      onSubmit={gonder}
      onKeyDown={(olay) => {
        if (olay.key === "Escape") {
          olay.preventDefault();
          onVazgec();
        }
      }}
    >
      <input
        ref={alan}
        className="inp"
        type="text"
        autoComplete="off"
        spellCheck={false}
        aria-label={m.yeniNotAdi}
        placeholder={m.yeniNotAdi}
        aria-invalid={sorun !== null}
        value={ad}
        onChange={(olay) => setAd(olay.target.value)}
      />
      {sorun ? (
        <p className="vlt-sorun" role="alert">
          {sorun}
        </p>
      ) : (
        <p className="help">{m.yeniNotIpucu}</p>
      )}
      <div className="vlt-yeni-dugmeler">
        <button type="submit" className="btn2 pri" disabled={!adVar}>
          {m.olustur}
        </button>
        <IkincilDugme onClick={onVazgec}>{m.vazgec}</IkincilDugme>
      </div>
    </form>
  );
}

interface VaultSekmeleriProps {
  secili: VaultSekmesi;
  onSec?: (sekme: VaultSekmesi) => void;
  /** Where the sidebar has no room, this is the way back to the chat. */
  onSohbeteDon?: () => void;
}

/** Notes or map, at the start of the screen's header. */
export function VaultSekmeleri({ secili, onSec, onSohbeteDon }: VaultSekmeleriProps) {
  const m = useVaultMetinleri();
  return (
    <>
      {onSohbeteDon && (
        <span className="vlt-dar-geri">
          <SimgeDugmesi simge="chat" etiket={m.sohbeteDon} onClick={onSohbeteDon} />
        </span>
      )}
      <fieldset className="seg" aria-label={m.gorunumler}>
        {(["notlar", "harita"] as const).map((sekme) => (
          <button
            key={sekme}
            type="button"
            className={sekme === secili ? "on" : undefined}
            aria-pressed={sekme === secili}
            onClick={() => onSec?.(sekme)}
          >
            {m[sekme]}
          </button>
        ))}
      </fieldset>
    </>
  );
}

interface VaultDurumuProps {
  baslik: string;
  aciklama?: string;
  children?: ReactNode;
}

/** What stands in the note's place when there is none to show, and what to do about it. */
export function VaultDurumu({ baslik, aciklama, children }: VaultDurumuProps) {
  return (
    <div className="vlt-durum">
      <Simge ad="note" boyut={24} />
      <h1>{baslik}</h1>
      {aciklama && <p>{aciklama}</p>}
      {children}
    </div>
  );
}
