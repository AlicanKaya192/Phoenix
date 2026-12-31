import { render, screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { describe, expect, it, vi } from "vitest";
import type { AgentHistoryEntry } from "../protokol/uretilen/AgentHistoryEntry";
import type { ExportedChatEntry } from "../protokol/uretilen/ExportedChatEntry";
import { type DisaAktarim, SohbetAktarma } from "./SohbetAktarma";

const SIMDI = new Date(2026, 11, 31, 12);

function girdi(
  agent: AgentHistoryEntry["agent"],
  kimlik: string,
  cwd: string,
  taken_over = false,
): AgentHistoryEntry {
  return {
    agent,
    agent_session_id: kimlik,
    title: `Sohbet ${kimlik}`,
    cwd,
    last_active_ms: SIMDI.getTime(),
    in_list: false,
    taken_over,
  };
}

const GIRDILER = [
  girdi("claude", "c1", "C:/kod/oyun"),
  girdi("claude", "c2", "C:/kod/site"),
  girdi("claude", "c3", "C:\\kod\\oyun"),
  girdi("claude", "c4", "C:/kod/oyun", true),
  girdi("codex", "x1", "C:/kod/oyun"),
  girdi("gemini", "g1", ""),
];

function disaAktarilan(id: string, source: ExportedChatEntry["source"]): ExportedChatEntry {
  return {
    source,
    agent: source === "chat_gpt" ? "codex" : "claude",
    id,
    title: `Uzak ${id}`,
    last_active_ms: SIMDI.getTime(),
    messages: 4,
    taken_over: false,
  };
}

function ac(
  aktarim: DisaAktarim = {
    problem: null,
    chats: [disaAktarilan("u1", "chat_gpt"), disaAktarilan("u2", "claude_app")],
  },
) {
  const isler = {
    onAktar: vi.fn(async () => 0),
    onDosyadanAktar: vi.fn(async () => 0),
    klasorSec: vi.fn(async (): Promise<string | null> => "C:/indirilen"),
    onDosyaOku: vi.fn(async () => aktarim),
    onKapat: vi.fn(),
  };
  render(<SohbetAktarma girdiler={GIRDILER} simdi={SIMDI} {...isler} />);
  return isler;
}

const kutu = (name: string) => screen.getByRole<HTMLInputElement>("checkbox", { name });
const bas = (name: string) => userEvent.click(screen.getByRole("button", { name }));
const kaynak = (ad: string) =>
  userEvent.click(
    within(screen.getByRole("group", { name: "Nereden" })).getByRole("button", { name: ad }),
  );

describe("SohbetAktarma: chats on this computer", () => {
  it("lists those of one program at a time, by project", async () => {
    ac();

    expect(screen.getAllByRole("checkbox").map((biri) => biri.getAttribute("aria-label"))).toEqual([
      "oyun: bütün sohbetler",
      "Sohbet c1",
      "Sohbet c3",
      "Sohbet c4",
      "site: bütün sohbetler",
      "Sohbet c2",
    ]);

    await kaynak("Antigravity");

    expect(screen.getAllByRole("checkbox").map((biri) => biri.getAttribute("aria-label"))).toEqual([
      "Projesiz: bütün sohbetler",
      "Sohbet g1",
    ]);
  });

  it("takes over a whole project, without what is in Phoenix already", async () => {
    const { onAktar, onKapat } = ac();
    expect(kutu("Sohbet c4").disabled).toBe(true);
    expect(screen.getByText("Phoenix'te")).toBeTruthy();

    await userEvent.click(kutu("oyun: bütün sohbetler"));
    expect(kutu("Sohbet c1").checked && kutu("Sohbet c3").checked).toBe(true);
    await bas("Aktar");

    expect(onAktar.mock.calls).toEqual([["claude", ["c1", "c3"]]]);
    expect(onKapat).toHaveBeenCalled();
  });

  it("lets go of the whole project with a second click", async () => {
    ac();

    await userEvent.click(kutu("oyun: bütün sohbetler"));
    await userEvent.click(kutu("oyun: bütün sohbetler"));

    expect(screen.getByText("0 seçili")).toBeTruthy();
    expect(screen.getByRole<HTMLButtonElement>("button", { name: "Aktar" }).disabled).toBe(true);
  });

  it("keeps what was chosen in one program while another is looked at", async () => {
    const { onAktar } = ac();

    await userEvent.click(kutu("Sohbet c2"));
    await kaynak("Codex");
    await userEvent.click(kutu("Sohbet x1"));
    expect(screen.getByText("2 seçili")).toBeTruthy();
    await bas("Aktar");

    expect(onAktar.mock.calls).toEqual([
      ["claude", ["c2"]],
      ["codex", ["x1"]],
    ]);
  });

  it("finds a chat by its title and by its project", async () => {
    ac();

    await userEvent.type(screen.getByRole("searchbox"), "Site");
    expect(screen.queryByRole("checkbox", { name: "Sohbet c1" })).toBeNull();
    expect(kutu("Sohbet c2")).toBeTruthy();

    await userEvent.clear(screen.getByRole("searchbox"));
    await userEvent.type(screen.getByRole("searchbox"), "c3");
    expect(screen.queryByRole("checkbox", { name: "Sohbet c2" })).toBeNull();
    expect(kutu("Sohbet c3")).toBeTruthy();
  });

  it("stays open and says how many could not be read", async () => {
    const { onAktar, onKapat } = ac();
    onAktar.mockResolvedValue(1);

    await userEvent.click(kutu("Sohbet c2"));
    await bas("Aktar");

    expect(screen.getByRole("alert").textContent).toBe("1 sohbet okunamadı; ötekiler aktarıldı.");
    expect(onKapat).not.toHaveBeenCalled();
  });

  it("says so when it did not work", async () => {
    vi.spyOn(console, "error").mockImplementation(() => {});
    const { onAktar, onKapat } = ac();
    onAktar.mockRejectedValue(new Error("gone"));

    await userEvent.click(kutu("Sohbet c2"));
    await bas("Aktar");

    expect(screen.getByRole("alert").textContent).toBe("Aktarılamadı. Yeniden dene.");
    expect(kutu("Sohbet c2").checked).toBe(true);
    expect(onKapat).not.toHaveBeenCalled();
  });
});

describe("SohbetAktarma: the export of an account", () => {
  it("takes over the chosen chats out of the folder the user picked", async () => {
    const { onDosyaOku, onDosyadanAktar, onAktar } = ac();
    await kaynak("ChatGPT ve claude.ai");

    await bas("Klasör seç");
    expect(onDosyaOku).toHaveBeenCalledWith("C:/indirilen");
    expect(await screen.findByText("ChatGPT · 4 mesaj")).toBeTruthy();
    expect(screen.getByText("claude.ai · 4 mesaj")).toBeTruthy();
    await userEvent.click(kutu("Hepsi"));
    await bas("Aktar");

    expect(onDosyadanAktar.mock.calls).toEqual([["C:/indirilen", ["u1", "u2"]]]);
    expect(onAktar).not.toHaveBeenCalled();
  });

  it("asks nothing of the core when no folder is picked", async () => {
    const { klasorSec, onDosyaOku } = ac();
    klasorSec.mockResolvedValue(null);
    await kaynak("ChatGPT ve claude.ai");

    await bas("Klasör seç");

    expect(onDosyaOku).not.toHaveBeenCalled();
  });

  it.each([
    [
      "no_chats",
      "Bu klasörde sohbet bulunamadı. İçinde conversations.json dosyası olmalı.",
    ] as const,
    ["too_large", "Bu dosya okunamayacak kadar büyük."] as const,
    ["unreadable", "Klasör okunamadı."] as const,
  ])("says what is wrong with the folder: %s", async (problem, cumle) => {
    ac({ chats: [], problem });
    await kaynak("ChatGPT ve claude.ai");

    await bas("Klasör seç");

    expect((await screen.findByRole("alert")).textContent).toBe(cumle);
  });
});
