import { beforeEach, expect, it } from "vitest";
import {
  genisligiKaydet,
  kayitliGenislik,
  PANEL_EN_AZ,
  panelGenisligi,
  SOHBET_EN_AZ,
} from "./panelGenisligi";

beforeEach(() => localStorage.clear());

it("leaves the chat room to be read, however far the edge is drawn", () => {
  const yer = { cerceve: 1500, kenar: 280, ustte: false };

  expect(panelGenisligi(5000, yer)).toEqual({ simdi: 740, enCok: 740 });
  expect(1500 - 280 - 740).toBe(SOHBET_EN_AZ);
  expect(panelGenisligi(500, yer).simdi).toBe(500);
  expect(panelGenisligi(10, yer).simdi).toBe(PANEL_EN_AZ);
});

it("never asks for more than the least when the window has no room for both", () => {
  expect(panelGenisligi(600, { cerceve: 960, kenar: 280, ustte: false })).toEqual({
    simdi: PANEL_EN_AZ,
    enCok: PANEL_EN_AZ,
  });
});

it("may go further where it lies over the chat, and still leaves the sidebar alone", () => {
  expect(panelGenisligi(5000, { cerceve: 960, kenar: 280, ustte: true }).simdi).toBe(560);
});

it("remembers a width for each panel, and forgets it again", () => {
  genisligiKaydet("plan", 512);
  genisligiKaydet("agac", 400);
  expect(kayitliGenislik("plan")).toBe(512);
  expect(kayitliGenislik("noktalar")).toBeNull();

  genisligiKaydet("plan", null);
  expect(kayitliGenislik("plan")).toBeNull();
  expect(kayitliGenislik("agac")).toBe(400);
});

it("goes by the first width when what is stored makes no sense", () => {
  localStorage.setItem("phoenix.panel", '{"plan":"geniş","agac":-4}');
  expect(kayitliGenislik("plan")).toBeNull();
  expect(kayitliGenislik("agac")).toBeNull();
  localStorage.setItem("phoenix.panel", "{");
  expect(kayitliGenislik("plan")).toBeNull();
});
