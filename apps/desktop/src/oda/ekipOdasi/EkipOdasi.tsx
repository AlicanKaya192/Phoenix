import { type ReactNode, useId, useLayoutEffect, useRef, useState } from "react";
import { Anahtar } from "../../ayarlar/parcalar";
import { Simge } from "../../ortak/Simge";
import type { RoomView } from "../../protokol/uretilen/RoomView";
import { useEkipOdasiMetinleri } from "./metinler";
import { OdaMesaji } from "./OdaMesaji";
import { BeklemeKarti, LiderKarti, LiderPenceresi, OdaHafizasi } from "./OdaYani";
import { OdayaYaz } from "./OdayaYaz";
import type { OdayaSor } from "./odaVerisi";
import "./ekipOdasi.css";

/** Closer than this to its end, the list follows the newest message. */
const SONDA_PX = 40;

interface EkipOdasiProps {
  /** Goes between the map and the room; stands first in both strips. */
  secici: ReactNode;
  proje: string;
  oda: RoomView;
  sor: OdayaSor;
  simdi: () => Date;
  /** Only the sample screens begin with the dialog. */
  liderSeciliyor?: boolean;
}

/** The room of a project (v5e.py `_ekip_odasi`). */
export function EkipOdasi({
  secici,
  proje,
  oda,
  sor,
  simdi,
  liderSeciliyor = false,
}: EkipOdasiProps) {
  const m = useEkipOdasiMetinleri();
  const [seciliyor, setSeciliyor] = useState(liderSeciliyor);
  const [liderBaslik, odaBaslik] = [useId(), useId()];
  const doldu = oda.chain >= oda.longest_chain;
  const an = simdi();

  if (!oda.open) {
    return <KapaliOda secici={secici} proje={proje} oda={oda} sor={sor} />;
  }
  return (
    <>
      <div className="eko" inert={seciliyor}>
        <div className="eko-serit">
          {secici}
          <span className="faint eko-proje">{proje}</span>
          <span className="sp" />
          <span
            className={doldu ? "pill eko-doldu" : "pill"}
            title={m.zincirNedir(oda.longest_chain)}
          >
            {m.zincir(oda.chain, oda.longest_chain)}
          </span>
          <span className="eko-anahtar">
            <span id={liderBaslik}>{m.liderModu}</span>
            <Anahtar
              acik={oda.leader !== null}
              etiket={m.liderModu}
              onDegistir={(acik) => {
                if (acik) {
                  setSeciliyor(true);
                } else {
                  void sor({ ask: "set_leader", session_id: null });
                }
              }}
            />
          </span>
          <button
            type="button"
            className="btn2"
            onClick={() => void sor({ ask: "set_open", open: false })}
          >
            {m.odayiKapat}
          </button>
        </div>
        <section className="card eko-oda" aria-labelledby={odaBaslik}>
          <div className="ch">
            <h2 id={odaBaslik}>{m.oda}</h2>
            <span className="faint">{m.katilan(oda.members.length)}</span>
            <span className="sp" />
            <span className="faint eko-sag">{m.veriNotu}</span>
          </div>
          <Mesajlar oda={oda} simdi={an} />
          {doldu && (
            <p className="eko-uyari" role="status">
              <Simge ad="pause" boyut={14} />
              {m.zincirDoldu}
            </p>
          )}
          <OdayaYaz oda={oda} sor={sor} />
        </section>
        <div className="eko-yan">
          <LiderKarti oda={oda} />
          <OdaHafizasi notlar={oda.notes} sor={sor} simdi={an} />
          <BeklemeKarti bekleyenler={oda.waits} />
        </div>
      </div>
      {seciliyor && <LiderPenceresi oda={oda} sor={sor} onKapat={() => setSeciliyor(false)} />}
    </>
  );
}

function Mesajlar({ oda, simdi }: { oda: RoomView; simdi: Date }) {
  const m = useEkipOdasiMetinleri();
  const liste = useRef<HTMLOListElement>(null);
  const sonda = useRef(true);
  const son = oda.messages.at(-1)?.seq;
  // biome-ignore lint/correctness/useExhaustiveDependencies: a new message is the reason to follow
  useLayoutEffect(() => {
    if (liste.current && sonda.current) {
      liste.current.scrollTop = liste.current.scrollHeight;
    }
  }, [son]);
  return (
    <ol
      ref={liste}
      className="eko-liste"
      role="log"
      aria-label={m.oda}
      // biome-ignore lint/a11y/noNoninteractiveTabindex: a long room is scrolled with the keyboard
      tabIndex={0}
      onScroll={(olay) => {
        const { scrollHeight, scrollTop, clientHeight } = olay.currentTarget;
        sonda.current = scrollHeight - scrollTop - clientHeight < SONDA_PX;
      }}
    >
      {oda.messages.length === 0 && <li className="help eko-bos">{m.mesajYok}</li>}
      {oda.messages.map((mesaj) => (
        <OdaMesaji key={mesaj.seq} mesaj={mesaj} lider={oda.leader} simdi={simdi} />
      ))}
    </ol>
  );
}

type KapaliOdaProps = Pick<EkipOdasiProps, "secici" | "proje" | "oda" | "sor">;

/** Said once, before the room is opened: whom the messages go to and what they cost. */
function KapaliOda({ secici, proje, oda, sor }: KapaliOdaProps) {
  const m = useEkipOdasiMetinleri();
  const { kapali: k } = m;
  const [ulasilamadi, setUlasilamadi] = useState(false);
  const baslik = useId();
  return (
    <div className="eko eko-kapali">
      <div className="eko-serit">
        {secici}
        <span className="faint eko-proje">{proje}</span>
      </div>
      <section className="card eko-tanit" aria-labelledby={baslik}>
        <Simge ad="ekip" boyut={26} />
        <h2 id={baslik}>{k.baslik(proje)}</h2>
        <p>{k.ne}</p>
        <p className="note2">
          <Simge ad="alert" boyut={14} />
          <span>{k.uyari}</span>
        </p>
        <p className="faint">{k.sinir(oda.longest_chain)}</p>
        <button
          type="button"
          className="btn2 pri"
          onClick={async () =>
            setUlasilamadi((await sor({ ask: "set_open", open: true })) !== null)
          }
        >
          {k.ac}
        </button>
        {ulasilamadi && (
          <p className="help eko-ulasmadi" role="alert">
            {m.ulasilamadi}
          </p>
        )}
      </section>
    </div>
  );
}
