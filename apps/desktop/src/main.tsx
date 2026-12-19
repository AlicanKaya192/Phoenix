import { StrictMode } from "react";
import { createRoot } from "react-dom/client";
import "./tema/temel.css";
import { DilBaglami, dilSec, KAYNAK_DIL } from "./dil/dil";
import { Istemci } from "./protokol/istemci";
import { applyTheme, DEFAULT_THEME_CHOICE, resolveTheme } from "./tema/tema";
import { tasarimKipi } from "./uygulama/adres";
import { CanliUygulama } from "./uygulama/CanliUygulama";
import type { Kabuk } from "./uygulama/kabuk";
import { TasarimKipi } from "./uygulama/TasarimKipi";

// The shell module is written separately; matching it by pattern lets this
// build run before it exists.
const kabukModulleri = import.meta.glob<Kabuk>("./kabuk/kabuk.ts");

const root = document.getElementById("kok");
if (!root) {
  throw new Error("the page has no root element");
}
const kok = createRoot(root);

async function canliUygulamayiAc(): Promise<void> {
  const yukle = kabukModulleri["./kabuk/kabuk.ts"];
  if (!yukle) {
    throw new Error("src/kabuk/kabuk.ts is missing; without it only ?tasarim=<screen> works");
  }
  const kabuk = await yukle();
  const systemPrefersDark = window.matchMedia("(prefers-color-scheme: dark)").matches;
  applyTheme(resolveTheme(DEFAULT_THEME_CHOICE, systemPrefersDark));
  const cekirdek = new Istemci(() => kabuk.cekirdekBaglantisi());
  kok.render(
    <StrictMode>
      <DilBaglami value={dilSec(navigator.languages)}>
        <CanliUygulama cekirdek={cekirdek} kabuk={kabuk} />
      </DilBaglami>
    </StrictMode>,
  );
}

const kip = tasarimKipi(window.location.search);
if (kip) {
  applyTheme(kip.tema);
  // The design is written in Turkish, so its screens are compared in Turkish.
  kok.render(
    <StrictMode>
      <DilBaglami value={KAYNAK_DIL}>
        <TasarimKipi ekran={kip.ekran} />
      </DilBaglami>
    </StrictMode>,
  );
} else {
  void canliUygulamayiAc();
}
