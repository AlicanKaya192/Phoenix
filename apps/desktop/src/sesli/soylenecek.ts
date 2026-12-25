const KOD_CITI = /^\s*(```|~~~)/;
const SONU = "[.!?…][\"')\\]*_]*";
/** The end of a sentence or of a line, with the space after it. */
const CUMLE_SONU = new RegExp(`${SONU}\\s+|\\n+`, "g");

/**
 * What can be said by now of an answer that still grows, after its first `soylenen` letters: whole
 * sentences only, and code never in halves; all of it once it is whole.
 */
export function soylenecek(
  yanit: string,
  soylenen: number,
  butun: boolean,
): { metin: string; sonra: number } {
  const kalan = yanit.slice(soylenen);
  if (butun) {
    return { metin: kalan.trim(), sonra: yanit.length };
  }
  let son = 0;
  for (const { 0: bitis, index } of kalan.matchAll(CUMLE_SONU)) {
    const yer = index + bitis.length;
    if (!kodIcinde(kalan.slice(0, yer))) {
      son = yer;
    }
  }
  return { metin: kalan.slice(0, son).trim(), sonra: soylenen + son };
}

/** Where the first words of a sentence end and it begins to go into detail. */
const AYRINTI = /[:;]\s/;

/**
 * What is said of work that is done: that it is, or what is still asked. Whoever wanted it sees
 * the rest, and reads in the chat what the agent has to say of it.
 */
export function isSonu(metin: string): string {
  const cumleler = metin.trim().split(new RegExp(`(?<=${SONU})\\s+|\\n+`));
  const son = cumleler.at(-1) ?? "";
  if (son.endsWith("?")) {
    return son;
  }
  const [ilk = "", ...ayrinti] = (cumleler[0] ?? "").split(AYRINTI);
  return ayrinti.length > 0 ? `${ilk}.` : ilk;
}

/** Whether a block of code is open at the end; what was said before never ends inside one. */
function kodIcinde(metin: string): boolean {
  return metin.split("\n").filter((satir) => KOD_CITI.test(satir)).length % 2 === 1;
}
