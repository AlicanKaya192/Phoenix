import { type FormEvent, useCallback, useContext, useEffect, useState } from "react";
import { GevsetildiIsareti } from "../ayarlar/GevsetildiIsareti";
import { KayitHatasi } from "../ayarlar/GuvenlikSayfasi";
import { ayarKimligi } from "../ayarlar/guvenlik/ayarYeri";
import { neden } from "../ayarlar/neden";
import { Anahtar, Grup, Satir, Secim } from "../ayarlar/parcalar";
import { DilBaglami } from "../dil/dil";
import { AJAN_ADLARI, type AjanTuru } from "../ortak/ajanlar";
import { Simge } from "../ortak/Simge";
import { useKilitler } from "../politika/kilitler";
import type { Istemci } from "../protokol/istemci";
import type { BridgeReply } from "../protokol/uretilen/BridgeReply";
import type { BridgeRequest } from "../protokol/uretilen/BridgeRequest";
import type { BridgeState } from "../protokol/uretilen/BridgeState";
import { AcmaUyarisi } from "../yerelApi/AcmaUyarisi";
import { useKopruMetinleri } from "./metinler";
import "./kopru.css";

export const KOPRU_YOK: BridgeState = {
  on: false,
  bot: null,
  agent: "claude",
  folder: null,
  keeps_permissions: false,
  people: [],
  invitation: null,
  trouble: null,
};
const AJANLAR: readonly AjanTuru[] = ["claude", "codex", "gemini", "local"];
/** The agents that can be kept in a folder of their own (`can_confine` of the core). */
const PROJESIZ_CALISAN: ReadonlySet<AjanTuru> = new Set(["claude", "local"]);
/** Somebody may come in, or the line may break, while the page is open. */
const YENIDEN_BAKMA_MS = 3000;

interface KopruProps {
  cekirdek: Pick<Istemci, "istek">;
  /** Absent where no folder can be picked. */
  klasorSec?: () => Promise<string | null>;
  /** What the design's sample draws. */
  ilkDurum?: BridgeState;
  ilkUyari?: boolean;
}

/** The user's own bot, by which they write to an agent from their phone: off until they set it up. */
export function Kopru({ cekirdek, klasorSec, ilkDurum, ilkUyari = false }: KopruProps) {
  const m = useKopruMetinleri();
  const dil = useContext(DilBaglami);
  const { kopru: kilit } = useKilitler();
  const [durum, setDurum] = useState<BridgeState>(ilkDurum ?? KOPRU_YOK);
  const [belirtec, setBelirtec] = useState("");
  /** Whom a code is to be made for; `null` while nobody is being added. */
  const [eklenen, setEklenen] = useState<string | null>(null);
  const [soruyor, setSoruyor] = useState(ilkUyari);
  const [bekliyor, setBekliyor] = useState(false);
  const [hata, setHata] = useState<{ baslik: string; neden: string } | null>(null);

  const sor = useCallback(
    async (request: BridgeRequest): Promise<BridgeReply | null> => {
      const cevap = await cekirdek.istek({ method: "bridge", params: { request } });
      return cevap.type === "bridge" ? cevap.reply : null;
    },
    [cekirdek],
  );
  const acik = durum.on && kilit === null;

  // Asked again when the policy file has changed what holds, and as long as it is on.
  // biome-ignore lint/correctness/useExhaustiveDependencies: the lock is what may have changed
  useEffect(() => {
    if (ilkDurum) {
      return;
    }
    let gecerli = true;
    const bak = () =>
      sor({ do: "look" })
        .then((cevap) => {
          if (gecerli && cevap?.kind === "state") {
            setDurum(cevap.state);
          }
        })
        .catch(
          (sorun: unknown) => gecerli && setHata({ baslik: m.okunamadi, neden: neden(sorun) }),
        );
    void bak();
    const yenile = acik ? setInterval(() => void bak(), YENIDEN_BAKMA_MS) : undefined;
    return () => {
      gecerli = false;
      clearInterval(yenile);
    };
  }, [sor, ilkDurum, kilit, acik, m.okunamadi]);

  /** Whether it was done. */
  const yap = async (request: BridgeRequest): Promise<boolean> => {
    setBekliyor(true);
    setHata(null);
    try {
      const cevap = await sor(request);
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

  const belirteciKaydet = async (olay: FormEvent) => {
    olay.preventDefault();
    if (await yap({ do: "save_token", token: belirtec })) {
      setBelirtec("");
    }
  };

  const kodAl = async (olay: FormEvent) => {
    olay.preventDefault();
    if (eklenen !== null && (await yap({ do: "let_in", name: eklenen, is_user: false }))) {
      setEklenen(null);
    }
  };

  const klasorleBasla = async (agent: AjanTuru) => {
    const folder = await klasorSec?.();
    if (folder) {
      await yap({ do: "set_start", agent, folder });
    }
  };
  /** An agent that cannot work without a project gets one with the choice. */
  const ajanSec = (agent: AjanTuru) =>
    durum.folder === null && !PROJESIZ_CALISAN.has(agent)
      ? void klasorleBasla(agent)
      : void yap({ do: "set_start", agent, folder: durum.folder });

  const { bot, agent, folder, keeps_permissions, people, invitation, trouble } = durum;
  const kullaniciVar = people.some(({ is_user }) => is_user);
  const dugme = (yazi: string, onClick: () => void, etiket?: string) => (
    <button
      type="button"
      className="btn2"
      aria-label={etiket}
      disabled={bekliyor}
      onClick={onClick}
    >
      {yazi}
    </button>
  );
  return (
    <>
      {hata && <KayitHatasi {...hata} />}
      <Grup baslik={m.baslik}>
        <Satir
          ad={m.ayar}
          aciklama={bot === null ? `${m.aciklama} ${m.once}` : m.aciklama}
          kilit={kilit}
          kimlik={ayarKimligi("kopru")}
          isaret={acik && <GevsetildiIsareti />}
        >
          <Anahtar
            etiket={m.ayar}
            acik={acik}
            bekliyor={bekliyor}
            kapali={bot === null}
            onDegistir={(on) =>
              on ? setSoruyor(true) : void yap({ do: "switch", on: false, language: dil })
            }
          />
        </Satir>
        {kilit === null && (
          <>
            <Satir ad={m.bot} aciklama={bot === null ? m.botNasil : m.botAciklama}>
              {bot === null ? (
                <form className="kpr-satir" onSubmit={(olay) => void belirteciKaydet(olay)}>
                  <input
                    className="inp mono"
                    type="password"
                    aria-label={m.belirtec}
                    placeholder={m.belirtec}
                    value={belirtec}
                    autoComplete="off"
                    spellCheck={false}
                    onChange={(olay) => setBelirtec(olay.target.value)}
                  />
                  <button
                    type="submit"
                    className="btn2"
                    disabled={bekliyor || belirtec.trim() === ""}
                  >
                    {m.kaydet}
                  </button>
                </form>
              ) : (
                <div className="kpr-satir">
                  <span className="mono">@{bot}</span>
                  {dugme(m.kaldir, () => void yap({ do: "remove" }))}
                </div>
              )}
            </Satir>
            {bot !== null && (
              <>
                <Satir ad={m.baslangic} aciklama={folder ?? m.projesiz}>
                  <div className="kpr-satir">
                    <Secim
                      etiket={m.baslangic}
                      secili={agent}
                      secenekler={AJANLAR.map((deger) => ({ deger, ad: AJAN_ADLARI[deger].ad }))}
                      bekliyor={bekliyor}
                      onSec={ajanSec}
                    />
                    {klasorSec && dugme(m.klasorSec, () => void klasorleBasla(agent))}
                    {folder !== null &&
                      PROJESIZ_CALISAN.has(agent) &&
                      dugme(
                        m.projesizYap,
                        () => void yap({ do: "set_start", agent, folder: null }),
                      )}
                  </div>
                </Satir>
                {people.map(({ id, name, is_user }) => (
                  <Satir key={id} ad={name} aciklama={is_user ? m.sen : m.baskasi}>
                    {dugme(m.cikar, () => void yap({ do: "send_out", id }), `${m.cikar}: ${name}`)}
                  </Satir>
                ))}
                {kullaniciVar && (
                  <Satir
                    ad={m.izinler}
                    aciklama={m.izinlerAciklama}
                    isaret={acik && keeps_permissions && <GevsetildiIsareti />}
                  >
                    <Anahtar
                      etiket={m.izinler}
                      acik={keeps_permissions}
                      bekliyor={bekliyor}
                      onDegistir={(on) => void yap({ do: "keep_permissions", on })}
                    />
                  </Satir>
                )}
                {invitation ? (
                  <Satir ad={m.kod(invitation.name)} aciklama={m.kodNasil(bot)}>
                    <div className="kpr-satir">
                      <output className="kpr-kod mono" aria-label={m.kod(invitation.name)}>
                        {invitation.code}
                      </output>
                      {dugme(m.vazgec, () => void yap({ do: "cancel_let_in" }))}
                    </div>
                  </Satir>
                ) : (
                  <Satir
                    ad={kullaniciVar ? m.baskasiniEkle : m.kendiniEkle}
                    aciklama={kullaniciVar ? m.baskasiUyari : m.kendiniEkleAciklama}
                  >
                    {!kullaniciVar ? (
                      dugme(m.kodAl, () => void yap({ do: "let_in", name: m.ben, is_user: true }))
                    ) : eklenen === null ? (
                      dugme(m.ekle, () => setEklenen(""))
                    ) : (
                      <form className="kpr-satir" onSubmit={(olay) => void kodAl(olay)}>
                        <input
                          className="inp"
                          aria-label={m.adi}
                          placeholder={m.adi}
                          value={eklenen}
                          onChange={(olay) => setEklenen(olay.target.value)}
                        />
                        <button
                          type="submit"
                          className="btn2"
                          disabled={bekliyor || eklenen.trim() === ""}
                        >
                          {m.kodAl}
                        </button>
                        {dugme(m.vazgec, () => setEklenen(null))}
                      </form>
                    )}
                  </Satir>
                )}
              </>
            )}
            {trouble && (
              <p className="kpr-dip kpr-sorun" role="status">
                <Simge ad="alert" boyut={13} />
                {m.aksaklik[trouble]}
              </p>
            )}
            <p className="kpr-dip">
              <Simge ad="lock" boyut={13} />
              {m.not}
            </p>
          </>
        )}
      </Grup>
      {soruyor && (
        <AcmaUyarisi
          metin={m.uyari}
          simge="phone"
          onKapat={() => setSoruyor(false)}
          onAc={() => {
            setSoruyor(false);
            void yap({ do: "switch", on: true, language: dil });
          }}
        />
      )}
    </>
  );
}
