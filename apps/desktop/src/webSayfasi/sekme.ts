import { createContext, useContext } from "react";

/** Why something is not done in a tab: the user has not opened it there, or it opens a window. */
export type PencereIsi = "yetki" | "kabuk";

/** What the page has to know of being a tab of the user's browser. */
export interface Sekme {
  sekmede: boolean;
  /** It may answer cards and change settings; the core holds to it, the page only shows it. */
  kararVerir: boolean;
  /** Tells the user that this is done in Phoenix's window. */
  penceredeYapilir: (neden: PencereIsi) => void;
}

/** Phoenix's own window does everything. */
const PENCERE: Sekme = { sekmede: false, kararVerir: true, penceredeYapilir: () => {} };

export const SekmeBaglami = createContext<Sekme>(PENCERE);

export function useSekme(): Sekme {
  return useContext(SekmeBaglami);
}
