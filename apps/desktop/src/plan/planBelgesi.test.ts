import { expect, it } from "vitest";
import type { PlanLine } from "../protokol/uretilen/PlanLine";
import { tr } from "./metinler/tr";
import { planBelgesi } from "./planBelgesi";
import type { Plan } from "./planDurumu";

const satir = (text: string, paths: string[] = [], mark: PlanLine["mark"] = "new"): PlanLine => ({
  text,
  paths,
  mark,
});

const belge = (satirlar: PlanLine[], not: string | null = null) =>
  planBelgesi(
    {
      tur: "plan",
      istekKimligi: "p1",
      parmakIzi: "iz",
      satirlar,
      not,
      onceki: null,
      onay: null,
      kaynak: null,
    } satisfies Plan,
    tr,
  );

it("writes a plan as a document: a heading, why it changed and a table of its steps", () => {
  expect(
    belge([satir("Konumu sakla", ["app/konum.py", "app/ders/"]), satir("Dene")], "Alan yok."),
  ).toBe(`# Plan

Alan yok.

## Adımlar

| No | Adım | Dosyalar |
| --- | --- | --- |
| 1 | Konumu sakla | \`app/konum.py\`, \`app/ders/\` (klasörün tamamı) |
| 2 | Dene | dosya yazmaz |`);
});

it("says where each step of a changed plan stands, and lists what is no longer in it", () => {
  const yazi = belge([
    satir("Bir", ["a.py"], "finished"),
    satir("İki", ["b.py"], "added"),
    satir("Üç", ["c.py"], "kept"),
    satir("Dört", ["d.py"], "removed"),
  ]);

  expect(yazi).toContain("| No | Adım | Dosyalar | Durum |");
  expect(yazi).toContain("| 1 | Bir | `a.py` | bitti |");
  expect(yazi).toContain("| 2 | İki | `b.py` | eklendi |");
  expect(yazi).toContain("| 3 | Üç | `c.py` |  |");
  expect(yazi).toContain("## Çıkarılan adımlar\n\n- Dört (`d.py`)");
});

it("lets no word of the agent's build the table or change how it reads", () => {
  const yazi = belge([
    satir("src/*.ts | __init__.py ve Vec<T> `a|b`", ["x|y.py"]),
    satir("Bak: [belge](https://a.test/x_y_z) ve https://b.test/p_q_r"),
  ]);

  expect(yazi).toContain(
    "| 1 | src/\\*.ts \\| \\_\\_init\\_\\_.py ve Vec\\<T\\> `a\\|b` | `x\\|y.py` |",
  );
  expect(yazi).toContain("| 2 | Bak: [belge](https://a.test/x_y_z) ve https://b.test/p_q_r |");
});
