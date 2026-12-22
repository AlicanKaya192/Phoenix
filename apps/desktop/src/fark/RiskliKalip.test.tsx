import { render, screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { describe, expect, it, vi } from "vitest";
import type { FileDifference } from "../protokol/uretilen/FileDifference";
import { FarkGorunumu } from "./FarkGorunumu";
import { ORNEK_FARK, ORNEK_RISKLI_DOSYALAR, ORNEK_RISKLI_FARK } from "./ornekFark";

const goster = (
  fark: FileDifference | null,
  ek: Partial<Parameters<typeof FarkGorunumu>[0]> = {},
) =>
  render(
    <FarkGorunumu
      dosyalar={ORNEK_RISKLI_DOSYALAR}
      secili={ORNEK_RISKLI_DOSYALAR[0].path}
      onSec={vi.fn()}
      fark={fark}
      ajan="codex"
      yorumlar={[]}
      saat={String}
      {...ek}
    />,
  );
const satir41 = () => screen.getByRole("button", { name: "Riskli kalıp · satır 41: pickle.loads" });

describe("the risky pattern badge", () => {
  it("marks the lines, counts them on the file and lists them below", () => {
    goster(ORNEK_RISKLI_FARK);

    expect(satir41().closest(".dl")?.className).toContain("fark-riskli");
    expect(screen.getAllByText("2 riskli kalıp")).toHaveLength(2);
    expect(
      within(screen.getByRole("tab", { selected: true })).getByTitle("2 riskli kalıp").textContent,
    ).toBe("2");
    // The others were not read, so nothing is said of them.
    expect(screen.getAllByTitle("2 riskli kalıp")).toHaveLength(1);
    const cubuk = screen.getByRole("group", { name: "2 riskli kalıp" });
    expect(
      within(cubuk)
        .getAllByRole("button")
        .map((dugme) => dugme.textContent),
    ).toEqual([
      "satır 41pickle.loadsGüvenilmeyen veriden nesne yükleme",
      "satır 58shell=TrueKabuk komutu çalıştırma",
    ]);
  });

  it("says why below the line, and takes it away again", async () => {
    goster(ORNEK_RISKLI_FARK);
    expect(satir41().getAttribute("aria-expanded")).toBe("false");

    await userEvent.click(satir41());
    expect(satir41().getAttribute("aria-expanded")).toBe("true");
    expect(
      screen.getByText("Veri dışarıdan değiştirilirse yüklenirken kod çalıştırabilir."),
    ).toBeTruthy();
    expect(screen.getByText(/kod değiştirilmedi, hiçbir şey engellenmedi/)).toBeTruthy();

    await userEvent.click(satir41());
    expect(screen.queryByText(/hiçbir şey engellenmedi/)).toBeNull();
  });

  it("goes to the line from the list below", async () => {
    const kaydir = vi.fn();
    Element.prototype.scrollIntoView = kaydir;
    goster(ORNEK_RISKLI_FARK);

    await userEvent.click(screen.getByRole("button", { name: /^satır 58/ }));
    expect(kaydir).toHaveBeenCalledOnce();
    expect(kaydir.mock.contexts[0].textContent).toContain("shell=True");
    expect(screen.getByText("Riskli kalıp · satır 58")).toBeTruthy();
  });

  it("closes an open reason when another file is chosen", async () => {
    goster(ORNEK_RISKLI_FARK);
    await userEvent.click(satir41());
    await userEvent.click(screen.getByRole("tab", { selected: false }));
    expect(satir41().getAttribute("aria-expanded")).toBe("false");
  });

  it("leaves a file without any as it was, and says nothing of one being read", () => {
    const { rerender, container } = goster({ ...ORNEK_FARK, file: ORNEK_RISKLI_DOSYALAR[0] });
    expect(screen.queryByText(/riskli kalıp/i)).toBeNull();
    expect(container.querySelector(".fark-riskler")).toBeNull();

    rerender(
      <FarkGorunumu
        dosyalar={ORNEK_RISKLI_DOSYALAR}
        secili={ORNEK_RISKLI_DOSYALAR[0].path}
        onSec={vi.fn()}
        fark={null}
        ajan="codex"
        yorumlar={[]}
        saat={String}
      />,
    );
    expect(screen.queryByText(/riskli kalıp/i)).toBeNull();
  });

  it("lists only the first ones of many", () => {
    const [ilk] = ORNEK_RISKLI_FARK.hunks;
    const lines = Array.from({ length: 40 }, (_, sira) => ({
      old_line: null,
      new_line: sira + 1,
      kind: "added" as const,
      text: "eval(x)",
    }));
    goster({ ...ORNEK_RISKLI_FARK, hunks: [{ ...ilk, lines }] });

    const cubuk = screen.getByRole("group", { name: "40 riskli kalıp" });
    expect(within(cubuk).getAllByRole("button")).toHaveLength(3);
    expect(within(cubuk).getByText("+37")).toBeTruthy();
  });

  it("keeps the comment box of the same line", async () => {
    goster(ORNEK_RISKLI_FARK, { onYorum: vi.fn(), onGonder: vi.fn() });
    await userEvent.click(satir41());
    await userEvent.click(screen.getByRole("button", { name: "41. satıra yorum yaz" }));
    expect(screen.getByRole("textbox")).toBeTruthy();
    expect(screen.getByText("Riskli kalıp · satır 41")).toBeTruthy();
  });
});
