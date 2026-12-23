import { type ReactNode, type RefObject, useId, useState } from "react";
import { SimgeDugmesi } from "../../ortak/Dugme";
import { odagiIcerideTut, useIlkOdak } from "../../ortak/pencereOdagi";
import { Simge } from "../../ortak/Simge";
import type { MergeApproval } from "../../protokol/uretilen/MergeApproval";
import type { MergeQueue } from "../../protokol/uretilen/MergeQueue";
import { type BirlestirmeVerisi, gorunur, kisaCommit } from "./birlestirmeVerisi";
import { EngelUyarisi } from "./EngelUyarisi";
import { useBirlestirmeMetinleri } from "./metinler";

const ILK_SURE_DK = 10;
const EN_UZUN_SURE_DK = 240;

type PencereEylemleri = Pick<BirlestirmeVerisi, "engel" | "bekliyor"> & { onIptal: () => void };

interface PencereKabuguProps {
  baslik: string;
  bekliyor: boolean;
  onIptal: () => void;
  children: ReactNode;
}

/** The dialog's frame (v5e.py `pencere`). What becomes of a request under way is still to be told. */
function PencereKabugu({ baslik, bekliyor, onIptal, children }: PencereKabuguProps) {
  const m = useBirlestirmeMetinleri();
  const kimlik = useId();
  const kapat = () => {
    if (!bekliyor) {
      onIptal();
    }
  };
  return (
    <div className="dos-perde">
      <div
        className="dos-pencere bk-pencere"
        role="dialog"
        aria-modal="true"
        data-odak="icinde"
        aria-labelledby={kimlik}
        onKeyDown={(olay) => {
          odagiIcerideTut(olay);
          if (olay.key === "Escape") {
            kapat();
          }
        }}
      >
        <div className="dos-pbas">
          <Simge ad="branch" boyut={16} />
          <h2 id={kimlik}>{baslik}</h2>
          <span className="sp" />
          <SimgeDugmesi simge="x" etiket={m.kapat} onClick={kapat} />
        </div>
        {children}
      </div>
    </div>
  );
}

interface IptalDugmesiProps {
  ref?: RefObject<HTMLButtonElement | null>;
  bekliyor: boolean;
  onIptal: () => void;
}

function IptalDugmesi({ ref, bekliyor, onIptal }: IptalDugmesiProps) {
  const m = useBirlestirmeMetinleri();
  return (
    <button
      ref={ref}
      type="button"
      className="btn2"
      aria-disabled={bekliyor || undefined}
      onClick={() => {
        if (!bekliyor) {
          onIptal();
        }
      }}
    >
      {m.iptal}
    </button>
  );
}

type KurmaPenceresiProps = PencereEylemleri &
  Pick<BirlestirmeVerisi, "onKur"> & { kuyruk: MergeQueue };

/** Switches the queue on with the user's own command, or changes it. */
export function KurmaPenceresi({ kuyruk, onKur, engel, bekliyor, onIptal }: KurmaPenceresiProps) {
  const m = useBirlestirmeMetinleri();
  const { setup, open_branch: acikDal, on: acik } = kuyruk;
  const [komut, setKomut] = useState(setup?.command ?? "");
  const [sure, setSure] = useState(String(setup?.limit_minutes ?? ILK_SURE_DK));
  const [hedef, setHedef] = useState(setup?.target ?? acikDal);
  const alan = useIlkOdak<HTMLInputElement>();
  const [komutKimligi, notKimligi, sureKimligi] = [useId(), useId(), useId()];
  const dakika = /^\d{1,3}$/.test(sure.trim()) ? Number(sure) : 0;
  const gecerli = hedef !== null && komut.trim() !== "" && dakika >= 1 && dakika <= EN_UZUN_SURE_DK;
  return (
    <PencereKabugu baslik={acik ? m.kur.ayarla : m.kur.ac} bekliyor={bekliyor} onIptal={onIptal}>
      <form
        className="bk-form"
        onSubmit={(olay) => {
          olay.preventDefault();
          if (gecerli && !bekliyor) {
            onKur({ target: hedef, command: komut.trim(), limit_minutes: dakika });
          }
        }}
      >
        <div className="bk-govde">
          <p className="bk-p">{m.kur.aciklama}</p>
          <div className="bk-uyari">
            <Simge ad="alert" boyut={14} />
            <span>{m.kur.uyari}</span>
          </div>
          <div className="field">
            <label className="flbl" htmlFor={komutKimligi}>
              {m.kur.komut}
            </label>
            <input
              ref={alan}
              id={komutKimligi}
              className="inp mono"
              value={komut}
              autoComplete="off"
              spellCheck={false}
              aria-describedby={notKimligi}
              onChange={(olay) => setKomut(olay.target.value)}
            />
            <span id={notKimligi} className="help bk-not">
              {m.kur.komutNotu}
            </span>
          </div>
          <div className="bk-iki">
            <div className="field">
              <label className="flbl" htmlFor={sureKimligi}>
                {m.kur.sure}
              </label>
              <input
                id={sureKimligi}
                className="inp mono"
                inputMode="numeric"
                value={sure}
                autoComplete="off"
                onChange={(olay) => setSure(olay.target.value)}
              />
            </div>
            <div className="field">
              <span className="flbl">{m.kur.anaDal}</span>
              {hedef === null ? (
                <span className="help" role="alert">
                  {m.kur.dalsiz}
                </span>
              ) : (
                <span className="bk-hedef mono" title={gorunur(hedef)}>
                  <Simge ad="branch" boyut={14} />
                  <span className="dos-ad">{gorunur(hedef)}</span>
                </span>
              )}
              {acikDal !== null && hedef !== null && acikDal !== hedef && (
                <button type="button" className="lnk bk-kes" onClick={() => setHedef(acikDal)}>
                  {m.kur.bunuKullan(gorunur(acikDal))}
                </button>
              )}
            </div>
          </div>
        </div>
        <EngelUyarisi engel={engel} />
        <div className="dos-dugmeler">
          <IptalDugmesi bekliyor={bekliyor} onIptal={onIptal} />
          <button
            type="submit"
            className="btn2 pri"
            disabled={!gecerli}
            aria-disabled={bekliyor || undefined}
          >
            {acik ? m.kur.kaydet : m.kur.onay}
          </button>
        </div>
      </form>
    </PencereKabugu>
  );
}

type OnayPenceresiProps = PencereEylemleri &
  Pick<BirlestirmeVerisi, "onOnayla"> & {
    kuyruk: MergeQueue;
    /** What the user is asked about; it does not change while the dialog is open. */
    onay: MergeApproval;
    /** The agent that worked on a branch. */
    ajan: (dal: string) => ReactNode;
  };

/** Shows exactly what the target would get, and where it is now; only a yes here writes it. */
export function OnayPenceresi({
  kuyruk,
  onay,
  ajan,
  onOnayla,
  engel,
  bekliyor,
  onIptal,
}: OnayPenceresiProps) {
  const m = useBirlestirmeMetinleri();
  const iptal = useIlkOdak<HTMLButtonElement>();
  const { run: kosu, branches: dallar } = kuyruk;
  const guncel = kosu?.approval;
  const gecerli = guncel?.fingerprint === onay.fingerprint && guncel.current;
  const girenler = new Set(onay.branches.map(({ name }) => name));
  const girmeyenler = (kosu?.branches ?? [])
    .map(({ name }) => name)
    .filter((ad) => !girenler.has(ad) && dallar.some(({ name }) => name === ad));
  const hedef = gorunur(onay.target);
  return (
    <PencereKabugu baslik={m.onay.baslik} bekliyor={bekliyor} onIptal={onIptal}>
      <div className="bk-govde">
        <ul className="bk-girenler" aria-label={m.onay.ozet(hedef, onay.branches.length)}>
          {onay.branches.map(({ name, commit }) => (
            <li key={name}>
              <Simge ad="check" boyut={14} kalinlik={2.2} />
              <span className="mono dos-ad" title={gorunur(name)}>
                {gorunur(name)}
              </span>
              <span className="mono faint">{kisaCommit(commit)}</span>
              <span className="sp" />
              {ajan(name)}
            </li>
          ))}
        </ul>
        <div className="cmd mono">
          {m.onay.ozet(hedef, onay.branches.length)}
          {kosu !== null && ` · ${m.onay.gecti(kosu.command)}`}
        </div>
        <span className="bk-p">{m.onay.simdiki(hedef, kisaCommit(onay.from))}</span>
        {girmeyenler.length > 0 && (
          <ul className="bk-girmeyenler">
            {girmeyenler.map((dal) => (
              <li key={dal} className="bk-uyari">
                <Simge ad="alert" boyut={14} />
                <span>{m.onay.cikarildi(gorunur(dal))}</span>
              </li>
            ))}
          </ul>
        )}
        <span className="help">{m.onay.onaylamazsan(hedef)}</span>
      </div>
      {!gecerli && engel === null && (
        <div className="dos-engel" role="alert">
          <p>{m.eskidi}</p>
        </div>
      )}
      <EngelUyarisi engel={engel} />
      <div className="dos-dugmeler">
        <IptalDugmesi ref={iptal} bekliyor={bekliyor} onIptal={onIptal} />
        <button
          type="button"
          className="btn2 pri"
          disabled={!gecerli}
          aria-disabled={bekliyor || undefined}
          onClick={() => {
            // Not disabled meanwhile: a disabled button would lose the focus.
            if (!bekliyor) {
              onOnayla(onay);
            }
          }}
        >
          {bekliyor ? m.onay.birlestiriliyor : m.onay.birlestir}
        </button>
      </div>
    </PencereKabugu>
  );
}
