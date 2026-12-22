import { describe, expect, it } from "vitest";
import { sozcuklereAyir, ucMetni, ucuOku } from "./komut";

describe("a command line", () => {
  it.each([
    ["npx -y sunucu", ["npx", "-y", "sunucu"]],
    ["  uv   run\tdb ", ["uv", "run", "db"]],
    ['db "--ad=iki kelime" son', ["db", "--ad=iki kelime", "son"]],
    [`db 'a "b"' ""`, ["db", 'a "b"', ""]],
    ['db --yol="C:\\Program Files\\x"', ["db", "--yol=C:\\Program Files\\x"]],
    ["", []],
  ])("%s is read as its words", (metin, sozcukler) => {
    expect(sozcuklereAyir(metin)).toEqual(sozcukler);
  });

  it("gives no words while a quote is open", () => {
    expect(sozcuklereAyir('db "a b')).toBeNull();
    expect(ucuOku("db 'a")).toBeNull();
  });

  it("leaves what a shell would act on as it is", () => {
    expect(ucuOku("db $EV ~/a|b >c")).toEqual({
      kind: "command",
      command: "db",
      args: ["$EV", "~/a|b", ">c"],
    });
  });
});

describe("a server's command or address", () => {
  it.each([
    ["db"],
    ["C:\\Program Files\\db.exe", "a b", ""],
    ["db", `"`, `'`, `a"b'c d`, `""`, "$X"],
  ])("is written so that it reads back the same: %s", (command, ...args) => {
    const uc = { kind: "command" as const, command, args };

    expect(ucuOku(ucMetni(uc))).toEqual(uc);
  });

  it("tells arguments apart that would look the same", () => {
    const metin = (args: string[]) => ucMetni({ kind: "command", command: "db", args });

    expect(metin(["a b"])).not.toBe(metin(["a", "b"]));
  });

  it("is an address when it starts with a scheme, whether the core takes it or not", () => {
    for (const url of ["https://ornek.test/mcp", "http://127.0.0.1:3000", "file:///etc/x"]) {
      expect(ucuOku(` ${url} `)).toEqual({ kind: "address", url });
    }
  });
});
