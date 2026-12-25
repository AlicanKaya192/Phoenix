import type { ReactNode } from "react";
import type { AjanTuru } from "../ortak/ajanlar";
import type { RoutineRequest } from "../protokol/uretilen/RoutineRequest";
import type { RoutineRun } from "../protokol/uretilen/RoutineRun";
import { GorevBaslangici, KotaKarti } from "./KotaBekleyisi";

interface GorevSohbetiProps {
  /** The run the chat is of; `null` for any other chat. */
  calistirma: RoutineRun | null;
  ajan: AjanTuru;
  simdi: Date;
  /** Resolves to why nothing has changed, or `null` once it has. */
  onIste: (istek: RoutineRequest) => Promise<string | null>;
  children: ReactNode;
}

/** A chat, with what a run of a scheduled task says before and after it. */
export function GorevSohbeti({ calistirma, ajan, simdi, onIste, children }: GorevSohbetiProps) {
  if (!calistirma) {
    return children;
  }
  const { id: run_id, quota } = calistirma;
  return (
    <>
      <GorevBaslangici calistirma={calistirma} simdi={simdi} />
      {children}
      {quota && (
        <KotaKarti
          quota={quota}
          ajan={ajan}
          simdi={simdi}
          onDurdur={() => onIste({ kind: "stop_run", run_id })}
          onDene={() => onIste({ kind: "try_run", run_id })}
        />
      )}
    </>
  );
}
