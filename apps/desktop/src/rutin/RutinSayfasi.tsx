import type { ReactNode } from "react";
import { IkincilDugme, SimgeDugmesi } from "../ortak/Dugme";
import { Simge } from "../ortak/Simge";
import { useSurukleme } from "../pencere/usePencere";
import { useRutinMetinleri } from "./metinler";
import "../kurallar/kurallar.css";
import "../ayarlar/ayarlar.css";
import "./rutin.css";

interface RutinSayfasiProps {
  baslik: string;
  /** What it lists runs in containers. */
  kapsayicida?: boolean;
  /** Before the title: opens the sidebar where the panes took its place. */
  bas?: ReactNode;
  /** The parts of the page; absent while something is written. */
  sekmeler?: ReactNode;
  /** Absent while a routine is written. */
  onYeni?: () => void;
  /** What is done in place of a new routine on the other parts. */
  eylem?: ReactNode;
  onKapat: () => void;
  children: ReactNode;
}

/** The page beside the sidebar (v5a.py `rutin_sayfa`). */
export function RutinSayfasi({
  baslik,
  kapsayicida = false,
  bas,
  sekmeler,
  onYeni,
  eylem,
  onKapat,
  children,
}: RutinSayfasiProps) {
  const m = useRutinMetinleri();
  const surukleme = useSurukleme();
  return (
    <main className="main">
      <header className="top" {...surukleme}>
        {bas}
        <h1 className="ttl-yazi rtn-baslik" title={baslik}>
          {baslik}
        </h1>
        {sekmeler}
        <span className="sp" />
        {!kapsayicida && (
          <span className="rtn-bayrak" title={m.yalitimsizAciklama}>
            <Simge ad="alert" boyut={12} kalinlik={2} />
            {m.yalitimsiz}
          </span>
        )}
        {onYeni && (
          <IkincilDugme simge="plus" cesit="birincil" onClick={onYeni}>
            {m.yeni}
          </IkincilDugme>
        )}
        {eylem}
        <SimgeDugmesi simge="x" etiket={m.kapat} onClick={onKapat} />
      </header>
      <div className="rtn-sayfa">{children}</div>
    </main>
  );
}
