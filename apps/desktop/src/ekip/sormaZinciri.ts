import type { AgentRole } from "../protokol/uretilen/AgentRole";

/** The roles a question of `rol` goes through before it comes to the user. */
export function sormaZinciri(rol: AgentRole, roller: readonly AgentRole[]): AgentRole[] {
  const zincir: AgentRole[] = [];
  let sonraki = roller.find(({ id }) => id === rol.asks);
  while (sonraki && sonraki.id !== rol.id && !zincir.includes(sonraki)) {
    zincir.push(sonraki);
    const { asks } = sonraki;
    sonraki = roller.find(({ id }) => id === asks);
  }
  return zincir;
}

/** The roles `rol` may ask: not those whose question comes to `rol` itself. */
export function sorulabilenler(rol: AgentRole, roller: readonly AgentRole[]): AgentRole[] {
  return roller.filter(
    (aday) => aday.id !== rol.id && !sormaZinciri(aday, roller).some(({ id }) => id === rol.id),
  );
}
