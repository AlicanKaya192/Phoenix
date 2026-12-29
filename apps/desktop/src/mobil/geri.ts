import { useEffect, useRef } from "react";

/** What is open over the page and how each closes, the last one on top. */
const acikOlanlar: (() => void)[] = [];
/** How many were closed in another way; their steps are still to be taken back. */
let kapanan = 0;
/** The page's own steps back, which close nothing. */
let kendi = 0;

window.addEventListener("popstate", () => {
  if (kendi > 0) {
    kendi -= 1;
  } else {
    acikOlanlar.pop()?.();
  }
});

/** One step for all that close together: a second one would take the place of the first. */
function adimiGeriAl(): void {
  kapanan += 1;
  if (kapanan === 1) {
    queueMicrotask(() => {
      kendi += 1;
      history.go(-kapanan);
      kapanan = 0;
    });
  }
}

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
        adimiGeriAl();
      }
    };
  }, [acik]);
}

/** As if the phone's own way back was taken. */
export const geriGit = (): void => history.back();
