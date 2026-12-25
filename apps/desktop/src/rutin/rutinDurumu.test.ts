import { describe, expect, it } from "vitest";
import { tr } from "./metinler/tr";
import { ORNEK_LISTE } from "./ornekRutinler";
import {
  bekleyenSayisi,
  gunAdi,
  izinVerenVar,
  saatOku,
  saatYaz,
  sonCalistirma,
  tutarAlani,
  tutarOku,
  tutarYaz,
  zamanMetni,
} from "./rutinDurumu";

describe("a time of day in its field", () => {
  it("is read with a colon or a dot, and written with two digits each", () => {
    expect(saatOku("9:05")).toBe(545);
    expect(saatOku(" 23.59 ")).toBe(1439);
    expect(saatYaz(545)).toBe("09:05");
    expect(saatYaz(0)).toBe("00:00");
  });

  it.each(["", "24:00", "12:60", "9", "9:5", "on iki"])("does not take %j for one", (metin) => {
    expect(saatOku(metin)).toBeNull();
  });
});

describe("an amount in its field", () => {
  it("is read with a comma or a dot, whatever the language", () => {
    expect(tutarOku("1,50")).toBe(1_500_000);
    expect(tutarOku("$0.01")).toBe(10_000);
  });

  it.each(["", "-1", "1.000,50", "iki", "1e3"])("does not take %j for one", (metin) => {
    expect(tutarOku(metin)).toBeNull();
  });

  it("comes back as it was when nobody changed it, in every language", () => {
    for (const dil of ["tr", "en", "de", "fr", "ru", "ja", "pt-BR"]) {
      expect(tutarOku(tutarAlani(1_250_500_000, dil)), dil).toBe(1_250_500_000);
    }
  });

  it("is shown as money", () => {
    expect(tutarYaz(380_000, "en")).toBe("$0.38");
  });
});

describe("when a task runs, in words", () => {
  it("names the days in the order of the week", () => {
    expect(gunAdi("monday", "en")).toBe("Mon");
    expect(gunAdi("sunday", "en")).toBe("Sun");
    expect(zamanMetni({ kind: "weekly", days: ["friday", "monday"], at: 540 }, tr, "tr")).toBe(
      "Pzt, Cum 09:00",
    );
  });

  it("says hours where the minutes make whole ones", () => {
    expect(zamanMetni({ kind: "every", minutes: 360 }, tr, "tr")).toBe("6 saatte bir");
    expect(zamanMetni({ kind: "every", minutes: 90 }, tr, "tr")).toBe("90 dakikada bir");
  });

  it("leaves a crontab line as it is written", () => {
    expect(zamanMetni({ kind: "cron", expression: "0 18 * * 5" }, tr, "tr")).toBe("0 18 * * 5");
  });
});

describe("what waits for the user", () => {
  it("is a run that was missed and one that asks something", () => {
    expect(bekleyenSayisi(ORNEK_LISTE)).toBe(2);
    expect(bekleyenSayisi({ ...ORNEK_LISTE, routines: [], runs: [] })).toBe(0);
  });
});

describe("what a task may do by itself", () => {
  it("is nothing without a rule that allows", () => {
    expect(izinVerenVar([])).toBe(false);
    expect(izinVerenVar([{ kind: "command", pattern: "git push *", decision: "deny" }])).toBe(
      false,
    );
    expect(izinVerenVar([{ kind: "read_files" }])).toBe(true);
  });
});

it("takes the newest run of a task for its last one", () => {
  const [gece] = ORNEK_LISTE.routines;
  expect(gece && sonCalistirma(gece, ORNEK_LISTE.runs)?.outcome).toBe("finished");
});
