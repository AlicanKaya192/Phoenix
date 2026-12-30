import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { neden } from "../ayarlar/neden";
import type { Istemci } from "../protokol/istemci";
import type { AgentDefinition } from "../protokol/uretilen/AgentDefinition";
import type { AgentRole } from "../protokol/uretilen/AgentRole";
import type { Guideline } from "../protokol/uretilen/Guideline";
import type { Ekip, EkipEylemleri } from "./ekip";

export type EkipCekirdegi = Pick<Istemci, "istek">;

/** Why the last thing did not happen, and whether it was the reading. */
export interface EkipHatasi {
  okurken: boolean;
  neden: string;
}

function yerine<T extends { id: string }>(liste: readonly T[], yeni: T): T[] {
  return liste.some(({ id }) => id === yeni.id)
    ? liste.map((eski) => (eski.id === yeni.id ? yeni : eski))
    : [...liste, yeni];
}

function degismis<T extends { id: string }>(
  liste: readonly T[],
  id: string,
  degisim: (eski: T) => T,
): T[] {
  return liste.map((oge) => (oge.id === id ? degisim(oge) : oge));
}

/**
 * The user's agents, roles and rules as the core holds them. Changes go out
 * one after the other, each made on what the core holds right before it.
 */
export function useEkip(cekirdek: EkipCekirdegi) {
  const [ekip, setEkip] = useState<Ekip | null>(null);
  const [hata, setHata] = useState<EkipHatasi | null>(null);
  const son = useRef<Ekip | null>(null);
  const sira = useRef<Promise<void>>(Promise.resolve());

  const oku = useCallback(async () => {
    const [ajanlar, kurallar] = await Promise.all([
      cekirdek.istek({ method: "get_agent_definitions" }),
      cekirdek.istek({ method: "get_guidelines" }),
    ]);
    if (ajanlar.type === "agent_definitions" && kurallar.type === "guidelines") {
      const okunan: Ekip = {
        tanimlar: ajanlar.definitions,
        roller: ajanlar.roles,
        durumlar: ajanlar.standings,
        kurallar: kurallar.guidelines,
      };
      son.current = okunan;
      setEkip(okunan);
    }
  }, [cekirdek]);

  useEffect(() => {
    oku().catch((sorun: unknown) => setHata({ okurken: true, neden: neden(sorun) }));
  }, [oku]);

  /**
   * Does `is` once what was asked before it is done, then reads back what is kept. A whole
   * list goes out each time, so it is read first: a card in a chat may have added to it.
   */
  const siraya = useCallback(
    (is: (simdiki: Ekip) => Promise<void>) => {
      sira.current = sira.current.then(async () => {
        try {
          await oku();
        } catch (olan) {
          setHata({ okurken: true, neden: neden(olan) });
          return;
        }
        if (!son.current) {
          return;
        }
        let sorun: EkipHatasi | null = null;
        try {
          await is(son.current);
        } catch (olan) {
          sorun = { okurken: false, neden: neden(olan) };
        }
        await oku().catch((olan: unknown) => {
          sorun ??= { okurken: true, neden: neden(olan) };
        });
        setHata(sorun);
      });
    },
    [oku],
  );

  const eylemler = useMemo<EkipEylemleri>(() => {
    const tanimlariYaz = async (definitions: AgentDefinition[]) => {
      await cekirdek.istek({ method: "set_agent_definitions", params: { definitions } });
    };
    const rolleriYaz = async (roles: AgentRole[]) => {
      await cekirdek.istek({ method: "set_agent_roles", params: { roles } });
    };
    const kurallariYaz = async (guidelines: Guideline[]) => {
      await cekirdek.istek({ method: "set_guidelines", params: { guidelines } });
    };
    return {
      tanimEkle: (tanim) => siraya(({ tanimlar }) => tanimlariYaz([...tanimlar, tanim])),
      tanimDegistir: (id, degisim) =>
        siraya(({ tanimlar }) => tanimlariYaz(degismis(tanimlar, id, degisim))),
      tanimSil: (id) =>
        siraya(async ({ tanimlar, kurallar }) => {
          await tanimlariYaz(tanimlar.filter((tanim) => tanim.id !== id));
          const kalan = kurallar.filter(
            ({ scope }) => scope.kind !== "agent" || scope.definition_id !== id,
          );
          if (kalan.length !== kurallar.length) {
            await kurallariYaz(kalan);
          }
        }),
      rolEkle: (rol) => siraya(({ roller }) => rolleriYaz([...roller, rol])),
      rolDegistir: (id, degisim) =>
        siraya(({ roller }) => rolleriYaz(degismis(roller, id, degisim))),
      rolSil: (id) =>
        siraya(async ({ tanimlar, roller }) => {
          if (tanimlar.some((tanim) => tanim.role_id === id)) {
            await tanimlariYaz(
              tanimlar.map((tanim) => (tanim.role_id === id ? { ...tanim, role_id: null } : tanim)),
            );
          }
          // Who asked it asks whom it would have asked.
          const sonraki = roller.find((rol) => rol.id === id)?.asks ?? null;
          await rolleriYaz(
            roller
              .filter((rol) => rol.id !== id)
              .map((rol) => (rol.asks === id ? { ...rol, asks: sonraki } : rol)),
          );
        }),
      kuralKaydet: (kural) => siraya(({ kurallar }) => kurallariYaz(yerine(kurallar, kural))),
      kuralSil: (id) =>
        siraya(({ kurallar }) => kurallariYaz(kurallar.filter((kural) => kural.id !== id))),
    };
  }, [cekirdek, siraya]);

  return { ekip, hata, eylemler, oku };
}
