import { Simge } from "../ortak/Simge";
import { useMcpMetinleri } from "./metinler";
import "../yerel/yerel.css";

/** In a chat: the servers its agent's CLI could not open. The session goes on without them. */
export function AcilmayanSunucular({ adlar }: { adlar: readonly string[] }) {
  const m = useMcpMetinleri();
  return (
    <div className="yer-bildirim" role="alert">
      <Simge ad="alert" boyut={14} renk="var(--warn)" />
      <span>{m.acilamadi(adlar.join(", "))}</span>
    </div>
  );
}
