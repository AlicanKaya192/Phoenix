import { useMemo } from "react";
import type { Izin, Soru } from "../durum/sohbet";
import type { Plan } from "../plan/planDurumu";
import type { Decision } from "../protokol/uretilen/Decision";
import type { SoruYanitlari } from "../sohbet/SoruKarti";
import { kartKimligi } from "./bekleyenler";
import type { MobilKabuk } from "./kabuk";
import { useMobilMetinleri } from "./metinler";
import type { Bilgisayar } from "./useBilgisayar";

/** Answers a chat's cards; a yes asks first who holds the phone. */
export function useCevaplar(
  kabuk: Pick<MobilKabuk, "sahibiMi">,
  { cagir, yetki }: Pick<Bilgisayar, "cagir" | "yetki">,
  sohbet: string,
) {
  const { parmakIziNeden } = useMobilMetinleri();
  return useMemo(() => {
    if (!yetki.answers) {
      return {};
    }
    const sahibi = async () => {
      if (!(await kabuk.sahibiMi(parmakIziNeden))) {
        throw new Error("the phone's owner did not confirm");
      }
    };
    return {
      izinYanitla: async (izin: Izin, karar: Decision) => {
        const allow = karar !== "deny";
        if (allow) {
          await sahibi();
        }
        await cagir({ do: "answer_permission", ...kartKimligi(sohbet, izin), allow });
      },
      soruYanitla: async (soru: Soru, answers: SoruYanitlari) => {
        await cagir({ do: "answer_question", ...kartKimligi(sohbet, soru), answers });
      },
      planYanitla: async (plan: Plan, approve: boolean) => {
        if (approve) {
          await sahibi();
        }
        await cagir({ do: "answer_plan", ...kartKimligi(sohbet, plan), approve });
      },
    };
  }, [kabuk, cagir, yetki.answers, sohbet, parmakIziNeden]);
}
