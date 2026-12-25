import { useContext, useId, useState } from "react";
import { SiradakiMetin } from "../alinti/AlintiliMetin";
import { DilBaglami } from "../dil/dil";
import { IkincilDugme, SimgeDugmesi } from "../ortak/Dugme";
import { Simge } from "../ortak/Simge";
import type { LaterHeld } from "../protokol/uretilen/LaterHeld";
import type { LaterMessage } from "../protokol/uretilen/LaterMessage";
import type { LaterRequest } from "../protokol/uretilen/LaterRequest";
import { RutinPenceresi } from "../rutin/RutinPenceresi";
import { useSonraMetinleri } from "./metinler";
import { anYaz, basHarf, ilkAlanlar, yazilanAn } from "./sonraDurumu";
import { ZamanAlanlari } from "./ZamanAlanlari";
import "./sonra.css";

interface SonrakiMesajlarProps {
  mesajlar: readonly LaterMessage[];
  /** Resolves to why nothing has changed, or `null` once it has. */
  onIste: (istek: LaterRequest) => Promise<string | null>;
  simdi: () => Date;
}

/** The messages that wait for their time, above the composer (v5a.py `saatli_mesaj`). */
export function SonrakiMesajlar({ mesajlar, onIste, simdi }: SonrakiMesajlarProps) {
  const m = useSonraMetinleri();
  const dil = useContext(DilBaglami);
  const [duzenlenen, setDuzenlenen] = useState<LaterMessage | null>(null);
  const [bekliyor, setBekliyor] = useState(false);
  const [sorun, setSorun] = useState<string | null>(null);
  const an = simdi();
  const yap = async (istek: LaterRequest) => {
    setBekliyor(true);
    setSorun(await onIste(istek));
    setBekliyor(false);
  };
  if (mesajlar.length === 0 && sorun === null) {
    return null;
  }
  return (
    <section className="x4a-queue" aria-label={m.baslik(mesajlar.length)}>
      {mesajlar.length > 0 && (
        <div className="x4a-qhead">
          <b>{m.baslik(mesajlar.length)}</b>
          <span className="sp" />
          <span>{m.burada}</span>
        </div>
      )}
      <ol className="x4a-qlist snr-liste">
        {mesajlar.map((mesaj) => (
          <li key={mesaj.id}>
            <div className="x4a-qrow snr-satir">
              <Simge ad="saat" boyut={14} />
              <span className="mono snr-an">{basHarf(anYaz(mesaj.at_ms, an, dil), dil)}</span>
              <span className="x4a-qt" title={mesaj.text}>
                <SiradakiMetin metin={mesaj.text} />
              </span>
              <SimgeDugmesi
                simge="edit"
                boyut={14}
                etiket={m.duzenle}
                onClick={() => setDuzenlenen(mesaj)}
              />
              <IkincilDugme
                devreDisi={bekliyor}
                onClick={() => void yap({ kind: "cancel", id: mesaj.id })}
              >
                {m.iptal}
              </IkincilDugme>
            </div>
            {mesaj.held && (
              <div className="snr-tutulan">
                <Simge ad="alert" boyut={14} renk="var(--warn)" />
                <span className="snr-neden">
                  <Bekleyis neden={mesaj.held} an={an} />
                </span>
                {mesaj.held.kind !== "locked_by_policy" && (
                  <IkincilDugme
                    devreDisi={bekliyor}
                    onClick={() => void yap({ kind: "send_now", id: mesaj.id })}
                  >
                    {m.simdiGonder}
                  </IkincilDugme>
                )}
              </div>
            )}
          </li>
        ))}
      </ol>
      {sorun && (
        <p className="snr-sorun" role="alert">
          {sorun}
        </p>
      )}
      {duzenlenen && (
        <DuzenlemePenceresi
          mesaj={duzenlenen}
          simdi={simdi}
          onIste={onIste}
          onKapat={() => setDuzenlenen(null)}
        />
      )}
    </section>
  );
}

function Bekleyis({ neden, an }: { neden: LaterHeld; an: Date }) {
  const m = useSonraMetinleri();
  const dil = useContext(DilBaglami);
  if (neden.kind !== "quota") {
    return m.tutulan[neden.kind];
  }
  const { resets_at_ms } = neden.quota;
  return m.kotaBekler(resets_at_ms === null ? null : anYaz(resets_at_ms, an, dil));
}

interface DuzenlemePenceresiProps {
  mesaj: LaterMessage;
  simdi: () => Date;
  onIste: SonrakiMesajlarProps["onIste"];
  onKapat: () => void;
}

function DuzenlemePenceresi({ mesaj, simdi, onIste, onKapat }: DuzenlemePenceresiProps) {
  const m = useSonraMetinleri();
  const metinKimligi = useId();
  const [metin, setMetin] = useState(mesaj.text);
  const [alan, setAlan] = useState(() => ilkAlanlar(mesaj.at_ms, simdi()));
  const [sorun, setSorun] = useState<string | null>(null);
  const [bekliyor, setBekliyor] = useState(false);
  const kaydet = async () => {
    const at_ms = yazilanAn(alan.gun, alan.saat, simdi());
    if (at_ms === null) {
      setSorun(m.redler.bad_time);
      return;
    }
    setBekliyor(true);
    const neden = await onIste({ kind: "edit", id: mesaj.id, text: metin, at_ms });
    if (neden === null) {
      onKapat();
      return;
    }
    setSorun(neden);
    setBekliyor(false);
  };
  return (
    <RutinPenceresi
      simge="saat"
      baslik={m.duzenleBaslik}
      onKapat={onKapat}
      onayDugmesi={
        <IkincilDugme cesit="birincil" devreDisi={bekliyor} onClick={() => void kaydet()}>
          {m.kaydet}
        </IkincilDugme>
      }
    >
      <label className="flbl snr-etiket" htmlFor={metinKimligi}>
        {m.mesaj}
      </label>
      <textarea
        id={metinKimligi}
        className="inp snr-metin"
        value={metin}
        onChange={(olay) => setMetin(olay.target.value)}
      />
      <span className="flbl snr-etiket">{m.zaman}</span>
      <ZamanAlanlari alan={alan} onDegis={setAlan} onOnay={() => void kaydet()} simdi={simdi()} />
      {sorun && (
        <p className="dos-engel" role="alert">
          {sorun}
        </p>
      )}
    </RutinPenceresi>
  );
}
