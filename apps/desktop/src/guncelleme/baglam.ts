import { createContext } from "react";
import type { Guncelleme } from "./useGuncelleme";

/** `null` where Phoenix cannot be updated from, as in a tab of the browser. */
export const GuncellemeBaglami = createContext<Guncelleme | null>(null);
