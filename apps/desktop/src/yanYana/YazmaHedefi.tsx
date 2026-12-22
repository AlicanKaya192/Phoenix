import { useYanYanaMetinleri } from "./metinler";
import { BolmeNo, Tus } from "./parcalar";

interface YazmaHedefiProps {
  no: number;
  /** The session's title; `null` in an empty pane. */
  baslik: string | null;
  yazilabilir: boolean;
  /** How many panes the shortcut reaches; absent where there is no room to say it. */
  kisayol?: number;
}

/** On top of the composer: which pane the text goes to (v6e.py `yazma`). */
export function YazmaHedefi({ no, baslik, yazilabilir, kisayol }: YazmaHedefiProps) {
  const m = useYanYanaMetinleri();
  const aciklama = baslik === null ? m.hedefBos : yazilabilir ? m.hedef : m.hedefSaltOkunur;
  return (
    <div className="yy-hedef-satiri">
      <span className="yy-hedef">
        <BolmeNo no={no} odakta etiket={m.bolmeNo(no)} />
        <b>{baslik ?? m.bosBolme}</b>
        <span className="yy-hedef-not">{aciklama}</span>
      </span>
      {kisayol !== undefined && (
        <>
          <span className="sp" />
          <span className="yy-kisayol">
            <Tus>{m.tusCtrl}</Tus>
            <Tus>{`1–${kisayol}`}</Tus>
            {m.bolmeDegistirir}
          </span>
        </>
      )}
    </div>
  );
}
