import { type KeyboardEvent as TusOlayi, useId, useRef, useState } from "react";
import { Simge } from "../../ortak/Simge";
import type { RoomMember } from "../../protokol/uretilen/RoomMember";
import type { RoomView } from "../../protokol/uretilen/RoomView";
import { useEkipOdasiMetinleri } from "./metinler";
import { UyeAvatari } from "./OdaMesaji";
import { liderUyesi, type OdaSorunu, type OdayaSor, seslenilenler } from "./odaVerisi";

interface OdayaYazProps {
  oda: RoomView;
  sor: OdayaSor;
}

/** Where the user writes to the room, or to the one agent an "@" names. */
export function OdayaYaz({ oda, sor }: OdayaYazProps) {
  const m = useEkipOdasiMetinleri();
  const [metin, setMetin] = useState("");
  const [secilen, setSecilen] = useState<RoomMember | null>(null);
  const [yanitsiz, setYanitsiz] = useState(false);
  const [gidiyor, setGidiyor] = useState(false);
  const [sorun, setSorun] = useState<OdaSorunu | null>(null);
  const [vurgu, setVurgu] = useState(0);
  const alan = useRef<HTMLTextAreaElement>(null);
  const [listeKimligi, notKimligi] = [useId(), useId()];

  // One that has stopped meanwhile is no longer who the message is for.
  const kime = oda.members.find((uye) => uye.session_id === secilen?.session_id) ?? null;
  const adaylar = kime ? [] : seslenilenler(metin, oda.members);
  const vurgulu = Math.min(vurgu, adaylar.length - 1);

  const sec = (uye: RoomMember) => {
    setSecilen(uye);
    setMetin("");
    setVurgu(0);
    alan.current?.focus();
  };

  const gonder = async () => {
    if (metin.trim() === "" || gidiyor) {
      return;
    }
    setGidiyor(true);
    const cikan = await sor({
      ask: "post",
      to: kime?.session_id ?? null,
      text: metin,
      no_reply: yanitsiz,
    });
    setGidiyor(false);
    setSorun(cikan);
    if (cikan === null) {
      setMetin("");
      setYanitsiz(false);
    }
  };

  const tusaBas = (olay: TusOlayi<HTMLTextAreaElement>) => {
    // While a word is being composed, as in Japanese, the keys belong to it.
    if (olay.nativeEvent.isComposing) {
      return;
    }
    const aday = adaylar[vurgulu];
    if (aday && (olay.key === "Enter" || olay.key === "Tab")) {
      olay.preventDefault();
      sec(aday);
    } else if (aday && (olay.key === "ArrowDown" || olay.key === "ArrowUp")) {
      olay.preventDefault();
      const adim = olay.key === "ArrowDown" ? 1 : -1;
      setVurgu((vurgulu + adim + adaylar.length) % adaylar.length);
    } else if (olay.key === "Enter" && !olay.shiftKey) {
      olay.preventDefault();
      void gonder();
    } else if (olay.key === "Backspace" && metin === "" && kime) {
      setSecilen(null);
    }
  };

  return (
    <div className="eko-yaz">
      {adaylar.length > 0 && (
        <div className="eko-adaylar" id={listeKimligi} role="listbox" aria-label={m.uyeler}>
          {adaylar.map((uye, sira) => (
            <div
              key={uye.session_id}
              id={`${listeKimligi}-${sira}`}
              role="option"
              tabIndex={-1}
              aria-selected={sira === vurgulu}
              className={sira === vurgulu ? "eko-aday on" : "eko-aday"}
              onMouseEnter={() => setVurgu(sira)}
              // The focus stays in the text.
              onMouseDown={(olay) => olay.preventDefault()}
              onClick={() => sec(uye)}
              onKeyDown={undefined}
            >
              <UyeAvatari uye={uye} boyut={20} />
              <span>{uye.name}</span>
            </div>
          ))}
        </div>
      )}
      <div className="eko-kutu">
        {kime && (
          <button
            type="button"
            className="chip eko-kime"
            title={m.odayaYaz(kime.name)}
            aria-label={m.odayaYaz(kime.name)}
            onClick={() => {
              setSecilen(null);
              alan.current?.focus();
            }}
          >
            @{kime.name}
            <Simge ad="x" boyut={12} />
          </button>
        )}
        <textarea
          ref={alan}
          rows={1}
          value={metin}
          placeholder={m.yaz}
          aria-label={m.yaz}
          aria-describedby={notKimligi}
          aria-controls={adaylar.length > 0 ? listeKimligi : undefined}
          aria-activedescendant={adaylar.length > 0 ? `${listeKimligi}-${vurgulu}` : undefined}
          onChange={(olay) => {
            setMetin(olay.target.value);
            setSorun(null);
          }}
          onKeyDown={tusaBas}
        />
        <button
          type="button"
          className={yanitsiz ? "chip eko-yanitsiz on" : "chip eko-yanitsiz"}
          aria-pressed={yanitsiz}
          onClick={() => setYanitsiz(!yanitsiz)}
        >
          {yanitsiz && <Simge ad="check" boyut={13} kalinlik={2.2} />}
          {m.yanitGerekmiyor}
        </button>
        <button
          type="button"
          className="send"
          aria-label={m.gonder}
          title={m.gonder}
          disabled={metin.trim() === "" || gidiyor}
          onClick={() => void gonder()}
        >
          <Simge ad="up" boyut={18} kalinlik={2.2} />
        </button>
      </div>
      {sorun ? (
        <span id={notKimligi} className="help eko-not eko-ulasmadi" role="alert">
          {sorun === "ulasilamadi" ? m.ulasilamadi : m.ret[sorun]}
        </span>
      ) : (
        <span id={notKimligi} className="help eko-not">
          {kimAlir(m.alan, oda, kime, yanitsiz)}
        </span>
      )}
    </div>
  );
}

/** Who gets a turn with the message, said before it is sent: each turn costs quota. */
function kimAlir(
  m: ReturnType<typeof useEkipOdasiMetinleri>["alan"],
  oda: RoomView,
  kime: RoomMember | null,
  yanitsiz: boolean,
): string {
  if (yanitsiz) {
    return m.kimse;
  }
  if (kime) {
    return m.biri(kime.name);
  }
  const lider = liderUyesi(oda);
  if (lider) {
    return m.lider(lider.name);
  }
  return oda.members.length > 0 ? m.hepsi(oda.members.length) : m.bos;
}
