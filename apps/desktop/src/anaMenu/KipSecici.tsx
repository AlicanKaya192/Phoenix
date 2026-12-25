import { useId } from "react";
import { Simge, type SimgeAdi } from "../ortak/Simge";
import type { AnaKip } from "./kip";
import { useAnaMenuMetinleri } from "./metinler";
import "./anaMenu.css";

const KIPLER: readonly { kip: AnaKip; simge: SimgeAdi }[] = [
  { kip: "sohbet", simge: "chat" },
  { kip: "kod", simge: "kod" },
];

interface KipSeciciProps {
  secili: AnaKip;
  onSec?: (kip: AnaKip) => void;
}

/** The switch over the sidebar: the chats, or the code. */
export function KipSecici({ secili, onSec }: KipSeciciProps) {
  const m = useAnaMenuMetinleri();
  const grup = useId();
  return (
    <div className="seg kip" role="radiogroup" aria-label={m.gecis}>
      {KIPLER.map(({ kip, simge }) => (
        <label key={kip} className={kip === secili ? "on" : undefined} title={m[kip]}>
          <input
            type="radio"
            name={grup}
            aria-label={m[kip]}
            checked={kip === secili}
            onChange={() => onSec?.(kip)}
          />
          <Simge ad={simge} />
        </label>
      ))}
    </div>
  );
}
