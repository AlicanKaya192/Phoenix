import { Avatar } from "../ortak/Avatar";
import type { AgentDefinition } from "../protokol/uretilen/AgentDefinition";
import { basHarf } from "./ekip";
import { KarakterCizimi } from "./KarakterCizimi";
import { bilinenKarakter } from "./karakterler";

interface TanimAvatariProps {
  tanim: Pick<AgentDefinition, "name" | "character">;
  boyut: number;
  /** The colour behind it. */
  halka: string;
}

/** One of the user's agents: the character it was given, or the first letter of its name. */
export function TanimAvatari({ tanim, boyut, halka }: TanimAvatariProps) {
  const karakter = bilinenKarakter(tanim.character);
  return karakter ? (
    <KarakterCizimi karakter={karakter} boyut={boyut} />
  ) : (
    <Avatar harf={basHarf(tanim.name)} renk="var(--claude)" boyut={boyut} halka={halka} />
  );
}
