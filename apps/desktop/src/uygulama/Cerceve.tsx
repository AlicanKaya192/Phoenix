import type { ReactNode } from "react";
import "../ortak/ortak.css";
import "./cerceve.css";

/** Sidebar and main area, filling the window as the design's 1440 × 900 frame does. */
export function Cerceve({ kenar, children }: { kenar: ReactNode; children: ReactNode }) {
  return (
    <div className="cerceve">
      {kenar}
      {children}
    </div>
  );
}
