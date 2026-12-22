import { describe, expect, it } from "vitest";
import { klasorAdi, klasorAnahtari, projeAnahtari, projeKlasoru } from "./projeKlasoru";

// String.raw keeps Windows paths readable.
const w = String.raw;

describe("projeKlasoru", () => {
  it.each([
    [w`C:\kod\odyssey\.wt\geri-tusu`, w`C:\kod\odyssey`],
    ["C:/kod/odyssey/.wt/geri-tusu/", "C:/kod/odyssey"],
    ["/home/a/Ödev Klasörü/.wt/geri-tusu", "/home/a/Ödev Klasörü"],
  ])("takes a worktree back to the project it belongs to: %s", (worktree, proje) => {
    expect(projeKlasoru(worktree)).toBe(proje);
  });

  it.each([
    w`C:\kod\odyssey`,
    "/home/a/wt/odyssey",
    // The folder of the worktrees is none itself, nor is a folder below one.
    "/home/a/odyssey/.wt",
    "/home/a/odyssey/.wt/geri-tusu/app",
    "/home/a/odyssey/x.wt/geri-tusu",
  ])("leaves any other folder as it is: %s", (klasor) => {
    expect(projeKlasoru(klasor)).toBe(klasor);
  });
});

describe("projeAnahtari", () => {
  it("is the same for the project and its worktrees, however the path is written", () => {
    const proje = projeAnahtari("C:/kod/Odyssey");
    expect(projeAnahtari(w`c:\kod\odyssey\.wt\geri-tusu`)).toBe(proje);
    expect(projeAnahtari(w`C:\kod\Odyssey\.wt\belge`)).toBe(proje);
    expect(projeAnahtari(w`C:\kod\Odyssey-2\.wt\belge`)).not.toBe(proje);
  });

  it("minds letter case where the system does", () => {
    expect(projeAnahtari("/is/Web/.wt/a")).not.toBe(projeAnahtari("/is/web"));
  });

  it("keeps the folders themselves apart", () => {
    expect(klasorAnahtari("C:/kod/odyssey/.wt/a")).not.toBe(klasorAnahtari("C:/kod/odyssey"));
  });
});

describe("klasorAdi", () => {
  it("is the last part, or a drive's root by itself", () => {
    expect(klasorAdi(w`C:\kod\odyssey${"\\"}`)).toBe("odyssey");
    expect(klasorAdi(w`C:${"\\"}`)).toBe("C:");
    expect(klasorAdi("/")).toBe("/");
  });
});
