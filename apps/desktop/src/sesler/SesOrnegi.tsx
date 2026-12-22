import { AdaMasasi } from "../ada/AdaAyarlari";
import { VARSAYILAN_ADA } from "../ada/adaAyari";
import { SesAyarlari } from "./SesAyarlari";
import { SesBaglami, type SesGorunumu } from "./SesSaglayici";
import { VARSAYILAN_SESLER } from "./sesAyari";

const hicbirSey = () => {};

const gorunum = (acik: boolean): SesGorunumu => ({
  ayar: { ...VARSAYILAN_SESLER, acik, dosyadan: true },
  zil: "zil.wav",
  zilSorunu: null,
  hazirDonuldu: false,
  onDegistir: hicbirSey,
  onOlay: hicbirSey,
  onDinle: hicbirSey,
  onZilSec: hicbirSey,
  onZilBirak: hicbirSey,
});

/** The design's two frames of the notification sounds: off as they come, and on. */
export function SesOrnegi({ acik }: { acik: boolean }) {
  return (
    <SesBaglami value={gorunum(acik)}>
      <AdaMasasi karakter={VARSAYILAN_ADA.karakter} />
      <SesAyarlari />
    </SesBaglami>
  );
}
