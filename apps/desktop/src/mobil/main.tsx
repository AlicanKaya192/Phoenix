import { StrictMode, useState } from "react";
import { createRoot } from "react-dom/client";
import "../tema/temel.css";
import { baslangicDili, DilSaglayici } from "../dil/DilSaglayici";
import { GorunumSaglayici } from "../gorunum/GorunumSaglayici";
import { VARSAYILAN_GORUNUM } from "../gorunum/gorunumAyari";
import { GuncellemeSaglayici } from "../guncelleme/GuncellemeSaglayici";
import { telefonGuncellemesi } from "./guncelleme";
import { mobilKabuk } from "./kabuk";
import { MobilUygulama } from "./MobilUygulama";
import { useMobilMetinleri } from "./metinler";
import { useBildirimSozleri } from "./uzakta";

const kok = document.getElementById("kok");
if (!kok) {
  throw new Error("the page has no root element");
}
/** The app, with its own updates where a phone can install them. */
function Uygulama() {
  const { telefonSorar } = useMobilMetinleri();
  useBildirimSozleri();
  const [guncelleme] = useState(telefonGuncellemesi);
  const uygulama = <MobilUygulama kabuk={mobilKabuk} surum={guncelleme?.surum} />;
  return guncelleme ? (
    <GuncellemeSaglayici {...guncelleme} kurulurkenNot={telefonSorar}>
      {uygulama}
    </GuncellemeSaglayici>
  ) : (
    uygulama
  );
}

createRoot(kok).render(
  <StrictMode>
    <DilSaglayici ilkDil={baslangicDili(navigator.languages)}>
      <GorunumSaglayici ilkAyar={VARSAYILAN_GORUNUM}>
        <Uygulama />
      </GorunumSaglayici>
    </DilSaglayici>
  </StrictMode>,
);
