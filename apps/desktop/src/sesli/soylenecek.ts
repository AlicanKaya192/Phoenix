const KOD_CITI = /^\s*(```|~~~)/;
/** The end of a sentence or of a line, with the space after it. */
const CUMLE_SONU = /[.!?…]["')\]*_]*\s+|\n+/g;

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

/** Whether a block of code is open at the end; what was said before never ends inside one. */
function kodIcinde(metin: string): boolean {
  return metin.split("\n").filter((satir) => KOD_CITI.test(satir)).length % 2 === 1;
}
