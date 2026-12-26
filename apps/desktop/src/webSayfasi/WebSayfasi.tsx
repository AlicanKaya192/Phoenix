import { useCallback, useContext, useEffect, useState } from "react";
import { GevsetildiIsareti } from "../ayarlar/GevsetildiIsareti";
import { KayitHatasi } from "../ayarlar/GuvenlikSayfasi";
import { ayarKimligi } from "../ayarlar/guvenlik/ayarYeri";
import { neden } from "../ayarlar/neden";
import { Anahtar, Grup, Satir } from "../ayarlar/parcalar";
import { DilBaglami } from "../dil/dil";
import { useKilitler } from "../politika/kilitler";
import type { Istemci } from "../protokol/istemci";
import type { WebPageReply } from "../protokol/uretilen/WebPageReply";
import type { WebPageRequest } from "../protokol/uretilen/WebPageRequest";
import type { WebPageState } from "../protokol/uretilen/WebPageState";
import { savedThemeChoice } from "../tema/tema";
import type { WebSayfasiKabugu } from "../uygulama/kabuk";
import { AcmaUyarisi } from "../yerelApi/AcmaUyarisi";
import { useWebSayfasiMetinleri } from "./metinler";
import { davetAdresi } from "./tarayiciKabugu";
import "./webSayfasi.css";

const KAPALI: WebPageState = { on: false, decides: false, address: null, tabs: 0 };

interface WebSayfasiProps {
  cekirdek: Pick<Istemci, "istek">;
  kabuk: WebSayfasiKabugu;
  /** What the design's sample draws. */
  ilkDurum?: WebPageState;
  ilkUyari?: boolean;
}

/** Phoenix in a tab of the user's browser: closed until they open it, and each tab let in by them. */
export function WebSayfasi({ cekirdek, kabuk, ilkDurum, ilkUyari = false }: WebSayfasiProps) {
  const m = useWebSayfasiMetinleri();
  const dil = useContext(DilBaglami);
  const { webSayfasi: kilit } = useKilitler();
  const [durum, setDurum] = useState<WebPageState>(ilkDurum ?? KAPALI);
  const [soruyor, setSoruyor] = useState(ilkUyari);
  const [bekliyor, setBekliyor] = useState(false);
  const [hata, setHata] = useState<{ baslik: string; neden: string } | null>(null);

  const sor = useCallback(
    async (request: WebPageRequest): Promise<WebPageReply | null> => {
      const cevap = await cekirdek.istek({ method: "web_page", params: { request } });
      return cevap.type === "web_page" ? cevap.reply : null;
    },
    [cekirdek],
  );

  const bak = useCallback(async () => {
    const cevap = await sor({ do: "look" });
    if (cevap?.kind === "state") {
      setDurum(cevap.state);
    }
  }, [sor]);

  // Asked again when the policy file has changed what holds, and when the user
  // comes back from the browser, where a tab may have been let in.
  // biome-ignore lint/correctness/useExhaustiveDependencies: the lock is what may have changed
  useEffect(() => {
    if (ilkDurum) {
      return;
    }
    const yenile = () =>
      void bak().catch((sorun: unknown) => setHata({ baslik: m.okunamadi, neden: neden(sorun) }));
    yenile();
    window.addEventListener("focus", yenile);
    return () => window.removeEventListener("focus", yenile);
  }, [bak, ilkDurum, kilit, m.okunamadi]);

  /** Does `is` and shows why, if it was not done. */
  const yap = async (is: () => Promise<WebPageReply | null>, baslik = m.degismedi) => {
    setBekliyor(true);
    setHata(null);
    try {
      const cevap = await is();
      if (cevap?.kind === "state") {
        setDurum(cevap.state);
      } else if (cevap?.kind === "refused") {
        setHata({ baslik, neden: m.sorun[cevap.refusal] });
      }
    } catch (sorun) {
      setHata({ baslik, neden: neden(sorun) });
    } finally {
      setBekliyor(false);
    }
  };

  const erisimiAc = () =>
    yap(async () => {
      // The core gives out only files that are there.
      await kabuk.hazirla();
      return sor({ do: "switch", on: true });
    });

  const sekmeAc = () =>
    yap(async () => {
      const cevap = await sor({ do: "invite" });
      if (cevap?.kind === "invitation") {
        await kabuk.ac(davetAdresi(cevap.url, dil, savedThemeChoice()));
      }
      return cevap;
    }, m.acilamadi);

  const acik = durum.on && kilit === null;
  return (
    <>
      {hata && <KayitHatasi {...hata} />}
      <Grup baslik={m.baslik}>
        <Satir
          ad={m.ayar}
          aciklama={m.aciklama}
          kilit={kilit}
          kimlik={ayarKimligi("webSayfasi")}
          isaret={acik && <GevsetildiIsareti />}
        >
          <Anahtar
            etiket={m.ayar}
            acik={acik}
            bekliyor={bekliyor}
            onDegistir={(ac) =>
              ac ? setSoruyor(true) : void yap(() => sor({ do: "switch", on: false }))
            }
          />
        </Satir>
        {acik && (
          <>
            <Satir
              ad={m.adres}
              aciklama={durum.address ? m.adresAciklama(durum.address) : m.portYok}
            >
              {durum.address && (
                <button
                  type="button"
                  className="btn2 pri wsy-dugme"
                  disabled={bekliyor}
                  onClick={() => void sekmeAc()}
                >
                  {m.ac}
                </button>
              )}
            </Satir>
            <Satir
              ad={m.karar}
              aciklama={m.kararAciklama}
              isaret={durum.decides && <GevsetildiIsareti />}
            >
              <Anahtar
                etiket={m.karar}
                acik={durum.decides}
                bekliyor={bekliyor}
                onDegistir={(on) => void yap(() => sor({ do: "let_decide", on }))}
              />
            </Satir>
            {durum.tabs > 0 && (
              <Satir ad={m.sekmeler(durum.tabs)} aciklama={m.sekmelerAciklama}>
                <button
                  type="button"
                  className="btn2 wsy-dugme"
                  disabled={bekliyor}
                  onClick={() => void yap(() => sor({ do: "send_away" }))}
                >
                  {m.cikar}
                </button>
              </Satir>
            )}
          </>
        )}
      </Grup>
      {soruyor && (
        <AcmaUyarisi
          metin={m.uyari}
          simge="globe"
          onKapat={() => setSoruyor(false)}
          onAc={() => {
            setSoruyor(false);
            void erisimiAc();
          }}
        />
      )}
    </>
  );
}
