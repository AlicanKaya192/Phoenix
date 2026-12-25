import { useId } from "react";
import type { AgentDefinition } from "../protokol/uretilen/AgentDefinition";
import { bilinenKarakter, KARAKTERLER, type Karakter } from "./karakterler";
import { useEkipMetinleri } from "./metinler";
import { TanimAvatari } from "./TanimAvatari";
import "./karakter.css";

const BOYUT = 34;

interface KarakterSeciciProps {
  tanim: AgentDefinition;
  /** `undefined` for none. */
  onSec: (karakter: Karakter | undefined) => void;
}

/** Which character the agent is drawn as; without one it keeps the letter of its name. */
export function KarakterSecici({ tanim, onSec }: KarakterSeciciProps) {
  const m = useEkipMetinleri();
  const grup = useId();
  const secili = bilinenKarakter(tanim.character);
  return (
    <div className="krk-liste" role="radiogroup" aria-label={m.karakter}>
      {[null, ...KARAKTERLER].map((karakter) => {
        const ad = karakter ? m.karakterler[karakter] : m.karakterYok;
        return (
          <label key={karakter ?? ""} className="krk-secenek" title={ad}>
            <input
              type="radio"
              name={grup}
              aria-label={ad}
              checked={karakter === secili}
              onChange={() => onSec(karakter ?? undefined)}
            />
            <TanimAvatari
              tanim={{ name: tanim.name, character: karakter ?? undefined }}
              boyut={BOYUT}
              halka="transparent"
            />
          </label>
        );
      })}
    </div>
  );
}
