import { render, screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, beforeEach, expect, it, vi } from "vitest";
import {
  durul,
  IKINCI,
  oturumuAc,
  SahteCekirdek,
  uygulamayiAc,
  yazmaKutusu,
} from "../komutlar/sahteUygulama";
import { IstekHatasi } from "../protokol/istemci";
import type { PlanLine } from "../protokol/uretilen/PlanLine";
import type { Request } from "../protokol/uretilen/Request";
import type { ResponseBody } from "../protokol/uretilen/ResponseBody";
import { PlanTasarimi } from "./PlanTasarimi";

// A plan opened beside the chat, over a scripted core.

beforeEach(() => localStorage.clear());
afterEach(() => vi.restoreAllMocks());

const satir = (text: string, yol: string, mark: PlanLine["mark"] = "new"): PlanLine => ({
  text,
  paths: [yol],
  mark,
});
const oneri = (kimlik: string, lines: PlanLine[]) => ({
  type: "plan_proposed",
  request_id: kimlik,
  fingerprint: `iz-${kimlik}`,
  note: null,
  lines,
});
const cevap = (kimlik: string, approved: boolean) => ({
  type: "plan_resolved",
  request_id: kimlik,
  approved,
  source: "desktop",
  digest: approved ? "[]" : null,
});
const ILK = [satir("Konumu sakla", "konum.py"), satir("Testleri yaz", "test.py")];

const EK = "[Phoenix] Change only the quoted part and keep the rest as it is.";
const panel = () => screen.queryByRole("complementary", { name: /^Plan/ });
const panelde = () => within(panel() as HTMLElement);
const kart = () => within(screen.getByRole("group", { name: "Plan · onay bekliyor" }));
const yorum = () => panelde().getByRole("textbox", { name: "Yorumun" });
const YOLLANANLAR = ["answer_plan", "send_message"];
const yollananlar = (cekirdek: SahteCekirdek) =>
  cekirdek.istekler.filter(({ method }) => YOLLANANLAR.includes(method));

/** A core that says something else where `yanit` has an answer of its own. */
function yanitlayan(yanit: (istek: Request) => ResponseBody | null): SahteCekirdek {
  const cekirdek = new SahteCekirdek();
  const { istek: asil } = cekirdek;
  cekirdek.istek = async (istek) => {
    const olagan = await asil(istek);
    return yanit(istek) ?? olagan;
  };
  return cekirdek;
}

async function planlaAc(cekirdek = new SahteCekirdek(), baslik?: string): Promise<SahteCekirdek> {
  await uygulamayiAc("tr", undefined, cekirdek);
  await oturumuAc(baslik);
  await durul();
  cekirdek.yayinla(
    baslik ? "s-2" : "s-1",
    { type: "user_message", text: "Planla" },
    { type: "plan_gate_changed", on: true },
    oneri("p1", ILK),
  );
  await userEvent.click(kart().getByRole("button", { name: "Aç" }));
  return cekirdek;
}

it("opens as a document, while its card stays short and is still answered from", async () => {
  const cekirdek = await planlaAc();

  expect(panelde().getByRole("heading", { name: "Adımlar" })).toBeTruthy();
  expect(panelde().getAllByRole("row")).toHaveLength(3);
  expect(kart().queryByText("Konumu sakla")).toBeNull();
  expect(kart().getByText("Sağda açık")).toBeTruthy();

  await userEvent.click(kart().getByRole("button", { name: "Onayla" }));
  expect(yollananlar(cekirdek)).toEqual([
    { method: "answer_plan", params: { request_id: "p1", fingerprint: "iz-p1", approve: true } },
  ]);

  await userEvent.click(panelde().getByRole("button", { name: "Planı kapat" }));
  expect(panel()).toBeNull();
  expect(kart().getByText("Konumu sakla")).toBeTruthy();
});

it("sends a comment on a waiting plan at once: a no, then the picked part and the words", async () => {
  const cekirdek = await planlaAc();

  await userEvent.click(panelde().getByText("Testleri yaz"));
  await userEvent.type(yorum(), "Önce bunu yap{Enter}");
  await durul();

  expect(yollananlar(cekirdek)).toEqual([
    { method: "answer_plan", params: { request_id: "p1", fingerprint: "iz-p1", approve: false } },
    {
      method: "send_message",
      params: {
        session_id: "s-1",
        text: `> 2 | Testleri yaz | test.py\n\nÖnce bunu yap\n\n${EK}`,
        delivery: "interject",
      },
    },
  ]);
  expect(panelde().queryByRole("textbox")).toBeNull();
});

it("sends only the message when the plan waits for no answer, and leaves the draft alone", async () => {
  const cekirdek = await planlaAc(undefined, IKINCI);
  await userEvent.type(yazmaKutusu(), "taslak");
  cekirdek.yayinla("s-2", cevap("p1", true));

  await userEvent.click(panelde().getByText("Konumu sakla"));
  await userEvent.type(yorum(), "Adı değişsin");
  await userEvent.click(panelde().getByRole("button", { name: "Codex'e gönder" }));
  await durul();

  expect(yollananlar(cekirdek)).toMatchObject([
    { method: "send_message", params: { session_id: "s-2", delivery: "interject" } },
  ]);
  expect(yazmaKutusu().value).toBe("taslak");
});

it("keeps the comment when it did not go, and does not say no twice", async () => {
  vi.spyOn(console, "error").mockImplementation(() => {});
  let kopuk = true;
  const cekirdek = await planlaAc(
    yanitlayan((istek) => {
      if (istek.method === "send_message" && kopuk) {
        throw new IstekHatasi({ code: "internal", message: "lost", agent_state: null });
      }
      return null;
    }),
  );
  await userEvent.click(panelde().getByText("Testleri yaz"));
  await userEvent.type(yorum(), "Sonra{Enter}");
  await durul();
  expect(panelde().getByRole("alert")).toBeTruthy();
  expect((yorum() as HTMLTextAreaElement).value).toBe("Sonra");

  cekirdek.yayinla("s-1", cevap("p1", false));
  kopuk = false;
  await userEvent.type(yorum(), "{Enter}");
  await durul();
  expect(yollananlar(cekirdek).map(({ method }) => method)).toEqual([
    "answer_plan",
    "send_message",
    "send_message",
  ]);
});

it("goes on with the same words when another part is picked, ready to be written in", async () => {
  await planlaAc();
  await userEvent.click(panelde().getByText("Testleri yaz"));
  await userEvent.type(yorum(), "Bu");
  await userEvent.click(panelde().getByText("Konumu sakla"));
  await userEvent.keyboard(" da");

  expect((yorum() as HTMLTextAreaElement).value).toBe("Bu da");
  expect(document.activeElement).toBe(yorum());
  await userEvent.keyboard("{Escape}");
  expect(panelde().queryByRole("textbox")).toBeNull();
  expect(document.activeElement?.textContent).toContain("Konumu sakla");
});

it("shows the new plan where the old one was open, with what changed lit for a moment", async () => {
  const cekirdek = await planlaAc();
  cekirdek.yayinla(
    "s-1",
    cevap("p1", false),
    oneri("p2", [ILK[0] as PlanLine, satir("Göçü yaz", "goc.py"), ILK[1] as PlanLine]),
  );

  expect(panelde().getAllByRole("row")).toHaveLength(4);
  const parlayan = [...(panel()?.querySelectorAll(".belge-yeni") ?? [])];
  expect(parlayan.map((oge) => oge.textContent)).toEqual(["2Göçü yazgoc.py"]);

  // An earlier one can be looked at again; it is then that one until it is closed.
  await userEvent.click(
    within(screen.getByRole("group", { name: "Plan reddedildi" })).getByRole("button", {
      name: "Aç",
    }),
  );
  expect(panelde().getAllByRole("row")).toHaveLength(3);
});

it("changes the chat's model from the comment, the way the composer does", async () => {
  const models = [{ id: "opus", name: "Opus", description: "", is_default: false }];
  const cekirdek = await planlaAc(
    yanitlayan(({ method }) => (method === "list_models" ? { type: "models", models } : null)),
  );
  await userEvent.click(panelde().getByText("Testleri yaz"));
  await userEvent.click(panelde().getByRole("button", { name: /^Ajan ve model/ }));
  await userEvent.click(await panelde().findByText("Opus"));
  await durul();

  expect(cekirdek.istekler).toContainEqual({
    method: "change_model",
    params: { session_id: "s-1", model: "opus", effort: null },
  });
});

it("the design's sample has a step picked and a comment about it begun", () => {
  render(<PlanTasarimi degisti panel="yorum" />);

  expect(yorum()).toBeTruthy();
  expect(
    panelde()
      .getByText(/göç betiği yaz$/)
      .closest("tr")
      ?.getAttribute("aria-current"),
  ).toBe("true");
});
