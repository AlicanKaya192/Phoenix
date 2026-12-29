import { Simge } from "../ortak/Simge";
import { useMobilMetinleri } from "./metinler";

/** Stands in for everything else: without the permission nothing of the computer is heard. */
export function YerelAgSayfasi() {
  const m = useMobilMetinleri();
  return (
    <div className="mbl">
      <main className="mbl-kaydir mbl-ortala">
        <div className="mbl-bitti">
          <Simge ad="phone" boyut={34} />
          <h1>{m.agIzni}</h1>
          <p>{m.agIzniNeden}</p>
        </div>
        <button
          type="button"
          className="mbl-dugme mbl-ana"
          onClick={() => window.PhoenixNetwork?.ask()}
        >
          {m.agIzniVer}
        </button>
      </main>
    </div>
  );
}
