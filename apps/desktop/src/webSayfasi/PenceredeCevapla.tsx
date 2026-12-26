import { Simge } from "../ortak/Simge";
import { useWebSayfasiMetinleri } from "./metinler";
import { useSekme } from "./sekme";
import "./webSayfasi.css";

/** Under a card that waits in a tab which may not answer it: where it is answered. */
export function PenceredeCevapla() {
  const { sekme: m } = useWebSayfasiMetinleri();
  const { kararVerir } = useSekme();
  return kararVerir ? null : (
    <p className="wsy-cevapla">
      <Simge ad="shield" boyut={14} />
      {m.penceredeCevapla}
    </p>
  );
}
