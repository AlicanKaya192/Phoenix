import { type ReactNode, useEffect, useId, useState } from "react";
import { SimgeDugmesi } from "../ortak/Dugme";
import { Simge } from "../ortak/Simge";
import { KilitNedeni } from "../politika/KilitNedeni";
import { useKilitler } from "../politika/kilitler";
import type { CommandRuleConfig } from "../protokol/uretilen/CommandRuleConfig";
import type { CommandTrial } from "../protokol/uretilen/CommandTrial";
import type { RuleDecision } from "../protokol/uretilen/RuleDecision";
import { useAyarMetinleri } from "./metinler";
import { Grup, Secim } from "./parcalar";

const KARARLAR: readonly RuleDecision[] = ["allow", "ask", "deny"];
const KARAR_SINIFI: Record<RuleDecision, string> = {
  allow: "x4b-ok",
  ask: "x4b-warn",
  deny: "x4b-err",
};

/** A rule as the table shows it; the design's sample also names a project. */
export interface KuralSatiri extends CommandRuleConfig {
  kapsam?: string;
}

interface KomutKurallariProps {
  kurallar: readonly KuralSatiri[];
  /**
   * Saves the rule list with a change. Resolves to whether the core took it;
   * the table shows the core's list, so a refused change never appears in it.
   */
  onKaydet?: (kurallar: CommandRuleConfig[]) => Promise<boolean>;
  bekliyor?: boolean;
  /** Why the last change was not saved. */
  hata?: ReactNode;
  /** Asks the core what would become of a command; it runs nothing. */
  onDene?: (komut: string) => Promise<CommandTrial | null>;
  /** The command that is tried from the start; the design's sample shows one. */
  ilkKomut?: string;
}

/** The command rule table (v4b.py `komut_kurallari`). */
export function KomutKurallari({
  kurallar,
  onKaydet,
  bekliyor = false,
  hata,
  onDene,
  ilkKomut = "",
}: KomutKurallariProps) {
  const m = useAyarMetinleri();
  const [taslak, setTaslak] = useState<CommandRuleConfig | null>(null);
  const [menu, setMenu] = useState<number | null>(null);
  const { izinKurali: kilit } = useKilitler();
  const neden = useId();
  /** Where it says why a rule may not allow; the others always may be set. */
  const kapaliNedeni = (karar: RuleDecision) =>
    kilit !== null && karar === "allow" ? neden : undefined;
  const duz = (): CommandRuleConfig[] =>
    kurallar.map(({ pattern, decision }) => ({ pattern, decision }));

  const taslagiKaydet = async () => {
    if (!taslak || !onKaydet) {
      return;
    }
    if (await onKaydet([...duz(), taslak])) {
      setTaslak(null);
    }
  };

  const kararVer = (sira: number, karar: RuleDecision) => {
    setMenu(null);
    void onKaydet?.(duz().map((kural, i) => (i === sira ? { ...kural, decision: karar } : kural)));
  };

  const kaldir = (sira: number) => {
    setMenu(null);
    void onKaydet?.(duz().filter((_, i) => i !== sira));
  };

  return (
    <>
      <div className="x4b-sechead">
        <div>
          <h2>{m.komutKurallari}</h2>
          <p>{m.komutKurallariAciklama}</p>
          {kilit !== null && <KilitNedeni kimlik={neden}>{kilit}</KilitNedeni>}
        </div>
        <span className="sp" />
        <button
          type="button"
          className="btn2 pri"
          onClick={() => setTaslak((onceki) => onceki ?? { pattern: "", decision: "ask" })}
        >
          <Simge ad="plus" boyut={15} kalinlik={2} />
          {m.kuralEkle}
        </button>
      </div>
      {hata}
      <table className="sgbox x4b-tbl" aria-label={m.komutKurallari}>
        <thead>
          <tr className="x4b-tr x4b-th">
            <th scope="col">{m.kalip}</th>
            <th scope="col">{m.karar}</th>
            <th scope="col">{m.kapsam}</th>
            <th scope="col" />
          </tr>
        </thead>
        <tbody>
          {kurallar.map((kural, sira) => (
            <tr className="x4b-tr" key={`${kural.decision} ${kural.pattern}`}>
              <td className="mono">{kural.pattern}</td>
              <td className="ay-hucre">
                <span className={`pill ${KARAR_SINIFI[kural.decision]}`}>
                  {m.kararlar[kural.decision]}
                </span>
              </td>
              <td className="x4b-sc">{kural.kapsam ?? m.tumProjeler}</td>
              <td className="ay-hucre">
                <SimgeDugmesi
                  simge="dots"
                  boyut={15}
                  etiket={m.kuralSecenekleri(kural.pattern)}
                  onClick={onKaydet ? () => setMenu(menu === sira ? null : sira) : undefined}
                />
                {menu === sira && (
                  <KuralMenusu
                    karar={kural.decision}
                    kapaliNedeni={kapaliNedeni}
                    bekliyor={bekliyor}
                    onKarar={(karar) => kararVer(sira, karar)}
                    onKaldir={() => kaldir(sira)}
                    onKapat={() => setMenu(null)}
                  />
                )}
              </td>
            </tr>
          ))}
        </tbody>
      </table>
      {taslak && (
        <div className="sgbox ay-taslak">
          <div className="field">
            <span className="flbl">{m.kalip}</span>
            <input
              className="inp mono"
              aria-label={m.kalip}
              value={taslak.pattern}
              onChange={(olay) => setTaslak({ ...taslak, pattern: olay.target.value })}
            />
          </div>
          <div className="field">
            <span className="flbl">{m.karar}</span>
            <Secim
              etiket={m.karar}
              secenekler={KARARLAR.map((karar) => ({
                deger: karar,
                ad: m.kararlar[karar],
                kapaliNedeni: kapaliNedeni(karar),
              }))}
              secili={taslak.decision}
              onSec={(karar) => setTaslak({ ...taslak, decision: karar })}
            />
          </div>
          <div className="x4b-btns">
            <button type="button" className="btn2" onClick={() => setTaslak(null)}>
              {m.vazgec}
            </button>
            <button
              type="button"
              className="btn2 pri"
              disabled={bekliyor || taslak.pattern.trim() === ""}
              onClick={() => void taslagiKaydet()}
            >
              {m.kaydet}
            </button>
          </div>
        </div>
      )}
      {onDene && (
        <Grup baslik={m.kuraliDene}>
          <Deneme kurallar={kurallar} onDene={onDene} ilkKomut={ilkKomut} />
        </Grup>
      )}
      <div className="note2">
        <Simge ad="shield" boyut={14} />
        {m.kuralNotu}
      </div>
    </>
  );
}

type DenemeProps = Required<Pick<KomutKurallariProps, "kurallar" | "onDene" | "ilkKomut">>;

/** What the saved rules and settings make of a command, while it is written. */
function Deneme({ kurallar, onDene, ilkKomut }: DenemeProps) {
  const m = useAyarMetinleri();
  const kimlik = useId();
  const [komut, setKomut] = useState(ilkKomut);
  const [sonuc, setSonuc] = useState<CommandTrial | null>(null);

  // Once more for each change of the rules, which may decide otherwise.
  // biome-ignore lint/correctness/useExhaustiveDependencies: the rules stand for the core's answer
  useEffect(() => {
    if (komut.trim() === "") {
      setSonuc(null);
      return;
    }
    let gecerli = true;
    onDene(komut).then(
      (yeni) => gecerli && setSonuc(yeni),
      (sorun: unknown) => console.error("phoenix: the command could not be tried", sorun),
    );
    return () => {
      gecerli = false;
    };
  }, [komut, kurallar]);

  return (
    <div className="x4b-try">
      <label className="flbl" htmlFor={kimlik}>
        {m.komut}
      </label>
      <input
        id={kimlik}
        className="inp mono"
        spellCheck={false}
        value={komut}
        onChange={(olay) => setKomut(olay.target.value)}
      />
      <div className="x4b-res" role="status">
        {sonuc && (
          <>
            <Simge ad={sonuc.rule === null ? "info" : "check"} boyut={14} />
            <span>{sonuc.rule === null ? m.kuralYok : m.eslesenKural}</span>
            {sonuc.rule !== null && (
              <>
                <span className="mono">{sonuc.rule}</span>
                <span className="faint">·</span>
              </>
            )}
            <span className={`pill ${KARAR_SINIFI[sonuc.decision]}`}>
              {m.kararlar[sonuc.decision]}
            </span>
          </>
        )}
      </div>
    </div>
  );
}

interface KuralMenusuProps {
  karar: RuleDecision;
  /** The element id of why a decision cannot be chosen; `undefined` for one that can. */
  kapaliNedeni: (karar: RuleDecision) => string | undefined;
  bekliyor: boolean;
  onKarar: (karar: RuleDecision) => void;
  onKaldir: () => void;
  onKapat: () => void;
}

/** A rule's decisions and its removal; not drawn in the design, which shows only the "⋯" button. */
function KuralMenusu({
  karar,
  kapaliNedeni,
  bekliyor,
  onKarar,
  onKaldir,
  onKapat,
}: KuralMenusuProps) {
  const m = useAyarMetinleri();
  return (
    <div
      className="ay-menu"
      role="menu"
      onKeyDown={(olay) => {
        if (olay.key === "Escape") {
          onKapat();
        }
      }}
    >
      {KARARLAR.map((secenek) => (
        <button
          key={secenek}
          type="button"
          role="menuitemradio"
          aria-checked={secenek === karar}
          aria-describedby={kapaliNedeni(secenek)}
          disabled={bekliyor || kapaliNedeni(secenek) !== undefined}
          onClick={() => onKarar(secenek)}
        >
          <span className={`pill ${KARAR_SINIFI[secenek]}`}>{m.kararlar[secenek]}</span>
          {secenek === karar && <Simge ad="check" boyut={14} />}
        </button>
      ))}
      <button
        type="button"
        role="menuitem"
        className="ay-kaldir"
        disabled={bekliyor}
        onClick={onKaldir}
      >
        {m.kaldir}
      </button>
    </div>
  );
}
