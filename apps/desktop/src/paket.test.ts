// @vitest-environment node
import { build } from "vite";
import { expect, it } from "vitest";

// A whole build, slower still while other tests run beside it.
const SURE_MS = 30_000;

// The window's content policy lets fonts and pictures come from the app's own
// files, so one written into the page as a `data:` address would never show.
it(
  "the built page carries no font or picture inside its text",
  async () => {
    const sonuc = await build({ logLevel: "silent", build: { write: false } });
    const dosyalar = [sonuc].flat().flatMap((paket) => ("output" in paket ? paket.output : []));
    const metni = (dosya: (typeof dosyalar)[number]) =>
      dosya.type === "chunk" ? dosya.code : dosya.source.toString();

    const gomulu = dosyalar
      .filter((dosya) => /\.(js|css|html)$/.test(dosya.fileName))
      .flatMap((dosya) => metni(dosya).match(/data:(font|image)\/[\w+-]+/g) ?? []);

    expect(dosyalar.some((dosya) => dosya.fileName.endsWith(".woff2"))).toBe(true);
    expect(dosyalar.some((dosya) => dosya.fileName.endsWith(".css"))).toBe(true);
    expect(gomulu).toEqual([]);
  },
  SURE_MS,
);
