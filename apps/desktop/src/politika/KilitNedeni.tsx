import { createContext, type ReactNode } from "react";
import { Simge } from "../ortak/Simge";
import "./politika.css";

/**
 * The element id of the reason the controls inside are locked; `null` where
 * they are not. A control that reads it is closed and described by it.
 */
export const KilitBaglami = createContext<string | null>(null);

interface KilitNedeniProps {
  kimlik: string;
  children: ReactNode;
}

/** Why a setting is locked (v5c.py `kilitli`). */
export function KilitNedeni({ kimlik, children }: KilitNedeniProps) {
  return (
    // The controls it is about take no focus, so what leads to the setting leads here.
    <span className="pol-neden" id={kimlik} tabIndex={-1}>
      <Simge ad="lock" boyut={12} />
      <span>{children}</span>
    </span>
  );
}
