import { useId, useState } from "react";
import { AcilirSecim } from "../ayarlar/AcilirSecim";
import { IkincilDugme } from "../ortak/Dugme";
import type { Hook } from "../protokol/uretilen/Hook";
import type { HookDraft } from "../protokol/uretilen/HookDraft";
import type { HookEvent } from "../protokol/uretilen/HookEvent";
import type { TriggerRequest } from "../protokol/uretilen/TriggerRequest";
import { RutinPenceresi } from "../rutin/RutinPenceresi";
import { useTetikMetinleri } from "./metinler";
import { ProjeSecimi } from "./ProjeSecimi";

const OLAYLAR: readonly HookEvent[] = ["file_written", "turn_finished", "session_ended"];
/** What the core puts the written file in place of. */
const DOSYA = "{file}";

/** Resolves to why nothing has changed, or `null` once it has. */
export type TetikIstegi = (istek: TriggerRequest) => Promise<string | null>;

interface KancaPenceresiProps {
  /** The one to change; a new one without it. */
  kanca?: Hook;
  proje: string;
  projeler: readonly string[];
  onKlasorSec?: () => Promise<string | null>;
  onIste: TetikIstegi;
  onKapat: () => void;
}

function useGonderim(onIste: TetikIstegi, onKapat: () => void) {
  const [sorun, setSorun] = useState<string | null>(null);
  const [bekliyor, setBekliyor] = useState(false);
  const gonder = async (istek: TriggerRequest) => {
    setBekliyor(true);
    const neden = await onIste(istek);
    if (neden === null) {
      onKapat();
      return;
    }
    setSorun(neden);
    setBekliyor(false);
  };
  return { sorun, bekliyor, gonder };
}

/** The command stands there whole, so that adding it is approving it (v5a.py `tetikleyiciler`). */
export function KancaPenceresi({
  kanca,
  proje,
  projeler,
  onKlasorSec,
  onIste,
  onKapat,
}: KancaPenceresiProps) {
  const m = useTetikMetinleri();
  const komutKimligi = useId();
  const [taslak, setTaslak] = useState<HookDraft>(
    kanca?.draft ?? { event: "turn_finished", command: "", folder: proje },
  );
  const { sorun, bekliyor, gonder } = useGonderim(onIste, onKapat);
  return (
    <RutinPenceresi
      simge="simsek"
      baslik={kanca ? m.pencere.duzenleBaslik : m.pencere.ekleBaslik}
      onKapat={onKapat}
      onayDugmesi={
        <IkincilDugme
          cesit="birincil"
          devreDisi={bekliyor}
          onClick={() =>
            void gonder(
              kanca
                ? { kind: "edit_hook", id: kanca.id, draft: taslak }
                : { kind: "add_hook", draft: taslak },
            )
          }
        >
          {kanca ? m.pencere.kaydet : m.pencere.onaylaEkle}
        </IkincilDugme>
      }
    >
      <div className="tet-alan">
        <span className="flbl">{m.kanca.olay}</span>
        <AcilirSecim
          etiket={m.kanca.olay}
          secenekler={OLAYLAR.map((deger) => ({ deger, ad: m.kanca.olaylar[deger] }))}
          secili={taslak.event}
          onSec={(event) => setTaslak({ ...taslak, event })}
        />
      </div>
      <div className="tet-alan">
        <label className="flbl" htmlFor={komutKimligi}>
          {m.pencere.komut}
        </label>
        <textarea
          id={komutKimligi}
          className="inp mono tet-komut"
          spellCheck={false}
          value={taslak.command}
          onChange={(olay) => setTaslak({ ...taslak, command: olay.target.value })}
        />
        {taslak.event === "file_written" && (
          <span className="help">{m.pencere.dosyaIpucu(DOSYA)}</span>
        )}
      </div>
      <div className="tet-alan">
        <span className="flbl">{m.pencere.klasor}</span>
        <ProjeSecimi
          etiket={m.pencere.klasor}
          secili={taslak.folder}
          projeler={projeler}
          onSec={(folder) => setTaslak({ ...taslak, folder })}
          onKlasorSec={onKlasorSec}
        />
        {taslak.folder && <span className="mono faint tet-yol">{taslak.folder}</span>}
      </div>
      <p className="rtn-ne">
        {m.pencere.ne} {m.pencere.degisirse}
      </p>
      {sorun && (
        <p className="dos-engel" role="alert">
          {sorun}
        </p>
      )}
    </RutinPenceresi>
  );
}

interface OnayPenceresiProps {
  kanca: Hook;
  onIste: TetikIstegi;
  onKapat: () => void;
}

/** Approves exactly what it shows: the core refuses once the hook is another one. */
export function OnayPenceresi({ kanca, onIste, onKapat }: OnayPenceresiProps) {
  const m = useTetikMetinleri();
  const { sorun, bekliyor, gonder } = useGonderim(onIste, onKapat);
  const { event, command, folder } = kanca.draft;
  return (
    <RutinPenceresi
      simge="simsek"
      baslik={m.pencere.onayBaslik}
      onKapat={onKapat}
      onayDugmesi={
        <IkincilDugme
          cesit="birincil"
          devreDisi={bekliyor}
          onClick={() =>
            void gonder({
              kind: "approve_hook",
              id: kanca.id,
              fingerprint: kanca.fingerprint,
            })
          }
        >
          {m.pencere.onayla}
        </IkincilDugme>
      }
    >
      <div className="tet-alan">
        <span className="flbl">{m.kanca.olay}</span>
        <span>{m.kanca.olaylar[event]}</span>
      </div>
      <div className="tet-alan">
        <span className="flbl">{m.pencere.komut}</span>
        <div className="cmd mono rtn-komut">{command}</div>
      </div>
      <div className="tet-alan">
        <span className="flbl">{m.pencere.klasor}</span>
        <span className="mono tet-yol">{folder}</span>
      </div>
      <p className="rtn-ne">{m.pencere.ne}</p>
      {sorun && (
        <p className="dos-engel" role="alert">
          {sorun}
        </p>
      )}
    </RutinPenceresi>
  );
}
