import { renderHook } from "@testing-library/react";
import { beforeEach, describe, expect, it, vi } from "vitest";
import type { AdaIcerigi } from "./adaIcerigi";
import { acikSohbetiBildir, ondeBildir } from "./sesliSohbetKaydi";
import { useSesliHaber } from "./useSesliHaber";

const KIM = { ajan: "claude", ad: null } as const;
const bitti = (oturum: string): AdaIcerigi => ({ tur: "bitti", oturum, kim: KIM, baslik: "Test" });
const izin = (oturum: string, kimlik: string) =>
  ({ tur: "izin", oturum, kim: KIM, baslik: "Test", istek: { kimlik } }) as AdaIcerigi;

describe("what is said of other chats", () => {
  const soyle = vi.fn();
  const kur = (ilk: AdaIcerigi, hepsi = true) =>
    renderHook(
      ({ icerik }) =>
        useSesliHaber({ icerik, konusulan: ["bu", null], sesleMi: () => false, hepsi, soyle }),
      { initialProps: { icerik: ilk } },
    );
  beforeEach(() => {
    soyle.mockClear();
    localStorage.clear();
  });

  it("is said once for each thing", () => {
    const { rerender } = kur({ tur: "yok" });
    rerender({ icerik: izin("o", "i-1") });
    rerender({ icerik: izin("o", "i-1") });
    rerender({ icerik: izin("o", "i-2") });
    rerender({ icerik: { tur: "bosta" } });
    rerender({ icerik: bitti("o") });
    rerender({ icerik: { tur: "hata", neden: "tur", oturum: "o", kim: KIM } });
    expect(soyle.mock.calls).toEqual([
      ["izin", "Test"],
      ["izin", "Test"],
      ["bitti", "Test"],
      ["hata", ""],
    ]);
  });

  it("is nothing for who hears or sees it, or did not ask", () => {
    kur(bitti("bu"));
    kur(bitti("o"), false);
    acikSohbetiBildir("o");
    ondeBildir(true);
    kur(bitti("o"));
    expect(soyle).not.toHaveBeenCalled();
    // It is open, but behind another window.
    ondeBildir(false);
    kur(bitti("o"));
    expect(soyle).toHaveBeenCalledOnce();
  });
});
