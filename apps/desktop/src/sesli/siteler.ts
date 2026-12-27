/** Websites by the names people say, with where they are. */
const SITELER: readonly [readonly string[], string][] = [
  [["youtube", "you tube", "yutup", "yutub"], "https://www.youtube.com/"],
  [["google", "gugıl"], "https://www.google.com/"],
  [["gmail", "g mail", "cimeyl"], "https://mail.google.com/"],
  [["google drive", "drive"], "https://drive.google.com/"],
  [["google maps", "google haritalar"], "https://www.google.com/maps"],
  [["github", "git hub"], "https://github.com/"],
  [["whatsapp", "whatsapp web"], "https://web.whatsapp.com/"],
  [["twitter", "x"], "https://x.com/"],
  [["instagram"], "https://www.instagram.com/"],
  [["facebook"], "https://www.facebook.com/"],
  [["linkedin"], "https://www.linkedin.com/"],
  [["reddit"], "https://www.reddit.com/"],
  [["discord"], "https://discord.com/app"],
  [["twitch"], "https://www.twitch.tv/"],
  [["netflix"], "https://www.netflix.com/"],
  [["spotify"], "https://open.spotify.com/"],
  [["wikipedia", "vikipedi"], "https://www.wikipedia.org/"],
  [["chatgpt", "chat gpt"], "https://chatgpt.com/"],
  [["claude"], "https://claude.ai/"],
  [["gemini"], "https://gemini.google.com/"],
  [["figma"], "https://www.figma.com/"],
];

/** Of these there is a program too, which is wanted where it is installed. */
const PROGRAMI_DA_OLAN = new Set([
  "https://web.whatsapp.com/",
  "https://discord.com/app",
  "https://open.spotify.com/",
  "https://chatgpt.com/",
  "https://claude.ai/",
  "https://www.figma.com/",
]);

export function programiDaVarMi(adres: string): boolean {
  return PROGRAMI_DA_OLAN.has(adres);
}

/** What Turkish puts to the end of a name that is opened or gone to. */
const EK = /^(?:'?[yn]?[aeıiuü])?$/;

/** An English "I" was made another letter in Turkish; nobody hears the difference. */
const duz = (ad: string) => ad.replaceAll("ı", "i");

/** Where the site of that name is, as it was heard; `null` where there is none that is known. */
export function siteAdresi(duyulan: string): string | null {
  const ad = duz(duyulan);
  const bulunan = SITELER.find(([adlar]) =>
    adlar.map(duz).some((biri) => ad.startsWith(biri) && EK.test(ad.slice(biri.length))),
  );
  return bulunan?.[1] ?? null;
}

const ARANAN: Record<string, (aranan: string) => string> = {
  google: (aranan) => `https://www.google.com/search?q=${aranan}`,
  youtube: (aranan) => `https://www.youtube.com/results?search_query=${aranan}`,
};
const ARA: readonly RegExp[] = [
  /^(?<nerede>google|youtube)'?(?:da|de|ta|te|dan|den) (?<ne>.+?)(?:'[yn]?[ıiuü])? (?:ara|arat)$/,
  /^search (?:on )?(?<nerede>google|youtube) for (?<ne>.+)$/,
  /^search (?:for )?(?<ne>.+) on (?<nerede>google|youtube)$/,
];

const ORADA_AC = /^(?:google|youtube)'?(?:da|de|ta|te|dan|den) .+ aç$/;

/** Whoever wants something opened there wants to see or hear it, not a list: that is an agent's work. */
export function oradaAcilsinMi(soz: string): boolean {
  return ORADA_AC.test(soz);
}

/** Where the page is that shows what the user wants to look for there. */
export function aramaAdresi(soz: string): string | null {
  for (const kalip of ARA) {
    const { nerede = "", ne = "" } = kalip.exec(soz)?.groups ?? {};
    const adres = ARANAN[nerede];
    if (adres) {
      return adres(encodeURIComponent(ne));
    }
  }
  return null;
}
