/** Fixed and in English, as everything Phoenix itself says to an agent. */
const YALNIZ_BU = "[Phoenix] Change only the quoted part and keep the rest as it is.";

/** What the agent gets of a comment: the part it is about as a quote, then the user's words. */
export function alintiliMesaj(secilen: string, yorum: string): string {
  const alinti = secilen.split("\n").map((satir) => `> ${satir}`.trimEnd());
  return [alinti.join("\n"), yorum.trim(), YALNIZ_BU].join("\n\n");
}
