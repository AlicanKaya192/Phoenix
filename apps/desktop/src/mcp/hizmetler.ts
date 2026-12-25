/** A service that lets its users in with their own account, at the address it gives out itself. */
export interface Hizmet {
  /** Its tools are called by it; see `check_name` of the core. */
  ad: string;
  baslik: string;
  adres: string;
}

/**
 * Those that take a program nobody made known to them before. Google's do not: Phoenix would have
 * to be registered there first.
 */
export const HIZMETLER: readonly Hizmet[] = [
  { ad: "notion", baslik: "Notion", adres: "https://mcp.notion.com/mcp" },
  { ad: "linear", baslik: "Linear", adres: "https://mcp.linear.app/mcp" },
  { ad: "atlassian", baslik: "Jira, Confluence", adres: "https://mcp.atlassian.com/v2/mcp" },
  { ad: "sentry", baslik: "Sentry", adres: "https://mcp.sentry.dev/mcp" },
  { ad: "stripe", baslik: "Stripe", adres: "https://mcp.stripe.com" },
  { ad: "vercel", baslik: "Vercel", adres: "https://mcp.vercel.com" },
  { ad: "cloudflare", baslik: "Cloudflare", adres: "https://mcp.cloudflare.com/mcp" },
  { ad: "supabase", baslik: "Supabase", adres: "https://mcp.supabase.com/mcp" },
];

export function alanAdi(adres: string): string {
  try {
    return new URL(adres).host;
  } catch {
    return adres;
  }
}

const GENEL = new Set(["mcp", "www", "api", "app"]);
const EN_UZUN_AD = 28;

/** What an address the user typed is called: by its site, as `mcp.ornek.com` is `ornek`. */
export function adiBul(adres: string): string {
  const parcalar = alanAdi(adres).split(":")[0]?.split(".") ?? [];
  const sitesi = parcalar.length > 1 ? parcalar.slice(0, -1) : parcalar;
  const ad = sitesi.find((parca) => !GENEL.has(parca)) ?? sitesi[0] ?? "";
  const yalin = ad.replace(/[^a-zA-Z0-9-]/g, "").replace(/^-+|-+$/g, "");
  return yalin.slice(0, EN_UZUN_AD) || "hizmet";
}

/** The same name with a number, where another server has it. */
export function bosAd(ad: string, alinmis: readonly string[]): string {
  const var_ = new Set(alinmis.map((biri) => biri.toLowerCase()));
  for (let sira = 2, deneme = ad; ; sira++) {
    if (!var_.has(deneme.toLowerCase())) {
      return deneme;
    }
    deneme = `${ad}-${sira}`;
  }
}
