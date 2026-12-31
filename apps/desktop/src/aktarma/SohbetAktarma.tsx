import { useContext, useId, useMemo, useState } from "react";
import { Secim } from "../ayarlar/parcalar";
import { DilBaglami } from "../dil/dil";
import type { AjanTuru } from "../ortak/ajanlar";
import { IkincilDugme, SimgeDugmesi } from "../ortak/Dugme";
import { klasorAdi, projeAnahtari, projeKlasoru } from "../ortak/projeKlasoru";
import { Simge } from "../ortak/Simge";
import type { AgentHistoryEntry } from "../protokol/uretilen/AgentHistoryEntry";
import type { ExportedChatEntry } from "../protokol/uretilen/ExportedChatEntry";
import type { ExportProblem } from "../protokol/uretilen/ExportProblem";
import { useTarihMetni } from "../uygulama/tarihMetni";
import { useAktarmaMetinleri } from "./metinler";
import "../uygulama/iceAktarma.css";
import "./aktarma.css";

/** The programs whose chats are on this computer. */
const PROGRAMLAR = ["claude", "codex", "gemini"] as const satisfies AjanTuru[];
type Program = (typeof PROGRAMLAR)[number];
/** The chats that are only in an export of the account. */
type Kaynak = Program | "dosya";

const PROGRAM_ADI: Record<Program, string> = {
  claude: "Claude Code",
  codex: "Codex",
  gemini: "Antigravity",
};

/** Of the agents the export's chats go on with. */
const UYGULAMA_ADI: Partial<Record<ExportedChatEntry["source"], string>> = {
  chat_gpt: "ChatGPT",
  claude_app: "claude.ai",
};

export interface DisaAktarim {
  chats: readonly ExportedChatEntry[];
  problem: ExportProblem | null;
}

interface SohbetAktarmaProps {
  girdiler: readonly AgentHistoryEntry[];
  /** They are still being read from the disk. */
  okunuyor?: boolean;
  simdi: Date;
  /** Each gives how many of the chosen ones could not be read. */
  onAktar: (ajan: Program, kimlikler: string[]) => Promise<number>;
  onDosyadanAktar: (klasor: string, kimlikler: string[]) => Promise<number>;
  /** `null`: the user picked none. */
  klasorSec: () => Promise<string | null>;
  onDosyaOku: (klasor: string) => Promise<DisaAktarim>;
  onKapat: () => void;
  /** What stands there as it opens, for the design's sample. */
  ilkKaynak?: Kaynak;
  ilkSecim?: readonly string[];
}

/** A chat as the list shows it. */
interface Satir {
  kimlik: string;
  baslik: string;
  alt: string | null;
  sonMs: number;
  /** It goes on in Phoenix already. */
  burada: boolean;
}

/** The chats of one project; `ad` is `null` for those without one. */
interface Grup {
  anahtar: string;
  ad: string | null;
  yol?: string;
  satirlar: Satir[];
}

function gruplari(girdiler: readonly AgentHistoryEntry[]): Grup[] {
  const gruplar = new Map<string, Grup>();
  for (const { agent_session_id, title, cwd, last_active_ms, taken_over } of girdiler) {
    const anahtar = projeAnahtari(cwd);
    const grup = gruplar.get(anahtar) ?? {
      anahtar,
      ad: cwd ? klasorAdi(projeKlasoru(cwd)) : null,
      yol: projeKlasoru(cwd),
      satirlar: [],
    };
    gruplar.set(anahtar, grup);
    grup.satirlar.push({
      kimlik: agent_session_id,
      baslik: title,
      alt: null,
      sonMs: last_active_ms,
      burada: taken_over,
    });
  }
  return [...gruplar.values()];
}

/** The chats the user had in other programs, to go on with in Phoenix. */
export function SohbetAktarma({
  girdiler,
  okunuyor = false,
  simdi,
  onAktar,
  onDosyadanAktar,
  klasorSec,
  onDosyaOku,
  onKapat,
  ilkKaynak = "claude",
  ilkSecim = [],
}: SohbetAktarmaProps) {
  const m = useAktarmaMetinleri();
  const dil = useContext(DilBaglami);
  const baslikKimligi = useId();
  const [kaynak, setKaynak] = useState<Kaynak>(ilkKaynak);
  const [arama, setArama] = useState("");
  const [secili, setSecili] = useState<ReadonlySet<string>>(new Set(ilkSecim));
  const [dosya, setDosya] = useState<(DisaAktarim & { klasor: string }) | null>(null);
  const [suruyor, setSuruyor] = useState(false);
  const [sorun, setSorun] = useState<string | null>(null);

  const gruplar = useMemo((): Grup[] => {
    if (kaynak === "dosya") {
      const satirlar = (dosya?.chats ?? []).map((sohbet) => ({
        kimlik: sohbet.id,
        baslik: sohbet.title || m.adsiz,
        alt: `${UYGULAMA_ADI[sohbet.source] ?? ""} · ${m.mesaj(sohbet.messages)}`,
        sonMs: sohbet.last_active_ms,
        burada: sohbet.taken_over,
      }));
      return satirlar.length > 0 ? [{ anahtar: "dosya", ad: null, satirlar }] : [];
    }
    return gruplari(girdiler.filter(({ agent }) => agent === kaynak));
  }, [kaynak, girdiler, dosya, m]);

  const aranan = arama.trim().toLocaleLowerCase(dil);
  const gorunen = gruplar.flatMap((grup) => {
    const adinda = grup.ad?.toLocaleLowerCase(dil).includes(aranan);
    const satirlar = grup.satirlar.filter(
      ({ baslik }) => adinda || baslik.toLocaleLowerCase(dil).includes(aranan),
    );
    return satirlar.length > 0 ? [{ ...grup, satirlar }] : [];
  });
  const sayi = gruplar.reduce((toplam, { satirlar }) => toplam + satirlar.length, 0);

  const degistir = (kimlikler: readonly string[], olsun: boolean) =>
    setSecili((onceki) => {
      const sonraki = new Set(onceki);
      for (const kimlik of kimlikler) {
        if (olsun) {
          sonraki.add(kimlik);
        } else {
          sonraki.delete(kimlik);
        }
      }
      return sonraki;
    });

  const dosyaSec = async () => {
    setSorun(null);
    const klasor = await klasorSec();
    if (klasor === null) {
      return;
    }
    setSuruyor(true);
    try {
      const okunan = await onDosyaOku(klasor);
      setDosya({ klasor, ...okunan });
      setSorun(okunan.problem && m.dosyaSorunu[okunan.problem]);
    } catch (hata) {
      console.error("phoenix: the export of chats could not be read", hata);
      setSorun(m.dosyaSorunu.unreadable);
    } finally {
      setSuruyor(false);
    }
  };

  const aktar = async () => {
    setSuruyor(true);
    setSorun(null);
    try {
      let eksik = 0;
      for (const program of PROGRAMLAR) {
        const kimlikler = girdiler
          .filter(
            ({ agent, agent_session_id }) => agent === program && secili.has(agent_session_id),
          )
          .map(({ agent_session_id }) => agent_session_id);
        if (kimlikler.length > 0) {
          eksik += await onAktar(program, kimlikler);
        }
      }
      const dosyadan = (dosya?.chats ?? []).filter(({ id }) => secili.has(id)).map(({ id }) => id);
      if (dosya && dosyadan.length > 0) {
        eksik += await onDosyadanAktar(dosya.klasor, dosyadan);
      }
      if (eksik === 0) {
        onKapat();
        return;
      }
      setSecili(new Set());
      setSorun(m.eksik(eksik));
    } catch (hata) {
      console.error("phoenix: the chats of another program could not be taken over", hata);
      setSorun(m.olmadi);
    } finally {
      setSuruyor(false);
    }
  };

  return (
    <div className="x4a-dim">
      <div
        className="x4a-modal"
        role="dialog"
        aria-modal="true"
        aria-labelledby={baslikKimligi}
        onKeyDown={(olay) => {
          if (olay.key === "Escape") {
            onKapat();
          }
        }}
      >
        <div className="x4a-mhead">
          <Simge ad="liste" boyut={18} />
          <h3 id={baslikKimligi}>{m.baslik}</h3>
          <span className="sp" />
          <SimgeDugmesi simge="x" etiket={m.kapat} onClick={onKapat} />
        </div>
        <Secim<Kaynak>
          etiket={m.nereden}
          secenekler={[
            ...PROGRAMLAR.map((deger) => ({ deger, ad: PROGRAM_ADI[deger] })),
            { deger: "dosya" as const, ad: m.dosyadan },
          ]}
          secili={kaynak}
          onSec={setKaynak}
        />
        {kaynak === "dosya" && (
          <div className="akt-dosya">
            <p>{m.dosyaAnlat}</p>
            <IkincilDugme simge="folder" devreDisi={suruyor} onClick={() => void dosyaSec()}>
              {dosya ? m.baskaKlasor : m.klasorSec}
            </IkincilDugme>
          </div>
        )}
        {sayi > 0 && (
          <label className="ssearch">
            <Simge ad="search" boyut={15} />
            <input
              type="search"
              placeholder={m.ara}
              value={arama}
              onChange={(olay) => setArama(olay.target.value)}
            />
            <span className="faint" role="status">
              {m.sohbet(sayi)}
            </span>
          </label>
        )}
        {gorunen.length > 0 && (
          <div className="x4a-list">
            {gorunen.map((grup) => (
              <GrupListesi
                key={grup.anahtar}
                grup={grup}
                basliksiz={kaynak === "dosya"}
                secili={secili}
                simdi={simdi}
                onDegistir={degistir}
              />
            ))}
          </div>
        )}
        {sayi === 0 && kaynak !== "dosya" && (
          <p className="akt-bos" role="status">
            {okunuyor ? m.okunuyor : m.yok(PROGRAM_ADI[kaynak])}
          </p>
        )}
        {sorun && (
          <p className="akt-sorun" role="alert">
            {sorun}
          </p>
        )}
        <div className="help x4a-help">
          <Simge ad="info" boyut={13} />
          {m.nasilSurer[kaynak]}
        </div>
        <div className="x4a-mfoot">
          <span className="faint">{m.secili(secili.size)}</span>
          <span className="sp" />
          <IkincilDugme onClick={onKapat}>{m.vazgec}</IkincilDugme>
          <IkincilDugme
            cesit="birincil"
            devreDisi={secili.size === 0 || suruyor}
            onClick={() => void aktar()}
          >
            {suruyor && secili.size > 0 ? m.aktariliyor : m.aktar}
          </IkincilDugme>
        </div>
      </div>
    </div>
  );
}

interface GrupListesiProps {
  grup: Grup;
  /** Chats of an export are in no project. */
  basliksiz: boolean;
  secili: ReadonlySet<string>;
  simdi: Date;
  onDegistir: (kimlikler: readonly string[], olsun: boolean) => void;
}

function GrupListesi({ grup, basliksiz, secili, simdi, onDegistir }: GrupListesiProps) {
  const m = useAktarmaMetinleri();
  const tarih = useTarihMetni(simdi);
  const alinabilir = grup.satirlar.filter(({ burada }) => !burada).map(({ kimlik }) => kimlik);
  const hepsi = alinabilir.length > 0 && alinabilir.every((kimlik) => secili.has(kimlik));
  const ad = grup.ad ?? m.projesiz;
  return (
    <>
      {(!basliksiz || alinabilir.length > 1) && (
        <Kutucuk
          sinif="akt-proje"
          etiket={basliksiz ? m.hepsi : m.projeninHepsi(ad)}
          acik={hepsi}
          kapali={alinabilir.length === 0}
          onDegistir={() => onDegistir(alinabilir, !hepsi)}
        >
          {!basliksiz && <Simge ad="folder" boyut={15} />}
          <b title={grup.yol}>{basliksiz ? m.hepsi : ad}</b>
          <span className="sp" />
          <span className="faint">{m.sohbet(grup.satirlar.length)}</span>
        </Kutucuk>
      )}
      {grup.satirlar.map(({ kimlik, baslik, alt, sonMs, burada }) => (
        <Kutucuk
          key={kimlik}
          sinif={basliksiz ? "" : "akt-icinde"}
          etiket={baslik}
          acik={secili.has(kimlik)}
          kapali={burada}
          onDegistir={() => onDegistir([kimlik], !secili.has(kimlik))}
        >
          <span className="pcol">
            <b>{baslik}</b>
            {alt && <span className="faint akt-alt">{alt}</span>}
          </span>
          <span className="sp" />
          {burada && <span className="pill">{m.burada}</span>}
          <span className="faint">{sonMs > 0 && tarih(sonMs)}</span>
        </Kutucuk>
      ))}
    </>
  );
}

interface KutucukProps {
  etiket: string;
  acik: boolean;
  kapali: boolean;
  sinif?: string;
  onDegistir: () => void;
  children: React.ReactNode;
}

function Kutucuk({ etiket, acik, kapali, sinif = "", onDegistir, children }: KutucukProps) {
  return (
    <label className={["x4a-irow", kapali ? "off" : acik && "on", sinif].filter(Boolean).join(" ")}>
      <input
        type="checkbox"
        className="x4a-cb-girdi"
        checked={acik}
        disabled={kapali}
        aria-label={etiket}
        onChange={onDegistir}
      />
      <span className={acik ? "x4a-cb on" : "x4a-cb"} aria-hidden="true">
        {acik && <Simge ad="check" boyut={12} kalinlik={2.6} />}
      </span>
      {children}
    </label>
  );
}
