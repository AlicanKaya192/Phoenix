import { useCallback, useEffect, useRef, useState } from "react";
import type { Istemci } from "../protokol/istemci";
import type { ChangedFile } from "../protokol/uretilen/ChangedFile";
import type { CheckpointInfo } from "../protokol/uretilen/CheckpointInfo";
import { type GeriYuklemeSonucu, KontrolNoktalari } from "./KontrolNoktalari";

/** The core takes a checkpoint just after the tool that made it due has ended. */
const YENILEME_MS = 1_500;

interface CanliNoktalarProps {
  cekirdek: Pick<Istemci, "istek">;
  klasor: string;
  /** Changes whenever a checkpoint may have been taken. */
  vesile: unknown;
  onKapat: () => void;
  onGeriYuklendi: () => void;
  simdi: () => Date;
}

/** The checkpoints of a session's folder, as the core keeps them. */
export function CanliNoktalar({
  cekirdek,
  klasor,
  vesile,
  onKapat,
  onGeriYuklendi,
  simdi,
}: CanliNoktalarProps) {
  const [noktalar, setNoktalar] = useState<CheckpointInfo[] | null>(null);
  const [okunamadi, setOkunamadi] = useState(false);
  const [secili, setSecili] = useState<string | null>(null);
  const [onizleme, setOnizleme] = useState<ChangedFile[] | null>(null);
  const [yukleniyor, setYukleniyor] = useState(false);
  const [sonuc, setSonuc] = useState<GeriYuklemeSonucu | null>(null);
  const okuma = useRef(0);

  const oku = useCallback(async () => {
    okuma.current += 1;
    const sira = okuma.current;
    try {
      const cevap = await cekirdek.istek({
        method: "list_checkpoints",
        params: { folder: klasor },
      });
      if (sira === okuma.current && cevap.type === "checkpoints") {
        setNoktalar(cevap.checkpoints);
        setOkunamadi(false);
      }
    } catch {
      if (sira === okuma.current) {
        setOkunamadi(true);
      }
    }
  }, [cekirdek, klasor]);

  useEffect(() => {
    void oku();
  }, [oku]);
  // biome-ignore lint/correctness/useExhaustiveDependencies: `vesile` is the reason to read again
  useEffect(() => {
    const bekleme = setTimeout(() => void oku(), YENILEME_MS);
    return () => clearTimeout(bekleme);
  }, [oku, vesile]);

  useEffect(() => {
    setOnizleme(null);
    if (secili === null) {
      return;
    }
    let gecerli = true;
    cekirdek
      .istek({ method: "preview_checkpoint", params: { folder: klasor, id: secili } })
      .then((cevap) => {
        if (gecerli && cevap.type === "checkpoint_preview") {
          setOnizleme(cevap.changes);
        }
      })
      .catch(() => {
        if (gecerli) {
          setSecili(null);
          setSonuc({ durum: "olmadi" });
        }
      });
    return () => {
      gecerli = false;
    };
  }, [cekirdek, klasor, secili]);

  const geriYukle = async () => {
    if (secili === null) {
      return;
    }
    setYukleniyor(true);
    setSonuc(null);
    try {
      const cevap = await cekirdek.istek({
        method: "restore_checkpoint",
        params: { folder: klasor, id: secili },
      });
      if (cevap.type === "checkpoint_restore" && cevap.restore.outcome === "restored") {
        setSonuc({ durum: "yuklendi", dokunulmayan: cevap.restore.left_alone.length });
        setSecili(null);
        onGeriYuklendi();
      } else {
        setSonuc({ durum: "mesgul" });
      }
    } catch {
      setSonuc({ durum: "olmadi" });
    }
    setYukleniyor(false);
    await oku();
  };

  return (
    <KontrolNoktalari
      noktalar={noktalar}
      okunamadi={okunamadi}
      secili={secili}
      onSec={(kimlik) => {
        setSonuc(null);
        setSecili(kimlik);
      }}
      onizleme={onizleme}
      yukleniyor={yukleniyor}
      onGeriYukle={() => void geriYukle()}
      sonuc={sonuc}
      onKapat={onKapat}
      simdi={simdi()}
    />
  );
}
