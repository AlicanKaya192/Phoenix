import type { McpEndpoint } from "../protokol/uretilen/McpEndpoint";

const ADRES_BASI = /^[a-z][a-z0-9+.-]*:\/\//i;

/**
 * The words of a command line; quotes keep a word with spaces together. No shell
 * reads it, so nothing else has a meaning. `null` when a quote is left open.
 */
export function sozcuklereAyir(metin: string): string[] | null {
  const sozcukler: string[] = [];
  let sozcuk: string | null = null;
  let tirnak: string | null = null;
  for (const harf of metin) {
    if (tirnak) {
      if (harf === tirnak) {
        tirnak = null;
      } else {
        sozcuk = (sozcuk ?? "") + harf;
      }
    } else if (harf === '"' || harf === "'") {
      tirnak = harf;
      // An empty pair of quotes is a word too.
      sozcuk ??= "";
    } else if (/\s/.test(harf)) {
      if (sozcuk !== null) {
        sozcukler.push(sozcuk);
        sozcuk = null;
      }
    } else {
      sozcuk = (sozcuk ?? "") + harf;
    }
  }
  if (tirnak) {
    return null;
  }
  return sozcuk === null ? sozcukler : [...sozcukler, sozcuk];
}

function tirnakla(sozcuk: string): string {
  if (/^[^\s"']+$/.test(sozcuk)) {
    return sozcuk;
  }
  return sozcuk.includes('"')
    ? sozcuk
        .split('"')
        .map((parca) => (parca === "" ? "" : `"${parca}"`))
        .join(`'"'`)
    : `"${sozcuk}"`;
}

/** The one line that `ucuOku` reads back as the same words. */
export function ucMetni(uc: McpEndpoint): string {
  return uc.kind === "address" ? uc.url : [uc.command, ...uc.args].map(tirnakla).join(" ");
}

/** What the user wrote, as an address or a program; `null` when a quote is left open. */
export function ucuOku(metin: string): McpEndpoint | null {
  const yalin = metin.trim();
  if (ADRES_BASI.test(yalin)) {
    return { kind: "address", url: yalin };
  }
  const sozcukler = sozcuklereAyir(yalin);
  if (!sozcukler) {
    return null;
  }
  const [command = "", ...args] = sozcukler;
  return { kind: "command", command, args };
}
