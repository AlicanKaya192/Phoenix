import { useEffect, useRef } from "react";
import type { Gorsel } from "./CamSaglayici";
import { ManzaraCizimi } from "./Manzara";

interface TuvalProps {
  kaynak: HTMLCanvasElement;
  /** The longer side in pixels; a small copy is enough for a small box. */
  enCok: number;
}

function Tuval({ kaynak, enCok }: TuvalProps) {
  const ref = useRef<HTMLCanvasElement>(null);
  const oran = Math.min(1, enCok / Math.max(kaynak.width, kaynak.height));
  const en = Math.max(1, Math.round(kaynak.width * oran));
  const boy = Math.max(1, Math.round(kaynak.height * oran));
  useEffect(() => {
    ref.current?.getContext("2d", { alpha: false })?.drawImage(kaynak, 0, 0, en, boy);
  }, [kaynak, en, boy]);
  return <canvas ref={ref} width={en} height={boy} />;
}

interface CamGorseliProps {
  gorsel: Gorsel;
  enCok: number;
}

/** The background picture, cropped to fill the box it stands in. */
export function CamGorseli({ gorsel, enCok }: CamGorseliProps) {
  return gorsel.tur === "dosya" ? (
    <Tuval kaynak={gorsel.tuval} enCok={enCok} />
  ) : (
    <ManzaraCizimi manzara={gorsel.manzara} />
  );
}
