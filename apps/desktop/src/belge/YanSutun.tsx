import type { ReactNode } from "react";
import { SutunBaglami, usePanelGenisligi } from "./PanelKenari";
import type { PanelAdi } from "./panelGenisligi";

interface YanSutunProps {
  /** What stands beside the chat, and which width it remembers. */
  panel: { ad: PanelAdi; icerik: ReactNode } | null;
  /** The terminal: under the panel, or alone in the whole column. */
  terminal: ReactNode;
}

/** The column beside the chat; nothing while there is nothing in it. */
export function YanSutun({ panel, terminal }: YanSutunProps) {
  const { stil, kenar } = usePanelGenisligi(panel?.ad ?? "terminal");
  if (!panel && !terminal) {
    return null;
  }
  return (
    <div className="yan-panel yan-sutun" style={stil}>
      {kenar}
      <SutunBaglami value={true}>
        {panel?.icerik}
        {terminal}
      </SutunBaglami>
    </div>
  );
}
