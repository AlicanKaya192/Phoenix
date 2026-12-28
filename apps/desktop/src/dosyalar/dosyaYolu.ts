const WINDOWS_YOLU = /^[a-z]:[\\/]/i;
const SEMA = /^[a-z][a-z\d+.-]*:/i;
/** The line a link into a file may name after it. */
const SATIRI = /(?:#L\d+(?:-L?\d+)?|:\d+(?::\d+)?)$/;

/** With the separators of its own system. */
const duzgun = (yol: string): string => (WINDOWS_YOLU.test(yol) ? yol.replace(/\//g, "\\") : yol);

/**
 * The file or folder of this computer a link leads to, by its full path; `null` for anything
 * else. Another computer is never named: opening a file there would tell it who the user is.
 */
export function dosyaYolu(adres: string, klasor: string | null): string | null {
  let yol: string;
  try {
    yol = decodeURIComponent(adres);
  } catch {
    return null;
  }
  yol = yol
    .replace(/^file:\/\/(?=\/[^/])/i, "")
    .replace(/^\/(?=[a-z]:[\\/])/i, "")
    .replace(SATIRI, "");
  if (/^[\\/]{2}/.test(yol)) {
    return null;
  }
  if (WINDOWS_YOLU.test(yol)) {
    return duzgun(yol);
  }
  if (yol.startsWith("/")) {
    // There is no such place on Windows, where the chat's folder has a drive.
    return klasor?.startsWith("/") ? yol : null;
  }
  if (klasor === null || yol === "" || /^[#?]/.test(yol) || SEMA.test(yol)) {
    return null;
  }
  return duzgun(`${klasor.replace(/[\\/]+$/, "")}/${yol.replace(/^\.[\\/]/, "")}`);
}

const PARCA = '[^\\\\/:*?"<>|`\\r\\n]';
/**
 * A full Windows path with a file at its end. Its folders may have spaces; the file's own name
 * may not, for nobody could tell where it ends. In code it can: there the whole of it is one.
 */
const METINDEKI = new RegExp(
  `(?<![\\w\\\\/])[A-Za-z]:[\\\\/](?:${PARCA}+[\\\\/])*?[^\\\\/:*?"<>|\`\\s]+\\.[A-Za-z0-9]{1,8}(?![\\\\/\\w])`,
  "g",
);
const TAM_YOL = new RegExp(`^[A-Za-z]:[\\\\/](?:${PARCA}+[\\\\/])*${PARCA}*$`);

/** Whether all of it is the full path of a file or folder. */
export const tamYolMu = (metin: string): boolean => TAM_YOL.test(metin);

/** The text in pieces, those that are paths marked. */
export function yollariAyir(metin: string): { metin: string; yolMu: boolean }[] {
  const parcalar: { metin: string; yolMu: boolean }[] = [];
  let son = 0;
  for (const { 0: yol, index } of metin.matchAll(METINDEKI)) {
    if (index > son) {
      parcalar.push({ metin: metin.slice(son, index), yolMu: false });
    }
    parcalar.push({ metin: yol, yolMu: true });
    son = index + yol.length;
  }
  if (son < metin.length || parcalar.length === 0) {
    parcalar.push({ metin: metin.slice(son), yolMu: false });
  }
  return parcalar;
}

/** Only the name at the end of a path, and the folder before it. */
export function adVeKlasor(yol: string): { ad: string; klasor: string } {
  const yer = Math.max(yol.lastIndexOf("/"), yol.lastIndexOf("\\"));
  return { ad: yol.slice(yer + 1), klasor: yol.slice(0, Math.max(0, yer)) };
}

const adiyla = (metin: string): string =>
  metin
    .replace(/`([^`\n]+)`/g, (kod, ici: string) => (tamYolMu(ici) ? adVeKlasor(ici).ad : kod))
    .replace(METINDEKI, (yol) => adVeKlasor(yol).ad);

const yalnizYolMu = (satir: string): boolean => {
  const ici = satir
    .trim()
    .replace(/^[-*]\s+/, "")
    .replace(/^`(.+)`$/, "$1");
  return ici !== "" && tamYolMu(ici);
};

/**
 * An answer as it is said aloud: a file by its name, for nobody wants to hear its folders, and a
 * line that is only there to be pressed not at all.
 */
export function yollariKisalt(metin: string): string {
  const kalan = metin.split("\n").filter((satir) => !yalnizYolMu(satir));
  return adiyla(kalan.some((satir) => satir.trim() !== "") ? kalan.join("\n").trimEnd() : metin);
}
