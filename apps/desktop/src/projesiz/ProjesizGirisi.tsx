import { IkincilDugme } from "../ortak/Dugme";
import { Simge } from "../ortak/Simge";
import { useProjesizMetinleri } from "./metinler";
import "../sohbet/sohbet.css";
import "./projesiz.css";

/** Under the project's row on the code's first page: the way to the chats, which need none. */
export function ProjesizGirisi({ onBasla }: { onBasla: () => void }) {
  const m = useProjesizMetinleri();
  return (
    <div className="x4a-proj">
      <span className="dev">
        <Simge ad="chat" boyut={18} />
      </span>
      <div className="pcol prj-aciklama">
        <b>{m.projesizOturum}</b>
        <span>{m.aciklama}</span>
      </div>
      <span className="sp" />
      <IkincilDugme onClick={onBasla}>{m.basla}</IkincilDugme>
    </div>
  );
}
