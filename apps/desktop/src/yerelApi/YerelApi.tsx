import { useCallback, useEffect, useState } from "react";
import { GevsetildiIsareti } from "../ayarlar/GevsetildiIsareti";
import { KayitHatasi } from "../ayarlar/GuvenlikSayfasi";
import { ayarKimligi } from "../ayarlar/guvenlik/ayarYeri";
import { neden } from "../ayarlar/neden";
import { Anahtar, Grup, Satir } from "../ayarlar/parcalar";
import { Simge } from "../ortak/Simge";
import { useKilitler } from "../politika/kilitler";
import type { Istemci } from "../protokol/istemci";
import type { ApiKey } from "../protokol/uretilen/ApiKey";
import type { LocalApiReply } from "../protokol/uretilen/LocalApiReply";
import type { LocalApiRequest } from "../protokol/uretilen/LocalApiRequest";
import type { LocalApiState } from "../protokol/uretilen/LocalApiState";
import { AcmaUyarisi } from "./AcmaUyarisi";
import { useYerelApiMetinleri } from "./metinler";
import "./yerelApi.css";

const ANAHTARLAR: readonly ApiKey[] = ["read", "notify"];
const KAPALI: LocalApiState = { on: false, address: null, keys: [] };
const BASLIK = "Authorization: Bearer …";
/** How long the button says that the key was copied. */
const KOPYALANDI_SURESI = 2000;
const NOKTALAR = Array.from({ length: 12 }, (_, sira) => sira);

interface YerelApiProps {
  cekirdek: Pick<Istemci, "istek">;
  /** What the design's sample draws. */
  ilkDurum?: LocalApiState;
  ilkUyari?: boolean;
}

/** The door for scripts of this computer: closed until the user opens it, with no key until they make one. */
export function YerelApi({ cekirdek, ilkDurum, ilkUyari = false }: YerelApiProps) {
  const m = useYerelApiMetinleri();
  const { yerelApi: kilit } = useKilitler();
  const [durum, setDurum] = useState<LocalApiState>(ilkDurum ?? KAPALI);
  const [soruyor, setSoruyor] = useState(ilkUyari);
  const [bekliyor, setBekliyor] = useState(false);
  const [kopyalanan, setKopyalanan] = useState<ApiKey | null>(null);
  const [hata, setHata] = useState<{ baslik: string; neden: string } | null>(null);

  const sor = useCallback(
    async (request: LocalApiRequest): Promise<LocalApiReply | null> => {
      const cevap = await cekirdek.istek({ method: "local_api", params: { request } });
      return cevap.type === "local_api" ? cevap.reply : null;
    },
    [cekirdek],
  );

  // Asked again when the policy file has changed what holds.
  // biome-ignore lint/correctness/useExhaustiveDependencies: the lock is what may have changed
  useEffect(() => {
    if (ilkDurum) {
      return;
    }
    let gecerli = true;
    sor({ do: "look" })
      .then((cevap) => {
        if (gecerli && cevap?.kind === "state") {
          setDurum(cevap.state);
        }
      })
      .catch((sorun: unknown) => gecerli && setHata({ baslik: m.okunamadi, neden: neden(sorun) }));
    return () => {
      gecerli = false;
    };
  }, [sor, ilkDurum, kilit, m.okunamadi]);

  useEffect(() => {
    if (kopyalanan === null) {
      return;
    }
    const sure = setTimeout(() => setKopyalanan(null), KOPYALANDI_SURESI);
    return () => clearTimeout(sure);
  }, [kopyalanan]);

  const yap = async (request: LocalApiRequest) => {
    setBekliyor(true);
    setHata(null);
    setKopyalanan(null);
    try {
      const cevap = await sor(request);
      if (cevap?.kind === "state") {
        setDurum(cevap.state);
      } else if (cevap?.kind === "refused") {
        setHata({ baslik: m.degismedi, neden: m.sorun[cevap.refusal] });
      } else if (cevap?.kind === "key" && request.do === "copy_key") {
        await navigator.clipboard.writeText(cevap.value);
        setKopyalanan(request.key);
      }
    } catch (sorun) {
      setHata({ baslik: m.degismedi, neden: neden(sorun) });
    } finally {
      setBekliyor(false);
    }
  };

  const acik = durum.on && kilit === null;
  return (
    <>
      {hata && <KayitHatasi {...hata} />}
      <Grup baslik={m.baslik}>
        <Satir
          ad={m.ayar}
          aciklama={m.aciklama}
          kilit={kilit}
          kimlik={ayarKimligi("yerelApi")}
          isaret={acik && <GevsetildiIsareti />}
        >
          <Anahtar
            etiket={m.ayar}
            acik={acik}
            bekliyor={bekliyor}
            onDegistir={(ac) => (ac ? setSoruyor(true) : void yap({ do: "switch", on: false }))}
          />
        </Satir>
        {acik && (
          <>
            <Satir ad={m.adres} aciklama={durum.address ? m.adresAciklama : m.portYok}>
              {durum.address && <span className="mono">{durum.address}</span>}
            </Satir>
            {ANAHTARLAR.map((key) => (
              <AnahtarSatiri
                key={key}
                anahtar={key}
                varMi={durum.keys.includes(key)}
                kopyalandi={kopyalanan === key}
                bekliyor={bekliyor}
                onYap={(is) => void yap({ do: is, key })}
              />
            ))}
            <div className="yap-sorulan">
              <p>{m.nasil(BASLIK)}</p>
              <ul>
                <Soru yol="/v1/status">{m.sorular.status}</Soru>
                <Soru yol="/v1/sessions">{m.sorular.sessions}</Soru>
                <Soru yol={`/v1/sessions/{${m.sohbetYeri}}/messages`}>{m.sorular.messages}</Soru>
                <Soru yol="/v1/events">{m.sorular.events}</Soru>
              </ul>
            </div>
            <p className="yap-dip">
              <Simge ad="lock" boyut={13} />
              {m.kasa}
            </p>
          </>
        )}
      </Grup>
      {soruyor && (
        <AcmaUyarisi
          metin={m.uyari}
          simge="term"
          onKapat={() => setSoruyor(false)}
          onAc={() => {
            setSoruyor(false);
            void yap({ do: "switch", on: true });
          }}
        />
      )}
    </>
  );
}

function Soru({ yol, children }: { yol: string; children: string }) {
  return (
    <li>
      <code className="mono">GET {yol}</code>
      <span>{children}</span>
    </li>
  );
}

interface AnahtarSatiriProps {
  anahtar: ApiKey;
  varMi: boolean;
  kopyalandi: boolean;
  bekliyor: boolean;
  onYap: (is: "make_key" | "remove_key" | "copy_key") => void;
}

function AnahtarSatiri({ anahtar, varMi, kopyalandi, bekliyor, onYap }: AnahtarSatiriProps) {
  const m = useYerelApiMetinleri();
  const { ad, aciklama } = m.anahtarlar[anahtar];
  const dugme = (is: "make_key" | "remove_key" | "copy_key", yazi: string, ipucu?: string) => (
    <button
      type="button"
      className="btn2"
      aria-label={`${ad}: ${yazi}`}
      title={ipucu}
      disabled={bekliyor}
      onClick={() => onYap(is)}
    >
      {yazi}
    </button>
  );
  return (
    <Satir ad={ad} aciklama={aciklama}>
      <div className="yap-anahtar">
        {varMi ? (
          <>
            <span className="yap-maske" aria-hidden="true">
              {NOKTALAR.map((sira) => (
                <i key={sira} />
              ))}
            </span>
            {dugme("copy_key", kopyalandi ? m.kopyalandi : m.kopyala)}
            {dugme("make_key", m.yenile, m.yenileIpucu)}
            {dugme("remove_key", m.kaldir)}
          </>
        ) : (
          <>
            <span className="yap-yok">{m.yok}</span>
            {dugme("make_key", m.olustur)}
          </>
        )}
      </div>
    </Satir>
  );
}
