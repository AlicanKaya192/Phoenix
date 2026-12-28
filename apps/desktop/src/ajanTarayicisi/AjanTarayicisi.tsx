import { type FormEvent, useCallback, useContext, useEffect, useState } from "react";
import { GevsetildiIsareti } from "../ayarlar/GevsetildiIsareti";
import { KayitHatasi } from "../ayarlar/GuvenlikSayfasi";
import { ayarKimligi } from "../ayarlar/guvenlik/ayarYeri";
import { neden } from "../ayarlar/neden";
import { Anahtar, Grup, Satir, Secim } from "../ayarlar/parcalar";
import { DilBaglami } from "../dil/dil";
import { IkincilDugme } from "../ortak/Dugme";
import { Simge } from "../ortak/Simge";
import { useKilitler } from "../politika/kilitler";
import type { Istemci } from "../protokol/istemci";
import type { BrowserListing } from "../protokol/uretilen/BrowserListing";
import type { BrowserRequest } from "../protokol/uretilen/BrowserRequest";
import { RutinPenceresi } from "../rutin/RutinPenceresi";
import { useTarayiciMetinleri } from "./metinler";
import "../rutin/rutin.css";
import "./ajanTarayicisi.css";

const SURELER = [15, 30, 60];
/** One closes by itself; the core says so only when it is asked. */
export const BAKMA_ARASI_MS = 5_000;

interface AjanTarayicisiProps {
  cekirdek: Pick<Istemci, "istek">;
  /** What the design's sample draws. */
  ilkListe?: BrowserListing;
  ilkUyari?: boolean;
}

/** The browser of the agents, and the sites they go to without a question (v4f.py `tarayici_ekran`). */
export function AjanTarayicisi({ cekirdek, ilkListe, ilkUyari = false }: AjanTarayicisiProps) {
  const m = useTarayiciMetinleri();
  const dil = useContext(DilBaglami);
  const { ajanTarayicisi: kilit } = useKilitler();
  const [liste, setListe] = useState<BrowserListing | null>(ilkListe ?? null);
  const [soruyor, setSoruyor] = useState(ilkUyari);
  const [yeniSite, setYeniSite] = useState("");
  const [bekliyor, setBekliyor] = useState(false);
  const [hata, setHata] = useState<{ baslik: string; neden: string } | null>(null);

  const sor = useCallback(
    async (request: BrowserRequest) => {
      const cevap = await cekirdek.istek({ method: "browser", params: { request } });
      if (cevap.type !== "browser") {
        return null;
      }
      if (cevap.reply.kind === "listing") {
        setListe(cevap.reply.listing);
        return null;
      }
      return cevap.reply.kind === "refused" ? cevap.reply.refusal : null;
    },
    [cekirdek],
  );

  const acik = liste?.on === true && kilit === null;
  // Asked again when the policy file has changed what holds.
  // biome-ignore lint/correctness/useExhaustiveDependencies: the lock is what may have changed
  useEffect(() => {
    if (ilkListe) {
      return;
    }
    const bak = () =>
      sor({ kind: "look" }).catch((sorun: unknown) =>
        setHata({ baslik: m.okunamadi, neden: neden(sorun) }),
      );
    void bak();
    if (!acik) {
      return;
    }
    const zaman = setInterval(() => void bak(), BAKMA_ARASI_MS);
    return () => clearInterval(zaman);
  }, [sor, ilkListe, kilit, acik, m.okunamadi]);

  /** Whether it was done. */
  const yap = async (request: BrowserRequest): Promise<boolean> => {
    setBekliyor(true);
    setHata(null);
    try {
      const ret = await sor(request);
      if (ret !== null) {
        setHata({ baslik: m.degismedi, neden: m.redler[ret] });
      }
      return ret === null;
    } catch (sorun) {
      setHata({ baslik: m.degismedi, neden: neden(sorun) });
      return false;
    } finally {
      setBekliyor(false);
    }
  };
  const ekle = async (olay: FormEvent) => {
    olay.preventDefault();
    if (yeniSite.trim() !== "" && (await yap({ kind: "add_site", site: yeniSite }))) {
      setYeniSite("");
    }
  };
  const saat = (ms: number) =>
    new Date(ms).toLocaleTimeString(dil, { hour: "2-digit", minute: "2-digit" });
  const programYok = liste !== null && liste.program === null;

  return (
    <>
      {hata && <KayitHatasi {...hata} />}
      <Grup baslik={m.baslik}>
        <Satir
          ad={m.ayar}
          aciklama={programYok ? `${m.aciklama} ${m.programYok}` : m.aciklama}
          kilit={kilit}
          kimlik={ayarKimligi("ajanTarayicisi")}
          isaret={acik && <GevsetildiIsareti />}
        >
          <Anahtar
            etiket={m.ayar}
            acik={acik}
            bekliyor={bekliyor}
            kapali={liste === null || (programYok && !acik)}
            onDegistir={(ac) => (ac ? setSoruyor(true) : void yap({ kind: "switch", on: false }))}
          />
        </Satir>
        {acik && (
          <>
            <section className="atr-siteler" aria-label={m.siteler}>
              <b>{m.siteler}</b>
              <p className="help">{liste.sites.length > 0 ? m.sitelerAciklama : m.siteYok}</p>
              {liste.sites.length > 0 && (
                <ul>
                  {liste.sites.map((site) => (
                    <li key={site}>
                      <span className="mono">{site}</span>
                      <button
                        type="button"
                        className="btn2"
                        aria-label={m.siteyiKaldir(site)}
                        disabled={bekliyor}
                        onClick={() => void yap({ kind: "remove_site", site })}
                      >
                        {m.kaldir}
                      </button>
                    </li>
                  ))}
                </ul>
              )}
              <form onSubmit={(olay) => void ekle(olay)}>
                <input
                  className="inp mono"
                  aria-label={m.siteAdi}
                  placeholder="docs.python.org"
                  spellCheck={false}
                  value={yeniSite}
                  onChange={(olay) => setYeniSite(olay.target.value)}
                />
                <button type="submit" className="btn2" disabled={bekliyor}>
                  {m.ekle}
                </button>
              </form>
            </section>
            <Satir
              ad={m.sorulur}
              aciklama={m.sorulurAciklama}
              isaret={liste.visits_unasked && <GevsetildiIsareti />}
            >
              <Anahtar
                etiket={m.sorulur}
                acik={!liste.visits_unasked}
                bekliyor={bekliyor}
                onDegistir={(sor) => void yap({ kind: "visit_unasked", on: !sor })}
              />
            </Satir>
            <Satir
              ad={m.gizli}
              aciklama={m.gizliAciklama}
              isaret={liste.writes_secrets && <GevsetildiIsareti />}
            >
              <Anahtar
                etiket={m.gizli}
                acik={liste.writes_secrets}
                bekliyor={bekliyor}
                onDegistir={(on) => void yap({ kind: "write_secrets", on })}
              />
            </Satir>
            <Satir ad={m.sure} aciklama={m.sureAciklama}>
              <Secim
                etiket={m.sure}
                secenekler={SURELER.map((sure) => ({ deger: String(sure), ad: m.dakika(sure) }))}
                secili={String(liste.minutes)}
                onSec={(sure) => void yap({ kind: "set_minutes", minutes: Number(sure) })}
                bekliyor={bekliyor}
              />
            </Satir>
            <Satir ad={m.cerez} aciklama={m.cerezAciklama} />
            {liste.open.length > 0 && (
              <section className="atr-siteler" aria-label={m.acikOlanlar(liste.open.length)}>
                <b>{m.acikOlanlar(liste.open.length)}</b>
                <ul>
                  {liste.open.map(({ session_id, site, until_ms }) => (
                    <li key={session_id}>
                      <span>
                        <span className="mono">{site ?? m.bosSayfa}</span>
                        <span className="faint"> · {m.kapanir(saat(until_ms))}</span>
                      </span>
                      <IkincilDugme
                        devreDisi={bekliyor}
                        onClick={() => void yap({ kind: "close", session_id })}
                      >
                        {m.kapat}
                      </IkincilDugme>
                    </li>
                  ))}
                </ul>
              </section>
            )}
          </>
        )}
      </Grup>
      {soruyor && (
        <RutinPenceresi
          simge="globe"
          baslik={m.uyari.baslik}
          onKapat={() => setSoruyor(false)}
          onayDugmesi={
            <IkincilDugme
              cesit="birincil"
              onClick={() => {
                setSoruyor(false);
                void yap({ kind: "switch", on: true });
              }}
            >
              {m.uyari.ac}
            </IkincilDugme>
          }
        >
          <p className="rtn-risk">
            <Simge ad="alert" boyut={15} />
            <span>{m.uyari.risk}</span>
          </p>
          <div className="rtn-koruma">
            <span className="flbl">{m.uyari.koruma}</span>
            {m.uyari.korumalar.map((koruma) => (
              <div key={koruma}>
                <Simge ad="check" boyut={14} kalinlik={2} />
                <span>{koruma}</span>
              </div>
            ))}
          </div>
          {liste?.program && <p className="help">{m.program(liste.program)}</p>}
        </RutinPenceresi>
      )}
    </>
  );
}
