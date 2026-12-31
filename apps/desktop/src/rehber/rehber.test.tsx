import { fireEvent, render, screen, within } from "@testing-library/react";
import { useState } from "react";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { HESAP_RAPORLARI } from "../ayarlar/ornekVeri";
import { DILLER, DilBaglami } from "../dil/dil";
import { rehberGoruldu, rehberGorulduSay } from "./goruldu";
import { ceviriler } from "./metinler";
import { Rehber } from "./Rehber";
import { RehberTasarimi } from "./RehberTasarimi";

const m = ceviriler.tr;

const onAyar = vi.fn();
const onKapat = vi.fn();
beforeEach(() => vi.clearAllMocks());

function Deneme({ onVaultAc }: { onVaultAc?: () => void }) {
  const [sira, setSira] = useState(0);
  return (
    <Rehber
      sira={sira}
      onSira={setSira}
      ajanlar={HESAP_RAPORLARI}
      onAyar={onAyar}
      onVaultAc={onVaultAc}
      onKapat={onKapat}
    />
  );
}

const bas = (ad: string) => fireEvent.click(screen.getByRole("button", { name: ad }));

describe("the introduction", () => {
  it("goes from part to part and closes at the end", () => {
    render(<Deneme />);
    const bolumler = within(screen.getByRole("navigation")).getAllByRole("button");
    expect(document.activeElement?.textContent).toBe(m.ileri);
    expect(screen.queryByRole("button", { name: m.geri })).toBeNull();
    for (const bolum of bolumler.slice(0, -1)) {
      expect(bolum.getAttribute("aria-current")).toBe("step");
      bas(m.ileri);
    }
    expect(screen.queryByRole("button", { name: m.ileri })).toBeNull();
    expect(onKapat).not.toHaveBeenCalled();
    bas(m.basla);
    expect(onKapat).toHaveBeenCalledOnce();
  });

  it("goes back, and to any part at once", () => {
    render(<Deneme />);
    bas(m.sesli.ad);
    expect(screen.getByRole("heading", { name: m.sesli.baslik })).toBeTruthy();
    bas(m.geri);
    expect(screen.getByRole("heading", { name: m.ada.baslik })).toBeTruthy();
  });

  it("leads to where the thing it tells about is switched on", () => {
    render(<Deneme />);
    bas(m.telefon.ad);
    bas(m.telefon.dugme);
    expect(onAyar).toHaveBeenCalledExactlyOnceWith("telefon");
    expect(onKapat).not.toHaveBeenCalled();
  });

  it("opens the vault itself once it is on", () => {
    const onVaultAc = vi.fn();
    const { rerender } = render(<Deneme />);
    bas(m.harita.ad);
    bas(m.vault.dugme);
    expect(onAyar).toHaveBeenCalledExactlyOnceWith("vault");
    rerender(<Deneme onVaultAc={onVaultAc} />);
    bas("Vault'u aç");
    expect(onVaultAc).toHaveBeenCalledOnce();
  });

  it("closes with Escape", () => {
    render(<Deneme />);
    fireEvent.keyDown(screen.getByRole("dialog"), { key: "Escape" });
    expect(onKapat).toHaveBeenCalledOnce();
  });

  it.each(DILLER)("draws every part in %s", (dil) => {
    for (let sira = 0; sira < 9; sira += 1) {
      const { unmount } = render(
        <DilBaglami.Provider value={dil}>
          <Rehber
            sira={sira}
            onSira={() => {}}
            ajanlar={null}
            onAyar={() => {}}
            onKapat={() => {}}
          />
        </DilBaglami.Provider>,
      );
      expect(screen.getByRole("dialog", { name: ceviriler[dil].baslik })).toBeTruthy();
      unmount();
    }
  });

  it("has the keys for the microphone set on the spot, and goes on from there", () => {
    render(<RehberTasarimi />);
    bas(m.sesli.ad);
    bas("Mikrofon kısayolu: kısayolu değiştir");
    fireEvent.keyDown(screen.getByRole("button", { name: /Yeni tuşlara bas/ }), {
      key: "F8",
      code: "F8",
    });
    expect(screen.getByText("F8")).toBeTruthy();
    bas(m.ileri);
    expect(screen.getByRole("heading", { name: m.vault.baslik })).toBeTruthy();
    bas(m.geri);
    expect(screen.getByText("F8")).toBeTruthy();
  });

  it("offers no keys where Phoenix cannot be spoken to", () => {
    render(<Deneme />);
    bas(m.sesli.ad);
    expect(screen.queryByRole("button", { name: /Mikrofon kısayolu/ })).toBeNull();
  });

  it("takes Escape for a key while it waits for one, and stays open", () => {
    render(<RehberTasarimi />);
    bas(m.sesli.ad);
    bas("Mikrofon kısayolu: kısayolu değiştir");
    fireEvent.keyDown(screen.getByRole("button", { name: /Yeni tuşlara bas/ }), { key: "Escape" });
    expect(screen.getByText(/Enter, Esc ve Tab kısayol olamaz/)).toBeTruthy();
    bas("İptal");
    expect(screen.getByRole("heading", { name: m.sesli.baslik })).toBeTruthy();
  });

  it("comes by itself only until it was closed once", () => {
    const kayit = new Map<string, string>();
    const depo = {
      getItem: (ad: string) => kayit.get(ad) ?? null,
      setItem: (ad: string, deger: string) => void kayit.set(ad, deger),
    };
    expect(rehberGoruldu(depo)).toBe(false);
    rehberGorulduSay(depo);
    expect(rehberGoruldu(depo)).toBe(true);
  });
});
