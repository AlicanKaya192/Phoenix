import { Simge } from "../ortak/Simge";
import "./kopru.css";

/** Above a message that came from Telegram: who wrote it. Both names are the same in every language. */
export function TelegramdanYazan({ ad }: { ad: string }) {
  return (
    <span className="kpr-yazan">
      <Simge ad="phone" boyut={12} />
      Telegram · {ad}
    </span>
  );
}
