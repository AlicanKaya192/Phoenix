import { cleanup, render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { useState } from "react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import type { AgentModel } from "../protokol/uretilen/AgentModel";
import type { Request } from "../protokol/uretilen/Request";
import type { ResponseBody } from "../protokol/uretilen/ResponseBody";
import { type AjaninModeli, AjanModelSecimi } from "./AjanModelSecimi";

const model = (id: string, name: string, ek: Partial<AgentModel> = {}): AgentModel => ({
  id,
  name,
  description: "",
  is_default: false,
  efforts: ["low", "medium", "high", "max"],
  ...ek,
});
const CLAUDE = [
  model("default", "Default (recommended)", { description: "Opus 5.6 · Her iş", is_default: true }),
  model("sonnet", "Sonnet 5.6", { efforts: ["low", "medium", "high"] }),
  model("haiku", "Haiku 5.5", { efforts: undefined }),
  model("claude-fable-5-2", "Fable 5.2"),
  model("mythos", "Mythos 5"),
];

let ajanlar: Record<string, string>;
let liste: Promise<AgentModel[]>;
let yereller: { id: string; enabled: boolean }[];
const istek = vi.fn(async (gelen: Request): Promise<ResponseBody> => {
  if (gelen.method === "agent_status") {
    const agents = Object.entries(ajanlar).map(([agent, status]) => ({ agent, state: { status } }));
    return { type: "agent_status", agents } as unknown as ResponseBody;
  }
  if (gelen.method === "find_local_models") {
    return { type: "local_models", local: { models: yereller } } as unknown as ResponseBody;
  }
  return { type: "models", models: await liste };
});
const onSec = vi.fn<(secilen: AjaninModeli) => void>();

function Deneme({ ilk }: { ilk: AjaninModeli }) {
  const [secili, setSecili] = useState(ilk);
  return (
    <AjanModelSecimi
      cekirdek={{ istek }}
      etiket="Yapay zekâ"
      secili={secili}
      birak="Seçimi kaldır"
      onSec={(yeni) => {
        onSec(yeni);
        setSecili(yeni);
      }}
    />
  );
}
const ac = async (ilk: AjaninModeli = {}) => {
  render(<Deneme ilk={ilk} />);
  await vi.waitFor(() => expect(istek).toHaveBeenCalledWith({ method: "agent_status" }));
};
const adlar = (grup: string) =>
  [...(screen.queryByRole("group", { name: grup })?.querySelectorAll("button") ?? [])].map(
    ({ textContent }) => textContent,
  );
const bas = async (name: string) => userEvent.click(await screen.findByRole("button", { name }));

beforeEach(() => {
  localStorage.clear();
  vi.clearAllMocks();
  ajanlar = { claude: "ready", codex: "ready", gemini: "ready" };
  liste = Promise.resolve(CLAUDE);
  yereller = [];
});
afterEach(cleanup);

describe("what an agent of the user's runs on", () => {
  it("shows every model the account has as soon as the program is picked, and takes one", async () => {
    await ac();
    expect(adlar("Model")).toEqual([]);
    await bas("Claude");
    await screen.findByRole("button", { name: "Mythos 5" });
    expect(adlar("Model")).toEqual([
      "Varsayılan · Opus 5.6",
      "Sonnet 5.6",
      "Haiku 5.5",
      "Fable 5.2",
      "Mythos 5",
    ]);
    // Whoever only picks the program does not lose that choice.
    expect(onSec).toHaveBeenCalledExactlyOnceWith({
      runs_on: { agent: "claude", model: "default" },
      effort: undefined,
    });
    await bas("Fable 5.2");
    expect(onSec.mock.lastCall?.[0].runs_on).toEqual({
      agent: "claude",
      model: "claude-fable-5-2",
    });
  });

  it("offers the efforts of the model, and keeps one only where the next model has it", async () => {
    await ac({ runs_on: { agent: "claude", model: "sonnet" } });
    await screen.findByRole("button", { name: "Yüksek" });
    expect(adlar("Çaba")).toEqual(["Varsayılan", "Düşük", "Orta", "Yüksek"]);
    await bas("Yüksek");
    expect(onSec.mock.lastCall?.[0].effort).toBe("high");
    await bas("Mythos 5");
    expect(onSec.mock.lastCall?.[0]).toEqual({
      runs_on: { agent: "claude", model: "mythos" },
      effort: "high",
    });
    await bas("Haiku 5.5");
    expect(onSec.mock.lastCall?.[0].effort).toBeUndefined();
    expect(adlar("Çaba")).toEqual([]);
    await bas("Seçimi kaldır");
    expect(onSec.mock.lastCall?.[0]).toEqual({});
    expect(adlar("Model")).toEqual([]);
  });

  it("offers only what the user can work with, and what is chosen already", async () => {
    ajanlar = { claude: "ready", codex: "cli_missing", gemini: "login_required" };
    await ac({ runs_on: { agent: "gemini", model: "gemini-4" } });
    await vi.waitFor(() => expect(adlar("Yapay zekâ")).toEqual(["Claude", "Gemini"]));
    cleanup();
    yereller = [
      { id: "ollama/qwen3:4b", enabled: true },
      { id: "ollama/gemma", enabled: false },
    ];
    await ac();
    await vi.waitFor(() => expect(adlar("Yapay zekâ")).toEqual(["Claude", "Yerel"]));
    await bas("Yerel");
    expect(adlar("Model")).toEqual(["qwen3:4b"]);
  });

  it("shows the models although the choice is not kept anywhere yet", async () => {
    render(
      <AjanModelSecimi
        cekirdek={{ istek }}
        etiket="Yapay zekâ"
        secili={{}}
        birak="Seçimi kaldır"
        onSec={onSec}
      />,
    );
    await bas("Claude");
    expect(await screen.findByRole("button", { name: "Fable 5.2" })).toBeTruthy();
    expect(onSec).toHaveBeenCalledOnce();
  });

  it("says that the list is on its way, and takes the first of it when it comes", async () => {
    let gelsin = (_: AgentModel[]) => {};
    liste = new Promise((coz) => {
      gelsin = coz;
    });
    await ac();
    await bas("Claude");
    expect(await screen.findByText("Modeller yükleniyor…")).toBeTruthy();
    expect(onSec).not.toHaveBeenCalled();
    gelsin(CLAUDE);
    await screen.findByRole("button", { name: "Sonnet 5.6" });
    expect(onSec).toHaveBeenCalledOnce();
  });
});
