import { type FormEvent, useState } from "react";
import type { Soru } from "../durum/sohbet";
import { useEkipOdasiMetinleri } from "../oda/ekipOdasi/metinler";
import { Tirmanis } from "../oda/ekipOdasi/Tirmanis";
import { Simge } from "../ortak/Simge";
import type { AskedQuestion } from "../protokol/uretilen/AskedQuestion";
import { useSohbetMetinleri } from "./metinler";
import { useRakamTuslari } from "./useRakamTuslari";

/** The answer to each question, by its text; `null` gives none. */
export type SoruYanitlari = Record<string, string> | null;

/** What the user picked for one question so far; `yazi` is `null` until they write their own. */
interface Secim {
  etiketler: string[];
  yazi: string | null;
}

const BOS_SECIM: Secim = { etiketler: [], yazi: null };
/** How the agent's tool reads several choices in one answer. */
const AYIRAC = ", ";

function yanitMetni(soru: AskedQuestion, { etiketler, yazi }: Secim): string {
  return [
    ...soru.options.map(({ label }) => label).filter((label) => etiketler.includes(label)),
    yazi?.trim() ?? "",
  ]
    .filter((parca) => parca !== "")
    .join(AYIRAC);
}

/** The choices an answer names, and the rest of it: the user's own words. */
function verilenSecim(soru: AskedQuestion, yanit: string): Secim {
  let kalan = `${yanit}${AYIRAC}`;
  const etiketler: string[] = [];
  for (const { label } of soru.options) {
    if (kalan.startsWith(`${label}${AYIRAC}`)) {
      etiketler.push(label);
      kalan = kalan.slice(label.length + AYIRAC.length);
    }
  }
  return { etiketler, yazi: kalan.slice(0, -AYIRAC.length) || null };
}

interface SoruKartiProps {
  soru: Soru;
  /** Who asks, as the title names it. */
  ajanAdi: string;
  /** The agent whose question tool asked. */
  urun: string;
  /** The waiting card that answers the 1, 2, 3 keys; only one at a time. */
  etkin: boolean;
  /** Absent where the session cannot be answered from, such as a read-only one. */
  onYanit?: (yanitlar: SoruYanitlari) => Promise<void>;
}

/** The agent asks something with choices. One question with one answer is sent at a click. */
export function SoruKarti({ soru, ajanAdi, urun, etkin, onYanit }: SoruKartiProps) {
  const m = useSohbetMetinleri();
  const { tirmanis } = useEkipOdasiMetinleri();
  const [secimler, setSecimler] = useState<ReadonlyMap<string, Secim>>(new Map());
  const [vurgu, setVurgu] = useState(0);
  const [gonderiliyor, setGonderiliyor] = useState(false);
  const bekliyor = soru.kaynak === null;
  const yanitlanabilir = onYanit !== undefined && bekliyor && !gonderiliyor;
  const tekSoru = soru.sorular.length === 1 ? soru.sorular[0] : undefined;
  const tikla = tekSoru !== undefined && !tekSoru.multi_select;
  const yaziliyor = [...secimler.values()].some(({ yazi }) => yazi !== null);
  const secimi = ({ question }: AskedQuestion) => secimler.get(question) ?? BOS_SECIM;

  const gonder = async (yanitlar: SoruYanitlari) => {
    if (!yanitlanabilir) {
      return;
    }
    setGonderiliyor(true);
    try {
      await onYanit(yanitlar);
    } catch (hata) {
      console.error("phoenix: the answer to the question was not accepted", hata);
      setGonderiliyor(false);
    }
  };

  const degistir = ({ question }: AskedQuestion, yeni: (eski: Secim) => Secim) =>
    setSecimler((onceki) => new Map(onceki).set(question, yeni(onceki.get(question) ?? BOS_SECIM)));

  const sec = (hedef: AskedQuestion, etiket: string) => {
    if (tikla) {
      void gonder({ [hedef.question]: etiket });
      return;
    }
    degistir(hedef, ({ etiketler, yazi }) => {
      const secili = etiketler.includes(etiket);
      if (!hedef.multi_select) {
        return { etiketler: secili ? [] : [etiket], yazi: null };
      }
      return {
        etiketler: secili ? etiketler.filter((eski) => eski !== etiket) : [...etiketler, etiket],
        yazi,
      };
    });
  };

  // With several questions a number would not say which one it answers.
  useRakamTuslari(etkin && yanitlanabilir, (sira) => {
    const secenek = tekSoru?.options[sira];
    if (!tekSoru || !secenek) {
      return false;
    }
    sec(tekSoru, secenek.label);
    return true;
  });

  const yanitlar = Object.fromEntries(
    soru.sorular.map((biri) => [biri.question, yanitMetni(biri, secimi(biri))]),
  );
  const tamam = Object.values(yanitlar).every((metin) => metin !== "");
  const hepsiniGonder = (olay: FormEvent) => {
    olay.preventDefault();
    void gonder(yanitlar);
  };

  const baslik = m.soruyor(ajanAdi);
  const sonuc =
    bekliyor || soru.yanitlar ? null : soru.kaynak === "timeout" ? m.zamanAsimi : m.yanitlanmadi;

  return (
    <form onSubmit={hepsiniGonder}>
      <fieldset className="perm x4a-nt" aria-label={baslik}>
        <div className="phead">
          <Simge ad={soru.oncekiler ? "ekip" : "q"} boyut={16} renk="var(--muted)" />
          <b>{baslik}</b>
          <span className="sp" />
          <span className="faint">{soru.oncekiler ? tirmanis.ad : m.soruAraci(urun)}</span>
          {sonuc && <span className="faint">{sonuc}</span>}
          {onYanit && bekliyor && (
            <button
              type="button"
              className="soru-gec"
              aria-label={m.yanitlamadanGec}
              title={m.yanitlamadanGec}
              disabled={!yanitlanabilir}
              onClick={() => void gonder(null)}
            >
              <Simge ad="x" boyut={13} />
            </button>
          )}
        </div>
        {soru.oncekiler && <Tirmanis oncekiler={soru.oncekiler} bekliyor={bekliyor} />}
        {soru.sorular.map((biri) => {
          const verilen = soru.yanitlar?.[biri.question];
          const secim = verilen === undefined ? secimi(biri) : verilenSecim(biri, verilen);
          return (
            <div className="soru" key={biri.question}>
              <div>{biri.question}</div>
              <div className="opts">
                {biri.options.map(({ label, description }, yer) => {
                  const secili = secim.etiketler.includes(label);
                  const vurgulu = secili || (tikla && bekliyor && !yaziliyor && yer === vurgu);
                  return (
                    <button
                      key={label}
                      type="button"
                      className={vurgulu ? "opt sel" : "opt"}
                      aria-pressed={secili}
                      disabled={!yanitlanabilir}
                      onClick={() => sec(biri, label)}
                      onMouseEnter={() => setVurgu(yer)}
                      onFocus={() => setVurgu(yer)}
                    >
                      <span className="k">
                        {tekSoru ? yer + 1 : secili && <Simge ad="check" boyut={11} />}
                      </span>
                      <span className="soru-secenek">
                        {label}
                        {description && <span className="faint">{description}</span>}
                      </span>
                    </button>
                  );
                })}
                <KendiYaniti
                  soru={biri.question}
                  yazi={secim.yazi}
                  acik={bekliyor}
                  yazilabilir={yanitlanabilir}
                  onYaz={(yazi) =>
                    degistir(biri, ({ etiketler }) => ({
                      etiketler: biri.multi_select ? etiketler : [],
                      yazi,
                    }))
                  }
                />
              </div>
            </div>
          );
        })}
        {soru.oncekiler && <span className="help">{tirmanis.yetkisiz}</span>}
        {bekliyor && (!tikla || yaziliyor) && (
          <div className="soru-alt">
            <button type="submit" className="btn2 pri" disabled={!yanitlanabilir || !tamam}>
              {m.yanitla}
            </button>
          </div>
        )}
      </fieldset>
    </form>
  );
}

interface KendiYanitiProps {
  soru: string;
  yazi: string | null;
  /** Whether the question still waits. */
  acik: boolean;
  yazilabilir: boolean;
  onYaz: (yazi: string) => void;
}

/** The last row of a question: the user's own words instead of a choice. */
function KendiYaniti({ soru, yazi, acik, yazilabilir, onYaz }: KendiYanitiProps) {
  const m = useSohbetMetinleri();
  const simge = (
    <span className="k">
      <Simge ad="edit" boyut={11} />
    </span>
  );
  if (!acik) {
    return yazi === null ? null : (
      <div className="opt sel">
        {simge}
        <span className="soru-secenek">{yazi}</span>
      </div>
    );
  }
  if (yazi === null) {
    return (
      <button type="button" className="opt" disabled={!yazilabilir} onClick={() => onYaz("")}>
        {simge}
        {m.baskaBirSey}
      </button>
    );
  }
  return (
    <div className="opt sel">
      {simge}
      <input
        className="inp soru-yazi"
        aria-label={soru}
        placeholder={m.yanitiniYaz}
        value={yazi}
        disabled={!yazilabilir}
        // The field takes the place of the button just pressed.
        ref={odakla}
        onChange={(olay) => onYaz(olay.target.value)}
      />
    </div>
  );
}

/** A stable callback, so the field is focused once: when it appears. */
function odakla(alan: HTMLInputElement | null) {
  alan?.focus();
}
