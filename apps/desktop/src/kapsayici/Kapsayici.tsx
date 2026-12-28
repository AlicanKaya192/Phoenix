import { type FormEvent, type ReactNode, useCallback, useEffect, useState } from "react";
import { KayitHatasi } from "../ayarlar/GuvenlikSayfasi";
import { neden } from "../ayarlar/neden";
import { Anahtar, Grup, Satir, Secim } from "../ayarlar/parcalar";
import { AJAN_ADLARI } from "../ortak/ajanlar";
import { SimgeDugmesi } from "../ortak/Dugme";
import { Simge } from "../ortak/Simge";
import type { Istemci } from "../protokol/istemci";
import type { ContainedAgent } from "../protokol/uretilen/ContainedAgent";
import type { ContainerReply } from "../protokol/uretilen/ContainerReply";
import type { ContainerRequest } from "../protokol/uretilen/ContainerRequest";
import type { ContainerSignIn } from "../protokol/uretilen/ContainerSignIn";
import type { ContainerState } from "../protokol/uretilen/ContainerState";
import { RutinPenceresi } from "../rutin/RutinPenceresi";
import type { Kabuk } from "../uygulama/kabuk";
import { useKapsayiciMetinleri } from "./metinler";
import "./kapsayici.css";

const YOLLAR: readonly ContainerSignIn[] = ["key", "own"];
/** How often it is asked how far an image is. */
const HAZIRLIK_ARALIGI = 2000;

interface KapsayiciProps {
  cekirdek: Pick<Istemci, "istek">;
  /** Opens the sign-in of a CLI in its container; absent where no terminal can be opened. */
  girisAc?: Kabuk["kapsayicidaGirisAc"];
  /** What the design's sample draws. */
  ilkDurum?: ContainerState;
  ilkSilme?: boolean;
}

/** Whether agents run in Docker containers, how each reaches its model, and where they may go. */
export function Kapsayici({ cekirdek, girisAc, ilkDurum, ilkSilme = false }: KapsayiciProps) {
  const m = useKapsayiciMetinleri();
  const [durum, setDurum] = useState<ContainerState | null>(ilkDurum ?? null);
  const [bekliyor, setBekliyor] = useState(false);
  const [soruyor, setSoruyor] = useState(ilkSilme);
  const [hata, setHata] = useState<{ baslik: string; neden: string } | null>(null);

  const sor = useCallback(
    async (request: ContainerRequest): Promise<ContainerReply | null> => {
      const cevap = await cekirdek.istek({ method: "container", params: { request } });
      return cevap.type === "container" ? cevap.reply : null;
    },
    [cekirdek],
  );

  useEffect(() => {
    if (ilkDurum) {
      return;
    }
    let gecerli = true;
    sor({ do: "look" })
      .then((cevap) => gecerli && cevap?.kind === "state" && setDurum(cevap.state))
      .catch((sorun: unknown) => gecerli && setHata({ baslik: m.okunamadi, neden: neden(sorun) }));
    return () => {
      gecerli = false;
    };
  }, [sor, ilkDurum, m.okunamadi]);

  const hazirlaniyor = durum?.agents.some(({ image }) => image.status === "building") ?? false;
  // Each answer is a new state, so the next question comes after it.
  // biome-ignore lint/correctness/useExhaustiveDependencies: `durum` is what starts the next wait
  useEffect(() => {
    if (!hazirlaniyor || ilkDurum) {
      return;
    }
    let gecerli = true;
    const sure = setTimeout(() => {
      sor({ do: "look" })
        .then((cevap) => gecerli && cevap?.kind === "state" && setDurum(cevap.state))
        // The next press of a button says what is wrong.
        .catch(() => {});
    }, HAZIRLIK_ARALIGI);
    return () => {
      gecerli = false;
      clearTimeout(sure);
    };
  }, [sor, ilkDurum, hazirlaniyor, durum]);

  /** Whether the core did it. */
  const yap = async (request: ContainerRequest): Promise<boolean> => {
    setBekliyor(true);
    setHata(null);
    try {
      let cevap = await sor(request);
      if (cevap?.kind === "sign_in_ready" && request.do === "sign_in") {
        await girisAc?.(request.agent, cevap.container);
        cevap = await sor({ do: "look" });
      }
      if (cevap?.kind === "state") {
        setDurum(cevap.state);
        return true;
      }
      if (cevap?.kind === "refused") {
        setHata({ baslik: m.degismedi, neden: m.sorun[cevap.refusal] });
      }
    } catch (sorun) {
      setHata({ baslik: m.degismedi, neden: neden(sorun) });
    } finally {
      setBekliyor(false);
    }
    return false;
  };

  if (durum === null) {
    return hata && <KayitHatasi {...hata} />;
  }
  const { on, engine, agents, hosts } = durum;
  const hazir = engine === "ready";
  return (
    <>
      {hata && <KayitHatasi {...hata} />}
      <Grup baslik={m.baslik}>
        <Satir ad={m.ayar} aciklama={engine === "ready" ? m.aciklama : m.motor[engine]}>
          {!hazir && (
            <button
              type="button"
              className="btn2"
              disabled={bekliyor}
              onClick={() => void yap({ do: "look" })}
            >
              {m.yenidenDenetle}
            </button>
          )}
          <Anahtar
            etiket={m.ayar}
            acik={on}
            bekliyor={bekliyor}
            // One that is on can always be turned off.
            kapali={!hazir && !on}
            onDegistir={(ac) => void yap({ do: "switch", on: ac })}
          />
        </Satir>
        {on && (
          <>
            <p className="kps-uyari">
              <Simge ad="alert" boyut={14} />
              <span>{m.uyari}</span>
            </p>
            {agents.map((ajan) => (
              <AjanSatirlari
                key={ajan.agent}
                ajan={ajan}
                motorHazir={hazir}
                bekliyor={bekliyor}
                terminalVar={girisAc !== undefined}
                onYap={yap}
              />
            ))}
            <Adresler adresler={hosts} bekliyor={bekliyor} onYap={yap} />
            <p className="kps-dip">{m.neler}</p>
            <Satir ad={m.temizle} aciklama={m.temizleAciklama}>
              <button
                type="button"
                className="btn2 danger"
                disabled={bekliyor || !hazir}
                onClick={() => setSoruyor(true)}
              >
                {m.sil}
              </button>
            </Satir>
          </>
        )}
      </Grup>
      {soruyor && (
        <RutinPenceresi
          simge="cop"
          baslik={m.temizlensinMi}
          onKapat={() => setSoruyor(false)}
          onayDugmesi={
            <button
              type="button"
              className="btn2 danger"
              onClick={() => {
                setSoruyor(false);
                void yap({ do: "clear" });
              }}
            >
              {m.sil}
            </button>
          }
        >
          <p className="rtn-ne">{m.temizleNe}</p>
        </RutinPenceresi>
      )}
    </>
  );
}

type Yap = (request: ContainerRequest) => Promise<boolean>;

interface AjanSatirlariProps {
  ajan: ContainedAgent;
  motorHazir: boolean;
  bekliyor: boolean;
  terminalVar: boolean;
  onYap: Yap;
}

function AjanSatirlari({ ajan, motorHazir, bekliyor, terminalVar, onYap }: AjanSatirlariProps) {
  const m = useKapsayiciMetinleri();
  const { agent, image, sign_in: yol } = ajan;
  const { ad } = AJAN_ADLARI[agent];
  const son = image.status === "building" || image.status === "failed" ? image.line : "";
  return (
    <>
      <Satir ad={ad} aciklama={m.imaj[image.status]}>
        {image.status !== "ready" && (
          <button
            type="button"
            className="btn2"
            aria-label={`${ad}: ${m.hazirla}`}
            disabled={bekliyor || !motorHazir || image.status === "building"}
            onClick={() => void onYap({ do: "build", agent })}
          >
            {image.status === "building"
              ? m.hazirlaniyor
              : image.status === "failed"
                ? m.yenidenDene
                : m.hazirla}
          </button>
        )}
      </Satir>
      {son !== "" && <p className="kps-son mono">{son}</p>}
      <Satir ad={m.giris(ad)} aciklama={m.girisAciklama[yol]}>
        <Secim
          etiket={m.giris(ad)}
          secenekler={YOLLAR.map((deger) => ({ deger, ad: m.girisYollari[deger] }))}
          secili={yol}
          bekliyor={bekliyor}
          onSec={(sign_in) => void onYap({ do: "choose_sign_in", agent, sign_in })}
        />
      </Satir>
      {yol === "key" ? (
        <AnahtarSatiri ad={ad} ajan={ajan} bekliyor={bekliyor} onYap={onYap} />
      ) : (
        <Satir ad={m.girisYollari.own} aciklama={m.girisDurumu[girisHali(ajan.signed_in)]}>
          {terminalVar && (
            <button
              type="button"
              className="btn2"
              aria-label={`${ad}: ${m.girisYap}`}
              disabled={bekliyor || !motorHazir || image.status !== "ready"}
              onClick={() => void onYap({ do: "sign_in", agent })}
            >
              <Simge ad="term" boyut={14} />
              {m.girisYap}
            </button>
          )}
        </Satir>
      )}
    </>
  );
}

function girisHali(girildi: boolean | null): "var" | "yok" | "bilinmiyor" {
  if (girildi === null) {
    return "bilinmiyor";
  }
  return girildi ? "var" : "yok";
}

interface AnahtarSatiriProps {
  ad: string;
  ajan: ContainedAgent;
  bekliyor: boolean;
  onYap: Yap;
}

function AnahtarSatiri({ ad, ajan, bekliyor, onYap }: AnahtarSatiriProps) {
  const m = useKapsayiciMetinleri();
  const { agent, has_key: varMi } = ajan;
  return (
    <Satir ad={m.anahtar} aciklama={varMi ? m.anahtarVar : m.anahtarYok}>
      {varMi ? (
        <button
          type="button"
          className="btn2"
          aria-label={`${ad}: ${m.kaldir}`}
          disabled={bekliyor}
          onClick={() => void onYap({ do: "remove_key", agent })}
        >
          {m.kaldir}
        </button>
      ) : (
        <TekAlan
          etiket={`${ad}: ${m.anahtar}`}
          ipucu={m.anahtar}
          gizli
          bekliyor={bekliyor}
          dugme={m.kaydet}
          onGonder={(key) => onYap({ do: "save_key", agent, key })}
        />
      )}
    </Satir>
  );
}

interface AdreslerProps {
  adresler: readonly string[];
  bekliyor: boolean;
  onYap: Yap;
}

function Adresler({ adresler, bekliyor, onYap }: AdreslerProps) {
  const m = useKapsayiciMetinleri();
  return (
    <>
      <Satir ad={m.cikis} aciklama={adresler.length === 0 ? m.cikisBos : m.cikisDolu}>
        <TekAlan
          etiket={m.adres}
          ipucu={m.adresIpucu}
          bekliyor={bekliyor}
          dugme={
            <>
              <Simge ad="plus" boyut={14} />
              {m.ekle}
            </>
          }
          onGonder={(host) => onYap({ do: "allow_host", host })}
        />
      </Satir>
      {adresler.length > 0 && (
        <ul className="kps-adresler" aria-label={m.cikis}>
          {adresler.map((adres) => (
            <li key={adres}>
              <span className="mono">{adres}</span>
              <SimgeDugmesi
                simge="x"
                etiket={m.adresiKaldir(adres)}
                onClick={() => void onYap({ do: "forget_host", host: adres })}
              />
            </li>
          ))}
        </ul>
      )}
    </>
  );
}

interface TekAlanProps {
  etiket: string;
  ipucu: string;
  /** What is typed is a secret. */
  gizli?: boolean;
  bekliyor: boolean;
  dugme: ReactNode;
  /** Whether it was taken; the field is emptied then. */
  onGonder: (metin: string) => Promise<boolean>;
}

function TekAlan({ etiket, ipucu, gizli = false, bekliyor, dugme, onGonder }: TekAlanProps) {
  const [metin, setMetin] = useState("");
  const gonder = async (olay: FormEvent) => {
    olay.preventDefault();
    if (metin.trim() !== "" && (await onGonder(metin.trim()))) {
      setMetin("");
    }
  };
  return (
    <form className="kps-alan" onSubmit={(olay) => void gonder(olay)}>
      <input
        className="inp mono"
        type={gizli ? "password" : "text"}
        aria-label={etiket}
        placeholder={ipucu}
        value={metin}
        autoComplete="off"
        spellCheck={false}
        onChange={(olay) => setMetin(olay.target.value)}
      />
      <button type="submit" className="btn2" disabled={bekliyor || metin.trim() === ""}>
        {dugme}
      </button>
    </form>
  );
}
