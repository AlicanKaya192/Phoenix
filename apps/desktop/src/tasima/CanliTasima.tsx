import { useCallback, useEffect, useState } from "react";
import type { AjanTuru } from "../ortak/ajanlar";
import { IstekHatasi, type Istemci } from "../protokol/istemci";
import { type OnizlemeDurumu, TasimaPenceresi, type TasimaSorunu } from "./TasimaPenceresi";

interface CanliTasimaProps {
  cekirdek: Pick<Istemci, "istek">;
  /** The session whose chat moves; it stays as it is. */
  oturum: string;
  hedef: AjanTuru;
  /** The chat has no project, so its agent is kept in a folder as far as it can be. */
  projesiz?: boolean;
  onTasindi: (yeniOturum: string) => void;
  onKapat: () => void;
}

/**
 * The move dialog connected to the core. The core makes the text and names
 * it; only the name of the text on the screen goes back with the user's yes.
 */
export function CanliTasima({
  cekirdek,
  oturum,
  hedef,
  projesiz = false,
  onTasindi,
  onKapat,
}: CanliTasimaProps) {
  const [durum, setDurum] = useState<OnizlemeDurumu>({ tur: "hazirlaniyor" });
  const [sorun, setSorun] = useState<TasimaSorunu | null>(null);
  const [suruyor, setSuruyor] = useState(false);

  const onizle = useCallback(async () => {
    try {
      const cevap = await cekirdek.istek({
        method: "preview_move",
        params: { session_id: oturum, agent: hedef },
      });
      if (cevap.type === "move_preview") {
        setDurum({ tur: "hazir", onizleme: cevap.preview });
      }
    } catch (hata) {
      if (!(hata instanceof IstekHatasi)) {
        throw hata;
      }
      setDurum({ tur: "hazirlanamadi" });
    }
  }, [cekirdek, oturum, hedef]);
  useEffect(() => void onizle(), [onizle]);

  const tasi = async () => {
    if (durum.tur !== "hazir") {
      return;
    }
    setSuruyor(true);
    setSorun(null);
    try {
      const cevap = await cekirdek.istek({
        method: "move_session",
        params: { session_id: oturum, agent: hedef, fingerprint: durum.onizleme.fingerprint },
      });
      if (cevap.type === "session_started") {
        onTasindi(cevap.session_id);
      }
    } catch (hata) {
      if (!(hata instanceof IstekHatasi)) {
        throw hata;
      }
      if (hata.kod === "conversation_changed") {
        await onizle();
        setSorun("degisti");
      } else {
        setSorun("baslatilamadi");
      }
    } finally {
      setSuruyor(false);
    }
  };

  return (
    <TasimaPenceresi
      hedef={hedef}
      projesiz={projesiz}
      durum={durum}
      sorun={sorun}
      suruyor={suruyor}
      onTasi={() => void tasi()}
      onKapat={onKapat}
    />
  );
}
