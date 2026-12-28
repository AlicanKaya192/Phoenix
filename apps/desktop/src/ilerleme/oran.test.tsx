import { render, screen } from "@testing-library/react";
import { describe, expect, it } from "vitest";
import { DILLER, DilBaglami } from "../dil/dil";
import { sohbetDurumu } from "../durum/sohbet";
import type { Event } from "../protokol/uretilen/Event";
import { IlerlemeCubugu } from "./IlerlemeCubugu";
import { surenOran, yuzdesi } from "./oran";

const kayit = (...govdeler: Record<string, unknown>[]) =>
  govdeler.map((govde, seq) => ({ seq, session_id: "s-1", at_ms: seq, ...govde }) as Event);
const mesaj = { type: "user_message", text: "başla" };
const liste = (done: number, total: number) => ({
  type: "progress_updated",
  steps: [{ text: "Çatı", state: "running" }],
  done,
  total,
});
const bitti = { type: "turn_finished", is_error: false, context: null };

describe("how far an agent is", () => {
  it("is what is done of its own list, and never more than that", () => {
    expect(yuzdesi({ biten: 4, toplam: 10 })).toBe(40);
    expect(yuzdesi({ biten: 2, toplam: 3 })).toBe(66);
    expect(yuzdesi({ biten: 299, toplam: 300 })).toBe(99);
    expect(yuzdesi({ biten: 7, toplam: 7 })).toBe(100);
  });

  it("is known only while it works by a list", () => {
    const oran = (...olaylar: Record<string, unknown>[]) =>
      surenOran(sohbetDurumu(kayit(...olaylar)));
    expect(oran(mesaj)).toBeNull();
    expect(oran(mesaj, liste(0, 0))).toBeNull();
    expect(oran(mesaj, liste(1, 4), liste(2, 4))).toEqual({ biten: 2, toplam: 4 });
    expect(oran(mesaj, liste(2, 4), bitti)).toBeNull();
    // The list of the last wish says nothing of this one.
    expect(oran(mesaj, liste(2, 4), bitti, mesaj)).toBeNull();
  });

  it.each(DILLER)("is said as a number and in words (%s)", (dil) => {
    render(
      <DilBaglami value={dil}>
        <IlerlemeCubugu oran={{ biten: 4, toplam: 10 }} />
      </DilBaglami>,
    );
    const cubuk = screen.getByRole("progressbar");
    expect(cubuk.getAttribute("aria-valuenow")).toBe("40");
    expect(cubuk.textContent).toMatch(/40/);
    expect(cubuk.title).toMatch(/4.*10|10.*4/);
  });
});
