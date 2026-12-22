import type { ReactNode } from "react";
import { SimgeDugmesi } from "../ortak/Dugme";
import { Pencere } from "../pencere/Pencere";
import { useUygulamaMetinleri } from "./metinler";
import "./cerceve.css";

interface CerceveProps {
  kenar: ReactNode;
  /** The menu; for now it opens the list of the agent CLI's own sessions. */
  onMenu?: () => void;
  children: ReactNode;
}

/** Sidebar and main area under the title bar, filling the window as the design's frame does. */
export function Cerceve({ kenar, onMenu, children }: CerceveProps) {
  const m = useUygulamaMetinleri();
  return (
    <Pencere yerlesim="sohbet" ek={<SimgeDugmesi simge="dots" etiket={m.menu} onClick={onMenu} />}>
      <div className="cerceve">
        {kenar}
        {children}
      </div>
    </Pencere>
  );
}
