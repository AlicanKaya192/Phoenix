import { cleanup, render, screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { renderToStaticMarkup } from "react-dom/server";
import { afterEach, describe, expect, it } from "vitest";
import { DILLER } from "../dil/dil";
import type { AgentDefinition } from "../protokol/uretilen/AgentDefinition";
import type { Request } from "../protokol/uretilen/Request";
import type { ResponseBody } from "../protokol/uretilen/ResponseBody";
import tokens from "../tema/tokens.css?raw";
import { CanliEkip } from "./CanliEkip";
import { KarakterCizimi } from "./KarakterCizimi";
import karakterCss from "./karakter.css?raw";
import { bostaKarakter, KARAKTERLER } from "./karakterler";
import { ceviriler } from "./metinler";
import { TanimAvatari } from "./TanimAvatari";
import { BUTUN_YETKILER } from "./yetkiler";

afterEach(cleanup);

const ajan = (id: string, character?: string): AgentDefinition => ({
  id,
  name: id,
  role: "",
  permissions: BUTUN_YETKILER,
  role_id: null,
  character,
});

/** Keeps the agents as the core does: as JSON, in which what is `undefined` is not there. */
class SahteCekirdek {
  kayit: string;

  constructor(...tanimlar: AgentDefinition[]) {
    this.kayit = JSON.stringify(tanimlar);
  }

  get tanimlar(): AgentDefinition[] {
    return JSON.parse(this.kayit);
  }

  istek = async (gelen: Request): Promise<ResponseBody> => {
    switch (gelen.method) {
      case "get_agent_definitions":
        return {
          type: "agent_definitions",
          definitions: this.tanimlar,
          roles: [],
          standings: this.tanimlar.map(({ id, permissions }) => ({
            definition_id: id,
            permissions,
            agents: ["claude"],
          })),
        };
      case "get_guidelines":
        return { type: "guidelines", guidelines: [] };
      case "set_agent_definitions":
        this.kayit = JSON.stringify(gelen.params.definitions);
        return { type: "accepted" };
      default:
        throw new Error(`nobody asks ${gelen.method} here`);
    }
  };
}

async function ac(cekirdek: SahteCekirdek) {
  const sayfa = render(<CanliEkip cekirdek={cekirdek} />);
  await screen.findByRole("button", { name: "Roller" });
  return sayfa;
}

const secenek = (name: string) => screen.getByRole<HTMLInputElement>("radio", { name });
/** The character drawn in what stands for the agent in the list; `null` for a letter. */
const listede = (ad: string) =>
  screen
    .getAllByRole("button", { name: new RegExp(ad) })
    .find((dugme) => dugme.classList.contains("ekp-kart"))
    ?.querySelector("[data-karakter]")
    ?.getAttribute("data-karakter") ?? null;

describe("the characters of the user's agents", () => {
  it("come with a new agent, are changed by a click and are there when the page opens again", async () => {
    const cekirdek = new SahteCekirdek();
    const sayfa = await ac(cekirdek);

    await userEvent.click(screen.getByRole("button", { name: "Yeni ajan" }));
    expect(await screen.findByRole("radio", { checked: true })).toBe(secenek("Meraklı damla"));
    await userEvent.click(secenek("Uykucu bulut"));
    await waitFor(() => expect(cekirdek.tanimlar[0]?.character).toBe("bulut"));
    sayfa.unmount();
    await ac(cekirdek);

    expect(listede("Yeni ajan")).toBe("bulut");
    expect(secenek("Uykucu bulut").checked).toBe(true);
    expect(screen.getAllByRole("radio", { checked: true })).toHaveLength(1);
  });

  it("are offered to a new agent only while no other has them", async () => {
    const cekirdek = new SahteCekirdek(ajan("Bir", "damla"), ajan("İki"), ajan("Üç", "bulut"));
    await ac(cekirdek);

    await userEvent.click(screen.getByRole("button", { name: "Yeni ajan" }));

    await waitFor(() => expect(cekirdek.tanimlar).toHaveLength(4));
    expect(cekirdek.tanimlar[3]?.character).toBe("kaktus");
  });

  it("go round once each has a taker", () => {
    const hepsi = KARAKTERLER.map((karakter) => ajan(karakter, karakter));

    expect(bostaKarakter(hepsi)).toBe("damla");
    expect(bostaKarakter([...hepsi, ajan("a", "damla"), ajan("b", "ejderha")])).toBe("bulut");
  });

  it("can be taken off, which leaves nothing in what is kept", async () => {
    const cekirdek = new SahteCekirdek(ajan("Belgeci", "tas"));
    await ac(cekirdek);

    await userEvent.click(secenek("Karakter yok"));

    await waitFor(() => expect(cekirdek.tanimlar[0]).not.toHaveProperty("character"));
    await waitFor(() => expect(listede("Belgeci")).toBeNull());
  });

  it("are walked through with the arrow keys as one group", async () => {
    const cekirdek = new SahteCekirdek(ajan("Belgeci", "damla"));
    await ac(cekirdek);
    const grup = screen.getByRole("radiogroup", { name: "Karakter" });
    expect(within(grup).getAllByRole("radio")).toHaveLength(KARAKTERLER.length + 1);

    secenek("Meraklı damla").focus();
    await userEvent.keyboard("{ArrowRight}");

    await waitFor(() => expect(cekirdek.tanimlar[0]?.character).toBe("bulut"));
    expect(document.activeElement).toBe(secenek("Uykucu bulut"));
  });

  it.each([
    ["an agent kept before there were any", undefined],
    ["one only a newer Phoenix knows", "ejderha"],
    ["one named like something every object has", "constructor"],
  ])("leave the letter of the name to %s", async (_, character) => {
    const cekirdek = new SahteCekirdek(ajan("Belgeci", character));
    await ac(cekirdek);

    expect(listede("Belgeci")).toBeNull();
    expect(document.querySelector(".ekp-kart .av")?.textContent).toBe("B");
    expect(secenek("Karakter yok").checked).toBe(true);
  });

  it("stay as they are when something else of the agent changes", async () => {
    const cekirdek = new SahteCekirdek(ajan("Belgeci", "ejderha"));
    await ac(cekirdek);

    await userEvent.click(screen.getByRole("switch", { name: "Web" }));

    await waitFor(() => expect(cekirdek.tanimlar[0]?.permissions.use_web).toBe(false));
    expect(cekirdek.tanimlar[0]?.character).toBe("ejderha");
  });

  it.each(DILLER)("have a name of their own in %s", (dil) => {
    const { karakterler, karakterYok } = ceviriler[dil];
    const adlar = [karakterYok, ...KARAKTERLER.map((karakter) => karakterler[karakter])];

    expect(adlar.every((ad) => ad.trim() !== "")).toBe(true);
    expect(new Set(adlar).size).toBe(KARAKTERLER.length + 1);
  });

  it("say nothing to a screen reader, which reads the name beside them", () => {
    const { container } = render(
      <TanimAvatari tanim={ajan("Belgeci", "alev")} boyut={20} halka="transparent" />,
    );

    expect(container.querySelector("svg")?.getAttribute("aria-hidden")).toBe("true");
  });
});

const onaltilik = (renk: string) =>
  [1, 3, 5].map((yer) => Number.parseInt(renk.slice(yer, yer + 2), 16));

function parlaklik(renk: readonly number[]): number {
  const [r = 0, g = 0, b = 0] = renk.map((ham) => {
    const v = ham / 255;
    return v <= 0.03928 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4;
  });
  return 0.2126 * r + 0.7152 * g + 0.0722 * b;
}

function kontrast(a: readonly number[], b: readonly number[]): number {
  const [koyu = 0, acik = 0] = [parlaklik(a), parlaklik(b)].sort((x, y) => x - y);
  return (acik + 0.05) / (koyu + 0.05);
}

/** The colours `secici` sets, over all of its blocks. */
function belirtecler(secici: string): Record<string, string> {
  return Object.fromEntries(
    tokens
      .split(`\n${secici} {`)
      .slice(1)
      .flatMap((kalan) => [
        ...kalan.slice(0, kalan.indexOf("\n}")).matchAll(/--([\w-]+):\s*(#[0-9a-f]{6});/g),
      ])
      .map(([, ad, renk]) => [ad, renk]),
  );
}

describe("the drawing of a character", () => {
  /** WCAG 2.2, 1.4.11: what has to be seen to know a picture. */
  const EN_AZ = 3;
  const renkler = belirtecler(":root");
  const renk = (ad: string) => onaltilik(renkler[ad] ?? "");
  const konturPayi = Number(
    /--krk-koyu: color-mix\(in srgb, var\(--krk\) (\d+)%/.exec(karakterCss)?.[1],
  );

  it.each(KARAKTERLER)(
    "of %s has an outline or a body that stands out in every theme",
    (karakter) => {
      const govde = renk(`karakter-${karakter}`);
      const murekkep = renk("karakter-murekkep");
      const kontur = govde.map(
        (bilesen, sira) =>
          (bilesen * konturPayi + (murekkep[sira] ?? 0) * (100 - konturPayi)) / 100,
      );
      for (const tema of ["phoenix", "koyu", "acik"]) {
        const zeminler = belirtecler(`[data-tema="${tema}"]`);
        for (const ad of ["bg", "surface", "raised"]) {
          const zemin = onaltilik(zeminler[ad] ?? "");
          expect(
            Math.max(kontrast(govde, zemin), kontrast(kontur, zemin)),
            `${tema} / ${ad}`,
          ).toBeGreaterThanOrEqual(EN_AZ);
        }
      }
    },
  );

  it("differs from every other in more than its colour", () => {
    const cizimler = KARAKTERLER.map((karakter) =>
      renderToStaticMarkup(<KarakterCizimi karakter={karakter} boyut={20} />).replace(
        /^<svg[^>]*>/,
        "",
      ),
    );

    expect(new Set(cizimler).size).toBe(KARAKTERLER.length);
    expect(cizimler.join("")).not.toContain("NaN");
  });
});
