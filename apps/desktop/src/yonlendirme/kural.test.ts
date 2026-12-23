import { describe, expect, it } from "vitest";
import type { AgentReport } from "../protokol/uretilen/AgentReport";
import type { RoutingRule } from "../protokol/uretilen/RoutingRule";
import type { RoutingTarget } from "../protokol/uretilen/RoutingTarget";
import {
  type Bilinenler,
  hedefAdi,
  hedefSorunu,
  type KuralTaslagi,
  kosulOzeti,
  kuralEksigi,
  kuraliTasi,
  rakamlar,
  siraNo,
  taslagiOku,
  taslak,
} from "./kural";
import { ceviriler } from "./metinler";
import { tr as m } from "./metinler/tr";

const SONNET: RoutingTarget = { tier: "medium", agent: "claude", model: "claude-sonnet-5-5" };
const BOS: KuralTaslagi = taslak(null, SONNET);
const yazilan = (alanlar: Partial<KuralTaslagi>): KuralTaslagi => ({
  ...BOS,
  ad: "Test",
  ...alanlar,
});

const kural = (id: string): RoutingRule => ({
  id,
  name: id,
  when: taslagiOku(yazilan({ biri: id })),
  to: SONNET,
});

describe("the draft of a rule", () => {
  it("reads words between commas of any script, each once and none empty", () => {
    const kosul = taslagiOku(yazilan({ biri: " test, deneme ,, test、测试 , ... " }));

    expect(kosul.any_words).toEqual(["test", "deneme", "测试"]);
  });

  it("keeps an upper bound of none and drops a lower one, which asks for nothing", () => {
    const kosul = taslagiOku(yazilan({ enAzDosya: "0", enCokDosya: "0" }));

    expect([kosul.min_files, kosul.max_files]).toEqual([null, 0]);
  });

  it("comes back as it was written", () => {
    const ilk = yazilan({ biri: "test, plan", enAzHarf: "50", enCokDosya: "1", plan: true });
    const kayitli = { id: "k1", name: ilk.ad, when: taslagiOku(ilk), to: SONNET };

    expect(taslak(kayitli, SONNET)).toEqual(ilk);
  });

  it("says what is missing before the core refuses it", () => {
    expect(kuralEksigi({ ...BOS, biri: "test" })).toBe("ad");
    expect(kuralEksigi(yazilan({}))).toBe("kosul");
    expect(kuralEksigi(yazilan({ biri: "..." }))).toBe("kosul");
    expect(kuralEksigi(yazilan({ enAzHarf: "9", enCokHarf: "3" }))).toBe("sira");
    expect(kuralEksigi(yazilan({ enAzDosya: "2", enCokDosya: "1" }))).toBe("sira");
    const yerel = { ...SONNET, agent: "local", model: null } as const;
    expect(kuralEksigi(yazilan({ biri: "test", hedef: yerel }))).toBe("model");
    for (const yeten of [{ plan: true }, { enCokDosya: "0" }, { hepsi: "a" }]) {
      expect(kuralEksigi(yazilan(yeten))).toBeNull();
    }
  });

  it("keeps only digits, and few enough for the core's numbers", () => {
    expect(rakamlar("1a2 -3")).toBe("123");
    expect(rakamlar("99999999999")).toBe("9999999");
  });
});

describe("the order of the rules", () => {
  const kurallar = ["a", "b", "c"].map(kural);
  const sira = (liste: readonly RoutingRule[]) => liste.map(({ id }) => id).join("");

  it("changes by one place at a time and stops at the ends", () => {
    expect(sira(kuraliTasi(kurallar, "b", -1))).toBe("bac");
    expect(sira(kuraliTasi(kurallar, "b", 1))).toBe("acb");
    expect(kuraliTasi(kurallar, "a", -1)).toBe(kurallar);
    expect(kuraliTasi(kurallar, "c", 1)).toBe(kurallar);
    expect(kuraliTasi(kurallar, "yok", 1)).toBe(kurallar);
  });

  it("is written with two digits", () => {
    expect([siraNo(2), siraNo(12)]).toEqual(["02", "12"]);
  });
});

describe("what a rule is in words", () => {
  it("names everything it looks at", () => {
    const kosul = taslagiOku(
      yazilan({
        biri: "test, deneme",
        enCokHarf: "80",
        enAzDosya: "1",
        enCokDosya: "3",
        plan: true,
      }),
    );

    expect(kosulOzeti(m, kosul)).toBe(
      "şunlardan biri geçiyorsa: test, deneme; mesaj en çok 80 karakterse; " +
        "1 ile 3 arasında dosya varsa; önce plan açıksa",
    );
  });

  it("holds each word and number in every language", () => {
    const kosul = taslagiOku(yazilan({ hepsi: "ışık", enAzHarf: "77", enCokDosya: "5" }));
    for (const [dil, metin] of Object.entries(ceviriler)) {
      const ozet = kosulOzeti(metin, kosul);
      for (const parca of ["ışık", "77", "5"]) {
        expect(ozet, dil).toContain(parca);
      }
    }
  });

  it("names a model as people know it", () => {
    expect(hedefAdi(m, SONNET)).toBe("Claude Sonnet 5.5");
    expect(hedefAdi(m, { agent: "codex", model: "gpt-6-codex" })).toBe("Codex · gpt-6-codex");
    expect(hedefAdi(m, { agent: "claude", model: null })).toBe("Claude · modeli kendi seçer");
    expect(hedefAdi(m, { agent: "local", model: "ollama/qwen3-coder:30b" })).toContain(
      "· qwen3-coder:30b",
    );
  });
});

describe("what keeps a rule from being followed", () => {
  const rapor = (state: AgentReport["state"]): AgentReport => ({
    agent: "claude",
    state,
    version: null,
  });
  const bilinen = (yeni: Partial<Bilinenler>): Bilinenler => ({
    raporlar: null,
    yerel: null,
    listeler: new Map(),
    politika: null,
    ...yeni,
  });
  const model = { name: "x", description: "", is_default: false };

  it("is told from what the window knows, and nothing is made up of what it does not", () => {
    expect(hedefSorunu(SONNET, bilinen({}))).toBeNull();
    expect(hedefSorunu(SONNET, bilinen({ raporlar: [rapor({ status: "ready" })] }))).toBeNull();
    expect(
      hedefSorunu(SONNET, bilinen({ raporlar: [rapor({ status: "login_required" })] })),
    ).toEqual({ kind: "agent_not_ready", state: { status: "login_required" } });
    expect(hedefSorunu(SONNET, bilinen({ raporlar: [rapor({ status: "not_allowed" })] }))).toEqual({
      kind: "locked_by_policy",
    });
    const liste = (id: string) =>
      new Map([["claude" as const, { durum: "hazir" as const, modeller: [{ ...model, id }] }]]);
    expect(hedefSorunu(SONNET, bilinen({ listeler: liste("claude-sonnet-5-5") }))).toBeNull();
    expect(hedefSorunu(SONNET, bilinen({ listeler: liste("baska") }))).toEqual({
      kind: "model_gone",
    });
    expect(
      hedefSorunu({ ...SONNET, model: null }, bilinen({ listeler: liste("baska") })),
    ).toBeNull();
  });

  it("is a local model that is not switched on", () => {
    const yerel = { find: true, locked_by_policy: false, models: [] };
    const hedef: RoutingTarget = { tier: "light", agent: "local", model: "ollama/qwen" };

    expect(hedefSorunu(hedef, bilinen({ yerel }))).toEqual({ kind: "local_model_off" });
    expect(hedefSorunu(hedef, bilinen({}))).toBeNull();
  });
});
