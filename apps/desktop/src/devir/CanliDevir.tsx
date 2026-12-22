import { useEffect, useState } from "react";
import { type SohbetDurumu, sohbetDurumu } from "../durum/sohbet";
import type { AjanTuru } from "../ortak/ajanlar";
import { IstekHatasi, type Istemci } from "../protokol/istemci";
import type { Event } from "../protokol/uretilen/Event";
import type { ResponseBody } from "../protokol/uretilen/ResponseBody";
import type { SessionSummary } from "../protokol/uretilen/SessionSummary";
import { type Alici, DevirPenceresi, type Hedef } from "./DevirPenceresi";

export interface DevirGondereni {
  kimlik: string;
  ajan: AjanTuru;
  /** The last finished reply, which goes along. */
  cevap: string | null;
}

interface CanliDevirProps {
  cekirdek: Pick<Istemci, "istek" | "olaylariTamamla">;
  gonderen: DevirGondereni;
  proje: string;
  /** The other sessions of the sender's folder, newest first. */
  adaylar: readonly SessionSummary[];
  olaylar: ReadonlyMap<string, readonly Event[]>;
  oturumAjani: (oturum: SessionSummary) => AjanTuru;
  oturumBasligi: (oturum: SessionSummary) => string;
  yeniAjanlar: readonly AjanTuru[];
  /** The work went out; `yeni` is the session opened for it, if one was. */
  onGonderildi: (yeni: { kimlik: string; ajan: AjanTuru } | null) => void;
  onKapat: () => void;
}

function aliciHali(calisiyor: boolean, durum: SohbetDurumu): Alici["hal"] {
  if (!calisiyor) {
    return "durmus";
  }
  return durum.turSuruyor ? "calisiyor" : "bosta";
}

/** The handoff dialog connected to the core. */
export function CanliDevir({
  cekirdek,
  gonderen,
  proje,
  adaylar,
  olaylar,
  oturumAjani,
  oturumBasligi,
  yeniAjanlar,
  onGonderildi,
  onKapat,
}: CanliDevirProps) {
  const [gonderilemedi, setGonderilemedi] = useState(false);

  // Whether a running session works or idles is only in its record.
  const calisanlar = adaylar
    .filter((aday) => aday.running)
    .map((aday) => aday.session_id)
    .join(" ");
  useEffect(() => {
    for (const kimlik of calisanlar.split(" ").filter(Boolean)) {
      void cekirdek.olaylariTamamla(kimlik);
    }
  }, [cekirdek, calisanlar]);

  const alicilar = adaylar.map((aday): Alici => {
    const ajan = oturumAjani(aday);
    const durum = sohbetDurumu(olaylar.get(aday.session_id) ?? [], ajan);
    return {
      kimlik: aday.session_id,
      baslik: oturumBasligi(aday),
      ajan,
      model: durum.model,
      hal: aliciHali(aday.running, durum),
    };
  });

  const iste = (hedef: Hedef, note: string): Promise<ResponseBody> =>
    cekirdek.istek(
      hedef.tur === "oturum"
        ? {
            method: "hand_off",
            params: { from_session_id: gonderen.kimlik, to_session_id: hedef.kimlik, note },
          }
        : {
            method: "hand_off_to_new",
            params: { from_session_id: gonderen.kimlik, agent: hedef.ajan, note },
          },
    );

  const devret = async (hedef: Hedef, not: string) => {
    setGonderilemedi(false);
    try {
      const cevap = await iste(hedef, not);
      if (cevap.type === "handed_off") {
        onGonderildi(
          hedef.tur === "yeni" ? { kimlik: cevap.to_session_id, ajan: hedef.ajan } : null,
        );
      }
    } catch (hata) {
      if (!(hata instanceof IstekHatasi)) {
        throw hata;
      }
      if (hedef.tur === "oturum" && hata.ajanDurumu) {
        // Already on record: the chat shows it as not delivered, with a way to try again.
        onKapat();
        return;
      }
      setGonderilemedi(true);
    }
  };

  return (
    <DevirPenceresi
      proje={proje}
      gonderen={gonderen.ajan}
      cevap={gonderen.cevap}
      alicilar={alicilar}
      yeniAjanlar={yeniAjanlar}
      gonderilemedi={gonderilemedi}
      onDevret={(hedef, not) => void devret(hedef, not)}
      onKapat={onKapat}
    />
  );
}
