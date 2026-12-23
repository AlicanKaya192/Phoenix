import { useState } from "react";
import { AJAN_ADLARI } from "../ortak/ajanlar";
import { Simge } from "../ortak/Simge";
import type { RoutingHeld } from "../protokol/uretilen/RoutingHeld";
import type { RoutingQuestion } from "../protokol/uretilen/RoutingQuestion";
import { useRakamTuslari } from "../sohbet/useRakamTuslari";
import { hedefAdi, siraNo, sorunMetni } from "./kural";
import { useYonlendirmeMetinleri } from "./metinler";
import "./yonlendirme.css";

interface TutulanKartiProps {
  tutulan: RoutingHeld;
  /** The message would start a session rather than go on with one. */
  yeni: boolean;
  /** Whether it answers the 1 and 2 keys; another card may wait for them. */
  etkin: boolean;
  onYanit?: (kabul: boolean) => Promise<void>;
  onKurallar?: () => void;
}

/** Why a message was not sent: the question a rule raised, or what keeps it from being followed. */
export function TutulanKarti({ tutulan, yeni, etkin, onYanit, onKurallar }: TutulanKartiProps) {
  const m = useYonlendirmeMetinleri();
  if (tutulan.why === "asks") {
    return (
      <YukseltmeKarti
        // Another question is another card: it starts with nothing pressed.
        key={tutulan.question.fingerprint}
        soru={tutulan.question}
        yeni={yeni}
        etkin={etkin}
        onYanit={onYanit}
      />
    );
  }
  const { rule, to, problem } = tutulan;
  return (
    <fieldset className="perm x4a-warn ynl-kart" aria-label={m.kart.durdu} role="alert">
      <div className="phead ynl-bas">
        <Simge ad="alert" boyut={16} renk="var(--warn)" />
        <b>{m.kart.durdu}</b>
        <span className="sp" />
        <span className="faint ynl-kural">
          {rule ? m.kart.kural(siraNo(rule.number), rule.name) : m.hicbiri}
        </span>
      </div>
      <p className="ynl-metin">{sorunMetni(m, problem, to)}</p>
      <span className="help">{m.kart.durduNotu}</span>
      {onKurallar && (
        <div className="x4a-act">
          <button type="button" className="btn2" onClick={onKurallar}>
            {m.kart.kurallariAc}
          </button>
        </div>
      )}
    </fieldset>
  );
}

interface YukseltmeKartiProps extends Pick<TutulanKartiProps, "yeni" | "etkin" | "onYanit"> {
  soru: RoutingQuestion;
}

/** Asks before a more expensive model (v5e.py `yonlendirme`). Only the user's order says what that is. */
function YukseltmeKarti({ soru, yeni, etkin, onYanit }: YukseltmeKartiProps) {
  const m = useYonlendirmeMetinleri();
  const [vurgu, setVurgu] = useState(0);
  const [gonderiliyor, setGonderiliyor] = useState(false);
  const { rule, from, to } = soru;
  const [once, sonra] = [hedefAdi(m, from), hedefAdi(m, to)];
  // In a sentence an agent without a named model goes by its own name.
  const kisa = (hedef: typeof from | typeof to) =>
    hedef.model === null ? AJAN_ADLARI[hedef.agent].ad : hedefAdi(m, hedef);
  const secenekler = [
    { kabul: true, metin: m.kart.evet(kisa(to)) },
    {
      kabul: false,
      metin: yeni ? m.kart.hayirYeni(kisa(from)) : m.kart.hayir(kisa(from)),
    },
  ];
  const yanitlanabilir = onYanit !== undefined && !gonderiliyor;

  const yanitla = async (kabul: boolean) => {
    if (!yanitlanabilir) {
      return;
    }
    setGonderiliyor(true);
    try {
      await onYanit(kabul);
    } finally {
      setGonderiliyor(false);
    }
  };
  useRakamTuslari(etkin && yanitlanabilir, (sira) => {
    const secenek = secenekler[sira];
    if (secenek) {
      void yanitla(secenek.kabul);
    }
    return secenek !== undefined;
  });

  return (
    <fieldset className="perm ynl-kart" aria-label={m.kart.baslik}>
      <div className="phead ynl-bas">
        <Simge ad="alert" boyut={16} renk="var(--accent)" />
        <b>{m.kart.baslik}</b>
        <span className="sp" />
        <span className="faint ynl-kural">{m.kart.kural(siraNo(rule.number), rule.name)}</span>
      </div>
      <div className="ynl-degisim">
        <span>{once}</span>
        <Simge ad="arrow" boyut={14} />
        <b>{sonra}</b>
        <span className="faint">
          {from.tier
            ? m.kart.kademe(m.kademeler[from.tier], m.kademeler[to.tier])
            : m.kart.kademesiz(m.kademeler[to.tier])}
        </span>
      </div>
      <div className="opts">
        {secenekler.map(({ kabul, metin }, sira) => (
          <button
            key={metin}
            type="button"
            className={sira === vurgu ? "opt sel" : "opt"}
            disabled={!yanitlanabilir}
            onClick={() => void yanitla(kabul)}
            onMouseEnter={() => setVurgu(sira)}
            onFocus={() => setVurgu(sira)}
          >
            <span className="k">{sira + 1}</span>
            <span className="ynl-secenek">{metin}</span>
          </button>
        ))}
      </div>
      <span className="help">{m.kart.not}</span>
    </fieldset>
  );
}
