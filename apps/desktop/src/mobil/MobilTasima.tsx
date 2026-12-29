import { useCallback, useEffect, useState } from "react";
import { useSecimMetinleri } from "../ajanSecimi/metinler";
import { AJAN_ADLARI, type AjanTuru } from "../ortak/ajanlar";
import { Simge } from "../ortak/Simge";
import type { MovePreview } from "../protokol/uretilen/MovePreview";
import type { PhoneDenial } from "../protokol/uretilen/PhoneDenial";
import { useTasimaMetinleri } from "../tasima/metinler";
import { Gidecekler } from "../tasima/TasimaPenceresi";
import { sorunMu } from "./kabuk";
import { useMobilMetinleri } from "./metinler";
import type { Bilgisayar } from "./useBilgisayar";

interface MobilTasimaProps {
  bilgisayar: Bilgisayar;
  oturum: string;
  hedef: AjanTuru;
  onTasindi: (kimlik: string) => void;
  onYeni: (ajan: AjanTuru) => void;
}

function reddi(sorun: unknown): PhoneDenial | null {
  return sorunMu(sorun) && sorun.kind === "refused" ? sorun.why : null;
}

/**
 * A chat stays with its agent until the user has seen what would go to the other one's company
 * (`tasima/`); where moving is not allowed at the computer, a new chat is the way.
 */
export function MobilTasima({ bilgisayar, oturum, hedef, onTasindi, onYeni }: MobilTasimaProps) {
  const m = useMobilMetinleri();
  const tasima = useTasimaMetinleri();
  const { baska } = useSecimMetinleri();
  const { cagir } = bilgisayar;
  const { ad } = AJAN_ADLARI[hedef];
  const [onizleme, setOnizleme] = useState<MovePreview | "kapali" | "olmadi" | null>(null);
  const [sorun, setSorun] = useState<string | null>(null);
  const [suruyor, setSuruyor] = useState(false);

  const bak = useCallback(async () => {
    try {
      const cevap = await cagir({ do: "preview_move", session_id: oturum, agent: hedef });
      if (cevap.kind === "move_preview") {
        setOnizleme(cevap.preview);
      }
    } catch (hata) {
      setOnizleme(reddi(hata) === "moving_is_off" ? "kapali" : "olmadi");
    }
  }, [cagir, oturum, hedef]);
  useEffect(() => void bak(), [bak]);

  const tasi = async (fingerprint: string) => {
    setSuruyor(true);
    setSorun(null);
    try {
      const cevap = await cagir({ do: "move", session_id: oturum, agent: hedef, fingerprint });
      if (cevap.kind === "begun") {
        onTasindi(cevap.session_id);
        return;
      }
    } catch (hata) {
      if (reddi(hata) === "chat_changed") {
        await bak();
        setSorun(tasima.degisti);
      } else {
        setSorun(tasima.baslatilamadi(ad));
      }
    }
    setSuruyor(false);
  };

  const yeniDugmesi = (
    <button type="button" className="mbl-dugme" onClick={() => onYeni(hedef)}>
      {baska.yeni(ad)}
    </button>
  );
  if (onizleme === null) {
    return (
      <p className="mbl-alt-not" role="status">
        {tasima.hazirlaniyor}
      </p>
    );
  }
  if (onizleme === "kapali" || onizleme === "olmadi") {
    return (
      <div className="mbl-tasima">
        <p>{onizleme === "kapali" ? baska.kapali(ad) : tasima.hazirlanamadi}</p>
        {onizleme === "kapali" && <p>{m.tasimaNerede}</p>}
        {yeniDugmesi}
      </div>
    );
  }
  return (
    <div className="mbl-tasima">
      <div className="tas-uyari">
        <Simge ad="alert" boyut={16} />
        <span>{tasima.uyari}</span>
      </div>
      <Gidecekler onizleme={onizleme} ilkAcik={false} />
      {sorun && (
        <p className="mbl-hata" role="alert">
          <Simge ad="alert" boyut={16} />
          {sorun}
        </p>
      )}
      <button
        type="button"
        className="mbl-dugme mbl-ana"
        disabled={suruyor}
        onClick={() => void tasi(onizleme.fingerprint)}
      >
        {suruyor ? tasima.tasiniyor : baska.tasi(ad)}
      </button>
      {yeniDugmesi}
    </div>
  );
}
