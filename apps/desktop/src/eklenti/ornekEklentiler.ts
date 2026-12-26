import type { Istemci } from "../protokol/istemci";
import type { Plugin } from "../protokol/uretilen/Plugin";
import type { PluginAbout } from "../protokol/uretilen/PluginAbout";
import type { PluginOffer } from "../protokol/uretilen/PluginOffer";

const KLASOR = "~/Phoenix/eklentiler";

const about = (degisen: Partial<PluginAbout> & Pick<PluginAbout, "id" | "name">): PluginAbout => ({
  version: "0.1.0",
  publisher: "",
  description: "",
  listener: null,
  tools: null,
  agent: null,
  sites: [],
  ...degisen,
});

const eklenti = (degisen: Partial<Plugin> & Pick<Plugin, "about">): Plugin => ({
  folder: `${KLASOR}/${degisen.about.id}`,
  values: [],
  fingerprint: `iz-${degisen.about.id}`,
  enabled: false,
  may_read: false,
  may_write: false,
  state: { kind: "off" },
  ...degisen,
});

/** The design's three plugins (v5c.py `EKLENTILER`), with what this version lets one do. */
export const ORNEK_EKLENTILER: Plugin[] = [
  eklenti({
    about: about({
      id: "odyssey-ci",
      name: "Odyssey CI",
      version: "0.3.1",
      publisher: "Odyssey",
      description: "Test sonuçlarını ajanlara araç olarak verir.",
      tools: { command: "python", args: ["{folder}/sunucu.py"] },
    }),
    enabled: true,
    state: { kind: "ready" },
  }),
  eklenti({
    about: about({
      id: "yerel-inceleyici",
      name: "Yerel inceleyici",
      publisher: "Alican",
      description: "Biten işi yerel bir modele okutur ve gördüğünü sohbete yazar.",
      listener: {
        run: { command: "python", args: ["{folder}/incele.py", "--model", "qwen3-coder:30b"] },
        kinds: ["turn_finished"],
        reads: true,
        writes: true,
      },
      sites: ["127.0.0.1:11434"],
    }),
  }),
  eklenti({
    about: about({
      id: "surum-notu",
      name: "Sürüm notu",
      version: "0.2.0",
      listener: {
        run: { command: "node", args: ["{folder}/dinle.js"] },
        kinds: ["turn_finished", "turn_failed"],
        reads: false,
        writes: false,
      },
    }),
    state: { kind: "changed", file: "dinle.js" },
  }),
];

const INCELEYICI = ORNEK_EKLENTILER[1] as Plugin;

export const ORNEK_TEKLIF: PluginOffer = {
  about: INCELEYICI.about,
  folder: INCELEYICI.folder,
  values: [],
  files: 6,
  fingerprint: INCELEYICI.fingerprint,
  replaces: null,
};

/** Answers every request with the sample, as nothing in the design's frames changes. */
export const ORNEK_CEKIRDEK: Pick<Istemci, "istek"> = {
  istek: async () => ({
    type: "plugins",
    reply: { kind: "plugins", plugins: ORNEK_EKLENTILER },
  }),
};
