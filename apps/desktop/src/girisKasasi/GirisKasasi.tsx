import { useCallback, useContext, useEffect, useState } from "react";
import { useTarayiciMetinleri } from "../ajanTarayicisi/metinler";
import { KayitHatasi } from "../ayarlar/GuvenlikSayfasi";
import { neden } from "../ayarlar/neden";
import { Anahtar, Grup, Satir } from "../ayarlar/parcalar";
import { DilBaglami } from "../dil/dil";
import { IkincilDugme } from "../ortak/Dugme";
import { Simge } from "../ortak/Simge";
import type { Istemci } from "../protokol/istemci";
import type { KeptLogin } from "../protokol/uretilen/KeptLogin";
import type { LoginListing } from "../protokol/uretilen/LoginListing";
import type { LoginRequest } from "../protokol/uretilen/LoginRequest";
import { RutinPenceresi } from "../rutin/RutinPenceresi";
import { KayitFormu } from "./KayitFormu";
import { useKasaMetinleri } from "./metinler";
import "../rutin/rutin.css";
import "./girisKasasi.css";

/** An agent fills in while the page is open; the core says so only when it is asked. */
export const BAKMA_ARASI_MS = 5_000;

interface GirisKasasiProps {
  cekirdek: Pick<Istemci, "istek">;
  /** What the design's sample draws. */
  ilkListe?: LoginListing;
  ilkUyari?: boolean;
}

/** The logins an agent may have filled in without seeing them (v5f.py `kasa`). */
export function GirisKasasi({ cekirdek, ilkListe, ilkUyari = false }: GirisKasasiProps) {
  const m = useKasaMetinleri();
  const { herZamanAcik } = useTarayiciMetinleri();
  const dil = useContext(DilBaglami);
  const [liste, setListe] = useState<LoginListing | null>(ilkListe ?? null);
  const [soruyor, setSoruyor] = useState(ilkUyari);
  const [ekliyor, setEkliyor] = useState(false);
  const [silinecek, setSilinecek] = useState<KeptLogin | null>(null);
  const [bekliyor, setBekliyor] = useState(false);
  const [hata, setHata] = useState<{ baslik: string; neden: string } | null>(null);

  const sor = useCallback(
    async (request: LoginRequest) => {
      const cevap = await cekirdek.istek({ method: "logins", params: { request } });
      if (cevap.type !== "logins") {
        return null;
      }
      if (cevap.reply.kind === "listing") {
        setListe(cevap.reply.listing);
        return null;
      }
      return cevap.reply.refusal;
    },
    [cekirdek],
  );

  const acik = liste?.on === true;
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
  }, [sor, ilkListe, acik, m.okunamadi]);

  /** Whether it was done. */
  const yap = async (request: LoginRequest): Promise<boolean> => {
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
  const saat = (ms: number) =>
    new Date(ms).toLocaleTimeString(dil, { hour: "2-digit", minute: "2-digit" });
  const kayitlar = liste?.logins ?? [];

  return (
    <>
      {hata && <KayitHatasi {...hata} />}
      <Grup baslik={m.baslik}>
        <Satir
          ad={m.baslik}
          aciklama={acik && !liste.browser_on ? `${m.aciklama} ${m.tarayiciKapali}` : m.aciklama}
        >
          <Anahtar
            etiket={m.baslik}
            acik={acik}
            bekliyor={bekliyor}
            kapali={liste === null}
            onDegistir={(ac) => (ac ? setSoruyor(true) : void yap({ kind: "switch", on: false }))}
          />
        </Satir>
        {(acik || kayitlar.length > 0) && (
          <section className="gks-bolum" aria-label={m.kayitlar}>
            <div className="gks-bas">
              <b>{m.kayitlar}</b>
              {acik && !ekliyor && (
                <button type="button" className="lnk" onClick={() => setEkliyor(true)}>
                  <Simge ad="plus" boyut={13} kalinlik={2} />
                  {m.kayitEkle}
                </button>
              )}
            </div>
            {!acik && <p className="help">{m.kapaliyken}</p>}
            {kayitlar.length === 0 && !ekliyor && <p className="help">{m.kayitYok}</p>}
            {kayitlar.length > 0 && (
              <ul>
                {kayitlar.map((kayit) => (
                  <li key={kayit.id} className="gks-kayit">
                    <b>{kayit.name}</b>
                    <span className="mono">{kayit.place}</span>
                    <span className="gks-alanlar">
                      <Simge ad="lock" boyut={13} />
                      {[kayit.has_username && m.kullaniciAdi, kayit.has_password && m.parolasi]
                        .filter(Boolean)
                        .join(", ")}
                    </span>
                    <button
                      type="button"
                      className="btn2 danger"
                      aria-label={m.kaydiKaldir(kayit.name)}
                      disabled={bekliyor}
                      onClick={() => setSilinecek(kayit)}
                    >
                      {m.kaldir}
                    </button>
                  </li>
                ))}
              </ul>
            )}
            {kayitlar.some((kayit) => kayit.is_local) && <p className="help">{m.yerelNot}</p>}
            {acik && ekliyor && (
              <KayitFormu
                bekliyor={bekliyor}
                onKaydet={async (login) => {
                  if (await yap({ kind: "add", login })) {
                    setEkliyor(false);
                  }
                }}
                onVazgec={() => {
                  setEkliyor(false);
                  setHata(null);
                }}
              />
            )}
          </section>
        )}
        {liste !== null && liste.fills.length > 0 && (
          <section className="gks-bolum" aria-label={m.sonDoldurmalar}>
            <b>{m.sonDoldurmalar}</b>
            <ul>
              {liste.fills.map((doldurma) => {
                const oldu = doldurma.outcome === "filled";
                return (
                  <li
                    key={`${doldurma.at_ms}-${doldurma.place}-${doldurma.outcome}`}
                    className={oldu ? "gks-olan" : "gks-olan gks-olmadi"}
                  >
                    <span className="mono faint">{saat(doldurma.at_ms)}</span>
                    <Simge ad={oldu ? "check" : "alert"} boyut={14} />
                    <span className="mono">{doldurma.place || m.yersiz}</span>
                    <span>{m.sonuclar[doldurma.outcome]}</span>
                  </li>
                );
              })}
            </ul>
          </section>
        )}
        {acik &&
          m.koruma.map(({ ad, aciklama }) => (
            <Satir key={ad} ad={ad} aciklama={aciklama}>
              <span className="pill">{herZamanAcik}</span>
            </Satir>
          ))}
      </Grup>
      {soruyor && (
        <RutinPenceresi
          simge="key"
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
            <span className="flbl">{m.korumalar}</span>
            {m.koruma.map(({ ad }) => (
              <div key={ad}>
                <Simge ad="check" boyut={14} kalinlik={2} />
                <span>{ad}</span>
              </div>
            ))}
          </div>
        </RutinPenceresi>
      )}
      {silinecek !== null && (
        <RutinPenceresi
          simge="key"
          baslik={m.silme.baslik}
          onKapat={() => setSilinecek(null)}
          onayDugmesi={
            <button
              type="button"
              className="btn2 danger"
              onClick={() => {
                setSilinecek(null);
                void yap({ kind: "remove", id: silinecek.id });
              }}
            >
              {m.kaldir}
            </button>
          }
        >
          <p className="gks-silme">{m.silme.metin(silinecek.name)}</p>
        </RutinPenceresi>
      )}
    </>
  );
}
