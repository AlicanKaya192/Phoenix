import { useEffect, useRef } from "react";

/** What is open over the page and how each closes, the last one on top. */
const acikOlanlar: (() => void)[] = [];

window.addEventListener("popstate", () => acikOlanlar.pop()?.());

/** The phone's own way back closes what is open, the topmost first, and not the app. */
export function useGeri(acik: boolean, onKapat: () => void): void {
  const kapat = useRef(onKapat);
  kapat.current = onKapat;
  useEffect(() => {
    if (!acik) {
      return;
    }
    const benim = () => kapat.current();
    history.pushState(null, "");
    acikOlanlar.push(benim);
    return () => {
      const yer = acikOlanlar.indexOf(benim);
      if (yer >= 0) {
        acikOlanlar.splice(yer, 1);
      }
    };
  }, [acik]);
}

/** As if the phone's own way back was taken. */
export const geriGit = (): void => history.back();
