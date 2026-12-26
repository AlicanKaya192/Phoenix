import { useState } from "react";
import { IkincilDugme } from "../ortak/Dugme";
import { Simge } from "../ortak/Simge";
import type { Recipe } from "../protokol/uretilen/Recipe";
import { RutinPenceresi } from "../rutin/RutinPenceresi";
import { useTarifMetinleri } from "./metinler";
import { sorunYaz } from "./sorun";

interface IceAktarPenceresiProps {
  tarif: Recipe;
  /** What the file was called where the user took it from. */
  dosya: string;
  /** One with its name is here already. */
  yerine: boolean;
  /** How deep recipes may go. */
  sinir: number;
  /** Resolves to why it was not kept. */
  onAktar: () => Promise<string | null>;
  onKapat: () => void;
}

/** The whole text of a file from elsewhere, before it is kept (v5a.py `tarif_ice_al`). */
export function IceAktarPenceresi({
  tarif,
  dosya,
  yerine,
  sinir,
  onAktar,
  onKapat,
}: IceAktarPenceresiProps) {
  const m = useTarifMetinleri();
  const p = m.pencere;
  const [sorun, setSorun] = useState<string | null>(null);
  const [bekliyor, setBekliyor] = useState(false);
  const komutlar = tarif.steps.flatMap((adim) =>
    adim.kind === "work" && adim.command ? [adim.command] : [],
  );
  const okunmaz = tarif.problem?.kind === "unreadable";
  const aktar = async () => {
    setBekliyor(true);
    const neden = await onAktar();
    if (neden !== null) {
      setSorun(neden);
      setBekliyor(false);
    }
  };
  return (
    <RutinPenceresi
      simge="aktar"
      baslik={p.iceBaslik}
      onKapat={onKapat}
      onayDugmesi={
        <IkincilDugme cesit="birincil" devreDisi={bekliyor || okunmaz} onClick={() => void aktar()}>
          {p.aktar}
        </IkincilDugme>
      }
    >
      <div className="trf-kaynak">
        <Simge ad="file" boyut={14} />
        <span className="mono tet-kesik">{dosya}</span>
      </div>
      <div className="trf-dis">
        <div className="trf-disbas">
          <span className="tag">{p.disaridan}</span>
          <span className="faint">{p.tamMetin}</span>
        </div>
        {/* biome-ignore lint/a11y/noNoninteractiveTabindex: a long text scrolls with the keys */}
        <pre className="mono" tabIndex={0}>
          {tarif.text}
        </pre>
      </div>
      <div className="rtn-koruma">
        {!okunmaz && <Denetim iyi>{p.okundu(tarif.step_count || tarif.steps.length)}</Denetim>}
        {tarif.depth > 0 && (
          <>
            <Denetim iyi>{p.derinlik(tarif.depth, sinir)}</Denetim>
            <Denetim iyi>{p.donguYok}</Denetim>
          </>
        )}
        {tarif.problem && <Denetim>{sorunYaz(m.sorunlar, tarif.problem)}</Denetim>}
        {komutlar.map((komut) => (
          <Denetim key={komut}>{p.komut(komut)}</Denetim>
        ))}
        {yerine && <Denetim>{p.yerine(tarif.name)}</Denetim>}
      </div>
      <p className="help">{p.not}</p>
      {sorun && (
        <p className="dos-engel" role="alert">
          {sorun}
        </p>
      )}
    </RutinPenceresi>
  );
}

function Denetim({ iyi = false, children }: { iyi?: boolean; children: string }) {
  return (
    <div className={iyi ? undefined : "trf-dikkat"}>
      <Simge ad={iyi ? "check" : "alert"} boyut={14} kalinlik={2} />
      <span>{children}</span>
    </div>
  );
}

interface TarifOnayiProps {
  tarif: Recipe;
  onOnayla: () => Promise<string | null>;
  onKapat: () => void;
}

/** Every step stands there by itself, and the recipe is approved with the last of them. */
export function TarifOnayi({ tarif, onOnayla, onKapat }: TarifOnayiProps) {
  const m = useTarifMetinleri();
  const p = m.pencere;
  const [sira, setSira] = useState(0);
  const [sorun, setSorun] = useState<string | null>(null);
  const [bekliyor, setBekliyor] = useState(false);
  const adim = tarif.steps[sira];
  const son = sira + 1 >= tarif.steps.length;
  const ilerle = async () => {
    if (!son) {
      setSira(sira + 1);
      return;
    }
    if (tarif.approved) {
      onKapat();
      return;
    }
    setBekliyor(true);
    const neden = await onOnayla();
    if (neden === null) {
      onKapat();
      return;
    }
    setSorun(neden);
    setBekliyor(false);
  };
  return (
    <RutinPenceresi
      simge="check"
      baslik={tarif.approved ? tarif.name : p.onayBaslik(tarif.name)}
      onKapat={onKapat}
      onayDugmesi={
        <IkincilDugme cesit="birincil" devreDisi={bekliyor || !adim} onClick={() => void ilerle()}>
          {tarif.approved ? (son ? p.kapat : p.sonraki) : p.adimiOnayla}
        </IkincilDugme>
      }
    >
      {tarif.parameters.length > 0 && (
        <p className="rtn-soluk trf-deger">
          {tarif.parameters.map(({ name, usual }) => (
            <span key={name} className="mono">
              {`{${name}}`} = {usual || "—"}
            </span>
          ))}
        </p>
      )}
      {adim ? (
        <section
          className="trf-adim"
          aria-live="polite"
          aria-label={p.adimNo(sira + 1, tarif.steps.length)}
        >
          <span className="flbl">{p.adimNo(sira + 1, tarif.steps.length)}</span>
          {adim.kind === "work" ? (
            <>
              <b>{adim.agent}</b>
              <p>{adim.task}</p>
              {adim.command && (
                <>
                  <span className="flbl">{p.komutBaslik}</span>
                  <div className="cmd mono rtn-komut">{adim.command}</div>
                </>
              )}
            </>
          ) : (
            <p>{p.altTarif(adim.name)}</p>
          )}
        </section>
      ) : (
        tarif.problem && <p className="rtn-risk">{sorunYaz(m.sorunlar, tarif.problem)}</p>
      )}
      {sorun && (
        <p className="dos-engel" role="alert">
          {sorun}
        </p>
      )}
    </RutinPenceresi>
  );
}
