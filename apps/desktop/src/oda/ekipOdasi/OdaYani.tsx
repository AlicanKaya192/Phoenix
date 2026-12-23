import { type ReactNode, useId, useState } from "react";
import { McpPencere } from "../../mcp/McpPencere";
import { AJAN_ADLARI } from "../../ortak/ajanlar";
import { SimgeDugmesi } from "../../ortak/Dugme";
import { Simge } from "../../ortak/Simge";
import type { RoomNote } from "../../protokol/uretilen/RoomNote";
import type { RoomView } from "../../protokol/uretilen/RoomView";
import type { RoomWait } from "../../protokol/uretilen/RoomWait";
import { Saat } from "../parcalar";
import { useEkipOdasiMetinleri } from "./metinler";
import { Kimlik, UyeAvatari } from "./OdaMesaji";
import { liderUyesi, type OdaSorunu, type OdayaSor } from "./odaVerisi";

interface YanKartProps {
  baslik: string;
  sag: string;
  children: ReactNode;
}

function YanKart({ baslik, sag, children }: YanKartProps) {
  const kimlik = useId();
  return (
    <section className="card" aria-labelledby={kimlik}>
      <div className="ch">
        <h2 id={kimlik}>{baslik}</h2>
        <span className="sp" />
        <span className="faint eko-sag">{sag}</span>
      </div>
      {children}
    </section>
  );
}

/** Who leads, and that only the user has a say in it. */
export function LiderKarti({ oda }: { oda: RoomView }) {
  const m = useEkipOdasiMetinleri();
  const { liderKarti: k } = m;
  const lider = liderUyesi(oda);
  return (
    <YanKart baslik={k.baslik} sag={k.butce(oda.longest_chain)}>
      <div className="eko-lidersatiri">
        {lider ? <UyeAvatari uye={lider} boyut={28} /> : <Simge ad="ekip" boyut={18} />}
        <div className="pcol">
          <b>{lider?.name ?? (oda.leader === null ? k.yok : k.calismiyor)}</b>
          <span>
            {lider
              ? AJAN_ADLARI[lider.agent].ad
              : oda.leader === null
                ? k.yokAciklama
                : k.calismiyorAciklama}
          </span>
        </div>
        <span className="sp" />
        {lider && <span className="pill">{k.senSectin}</span>}
      </div>
      <span className="help eko-not">{oda.leader === null ? k.kapaliGelir : k.yalnizSen}</span>
    </YanKart>
  );
}

interface NotlarProps {
  notlar: readonly RoomNote[];
  sor: OdayaSor;
  simdi: Date;
}

export function OdaHafizasi({ notlar, sor, simdi }: NotlarProps) {
  const m = useEkipOdasiMetinleri();
  const { notlar: n } = m;
  const [yeni, setYeni] = useState("");
  const [sorun, setSorun] = useState<OdaSorunu | null>(null);
  const [silinen, setSilinen] = useState<string | null>(null);

  const ekle = async () => {
    if (yeni.trim() === "") {
      return;
    }
    const cikan = await sor({ ask: "add_note", text: yeni });
    setSorun(cikan);
    if (cikan === null) {
      setYeni("");
    }
  };
  const sil = async (kimlik: string) => {
    setSorun(await sor({ ask: "delete_note", id: kimlik }));
    setSilinen(null);
  };

  return (
    <YanKart baslik={n.baslik} sag={n.sayi(notlar.length)}>
      {notlar.length === 0 && <p className="help eko-bos">{n.bos}</p>}
      <ul className="eko-notlar">
        {notlar.map((not) => (
          <li key={not.id} className="eko-notsatiri">
            <div className="eko-notgovde">
              <span>{not.text}</span>
              {silinen === not.id ? (
                <span className="eko-silinsin">
                  {n.silinsinMi}
                  <button type="button" className="lnk eko-sil" onClick={() => void sil(not.id)}>
                    {n.evet}
                  </button>
                  <button type="button" className="lnk" onClick={() => setSilinen(null)}>
                    {n.vazgec}
                  </button>
                </span>
              ) : (
                <span className="eko-yazan">
                  <Kimlik kim={not.by} />· <Saat anMs={not.at_ms} simdi={simdi} kisa />
                </span>
              )}
            </div>
            <SimgeDugmesi
              simge="cop"
              boyut={14}
              etiket={n.sil(not.text)}
              onClick={() => setSilinen(not.id)}
            />
          </li>
        ))}
      </ul>
      <form
        className="eko-notekle"
        onSubmit={(olay) => {
          olay.preventDefault();
          void ekle();
        }}
      >
        <input
          className="inp"
          value={yeni}
          placeholder={n.yeni}
          aria-label={n.yeni}
          onChange={(olay) => {
            setYeni(olay.target.value);
            setSorun(null);
          }}
        />
        <button type="submit" className="btn2" disabled={yeni.trim() === ""}>
          {n.ekle}
        </button>
      </form>
      {sorun ? (
        <span className="help eko-not eko-ulasmadi" role="alert">
          {sorun === "ulasilamadi" ? m.ulasilamadi : m.ret[sorun]}
        </span>
      ) : (
        <span className="help eko-not">{n.aciklama}</span>
      )}
    </YanKart>
  );
}

/** Which agents wait for another one, or watch files (v5e.py `ekip_odasi`). */
export function BeklemeKarti({ bekleyenler }: { bekleyenler: readonly RoomWait[] }) {
  const { bekleme: b } = useEkipOdasiMetinleri();
  return (
    <YanKart baslik={b.baslik} sag={b.sayi(bekleyenler.length)}>
      {bekleyenler.length === 0 && <p className="help eko-bos">{b.bos}</p>}
      <ul className="eko-notlar">
        {bekleyenler.map(({ member: uye, until: neyi }) => {
          const ne =
            neyi.kind === "files"
              ? b.izliyor(neyi.path)
              : (neyi.or_needs_user ? b.bitinceYaDaSen : b.bitince)(neyi.member.name);
          return (
            <li key={uye.session_id} className="eko-lidersatiri">
              <UyeAvatari uye={uye} boyut={18} />
              <div className="pcol">
                <b>{uye.name}</b>
                <span title={ne}>{ne}</span>
              </div>
              <span className="sp" />
              {neyi.kind === "files" ? (
                <span className="pill">{b.yalnizOkur}</span>
              ) : (
                <span className="st st-wait">
                  <i />
                  {b.bekliyor}
                </span>
              )}
            </li>
          );
        })}
      </ul>
      <span className="help eko-not">{b.aciklama}</span>
    </YanKart>
  );
}

interface LiderPenceresiProps {
  oda: RoomView;
  sor: OdayaSor;
  onKapat: () => void;
}

/** Chooses who leads (v5e.py `ekip_odasi`). */
export function LiderPenceresi({ oda, sor, onKapat }: LiderPenceresiProps) {
  const m = useEkipOdasiMetinleri();
  const { liderPenceresi: p } = m;
  const [secilen, setSecilen] = useState(oda.members[0]?.session_id ?? null);
  const [suruyor, setSuruyor] = useState(false);
  const [sorun, setSorun] = useState<OdaSorunu | null>(null);
  const grup = useId();

  const ac = async () => {
    setSuruyor(true);
    const cikan = await sor({ ask: "set_leader", session_id: secilen });
    setSuruyor(false);
    setSorun(cikan);
    if (cikan === null) {
      onKapat();
    }
  };

  return (
    <McpPencere
      simge="ekip"
      baslik={p.baslik}
      suruyor={suruyor}
      sorun={sorun && (sorun === "ulasilamadi" ? m.ulasilamadi : m.ret[sorun])}
      onKapat={onKapat}
      dugmeler={
        <button
          type="button"
          className="btn2 pri"
          disabled={secilen === null || suruyor}
          onClick={() => void ac()}
        >
          {p.ac}
        </button>
      }
    >
      <p className="mcp-p">{p.aciklama}</p>
      {oda.members.length === 0 ? (
        <p className="mcp-p">{p.ajanYok}</p>
      ) : (
        <fieldset className="field eko-secenekler">
          <legend className="flbl">{p.secim}</legend>
          {oda.members.map((uye) => (
            <label
              key={uye.session_id}
              className={uye.session_id === secilen ? "eko-secenek on" : "eko-secenek"}
            >
              <input
                type="radio"
                name={grup}
                checked={uye.session_id === secilen}
                onChange={() => setSecilen(uye.session_id)}
              />
              <span className="eko-nokta" aria-hidden="true">
                <i />
              </span>
              <UyeAvatari uye={uye} boyut={22} />
              <span className="eko-secenekadi">{uye.name}</span>
              <span className="sp" />
              <span className="faint">{AJAN_ADLARI[uye.agent].ad}</span>
            </label>
          ))}
        </fieldset>
      )}
      <div className="note2">
        <Simge ad="shield" boyut={14} />
        <span>{p.yetki}</span>
      </div>
    </McpPencere>
  );
}
