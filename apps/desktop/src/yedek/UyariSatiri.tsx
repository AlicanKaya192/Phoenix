import { Simge } from "../ortak/Simge";

export function UyariSatiri({ metin }: { metin: string }) {
  return (
    <div className="yed-uyari" role="note">
      <Simge ad="alert" boyut={15} />
      <span>{metin}</span>
    </div>
  );
}
