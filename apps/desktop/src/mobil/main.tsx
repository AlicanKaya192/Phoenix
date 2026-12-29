import { StrictMode } from "react";
import { createRoot } from "react-dom/client";
import "../tema/temel.css";
import { baslangicDili, DilSaglayici } from "../dil/DilSaglayici";
import { GorunumSaglayici } from "../gorunum/GorunumSaglayici";
import { VARSAYILAN_GORUNUM } from "../gorunum/gorunumAyari";
import { mobilKabuk } from "./kabuk";
import { MobilUygulama } from "./MobilUygulama";

const kok = document.getElementById("kok");
if (!kok) {
  throw new Error("the page has no root element");
}
createRoot(kok).render(
  <StrictMode>
    <DilSaglayici ilkDil={baslangicDili(navigator.languages)}>
      <GorunumSaglayici ilkAyar={VARSAYILAN_GORUNUM}>
        <MobilUygulama kabuk={mobilKabuk} />
      </GorunumSaglayici>
    </DilSaglayici>
  </StrictMode>,
);
