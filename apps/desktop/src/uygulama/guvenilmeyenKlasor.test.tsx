import { cleanup, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, expect, it } from "vitest";
import { ceviriler } from "../klasorGuveni/metinler";
import { oturumuAc, SahteCekirdek, uygulamayiAc, yazmaKutusu } from "../komutlar/sahteUygulama";
import { IstekHatasi } from "../protokol/istemci";
import type { Request } from "../protokol/uretilen/Request";

afterEach(cleanup);

/** The user has been asked about the folder and gave up. */
function guvenilmeyen(): SahteCekirdek {
  const cekirdek = new SahteCekirdek();
  const istek = cekirdek.istek;
  cekirdek.istek = async (gelen: Request) => {
    if (gelen.method === "send_message") {
      throw new IstekHatasi({ code: "folder_not_trusted", message: "refused", agent_state: null });
    }
    return istek(gelen);
  };
  return cekirdek;
}

it("message for a folder the user does not trust stays where it was written, with why", async () => {
  await uygulamayiAc("tr", undefined, guvenilmeyen());
  await oturumuAc();
  await userEvent.type(yazmaKutusu(), "devam{Enter}");
  expect(await screen.findByText(ceviriler.tr.baslatilmadi)).toBeTruthy();
  expect(yazmaKutusu().value).toBe("devam");
});
