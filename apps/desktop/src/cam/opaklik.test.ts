import { describe, expect, it } from "vitest";
import ayarMetni from "../../src-tauri/tauri.conf.json?raw";

/*
 * What must be read exactly is opaque with the glass on, and everything is with
 * it off. The stylesheets themselves are read, as the test page draws nothing.
 */

const DOSYALAR = import.meta.glob<string>("../**/*.css", {
  query: "?raw",
  import: "default",
  eager: true,
});

interface Kural {
  dosya: string;
  secici: string;
  bildirimler: Map<string, string>;
}

/** Every rule, one per selector; a media query's own rules count like the others. */
function kurallar(dosya: string, css: string): Kural[] {
  const yorumsuz = css.replace(/\/\*[\s\S]*?\*\//g, "").replace(/@(media|supports)[^{]*\{/g, "");
  return [...yorumsuz.matchAll(/([^{}]+)\{([^{}]*)\}/g)].flatMap(
    ([, seciciler = "", govde = ""]) => {
      const bildirimler = new Map(
        govde
          .split(";")
          .map((satir) => satir.split(/:([\s\S]*)/, 2).map((parca) => parca.trim()))
          .filter((parcalar): parcalar is [string, string] => parcalar.length === 2),
      );
      // Commas inside `:is(…)` do not separate selectors.
      return seciciler
        .split(/,(?![^(]*\))/)
        .map((secici) => ({ dosya, secici: secici.trim(), bildirimler }));
    },
  );
}

// The glass comes last, as its selectors win over the ones they repeat.
const CAM = "./cam.css";
const HEPSI = Object.entries(DOSYALAR)
  .sort(([a], [b]) => Number(a === CAM) - Number(b === CAM))
  .flatMap(([dosya, css]) => kurallar(dosya, css));

const zemin = ({ bildirimler }: Kural) =>
  bildirimler.get("background-color") ?? bildirimler.get("background");

/** Whether the ground shows through a background; `--accent-soft` is one that does. */
function saydam(deger: string): boolean {
  return /transparent|rgba\(|--accent-soft|--perde|^none$/.test(deger);
}

/** The background a selector ends up with while the glass is on. */
function camdakiZemin(secici: string): string {
  const uyan = HEPSI.filter(
    (kural) => kural.secici === secici || kural.secici === `[data-cam] ${secici}`,
  );
  const deger = uyan
    .map(zemin)
    .filter((aday) => aday !== undefined)
    .at(-1);
  if (deger === undefined) {
    throw new Error(`no stylesheet gives ${secici} a background`);
  }
  return deger;
}

/** The value `--accent-soft` takes in the glass panels. */
function camdakiVurgu(): string {
  const kural = HEPSI.find(
    ({ secici, bildirimler }) =>
      secici === "[data-cam] :is(.side, .main)" && bildirimler.has("--accent-soft"),
  );
  return kural?.bildirimler.get("--accent-soft") ?? "transparent";
}

describe("with the glass on", () => {
  it.each([
    ["the diff", ".diff"],
    ["code in an answer", ".amsg code"],
    ["a command", ".cmd"],
    ["the approval card", ".perm"],
    ["an error card", ".perm.x4a-err"],
    ["a warning card", ".perm.x4a-warn"],
    ["the question and secret card", ".perm.x4a-nt"],
    ["the secret card's warning", ".sir-uyari"],
    ["the message box", ".comp"],
    ["the queue over it", ".x4a-queue"],
    ["a user's message", ".umsg"],
    ["an open menu", ".acilir-kutu"],
    ["the agent and model menu", ".sec-menu"],
    ["the usage balloon", ".kul-balon"],
    ["the help balloon", ".yardim-balon"],
    ["the import dialog", ".x4a-modal"],
    ["the handoff dialog", ".dev-pencere"],
    ["the dialog that moves a chat", ".tas-pencere"],
    ["the warning before chats may move", ".tas-acma"],
    ["the dialogs about backups", ".yed-pencere"],
    ["the connection card", ".bag-kart"],
    ["the lost connection's card", ".bag-kopuk"],
    ["the handoff's card", ".dev-kart"],
    ["the approval mark in the list", ".warnp"],
    ["the title bar", ".pencere-serit"],
    ["the settings", ".ayarlar"],
    ["the control room", ".oda"],
    ["a pane's header", ".yy-bas"],
    ["the header of a pane that waits for approval", ".yy-onayli .yy-bas"],
    ["a pane's footer", ".yy-alt"],
    ["the tab of a pane that does not fit", ".yy-sekme"],
    ["the place a session can be dropped", ".yy-birak"],
    ["a dragged session", ".yy-tasinan"],
    ["the sidebar opened over the panes", ".cekmece .side"],
  ])("%s is opaque", (_, secici) => {
    const deger = camdakiZemin(secici).replace("var(--accent-soft)", camdakiVurgu());

    expect(saydam(deger), `${secici}: ${deger}`).toBe(false);
  });

  it("only the panels, the preview and the ground under them let the picture through", () => {
    const saydamlar = kurallar(CAM, DOSYALAR[CAM] ?? "")
      .filter((kural) => saydam(zemin(kural) ?? ""))
      .map((kural) => kural.secici);

    expect(saydamlar).toEqual([
      "[data-cam] .cerceve",
      "[data-cam] .side",
      '[data-cam="hepsi"] .main',
      '[data-cam="hepsi"] :is(.yy-izgara, .yy-sekmeler)',
      '[data-cam="hepsi"] .yy-bolme',
      '[data-cam="hepsi"] .yy-odak',
    ]);
  });
});

// The calculation takes the secondary text halfway to the main one (okunurluk.ts).
it("the secondary text on the glass has the colour the calculation counts on", () => {
  const degeri = (secici: string, ad: string) =>
    HEPSI.find((kural) => kural.secici === secici && kural.bildirimler.has(ad))?.bildirimler.get(
      ad,
    );

  expect(degeri("[data-tema]", "--cam-ikincil")).toBe(
    "color-mix(in srgb, var(--fg) 50%, var(--muted))",
  );
  for (const panel of [".cam-panel", "[data-cam] .side", '[data-cam="hepsi"] .main']) {
    expect(degeri(panel, "--muted"), panel).toBe("var(--cam-ikincil)");
    expect(degeri(panel, "--faint"), panel).toBe("var(--cam-ikincil)");
  }
});

describe("with the glass off", () => {
  it("nothing blurs or uncovers the background", () => {
    const disarida = HEPSI.filter(
      ({ secici, bildirimler }) =>
        !secici.startsWith("[data-cam") &&
        [...bildirimler].some(
          ([ad, deger]) => ad.endsWith("backdrop-filter") || deger.includes("--cam-ortu"),
        ),
    ).map(({ secici }) => secici);

    // These exist only in the preview, which is drawn once the glass is on.
    expect([...new Set(disarida)].sort()).toEqual([
      ".cam-on-kenar",
      ".cam-on-sohbet.cam-panel",
      ".cam-panel",
    ]);
  });

  it.each([".side", ".main", ".cerceve"])("%s is opaque", (secici) => {
    const deger = HEPSI.find((kural) => kural.secici === secici)?.bildirimler.get("background");

    expect(deger).toMatch(/^var\(--(bg|side)\)$/);
  });
});

describe("the page's content policy", () => {
  const { csp, devCsp, assetProtocol } = JSON.parse(ayarMetni).app.security;

  it.each([
    ["csp", csp],
    ["devCsp", devCsp],
  ])("lets pictures come from the app and from memory only: %s", (_, kural: string) => {
    expect(/img-src ([^;]*)/.exec(kural)?.[1]).toBe("'self' blob:");
    expect(kural).not.toContain("data:");
    expect(kural).not.toContain("asset:");
  });

  it("keeps the shell's file protocol closed", () => {
    expect(assetProtocol).toBeUndefined();
  });
});
