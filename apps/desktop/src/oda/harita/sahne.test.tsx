import { act, fireEvent, render } from "@testing-library/react";
import { afterEach, beforeEach, expect, it, vi } from "vitest";
import { DOSYALAR } from "../dosyalar/ornekDosyalar";
import { KontrolOdasi } from "../KontrolOdasi";
import { HARITA_AJANLARI, HARITA_EKIBI } from "./ornekHarita";
import type { YerlesimGirdisi } from "./yerlesim";

// The scene asks for the places of its texts on every frame; what it asks with is recorded.
const kayit = vi.hoisted(() => ({
  girdiler: [] as YerlesimGirdisi[],
  sonuclar: [] as ReadonlyMap<string, number>[],
}));
vi.mock("./yerlesim", async (asil) => {
  const modul = await asil<typeof import("./yerlesim")>();
  return {
    ...modul,
    yerlesim: (girdi: YerlesimGirdisi) => {
      const sonuc = modul.yerlesim(girdi);
      kayit.girdiler.push(girdi);
      kayit.sonuclar.push(sonuc.secilenler);
      return sonuc;
    },
  };
});

beforeEach(() => {
  vi.useFakeTimers();
});
afterEach(() => {
  vi.useRealTimers();
});

const gecsin = (ms: number) =>
  act(() => {
    vi.advanceTimersByTime(ms);
  });

it("keeps the texts where they were while only the view tilts", () => {
  const { container } = render(
    <KontrolOdasi
      ilkSekme="ekip"
      proje={null}
      ajanlar={HARITA_AJANLARI}
      mesajlar={[]}
      etkinlikler={[]}
      olcumler={[]}
      kullanim={null}
      ekip={HARITA_EKIBI}
      dosyalar={DOSYALAR}
      sinir={4}
      durduruldu={false}
      onHepsiniDurdur={() => {}}
      onSurdur={() => {}}
      onKapat={() => {}}
    />,
  );
  const sahne = container.querySelector(".harita-sahne") as HTMLElement;
  gecsin(1_000);

  fireEvent.pointerMove(sahne, { clientX: 1_100, clientY: 100 });
  gecsin(200);
  expect(kayit.girdiler.at(-1)?.onceki).toBe(kayit.sonuclar.at(-2));
  expect(kayit.sonuclar.at(-2)?.size).toBeGreaterThan(5);

  // A project that opens is a new picture: its texts take their best places again.
  act(() => container.querySelector<HTMLElement>(".pb")?.click());
  gecsin(300);
  expect(kayit.girdiler.at(-1)?.onceki?.size).toBe(0);
});
