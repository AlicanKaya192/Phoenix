import type { ReactNode } from "react";
import { usePanelGenisligi } from "../belge/PanelKenari";
import { SimgeDugmesi } from "../ortak/Dugme";
import { useFarkMetinleri } from "./metinler";

interface FarkPaneliProps {
  onKapat: () => void;
  children: ReactNode;
}

/** What a session changed, beside its chat. */
export function FarkPaneli({ onKapat, children }: FarkPaneliProps) {
  const m = useFarkMetinleri();
  const { stil, kenar } = usePanelGenisligi("fark");
  return (
    <aside className="yan-panel fark-panel" aria-label={m.degisiklikler} style={stil}>
      {kenar}
      <div className="fark-panel-bas">
        <b>{m.degisiklikler}</b>
        <span className="sp" />
        <SimgeDugmesi simge="x" boyut={15} etiket={m.kapat} onClick={onKapat} />
      </div>
      {children}
    </aside>
  );
}
