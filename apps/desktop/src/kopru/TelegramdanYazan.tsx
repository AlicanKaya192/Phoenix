import { Simge } from "../ortak/Simge";
import { useTelefonMetinleri } from "../telefon/metinler";
import "./kopru.css";

interface TelegramdanYazanProps {
  ad: string;
  /** From Phoenix on a paired phone, and not through Telegram. */
  telefondan: boolean;
}

/** Above a message that came from elsewhere: which way, and who wrote it. */
export function TelegramdanYazan({ ad, telefondan }: TelegramdanYazanProps) {
  const { telefon } = useTelefonMetinleri();
  return (
    <span className="kpr-yazan">
      <Simge ad="phone" boyut={12} />
      {telefondan ? telefon : "Telegram"} · {ad}
    </span>
  );
}
