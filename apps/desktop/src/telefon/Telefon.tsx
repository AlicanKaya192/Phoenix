import { useCallback, useContext, useEffect, useState } from "react";
import { GevsetildiIsareti } from "../ayarlar/GevsetildiIsareti";
import { KayitHatasi } from "../ayarlar/GuvenlikSayfasi";
import { neden } from "../ayarlar/neden";
import { Anahtar, Grup, Satir } from "../ayarlar/parcalar";
import { DilBaglami } from "../dil/dil";
import { Simge } from "../ortak/Simge";
import { useKilitler } from "../politika/kilitler";
import type { Istemci } from "../protokol/istemci";
import type { PairedPhone } from "../protokol/uretilen/PairedPhone";
import type { PhoneReply } from "../protokol/uretilen/PhoneReply";
import type { PhoneRequest } from "../protokol/uretilen/PhoneRequest";
import type { PhoneState } from "../protokol/uretilen/PhoneState";
import { AcmaUyarisi } from "../yerelApi/AcmaUyarisi";
import { Eslesme } from "./Eslesme";
import { useTelefonMetinleri } from "./metinler";
import "../kopru/kopru.css";

export const TELEFON_YOK: PhoneState = {
  on: false,
  listens: false,
  shows_all: false,
  shown: [],
  phones: [],
  invitation: null,
};
/** A phone reads the code or goes away while the page is open. */
const YENIDEN_BAKMA_MS = 1500;

interface TelefonProps {
  cekirdek: Pick<Istemci, "istek">;
  /** What the design's sample draws. */
  ilkDurum?: PhoneState;
  ilkUyari?: boolean;
  simdi?: () => number;
}

/** The user's phones: none is let in until they turn it on and compare the codes. */
export function Telefon({ cekirdek, ilkDurum, ilkUyari = false, simdi }: TelefonProps) {
  const m = useTelefonMetinleri();
  const { uzak: kilit } = useKilitler();
  const [durum, setDurum] = useState<PhoneState>(ilkDurum ?? TELEFON_YOK);
  const [soruyor, setSoruyor] = useState(ilkUyari);
  /** The code the user has said yes to; another phone's would be another one. */
  const [onaylanan, setOnaylanan] = useState<string | null>(null);
  const [bekliyor, setBekliyor] = useState(false);
  const [hata, setHata] = useState<{ baslik: string; neden: string } | null>(null);
  const acik = durum.on && kilit === null;

  const sor = useCallback(
    async (request: PhoneRequest): Promise<PhoneReply | null> => {
      const cevap = await cekirdek.istek({ method: "phones", params: { request } });
      return cevap.type === "phones" ? cevap.reply : null;
    },
    [cekirdek],
  );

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
  const yap = async (request: PhoneRequest): Promise<boolean> => {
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

  const { invitation: davet, phones: telefonlar } = durum;
  const ayni = async () => {
    if (davet?.stage === "asked" && (await yap({ do: "codes_match" }))) {
      setOnaylanan(davet.code);
    }
  };
  return (
    <>
      {hata && <KayitHatasi {...hata} />}
      <Grup baslik={m.baslik}>
        <Satir
          ad={m.ayar}
          aciklama={m.aciklama}
          kilit={kilit}
          isaret={acik && <GevsetildiIsareti />}
        >
          <Anahtar
            etiket={m.ayar}
            acik={acik}
            bekliyor={bekliyor}
            onDegistir={(on) => (on ? setSoruyor(true) : void yap({ do: "switch", on: false }))}
          />
        </Satir>
        {acik && (
          <Satir ad={m.hepsi} aciklama={m.hepsiAciklama}>
            <Anahtar
              etiket={m.hepsi}
              acik={durum.shows_all}
              bekliyor={bekliyor}
              onDegistir={(on) => void yap({ do: "show_all", on })}
            />
          </Satir>
        )}
        {acik && !durum.listens && (
          <p className="kpr-dip kpr-sorun" role="status">
            <Simge ad="alert" boyut={13} />
            {m.kapiYok}
          </p>
        )}
        <p className="kpr-dip">
          <Simge ad="lock" boyut={13} />
          {acik ? m.not : m.duvar}
        </p>
      </Grup>
      {acik && (
        <Grup baslik={m.telefonlar}>
          {davet ? (
            <Eslesme
              davet={davet}
              bekliyor={bekliyor}
              onaylandi={davet.stage === "asked" && davet.code === onaylanan}
              onAyni={() => void ayni()}
              onVazgec={() => void yap({ do: "cancel_invitation" })}
              simdi={simdi}
            />
          ) : (
            <Satir ad={m.ekle} aciklama={m.ekleAciklama}>
              <button
                type="button"
                className="btn2 pri"
                disabled={bekliyor || !durum.listens}
                onClick={() => void yap({ do: "invite" })}
              >
                {m.kodGoster}
              </button>
            </Satir>
          )}
          {telefonlar.map((telefon) => (
            <TelefonSatirlari
              key={telefon.id}
              telefon={telefon}
              bekliyor={bekliyor}
              onYap={(request) => void yap(request)}
            />
          ))}
        </Grup>
      )}
      {soruyor && (
        <AcmaUyarisi
          metin={m.uyari}
          simge="phone"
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

interface TelefonSatirlariProps {
  telefon: PairedPhone;
  bekliyor: boolean;
  onYap: (request: PhoneRequest) => void;
}

/** One phone, and what it may do beside reading. */
function TelefonSatirlari({ telefon, bekliyor, onYap }: TelefonSatirlariProps) {
  const m = useTelefonMetinleri();
  const dil = useContext(DilBaglami);
  const { id, name, rights, connected, last_seen_at_ms } = telefon;
  const sonGorulme = new Intl.DateTimeFormat(dil, { dateStyle: "medium", timeStyle: "short" });
  const yetki = (ad: string, aciklama: string, hak: keyof typeof rights) => (
    <Satir ad={ad} aciklama={aciklama} isaret={rights[hak] && <GevsetildiIsareti />}>
      <Anahtar
        etiket={`${name}: ${ad}`}
        acik={rights[hak]}
        bekliyor={bekliyor}
        onDegistir={(on) => onYap({ do: "set_rights", id, rights: { ...rights, [hak]: on } })}
      />
    </Satir>
  );
  return (
    <>
      <Satir
        ad={name || m.telefon}
        aciklama={connected ? m.bagli : m.sonGorulme(sonGorulme.format(last_seen_at_ms))}
      >
        <button
          type="button"
          className="btn2"
          aria-label={`${m.kaldir}: ${name}`}
          disabled={bekliyor}
          onClick={() => onYap({ do: "remove", id })}
        >
          {m.kaldir}
        </button>
      </Satir>
      {yetki(m.yazar, m.yazarAciklama, "writes")}
      {yetki(m.onaylar, m.onaylarAciklama, "answers")}
    </>
  );
}
