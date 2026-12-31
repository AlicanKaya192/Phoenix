import { act, render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { expect, it } from "vitest";
import { AdaAyarlari } from "../ada/AdaAyarlari";
import { AdaSaglayici } from "../ada/AdaSaglayici";
import { adayiKaydet, kayitliAda, VARSAYILAN_ADA } from "../ada/adaAyari";
import type { Request } from "../protokol/uretilen/Request";
import type { ResponseBody } from "../protokol/uretilen/ResponseBody";

const cekirdek = {
  istek: async (istek: Request): Promise<ResponseBody> => {
    switch (istek.method) {
      case "agent_status":
        return {
          type: "agent_status",
          agents: [{ agent: "claude", state: { status: "ready" }, version: null }],
        };
      case "list_models":
        return {
          type: "models",
          models: [
            {
              id: "opus",
              name: "Opus 5.6",
              description: "",
              is_default: true,
              efforts: ["low", "high"],
            },
          ],
        };
      default:
        return { type: "accepted" };
    }
  },
};

it("is set for the island with its effort, and leaves the chat that was spoken in", async () => {
  localStorage.setItem("phoenix.sesli.sohbet", JSON.stringify({ kimlik: "g-1", ajan: "gemini" }));
  render(
    <AdaSaglayici
      kabuk={{ adaAyarla: async () => {}, adaSorTusu: async () => "held" }}
      ilkAyar={VARSAYILAN_ADA}
      kaydet={adayiKaydet}
    >
      <AdaAyarlari cekirdek={cekirdek} />
    </AdaSaglayici>,
  );
  expect(screen.getByText("Şimdi en son seçtiğin modelle başlıyor.")).toBeTruthy();

  await userEvent.click(await screen.findByRole("button", { name: "Claude" }));
  await userEvent.click(await screen.findByRole("button", { name: "Yüksek" }));

  expect(kayitliAda().baslangic).toEqual({
    runs_on: { agent: "claude", model: "opus" },
    effort: "high",
  });
  expect(localStorage.getItem("phoenix.sesli.sohbet")).toBeNull();

  await userEvent.click(screen.getByRole("button", { name: "Son seçtiğimle başla" }));
  await act(async () => {});

  expect(kayitliAda().baslangic).toEqual({});
});
