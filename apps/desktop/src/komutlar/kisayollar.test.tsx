import { cleanup, fireEvent, screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { beforeEach, describe, expect, it } from "vitest";
import { BASLIK, IKINCI, kenar, oturumuAc, uygulamayiAc, yazmaKutusu } from "./sahteUygulama";

beforeEach(() => localStorage.clear());

const KAYIT = "phoenix.kisayollar";
const kayit = () => JSON.parse(localStorage.getItem(KAYIT) ?? "null");
const arama = () => screen.queryByRole("dialog", { name: "Ara" });
const paletAcikMi = () => screen.queryByRole("dialog", { name: "Komut paleti" }) !== null;
const kisayolDugmesi = (ad: string) =>
  screen.getByRole("button", { name: `${ad}: kısayolu değiştir` });
const satir = (ad: string) => {
  const bulunan = screen
    .getAllByText(ad)
    .map((oge) => oge.closest<HTMLElement>(".srow2"))
    .find(Boolean);
  if (!bulunan) {
    throw new Error(`the page has no row for "${ad}"`);
  }
  return bulunan;
};
const tuslari = (ad: string) =>
  [...satir(ad).querySelectorAll("kbd")].map((tus) => tus.textContent).join(" ");

async function sayfayiAc(): Promise<void> {
  await userEvent.click(screen.getByRole("button", { name: "Menü" }));
  await userEvent.click(screen.getByRole("menuitem", { name: "Klavye kısayolları" }));
}

/** Opens the row and presses the keys in it. */
async function bas(ad: string, tus: Partial<KeyboardEventInit>): Promise<void> {
  if (screen.queryByRole("button", { name: `${ad}: kısayolu değiştir` })) {
    await userEvent.click(kisayolDugmesi(ad));
  }
  fireEvent.keyDown(screen.getByRole("button", { name: `${ad}: Yeni tuşlara bas` }), tus);
}

const sohbeteDon = () => userEvent.click(screen.getByRole("button", { name: "Sohbete dön" }));

describe("changing a shortcut", () => {
  it("takes the new keys, shows them wherever the old ones stood, and keeps them", async () => {
    await uygulamayiAc();
    expect(kenar().getByRole("button", { name: /^Yeni oturum/ }).textContent).toContain("Ctrl N");
    await sayfayiAc();
    await bas("Ara", { key: "J", ctrlKey: true, shiftKey: true });

    expect(tuslari("Ara")).toBe("Ctrl Shift J");
    expect(document.activeElement).toBe(kisayolDugmesi("Ara"));
    await sohbeteDon();
    expect(kenar().getByRole("button", { name: /^Ara/ }).textContent).toBe("AraCtrl Shift J");

    await userEvent.keyboard("{Control>}k{/Control}");
    expect(arama()).toBeNull();
    await userEvent.keyboard("{Control>}{Shift>}J{/Shift}{/Control}");
    expect(arama()).not.toBeNull();

    // The next start reads them again.
    cleanup();
    await uygulamayiAc();
    expect(kenar().getByRole("button", { name: /^Ara/ }).textContent).toBe("AraCtrl Shift J");
  });

  it("is refused for keys another command has, and says which", async () => {
    await uygulamayiAc();
    await sayfayiAc();
    await bas("Klasör seç", { key: "k", ctrlKey: true });

    expect(within(satir("Klasör seç")).getByRole("alert").textContent).toBe(
      'Ctrl K, "Ara" komutunda kullanılıyor; kaydedilmedi.',
    );
    expect(kayit()).toBeNull();
    // The keys of a command, the one being changed included, run nothing here.
    expect(arama()).toBeNull();

    await bas("Klasör seç", { key: "o", ctrlKey: true });
    expect(tuslari("Klasör seç")).toBe("Ctrl O");
  });

  it.each([
    ["a letter", { key: "j" }, /Ctrl ya da Alt/],
    ["a digit", { key: "4", code: "Digit4" }, /Ctrl ya da Alt/],
    ["Enter", { key: "Enter" }, /Enter, Esc ve Tab/],
    ["Escape", { key: "Escape" }, /Enter, Esc ve Tab/],
    ["Tab", { key: "Tab" }, /Enter, Esc ve Tab/],
    ["Ctrl Enter", { key: "Enter", ctrlKey: true }, /Enter, Esc ve Tab/],
    ["Alt F4", { key: "F4", altKey: true }, /işletim sistemi/],
    ["the Windows key", { key: "e", metaKey: true }, /işletim sistemi/],
    ["copying", { key: "c", ctrlKey: true }, /düzenlemek/],
  ])("is refused for %s, and says why", async (_, tus, neden) => {
    await uygulamayiAc();
    await sayfayiAc();
    await bas("Ara", tus);

    expect(within(satir("Ara")).getByRole("alert").textContent).toMatch(neden);
    expect(kayit()).toBeNull();
  });

  it("waits while only Ctrl is down, and takes nothing from AltGr", async () => {
    await uygulamayiAc();
    await sayfayiAc();
    await bas("Ara", { key: "Control", ctrlKey: true });
    await bas("Ara", { key: "@", code: "KeyQ", ctrlKey: true, altKey: true });

    expect(within(satir("Ara")).getByRole("alert").textContent).toBe("");
    expect(kayit()).toBeNull();
  });

  it("can be left with the keyboard, the shortcut as it was", async () => {
    await uygulamayiAc();
    await sayfayiAc();
    await userEvent.click(kisayolDugmesi("Ara"));
    await userEvent.tab();
    await userEvent.tab();
    expect(document.activeElement?.textContent).toBe("İptal");
    await userEvent.keyboard("{Enter}");

    expect(tuslari("Ara")).toBe("Ctrl K");
    expect(document.activeElement).toBe(kisayolDugmesi("Ara"));
  });

  it("moves all the digits of the panes at once", async () => {
    await uygulamayiAc();
    await sayfayiAc();
    await bas("Rakamla bölmeye geç", { key: "p", altKey: true });
    expect(within(satir("Rakamla bölmeye geç")).getByRole("alert").textContent).toMatch(/rakama/);
    await bas("Rakamla bölmeye geç", { key: "2", code: "Digit2", altKey: true });
    expect(tuslari("Rakamla bölmeye geç")).toBe("Alt 1–9");
    await sohbeteDon();

    await oturumuAc(BASLIK);
    await userEvent.click(screen.getByRole("button", { name: "2 bölme" }));
    await userEvent.click(screen.getByRole("button", { name: new RegExp(`^${IKINCI}`) }));
    expect(document.querySelector(".yy-kisayol")?.textContent).toBe("Alt1–2bölme değiştirir");
    fireEvent.keyDown(yazmaKutusu(), { key: "1", code: "Digit1", altKey: true });
    expect(document.querySelector(".yy-hedef b")?.textContent).toBe(BASLIK);
  });
});

describe("taking a shortcut off and putting it back", () => {
  it("shows none, and its keys do nothing", async () => {
    await uygulamayiAc();
    await sayfayiAc();
    await userEvent.click(kisayolDugmesi("Ara"));
    await userEvent.click(within(satir("Ara")).getByRole("button", { name: "Kaldır" }));

    expect(satir("Ara").textContent).toContain("kısayol yok");
    await sohbeteDon();
    expect(kenar().getByRole("button", { name: /^Ara/ }).textContent).toBe("Ara");
    await userEvent.keyboard("{Control>}k{/Control}");
    expect(arama()).toBeNull();

    await sayfayiAc();
    await userEvent.click(kisayolDugmesi("Ara"));
    await userEvent.click(within(satir("Ara")).getByRole("button", { name: "Varsayılan" }));
    expect(tuslari("Ara")).toBe("Ctrl K");
    expect(kayit()).toEqual({});
  });

  it("does not take the default back from a command that has it now", async () => {
    localStorage.setItem(
      KAYIT,
      JSON.stringify({ devret: { ctrl: true, alt: false, shift: false, tus: "k" } }),
    );
    await uygulamayiAc();
    await sayfayiAc();
    expect(satir("Ara").textContent).toContain("kısayol yok");
    await userEvent.click(kisayolDugmesi("Ara"));
    await userEvent.click(within(satir("Ara")).getByRole("button", { name: "Varsayılan" }));

    expect(within(satir("Ara")).getByRole("alert").textContent).toBe(
      'Ctrl K, "Devret" komutunda kullanılıyor; kaydedilmedi.',
    );
    expect(tuslari("Devret")).toBe("Ctrl K");
  });

  it("offers neither where there is nothing to take off or put back", async () => {
    await uygulamayiAc();
    await sayfayiAc();
    await userEvent.click(kisayolDugmesi("Klasör seç"));
    const dugmeler = within(satir("Klasör seç"))
      .getAllByRole("button")
      .map((dugme) => dugme.textContent);
    expect(dugmeler).toEqual(["Yeni tuşlara bas", "İptal"]);
  });
});

it("the approvals have no shortcut and no way to give them one", async () => {
  await uygulamayiAc();
  await sayfayiAc();
  for (const ad of ["İzin ver", "Hepsini onayla"]) {
    expect(satir(ad).textContent).toContain("kısayol atanamaz");
    expect(within(satir(ad)).queryAllByRole("button")).toEqual([]);
  }
});

describe("while something else has the keyboard", () => {
  it("a shortcut without Ctrl or Alt keeps out of the text, one with them does not", async () => {
    const f6 = { ctrl: false, alt: false, shift: false, tus: "F6" };
    localStorage.setItem(KAYIT, JSON.stringify({ "komut-paleti": f6 }));
    await uygulamayiAc();
    await oturumuAc();

    fireEvent.keyDown(yazmaKutusu(), { key: "F6" });
    expect(paletAcikMi()).toBe(false);
    fireEvent.keyDown(document.body, { key: "F6" });
    expect(paletAcikMi()).toBe(true);
    await userEvent.keyboard("{Escape}");

    fireEvent.keyDown(yazmaKutusu(), { key: "k", ctrlKey: true });
    expect(arama()).not.toBeNull();
  });

  it("nothing runs while an input method is composing", async () => {
    await uygulamayiAc();
    fireEvent.keyDown(document.body, { key: "k", ctrlKey: true, isComposing: true });
    fireEvent.keyDown(document.body, { key: "k", ctrlKey: true, keyCode: 229 });
    expect(arama()).toBeNull();
  });

  it("nothing runs behind an open dialog", async () => {
    await uygulamayiAc();
    await userEvent.keyboard("{Control>}k{/Control}");
    expect(arama()).not.toBeNull();

    await userEvent.keyboard("{Control>},{/Control}");
    await userEvent.keyboard("{Control>}{Shift>}P{/Shift}{/Control}");

    expect(arama()).not.toBeNull();
    expect(paletAcikMi()).toBe(false);
    expect(screen.queryByRole("heading", { name: "Genel" })).toBeNull();
  });

  it("nothing runs behind the palette itself", async () => {
    await uygulamayiAc();
    await userEvent.keyboard("{Control>}{Shift>}P{/Shift}{/Control}");
    await userEvent.keyboard("{Control>},{/Control}");
    expect(paletAcikMi()).toBe(true);
    expect(screen.queryByRole("heading", { name: "Genel" })).toBeNull();
  });

  it("AltGr writes and runs nothing", async () => {
    const altla = { ctrl: true, alt: true, shift: false, tus: "q" };
    localStorage.setItem(KAYIT, JSON.stringify({ ara: altla }));
    await uygulamayiAc();
    const yazildi = fireEvent.keyDown(document.body, {
      key: "@",
      code: "KeyQ",
      ctrlKey: true,
      altKey: true,
      modifierAltGraph: true,
    });
    expect(yazildi).toBe(true);
    expect(arama()).toBeNull();

    fireEvent.keyDown(document.body, { key: "q", code: "KeyQ", ctrlKey: true, altKey: true });
    expect(arama()).not.toBeNull();
  });

  it("a key held down runs its command once", async () => {
    await uygulamayiAc();
    fireEvent.keyDown(document.body, { key: "k", ctrlKey: true, repeat: true });
    expect(arama()).toBeNull();
  });
});

it("starts a new session with Ctrl N and opens the control room with Ctrl Shift K", async () => {
  await uygulamayiAc();
  await oturumuAc();
  expect(document.querySelector(".top .ttl")?.textContent).toBe(BASLIK);
  await userEvent.keyboard("{Control>}n{/Control}");
  expect(document.querySelector(".top .ttl-yazi")?.textContent).toBe("Yeni oturum");
  await userEvent.keyboard("{Control>}{Shift>}K{/Shift}{/Control}");
  expect(screen.getByRole("main", { name: "Kontrol odası" })).toBeTruthy();
});

it("does nothing for a command that cannot run now, not even later", async () => {
  await uygulamayiAc();
  await oturumuAc();
  await userEvent.keyboard("{Control>},{/Control}");
  await userEvent.keyboard("{Control>}n{/Control}{Control>}k{/Control}");
  await sohbeteDon();

  expect(document.querySelector(".top .ttl")?.textContent).toBe(BASLIK);
  expect(arama()).toBeNull();
});

it("keeps Ctrl W from the window even when it is nobody's shortcut", async () => {
  localStorage.setItem(KAYIT, JSON.stringify({ "bolme-kapat": null }));
  await uygulamayiAc();
  expect(fireEvent.keyDown(document.body, { key: "w", ctrlKey: true })).toBe(false);
});

it("answers no waiting card with a digit while the palette covers the panes", async () => {
  const cekirdek = await uygulamayiAc();
  await oturumuAc();
  await userEvent.click(screen.getByRole("button", { name: "2 bölme" }));
  await userEvent.keyboard("{Control>}1{/Control}");
  cekirdek.yayinla("s-1", {
    type: "permission_requested",
    request_id: "izin-1",
    fingerprint: "p-1",
    tool_use_id: null,
    tool: "Bash",
    input: { command: "ls" },
    risk: "normal",
  });
  await userEvent.keyboard("{Control>}{Shift>}P{/Shift}{/Control}");
  (document.activeElement as HTMLElement).blur();

  fireEvent.keyDown(document.body, { key: "1", code: "Digit1" });
  expect(cekirdek.istekler.map(({ method }) => method)).not.toContain("answer_permission");

  // The same key answers it once the palette is gone, so the test sees a real card.
  await userEvent.click(document.querySelector(".pal-dim") as HTMLElement);
  (document.activeElement as HTMLElement).blur();
  fireEvent.keyDown(document.body, { key: "1", code: "Digit1" });
  expect(cekirdek.istekler.map(({ method }) => method)).toContain("answer_permission");
});
