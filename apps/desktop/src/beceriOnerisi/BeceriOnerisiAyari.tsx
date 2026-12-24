import { Anahtar, Grup, Satir } from "../ayarlar/parcalar";
import { useOneriMetinleri } from "./metinler";

export interface OneriAyari {
  acik: boolean;
  onDegistir: (acik: boolean) => void;
}

interface BeceriOnerisiAyariProps extends OneriAyari {
  bekliyor?: boolean;
}

/** Whether agents may show the user a skill they made of finished work. */
export function BeceriOnerisiAyari({
  acik,
  onDegistir,
  bekliyor = false,
}: BeceriOnerisiAyariProps) {
  const m = useOneriMetinleri();
  return (
    <Grup baslik={m.grup}>
      <Satir ad={m.ayar} aciklama={m.ayarAciklama}>
        <Anahtar etiket={m.ayar} acik={acik} onDegistir={onDegistir} bekliyor={bekliyor} />
      </Satir>
    </Grup>
  );
}
