import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { expect, it, vi } from "vitest";
import type { ChatExport } from "../protokol/uretilen/ChatExport";
import type { Request } from "../protokol/uretilen/Request";
import type { ResponseBody } from "../protokol/uretilen/ResponseBody";
import { GecmisAktarma } from "./GecmisAktarma";

const KLASOR = "D:\\Belgeler";

function ac(sonuc: ChatExport, klasor: string | null = KLASOR) {
  const istek = vi.fn(
    async (_: Request): Promise<ResponseBody> => ({ type: "chats_exported", export: sonuc }),
  );
  render(<GecmisAktarma cekirdek={{ istek }} klasorSec={async () => klasor} />);
  return istek;
}
const aktar = () => userEvent.click(screen.getByRole("button", { name: "Dışa aktar" }));

it("writes the chats into the folder that is picked and says where they are", async () => {
  const istek = ac({ outcome: "written", folder: `${KLASOR}\\Phoenix`, chats: 12 });

  await aktar();

  expect(await screen.findByText(`12 sohbet yazıldı: ${KLASOR}\\Phoenix`)).toBeTruthy();
  expect(istek).toHaveBeenCalledExactlyOnceWith({
    method: "export_chats",
    params: {
      folder: KLASOR,
      style: expect.objectContaining({ folder: "Phoenix - Sohbetler", user: "Sen" }),
    },
  });
});

it("does nothing when no folder is picked", async () => {
  const istek = ac({ outcome: "nothing_said" }, null);

  await aktar();

  expect(istek).not.toHaveBeenCalled();
});

it.each<[ChatExport, RegExp]>([
  [{ outcome: "nothing_said" }, /^Dışa aktarılacak sohbet yok/],
  [{ outcome: "refused", problem: "unwritable" }, /^Sohbetler dışa aktarılamadı: Klasöre yaz/],
])("says so when nothing is written: %o", async (sonuc, metin) => {
  ac(sonuc);

  await aktar();

  expect(await screen.findByText(metin)).toBeTruthy();
});
