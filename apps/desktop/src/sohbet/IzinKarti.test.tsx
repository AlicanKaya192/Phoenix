import { fireEvent, render, screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { describe, expect, it, vi } from "vitest";
import type { Izin } from "../durum/sohbet";
import { IzinKarti } from "./IzinKarti";

function izin(ek: Partial<Izin> = {}): Izin {
  return {
    tur: "izin",
    istekKimligi: "p-1",
    parmakIzi: "f1",
    arac: "Bash",
    girdi: { command: "pytest tests/test_geri_tusu.py -q" },
    risk: "normal",
    oturumKapsami: "pytest",
    karar: null,
    kaynak: null,
    telefonaGitti: false,
    ...ek,
  };
}

function secenekler(): string[] {
  return within(screen.getByRole("group"))
    .getAllByRole("button")
    .map((dugme) => dugme.textContent ?? "");
}

describe("IzinKarti", () => {
  it("offers the design's three numbered choices in its order", () => {
    render(<IzinKarti izin={izin()} ajan="claude" etkin onYanit={vi.fn()} />);

    expect(screen.getByText("Claude bir komut çalıştırmak istiyor")).toBeTruthy();
    expect(screen.getByText("pytest tests/test_geri_tusu.py -q")).toBeTruthy();
    expect(secenekler()).toEqual([
      "1Evet, bir kez",
      "2Evet, bu oturumda pytest için sorma",
      "3Hayır, Claude'a ne yapacağını söyle",
    ]);
  });

  it("offers no session permission for a Codex command, which the core would not remember", async () => {
    const onYanit = vi.fn(async () => {});
    const komut = izin({ arac: "commandExecution", oturumKapsami: null });
    render(<IzinKarti izin={komut} ajan="codex" etkin onYanit={onYanit} />);

    expect(secenekler()).toEqual(["1Evet, bir kez", "2Hayır, Codex'e ne yapacağını söyle"]);
    expect(
      screen.getByText("Codex'te izin yalnızca bu komut içindir; oturum izni yok."),
    ).toBeTruthy();

    await userEvent.keyboard("2");
    expect(onYanit).toHaveBeenCalledWith("deny");
  });

  it("still offers it for a Codex file change", () => {
    const degisiklik = izin({
      arac: "fileChange",
      girdi: { changes: [{ path: "a.py" }] },
      oturumKapsami: "fileChange",
    });
    render(<IzinKarti izin={degisiklik} ajan="codex" etkin onYanit={vi.fn()} />);

    expect(secenekler()).toHaveLength(3);
  });

  it("offers 24 hours in the project where the core names a pattern, and shows that pattern", async () => {
    const onYanit = vi.fn(async () => {});
    render(
      <IzinKarti izin={izin({ projeKapsami: "pytest *" })} ajan="claude" etkin onYanit={onYanit} />,
    );

    expect(secenekler()).toEqual([
      "1Evet, bir kez",
      "2Evet, bu oturumda pytest için sorma",
      "3Evet, bu projede 24 saat pytest * için sorma",
      "4Hayır, Claude'a ne yapacağını söyle",
    ]);
    await userEvent.keyboard("3");
    expect(onYanit).toHaveBeenCalledWith("allow_in_project");
  });

  it("shows a yes for the project as the answer that was given", () => {
    render(
      <IzinKarti
        izin={izin({ projeKapsami: "pytest *", karar: "allow_in_project", kaynak: "desktop" })}
        ajan="claude"
        etkin
        onYanit={vi.fn()}
      />,
    );

    const dugmeler = within(screen.getByRole("group")).getAllByRole("button");
    expect(dugmeler.map((dugme) => dugme.className)).toEqual(["opt sel"]);
    expect(dugmeler[0]?.textContent).toBe("3Evet, bu projede 24 saat pytest * için sorma");
  });

  it("answers with the decision of the clicked choice", async () => {
    const onYanit = vi.fn(async () => {});
    render(<IzinKarti izin={izin()} ajan="claude" etkin onYanit={onYanit} />);

    await userEvent.click(screen.getByText("Evet, bu oturumda pytest için sorma"));

    expect(onYanit).toHaveBeenCalledWith("allow_for_session");
  });

  it.each([
    ["1", "allow_once"],
    ["2", "allow_for_session"],
    ["3", "deny"],
  ])("answers key %s with %s", async (tus, karar) => {
    const onYanit = vi.fn(async () => {});
    render(<IzinKarti izin={izin()} ajan="claude" etkin onYanit={onYanit} />);

    await userEvent.keyboard(tus);

    expect(onYanit).toHaveBeenCalledWith(karar);
  });

  it("leaves digits typed into a text field alone", async () => {
    const onYanit = vi.fn(async () => {});
    render(
      <>
        <textarea aria-label="mesaj" />
        <IzinKarti izin={izin()} ajan="claude" etkin onYanit={onYanit} />
      </>,
    );

    await userEvent.type(screen.getByLabelText("mesaj"), "1");

    expect(onYanit).not.toHaveBeenCalled();
  });

  it.each(["dialog", "menu"])("ignores keys while a %s is open over it", async (rol) => {
    const onYanit = vi.fn(async () => {});
    const ekran = (acik: boolean) => (
      <>
        <IzinKarti izin={izin()} ajan="claude" etkin onYanit={onYanit} />
        {acik && <div role={rol} />}
      </>
    );
    const { rerender } = render(ekran(true));

    await userEvent.keyboard("1");
    expect(onYanit).not.toHaveBeenCalled();

    rerender(ekran(false));
    await userEvent.keyboard("1");
    expect(onYanit).toHaveBeenCalledOnce();
  });

  it("does not take a key held down since the card before it", () => {
    const onYanit = vi.fn(async () => {});
    render(<IzinKarti izin={izin()} ajan="claude" etkin onYanit={onYanit} />);

    fireEvent.keyDown(document.body, { key: "1", repeat: true });

    expect(onYanit).not.toHaveBeenCalled();
  });

  it("ignores keys when another card is the one waiting", async () => {
    const onYanit = vi.fn(async () => {});
    render(<IzinKarti izin={izin()} ajan="claude" etkin={false} onYanit={onYanit} />);

    await userEvent.keyboard("1");

    expect(onYanit).not.toHaveBeenCalled();
  });

  it("marks a destructive call and does not offer to stop asking", async () => {
    const onYanit = vi.fn(async () => {});
    render(
      <IzinKarti
        izin={izin({
          risk: "destructive",
          oturumKapsami: null,
          girdi: { command: "git reset --hard" },
        })}
        ajan="claude"
        etkin
        onYanit={onYanit}
      />,
    );

    expect(screen.getByText("Yıkıcı komut")).toBeTruthy();
    expect(secenekler()).toEqual(["1Evet, bir kez", "2Hayır, Claude'a ne yapacağını söyle"]);
    await userEvent.keyboard("2");
    expect(onYanit).toHaveBeenCalledWith("deny");
  });

  it("does not call reading a file that is asked every time a destructive command", () => {
    render(
      <IzinKarti
        izin={izin({
          arac: "Read",
          girdi: { file_path: "app.phoenix.desktop/not.txt" },
          risk: "destructive",
          oturumKapsami: null,
        })}
        ajan="claude"
        etkin
        onYanit={vi.fn(async () => {})}
      />,
    );

    expect(screen.queryByText(/Yıkıcı komut/)).toBeNull();
    expect(screen.getByText("Bu her seferinde sorulur")).toBeTruthy();
  });

  it("names the tool for a call that is not a command", () => {
    render(
      <IzinKarti
        izin={izin({
          arac: "Write",
          girdi: { file_path: "izin-testi.txt", content: "merhaba" },
          oturumKapsami: "Write",
        })}
        ajan="claude"
        etkin
        onYanit={vi.fn()}
      />,
    );

    expect(screen.getByText("Claude Write aracını kullanmak istiyor")).toBeTruthy();
    expect(screen.getByText("izin-testi.txt")).toBeTruthy();
    expect(secenekler()[1]).toBe("2Evet, bu oturumda Write için sorma");
  });

  it("does not offer to stop asking when the core names nothing the answer would cover", async () => {
    const onYanit = vi.fn(async () => {});
    render(
      <IzinKarti
        izin={izin({
          arac: "Write",
          girdi: { file_path: ".git/hooks/pre-commit" },
          oturumKapsami: null,
        })}
        ajan="claude"
        etkin
        onYanit={onYanit}
      />,
    );

    expect(secenekler()).toEqual(["1Evet, bir kez", "2Hayır, Claude'a ne yapacağını söyle"]);
    await userEvent.keyboard("2");
    expect(onYanit).toHaveBeenCalledWith("deny");
  });

  it("names the folder a yes for the session would open", () => {
    render(
      <IzinKarti
        izin={izin({
          arac: "Read",
          girdi: { file_path: "C:/belgeler/a.txt" },
          oturumKapsami: "c:\\belgeler",
        })}
        ajan="claude"
        etkin
        onYanit={vi.fn()}
      />,
    );

    expect(secenekler()[1]).toBe("2Evet, bu oturumda c:\\belgeler için sorma");
  });

  it("shows a resolved request with its decision and takes no more answers", async () => {
    const onYanit = vi.fn(async () => {});
    render(
      <IzinKarti
        izin={izin({ karar: "deny", kaynak: "desktop" })}
        ajan="claude"
        etkin
        onYanit={onYanit}
      />,
    );

    const dugmeler = within(screen.getByRole("group")).getAllByRole("button");
    expect(dugmeler.every((dugme) => (dugme as HTMLButtonElement).disabled)).toBe(true);
    expect(dugmeler.map((dugme) => dugme.className)).toEqual(["opt sel"]);
    await userEvent.keyboard("1");
    expect(onYanit).not.toHaveBeenCalled();
  });
});

describe("IzinKarti on a destructive call", () => {
  it("no longer looks like a waiting one, and keeps only the answer that was given", () => {
    const { rerender } = render(
      <IzinKarti izin={izin({})} ajan="claude" etkin onYanit={vi.fn()} />,
    );
    expect(screen.getByRole("group").className).toBe("perm");
    expect(screen.getAllByRole("button")).toHaveLength(3);

    rerender(
      <IzinKarti
        izin={izin({ karar: "deny", kaynak: "desktop" })}
        ajan="claude"
        etkin
        onYanit={vi.fn()}
      />,
    );

    expect(screen.getByRole("group").className).toBe("perm cevaplandi");
    expect(screen.getAllByRole("button").map((dugme) => dugme.textContent)).toEqual([
      "3Hayır, Claude'a ne yapacağını söyle",
    ]);
  });

  it("highlights the refusal first, as the safer answer", () => {
    render(
      <IzinKarti
        izin={izin({
          risk: "destructive",
          oturumKapsami: null,
          girdi: { command: "git reset --hard" },
        })}
        ajan="claude"
        etkin
        onYanit={vi.fn()}
      />,
    );

    const dugmeler = within(screen.getByRole("group")).getAllByRole("button");
    expect(dugmeler.map((dugme) => dugme.className)).toEqual(["opt", "opt sel"]);
  });
});

describe("a note an agent asks to write", () => {
  const yazma = (text: string) =>
    izin({
      arac: "mcp__phoenix__vault_write",
      girdi: { path: "kararlar/plan.md", text },
      oturumKapsami: "mcp__phoenix__vault_write",
    });

  it("is shown whole, with its place, in the user's words", () => {
    const { container } = render(
      <IzinKarti
        izin={yazma("# Plan\n\n<b>son satır</b>")}
        ajan="claude"
        etkin
        onYanit={vi.fn()}
      />,
    );

    expect(screen.getByText("Claude vault'a not yazmak istiyor")).toBeTruthy();
    expect(screen.getByText("kararlar/plan.md")).toBeTruthy();
    expect(screen.getByRole("region", { name: "Yazılacak not" }).textContent).toBe(
      "# Plan\n\n<b>son satır</b>",
    );
    expect(secenekler()[1]).toBe("2Evet, bu oturumda vault'a not yazma için sorma");
    expect(container.textContent).not.toContain("mcp__");
  });
});
