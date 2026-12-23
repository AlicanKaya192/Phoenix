import { useState } from "react";
import { neden } from "../ayarlar/neden";
import { McpPencere } from "../mcp/McpPencere";
import { klasorAdi } from "../ortak/projeKlasoru";
import { Simge } from "../ortak/Simge";
import type { GuidelineCandidate } from "../protokol/uretilen/GuidelineCandidate";
import { useKuralMetinleri } from "./metinler";

/** What the CLIs themselves read at the root of a project. */
const BILINEN_DOSYALAR = ["AGENTS.md", "CLAUDE.md", "GEMINI.md"] as const;

export interface OkunanDosya {
  yol: string;
  adaylar: readonly GuidelineCandidate[];
}

interface DosyadanAlProps {
  proje: string;
  /** Resolves to the lines of the file that could be rules; it keeps nothing. */
  oku: (yol: string) => Promise<readonly GuidelineCandidate[]>;
  al: (yol: string, metinler: string[]) => Promise<void>;
  onKapat: () => void;
  ilk?: OkunanDosya;
}

function ilkSecim(adaylar: readonly GuidelineCandidate[]): ReadonlySet<string> {
  return new Set(adaylar.filter(({ revealed }) => revealed === null).map(({ text }) => text));
}

/** Rules out of a file, for one project and as text only (v4c.py `kural_dosyadan`). */
export function DosyadanAl({ proje, oku, al, onKapat, ilk }: DosyadanAlProps) {
  const m = useKuralMetinleri();
  const [yol, setYol] = useState(ilk?.yol ?? "");
  const [okunan, setOkunan] = useState<OkunanDosya | null>(ilk ?? null);
  const [secili, setSecili] = useState(() => ilkSecim(ilk?.adaylar ?? []));
  const [suruyor, setSuruyor] = useState(false);
  const [sorun, setSorun] = useState<string | null>(null);

  const dene = async (is: () => Promise<void>) => {
    setSuruyor(true);
    setSorun(null);
    try {
      await is();
    } catch (olan) {
      setSorun(neden(olan));
    } finally {
      setSuruyor(false);
    }
  };

  const dosyayiOku = (hangi: string) => {
    setYol(hangi);
    setOkunan(null);
    void dene(async () => {
      const adaylar = await oku(hangi);
      setOkunan({ yol: hangi, adaylar });
      setSecili(ilkSecim(adaylar));
    });
  };

  // In the order of the file, and a line that stands in it twice only once.
  const alinacak = [...new Set(okunan?.adaylar.map(({ text }) => text) ?? [])].filter((metin) =>
    secili.has(metin),
  );
  const ayrac = proje.includes("\\") ? "\\" : "/";
  return (
    <McpPencere
      simge="file"
      baslik={m.dosyadanBaslik}
      genis
      suruyor={suruyor}
      sorun={sorun}
      onKapat={onKapat}
      kapatmaAdi={m.vazgec}
      dugmeler={
        <button
          type="button"
          className="btn2 pri"
          disabled={suruyor || alinacak.length === 0}
          onClick={() =>
            okunan &&
            void dene(async () => {
              await al(okunan.yol, alinacak);
              onKapat();
            })
          }
        >
          {m.al(alinacak.length)}
        </button>
      }
    >
      <form
        className="field"
        onSubmit={(olay) => {
          olay.preventDefault();
          if (yol.trim() !== "") {
            dosyayiOku(yol.trim());
          }
        }}
      >
        <span className="flbl">{m.dosya}</span>
        <div className="krl-dosya">
          <input
            className="inp mono"
            aria-label={m.dosya}
            placeholder={m.dosyaOrnegi}
            value={yol}
            onChange={(olay) => setYol(olay.target.value)}
          />
          <button type="submit" className="btn2" disabled={suruyor || yol.trim() === ""}>
            {m.oku}
          </button>
        </div>
        <div className="krl-kime">
          {BILINEN_DOSYALAR.map((ad) => {
            const hedef = `${proje.replace(/[\\/]+$/, "")}${ayrac}${ad}`;
            return (
              <button
                key={ad}
                type="button"
                className="mchip mono"
                aria-pressed={okunan?.yol === hedef}
                disabled={suruyor}
                onClick={() => dosyayiOku(hedef)}
              >
                {ad}
              </button>
            );
          })}
        </div>
      </form>
      {okunan && (
        <div className="field">
          <div className="krl-obas">
            <span className="flbl">{m.bulunan(okunan.adaylar.length)}</span>
            <span className="sp" />
            <span className="flbl">{m.secilen(alinacak.length)}</span>
          </div>
          {okunan.adaylar.length === 0 ? (
            <p className="help krl-bos">{m.bulunamadi}</p>
          ) : (
            <>
              <ul className="krl-adaylar">
                {okunan.adaylar.map(({ text, revealed }, sira) => (
                  // biome-ignore lint/suspicious/noArrayIndexKey: the file may say the same twice
                  <li key={sira}>
                    <label>
                      <input
                        type="checkbox"
                        checked={secili.has(text)}
                        onChange={() =>
                          setSecili((onceki) => {
                            const yeni = new Set(onceki);
                            if (!yeni.delete(text)) {
                              yeni.add(text);
                            }
                            return yeni;
                          })
                        }
                      />
                      <span className="krl-kutu" aria-hidden="true">
                        <Simge ad="check" boyut={12} kalinlik={2.6} />
                      </span>
                      <span className="krl-metin">{revealed ?? text}</span>
                      {revealed !== null && (
                        <span className="pill krl-gizli">{m.gizliKarakter}</span>
                      )}
                    </label>
                  </li>
                ))}
              </ul>
              <span className="help">{m.gizliAciklama}</span>
            </>
          )}
        </div>
      )}
      <div className="field">
        <span className="flbl">{m.kapsam}</span>
        <p className="krl-kapsam">
          <span>
            {m.proje} · {klasorAdi(proje)}
          </span>
          <span className="sp" />
          <span className="faint">
            <Simge ad="lock" boyut={13} />
            {m.genelOlamaz}
          </span>
        </p>
      </div>
      <p className="note2 krl-not">
        <Simge ad="shield" boyut={14} />
        <span>{m.yalnizMetin}</span>
      </p>
    </McpPencere>
  );
}
