import { createEvent, fireEvent, render, screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { tarayiciMenusunuKapat } from "../ortak/sagTik";
import { KenarCubugu } from "./KenarCubugu";
import { AdKutusu, type SohbetIsleri } from "./SohbetMenusu";

const isler = {
  onYanaAc: vi.fn(),
  yerler: ["files", "vs_code"] as const,
  onKlasoruAc: vi.fn(),
  gruplar: ["Ev", "Okul"],
  grup: "Ev",
  onTasi: vi.fn(),
  onYoluKopyala: vi.fn(),
  onKimligiKopyala: vi.fn(),
  onSohbetiKopyala: vi.fn(),
  onSil: vi.fn(),
  onSabitle: vi.fn(),
  onOkunmamis: vi.fn(),
  onAdlandir: vi.fn(),
  onSimge: vi.fn(),
  onAltSohbet: vi.fn(),
  onDallandir: vi.fn(),
  onArsivle: vi.fn(),
};
const onOturumSec = vi.fn();

function ac(ek: SohbetIsleri = {}) {
  const satir = { ajanlar: ["claude" as const], rozet: null };
  render(
    <KenarCubugu
      proje={null}
      gruplar={[
        {
          grup: "bugun",
          satirlar: [
            { kimlik: "a", baslik: "Ev çiz", okunmamis: ek.okunmamis, ...satir },
            { kimlik: "b", baslik: "Rapor", ...satir },
          ],
        },
      ]}
      seciliKimlik={null}
      ajanOzeti={null}
      telefonBagli={false}
      onOturumSec={onOturumSec}
      sohbetIsleri={(kimlik) => (kimlik === "a" ? { ...isler, ...ek } : { onArsivle: vi.fn() })}
    />,
  );
}

const satiri = (ad: string) => screen.getByRole("button", { name: new RegExp(ad) });
const sagTikla = (ad: string) => fireEvent.contextMenu(satiri(ad), { clientX: 40, clientY: 60 });
const ogeler = () =>
  within(screen.getAllByRole("menu").at(-1) as HTMLElement)
    .getAllByRole("menuitem")
    .map((oge) => oge.querySelector("span")?.textContent);

describe("the menu of a chat on the list", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    localStorage.setItem("phoenix.dil", "tr");
  });

  it("opens in place of the browser's own, with what can be done, and picks nothing itself", () => {
    ac();
    const olay = createEvent.contextMenu(satiri("Ev çiz"), { clientX: 40, clientY: 60 });
    fireEvent(satiri("Ev çiz"), olay);
    expect(olay.defaultPrevented).toBe(true);
    expect(screen.getByRole("menu", { name: "Ev çiz" })).toBeTruthy();
    expect(ogeler()).toEqual([
      "Şununla aç",
      "Sabitle",
      "Okunmadı yap",
      "Yeniden adlandır",
      "Simge seç",
      "Taşı",
      "Dallandır",
      "Alt sohbet aç",
      "Diğer",
      "Arşivle",
      "Sil",
    ]);
    expect(onOturumSec).not.toHaveBeenCalled();

    sagTikla("Rapor");
    expect(ogeler()).toEqual(["Arşivle"]);
  });

  it("does what is clicked and closes", async () => {
    ac({ sabit: true, okunmamis: true });
    expect(screen.getByRole("img", { name: "okunmamış" })).toBeTruthy();
    sagTikla("Ev çiz");
    await userEvent.click(screen.getByRole("menuitem", { name: "Sabitlemeyi kaldır" }));
    expect(isler.onSabitle.mock.calls).toEqual([[false]]);
    expect(screen.queryByRole("menu")).toBeNull();

    sagTikla("Ev çiz");
    await userEvent.click(screen.getByRole("menuitem", { name: "Okundu yap" }));
    expect(isler.onOkunmamis.mock.calls).toEqual([[false]]);
  });

  it("is used from the keyboard, by arrows or by the letter beside each entry", async () => {
    ac();
    sagTikla("Ev çiz");
    await userEvent.keyboard("{ArrowDown}{Enter}");
    expect(isler.onSabitle.mock.calls).toEqual([[true]]);
    sagTikla("Ev çiz");
    await userEvent.keyboard("{Control>}a{/Control}");
    expect(isler.onArsivle).not.toHaveBeenCalled();
    await userEvent.keyboard("a");
    expect(isler.onArsivle).toHaveBeenCalledOnce();
    sagTikla("Ev çiz");
    await userEvent.keyboard("{Escape}");
    expect(screen.queryByRole("menu")).toBeNull();
    sagTikla("Ev çiz");
    fireEvent.pointerDown(document.body);
    expect(screen.queryByRole("menu")).toBeNull();
  });

  it("opens its folder, its groups and the rest from menus of their own", async () => {
    ac();
    sagTikla("Ev çiz");
    await userEvent.hover(screen.getByRole("menuitem", { name: "Şununla aç" }));
    expect(ogeler()).toEqual(["Yan yana aç", "Dosya gezgini", "VS Code"]);
    await userEvent.click(screen.getByRole("menuitem", { name: "VS Code" }));
    expect(isler.onKlasoruAc.mock.calls).toEqual([["vs_code"]]);
    expect(screen.queryByRole("menu")).toBeNull();

    sagTikla("Ev çiz");
    await userEvent.hover(screen.getByRole("menuitem", { name: "Taşı" }));
    expect(ogeler()).toEqual(["Ev", "Okul", "Yeni grup…", "Gruptan çıkar"]);
    expect(screen.getByRole("menuitem", { name: "Ev" }).getAttribute("aria-current")).toBe("true");
    // Only one of them stands open.
    await userEvent.hover(screen.getByRole("menuitem", { name: "Diğer" }));
    expect(ogeler()).toEqual([
      "Sohbeti kopyala",
      "Klasör yolunu kopyala",
      "Oturum kimliğini kopyala",
    ]);
    await userEvent.hover(screen.getByRole("menuitem", { name: "Arşivle" }));
    expect(screen.getAllByRole("menu")).toHaveLength(1);
  });

  it("goes into a menu and back out of it with the arrows", async () => {
    ac();
    sagTikla("Ev çiz");
    await userEvent.keyboard("{ArrowDown}{ArrowDown}{ArrowDown}{ArrowDown}{ArrowDown}{ArrowRight}");
    expect(document.activeElement?.textContent).toBe("Ev");
    await userEvent.keyboard("{ArrowUp}");
    expect(document.activeElement?.textContent).toBe("Gruptan çıkar");
    await userEvent.keyboard("{ArrowLeft}");
    expect(document.activeElement?.textContent).toBe("Taşı");
    expect(screen.getAllByRole("menu")).toHaveLength(1);
    await userEvent.keyboard("{Enter}{ArrowDown}{Enter}");
    expect(isler.onTasi.mock.calls).toEqual([["Okul"]]);

    sagTikla("Ev çiz");
    await userEvent.keyboard("{ArrowRight}{Escape}{Escape}");
    expect(screen.queryByRole("menu")).toBeNull();
    // The letter of an entry of an inner menu picks it from the first one.
    sagTikla("Ev çiz");
    await userEvent.keyboard("y");
    expect(isler.onYanaAc).toHaveBeenCalledOnce();
  });

  it("makes a group by its name, which begins empty", async () => {
    ac();
    sagTikla("Ev çiz");
    await userEvent.hover(screen.getByRole("menuitem", { name: "Taşı" }));
    await userEvent.click(screen.getByRole("menuitem", { name: "Yeni grup…" }));
    const kutu = screen.getByRole<HTMLInputElement>("textbox", { name: "Grup adı" });
    expect(kutu.value).toBe("");
    await userEvent.keyboard("İş{Enter}");
    expect(isler.onTasi.mock.calls).toEqual([["İş"]]);
    expect(isler.onAdlandir).not.toHaveBeenCalled();

    sagTikla("Ev çiz");
    await userEvent.hover(screen.getByRole("menuitem", { name: "Taşı" }));
    await userEvent.click(screen.getByRole("menuitem", { name: "Yeni grup…" }));
    // Nothing written makes no group, and takes it out of none.
    await userEvent.keyboard("{Enter}");
    expect(isler.onTasi).toHaveBeenCalledOnce();
  });

  it("is asked to delete with the key Claude Code has for it, too", async () => {
    ac();
    for (const tus of ["{Backspace}", "{Delete}"]) {
      sagTikla("Ev çiz");
      await userEvent.keyboard(tus);
    }
    expect(isler.onSil).toHaveBeenCalledTimes(2);
  });

  it("lets the name be written in its row; Escape leaves it as it was", async () => {
    ac();
    sagTikla("Ev çiz");
    await userEvent.keyboard("r");
    const kutu = screen.getByRole("textbox", { name: "Yeniden adlandır" });
    expect(document.activeElement).toBe(kutu);
    await userEvent.keyboard("Paint denemesi{Enter}");
    expect(isler.onAdlandir.mock.calls).toEqual([["Paint denemesi"]]);
    expect(screen.queryByRole("textbox")).toBeNull();

    sagTikla("Ev çiz");
    await userEvent.keyboard("r");
    await userEvent.keyboard("başka{Escape}");
    expect(isler.onAdlandir).toHaveBeenCalledOnce();
  });

  it("is told of a name once, though Enter also takes the row away, and of none left as it was", () => {
    const bitti = vi.fn();
    render(<AdKutusu baslik="Ev çiz" onBitti={bitti} />);
    const kutu = screen.getByRole("textbox");
    fireEvent.change(kutu, { target: { value: " Ev çiz " } });
    fireEvent.keyDown(kutu, { key: "Enter" });
    fireEvent.blur(kutu);
    expect(bitti.mock.calls).toEqual([[null]]);
  });
});

describe("the browser's own menu", () => {
  it("comes only where text is written or chosen", () => {
    document.addEventListener("contextmenu", tarayiciMenusunuKapat);
    render(
      <>
        <p>yazı</p>
        <textarea aria-label="mesaj" />
      </>,
    );
    expect(fireEvent.contextMenu(screen.getByText("yazı"))).toBe(false);
    expect(fireEvent.contextMenu(screen.getByRole("textbox"))).toBe(true);
    window.getSelection()?.selectAllChildren(screen.getByText("yazı"));
    expect(fireEvent.contextMenu(screen.getByText("yazı"))).toBe(true);
    document.removeEventListener("contextmenu", tarayiciMenusunuKapat);
  });

  it("has a drawing put before the name, and shows the one there is", async () => {
    ac({ simge: "yildiz:mavi" });
    sagTikla("Ev çiz");
    await userEvent.click(screen.getByRole("menuitem", { name: "Simge seç" }));
    const kutu = screen.getByRole("dialog", { name: "Ev çiz için simge seç" });
    expect(screen.queryByRole("menu")).toBeNull();
    expect(within(kutu).getByRole("button", { name: "Yıldız" }).ariaPressed).toBe("true");
    await userEvent.click(within(kutu).getByRole("button", { name: "Ev" }));
    expect(isler.onSimge.mock.calls).toEqual([["ev:mavi"]]);
    expect(screen.queryByRole("dialog")).toBeNull();
    // The other chat offers nothing of the kind.
    sagTikla("Rapor");
    expect(screen.queryByRole("menuitem", { name: "Simge seç" })).toBeNull();
  });
});
