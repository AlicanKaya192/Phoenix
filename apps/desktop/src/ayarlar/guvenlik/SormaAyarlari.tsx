import type { PermissionConfig } from "../../protokol/uretilen/PermissionConfig";
import { GevsetildiIsareti } from "../GevsetildiIsareti";
import { Anahtar, Grup, Satir } from "../parcalar";
import { useGuvenlikMetinleri } from "./metinler";

type Sormadan = Pick<
  PermissionConfig,
  "secret_files_unasked" | "spoken_harm_unasked" | "spoken_search_unasked"
>;

interface SormaAyarlariProps {
  ayar: Sormadan;
  onDegistir: (yeni: Partial<Sormadan>) => void;
  /** A change is being saved; the switches wait for the core's answer. */
  bekliyor: boolean;
}

/** What the user is asked about even where agents otherwise go ahead; each can be turned off. */
export function SormaAyarlari({ ayar, onDegistir, bekliyor }: SormaAyarlariProps) {
  const m = useGuvenlikMetinleri();
  const satir = (alan: keyof Sormadan, ad: string, aciklama: string) => (
    <Satir ad={ad} aciklama={aciklama} isaret={ayar[alan] && <GevsetildiIsareti />}>
      <Anahtar
        acik={!ayar[alan]}
        etiket={ad}
        bekliyor={bekliyor}
        onDegistir={(sorulsun) => onDegistir({ [alan]: !sorulsun })}
      />
    </Satir>
  );
  return (
    <Grup baslik={m.yineDeSor}>
      {satir("secret_files_unasked", m.sirDosyasi, m.sirDosyasiAciklama)}
      {satir("spoken_harm_unasked", m.sesleZarar, m.sesleZararAciklama)}
      {satir("spoken_search_unasked", m.sesleArama, m.sesleAramaAciklama)}
    </Grup>
  );
}
