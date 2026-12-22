import type { DiffHunk } from "../protokol/uretilen/DiffHunk";

/** What such code can lead to; each has its own words. */
export type RiskTuru = "nesne" | "kabuk" | "kod" | "html" | "sertifika" | "sql" | "indir";

export interface RiskliKalip {
  /** The line in the new version. */
  no: number;
  /** What was found, as it is named to the user. */
  kalip: string;
  tur: RiskTuru;
}

interface Kural {
  kalip: string;
  tur: RiskTuru;
  desen: RegExp;
}

interface Dil {
  uzantilar: readonly string[];
  /** A line that begins like this is a comment. */
  yorum: RegExp;
  kurallar: readonly Kural[];
}

const kural = (kalip: string, tur: RiskTuru, desen: RegExp): Kural => ({ kalip, tur, desen });

const DIYEZ = /^\s*#/;
const BOLU = /^\s*(?:\/\/|\/?\*)/;

// In two parts: a test forbids the word in the source, where using it would be a hole.
const HAM_HTML = ["dangerously", "SetInnerHTML"].join("");

const DILLER: readonly Dil[] = [
  {
    uzantilar: ["py", "pyw"],
    yorum: DIYEZ,
    kurallar: [
      kural("pickle.loads", "nesne", /\bpickle\.loads\(/),
      kural("pickle.load", "nesne", /\bpickle\.load\(/),
      kural("marshal.loads", "nesne", /\bmarshal\.loads?\(/),
      kural("yaml.load", "nesne", /\byaml\.load\((?!.*Safe)/),
      kural("shell=True", "kabuk", /\bshell\s?=\s?True\b/),
      kural("os.system", "kabuk", /\bos\.system\(/),
      kural("os.popen", "kabuk", /\bos\.popen\(/),
      kural("eval", "kod", /(?<![\w.])eval\(/),
      kural("exec", "kod", /(?<![\w.])exec\(/),
      kural("verify=False", "sertifika", /\bverify\s?=\s?False\b/),
      kural("_create_unverified_context", "sertifika", /\b_create_unverified_context\b/),
      kural("execute(f…)", "sql", /\.execute(?:many)?\(f["']/),
    ],
  },
  {
    uzantilar: ["js", "jsx", "mjs", "cjs", "ts", "tsx", "mts", "cts", "vue", "svelte"],
    yorum: BOLU,
    kurallar: [
      kural("eval", "kod", /(?<![\w.])eval\(/),
      kural("new Function", "kod", /\bnew Function\(/),
      kural(HAM_HTML, "html", new RegExp(`\\b${HAM_HTML}\\b`)),
      kural("innerHTML", "html", /\.(?:inner|outer)HTML\s?\+?=(?!=)/),
      kural("insertAdjacentHTML", "html", /\.insertAdjacentHTML\(/),
      kural("document.write", "html", /\bdocument\.write(?:ln)?\(/),
      kural("execSync(`…`)", "kabuk", /\bexecSync\(`/),
      kural("exec(`…`)", "kabuk", /(?<![\w.])exec\(`/),
      kural("shell: true", "kabuk", /\bshell:\s?true\b/),
      kural("rejectUnauthorized", "sertifika", /\brejectUnauthorized:\s?false\b/),
      kural("NODE_TLS_REJECT_UNAUTHORIZED", "sertifika", /\bNODE_TLS_REJECT_UNAUTHORIZED\b/),
      kural("query(`…`)", "sql", /\.(?:query|execute)\(`[^`]*\$\{/),
    ],
  },
  {
    uzantilar: ["rs"],
    yorum: BOLU,
    kurallar: [
      kural(
        "danger_accept_invalid_certs",
        "sertifika",
        /\bdanger_accept_invalid_(?:certs|hostnames)\(true\)/,
      ),
    ],
  },
  {
    uzantilar: ["go"],
    yorum: BOLU,
    kurallar: [
      kural("InsecureSkipVerify", "sertifika", /\bInsecureSkipVerify:\s*true\b/),
      kural("template.HTML", "html", /\btemplate\.HTML\(/),
    ],
  },
  {
    uzantilar: ["php"],
    yorum: /^\s*(?:#|\/\/|\/?\*)/,
    kurallar: [
      kural("unserialize", "nesne", /(?<!\w)unserialize\(/),
      kural("eval", "kod", /(?<![\w>:])eval\(/),
      kural("shell_exec", "kabuk", /(?<![\w>:])shell_exec\(/),
      kural("system", "kabuk", /(?<![\w>:])(?:system|passthru)\(/),
    ],
  },
  {
    uzantilar: ["rb"],
    yorum: DIYEZ,
    kurallar: [
      kural("Marshal.load", "nesne", /\bMarshal\.load\(/),
      kural("eval", "kod", /(?<![\w.])eval[( ]/),
      kural("VERIFY_NONE", "sertifika", /\bVERIFY_NONE\b/),
      kural("html_safe", "html", /\.html_safe\b/),
    ],
  },
  {
    uzantilar: ["java", "kt", "kts"],
    yorum: BOLU,
    kurallar: [kural("ObjectInputStream", "nesne", /\bObjectInputStream\(/)],
  },
  {
    uzantilar: ["cs"],
    yorum: BOLU,
    kurallar: [
      kural("BinaryFormatter", "nesne", /\bBinaryFormatter\(/),
      kural(
        "ServerCertificateValidationCallback",
        "sertifika",
        /\bServerCertificate(?:Custom)?ValidationCallback\s?\+?=/,
      ),
    ],
  },
  {
    uzantilar: ["sh", "bash", "zsh", "dockerfile"],
    yorum: DIYEZ,
    kurallar: [
      kural("curl | bash", "indir", /\bcurl\b.*\|\s?(?:sudo )?(?:ba|z|da)?sh\b/),
      kural("wget | sh", "indir", /\bwget\b.*\|\s?(?:sudo )?(?:ba|z|da)?sh\b/),
      kural("eval", "kod", /(?:^|[;&|])\s*eval\s/),
    ],
  },
  {
    uzantilar: ["ps1", "psm1"],
    yorum: DIYEZ,
    kurallar: [
      kural(
        "iwr | iex",
        "indir",
        /\b(?:iwr|irm|Invoke-WebRequest|Invoke-RestMethod)\b.*\|\s?(?:iex|Invoke-Expression)\b/i,
      ),
      kural("Invoke-Expression", "kod", /\b(?:Invoke-Expression|iex)\b/i),
    ],
  },
];

/** The core cuts long lines; what it sent is still not read without an end. */
const EN_UZUN_SATIR = 1_000;

function dili(dosya: string): Dil | undefined {
  const ad = dosya.split(/[\\/]/).at(-1)?.toLowerCase() ?? "";
  const uzanti = ad === "dockerfile" ? ad : ad.includes(".") ? ad.split(".").at(-1) : undefined;
  return DILLER.find(({ uzantilar }) => uzanti !== undefined && uzantilar.includes(uzanti));
}

/**
 * The added lines that hold a pattern known to go wrong. Only a hint: it reads
 * line by line, so it misses some and some it finds are fine. Nothing leaves
 * the window and nothing is stopped by it.
 */
export function riskliKaliplar(dosya: string, hunks: readonly DiffHunk[]): RiskliKalip[] {
  const dil = dili(dosya);
  if (!dil) {
    return [];
  }
  return hunks.flatMap((hunk) =>
    hunk.lines.flatMap(({ kind, new_line, text }) => {
      if (kind !== "added" || new_line === null) {
        return [];
      }
      const satir = text.slice(0, EN_UZUN_SATIR);
      const bulunan = dil.yorum.test(satir)
        ? undefined
        : dil.kurallar.find(({ desen }) => desen.test(satir));
      return bulunan ? [{ no: new_line, kalip: bulunan.kalip, tur: bulunan.tur }] : [];
    }),
  );
}
