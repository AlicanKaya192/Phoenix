import { type ReactNode, useCallback, useState } from "react";
import { useTanimlar } from "../ekip/TanimSecimi";
import { IkincilDugme } from "../ortak/Dugme";
import { BaglantiKoptu, IstekHatasi, type Istemci } from "../protokol/istemci";
import type { Routine } from "../protokol/uretilen/Routine";
import type { RoutineDraft } from "../protokol/uretilen/RoutineDraft";
import type { RoutineReply } from "../protokol/uretilen/RoutineReply";
import type { RoutineSchedule } from "../protokol/uretilen/RoutineSchedule";
import { useRutinMetinleri } from "./metinler";
import { BOS_TASLAK, RutinFormu } from "./RutinFormu";
import { RutinListesi, rutinAjani } from "./RutinListesi";
import { RutinSayfasi } from "./RutinSayfasi";
import type { Rutinler } from "./useRutinler";

interface CanliRutinlerProps {
  cekirdek: Pick<Istemci, "istek">;
  rutinler: Rutinler;
  projeler: readonly string[];
  /** The project that is open, for a new routine. */
  proje: string | null;
  onKlasorSec: () => Promise<string | null>;
  onSohbetiAc: (oturum: string) => void;
  bas?: ReactNode;
  onKapat: () => void;
}

type Yazilan = { kimlik: string | null; taslak: RoutineDraft };

/** The page of the routines, kept by the core. */
export function CanliRutinler({
  cekirdek,
  rutinler,
  projeler,
  proje,
  onKlasorSec,
  onSohbetiAc,
  bas,
  onKapat,
}: CanliRutinlerProps) {
  const m = useRutinMetinleri();
  const { liste, okunamadi, iste, yenile } = rutinler;
  const { tanimlar } = useTanimlar(cekirdek, true);
  const [yazilan, setYazilan] = useState<Yazilan | null>(null);
  const [sorun, setSorun] = useState<string | null>(null);
  const [bekliyor, setBekliyor] = useState(false);

  const neden = (cevap: RoutineReply | null): string | null => {
    if (cevap === null) {
      return m.olmadi;
    }
    return cevap.kind === "refused" ? m.redler[cevap.refusal] : null;
  };
  const yap = async (is: () => Promise<string | null>) => {
    setBekliyor(true);
    setSorun(await is());
    setBekliyor(false);
  };

  const sonrakiler = useCallback(
    async (schedule: RoutineSchedule) => {
      const cevap = await iste({ kind: "next_times", schedule });
      return cevap?.kind === "times" ? cevap.times : null;
    },
    [iste],
  );

  if (yazilan) {
    return (
      <RutinSayfasi
        baslik={yazilan.kimlik === null ? m.form.yeniBaslik : m.form.duzenleBaslik}
        bas={bas}
        onKapat={onKapat}
      >
        <RutinFormu
          key={yazilan.kimlik ?? ""}
          cekirdek={cekirdek}
          ilk={yazilan.taslak}
          projeler={projeler}
          onKlasorSec={onKlasorSec}
          tanimlar={tanimlar}
          ajanlar={liste?.agents ?? []}
          sonrakiler={sonrakiler}
          onKaydet={async (draft) => {
            const { kimlik } = yazilan;
            const cevap = await iste(
              kimlik === null ? { kind: "add", draft } : { kind: "edit", id: kimlik, draft },
            );
            const sebep = neden(cevap);
            if (sebep === null) {
              setYazilan(null);
            }
            return sebep;
          }}
          onVazgec={() => setYazilan(null)}
        />
      </RutinSayfasi>
    );
  }

  const izinVer = async (kimlik: string, parmakIzi: string, izin: boolean) => {
    try {
      await cekirdek.istek({
        method: "answer_permission",
        params: {
          request_id: kimlik,
          fingerprint: parmakIzi,
          decision: izin ? "allow_once" : "deny",
        },
      });
    } catch (hata) {
      if (hata instanceof IstekHatasi || hata instanceof BaglantiKoptu) {
        return m.olmadi;
      }
      throw hata;
    }
    await yenile();
    return null;
  };

  const ajanAdi = (rutin: Routine) =>
    rutinAjani(rutin, tanimlar.find(({ id }) => id === rutin.draft.definition_id)?.name);
  return (
    <RutinSayfasi
      baslik={m.baslik}
      bas={bas}
      onYeni={
        liste
          ? () => {
              setSorun(null);
              setYazilan({ kimlik: null, taslak: { ...BOS_TASLAK, project: proje ?? "" } });
            }
          : undefined
      }
      onKapat={onKapat}
    >
      {sorun && (
        <p className="dos-engel" role="alert">
          {sorun}
        </p>
      )}
      {liste ? (
        <RutinListesi
          liste={liste}
          ajanAdi={ajanAdi}
          bekliyor={bekliyor}
          isler={{
            onAcKapat: ({ id }, on) =>
              void yap(async () => neden(await iste({ kind: "switch", id, on }))),
            onDuzenle: ({ id, draft }) => {
              setSorun(null);
              setYazilan({ kimlik: id, taslak: draft });
            },
            onSil: ({ id }) => void yap(async () => neden(await iste({ kind: "remove", id }))),
            onKacirilan: ({ id }, run) =>
              void yap(async () => neden(await iste({ kind: "answer_missed", id, run }))),
            onIzin: ({ question }, izin) => {
              if (question) {
                void yap(() => izinVer(question.request_id, question.fingerprint, izin));
              }
            },
            onDurdur: async ({ id }) => neden(await iste({ kind: "stop_run", run_id: id })),
            onDene: async ({ id }) => neden(await iste({ kind: "try_run", run_id: id })),
            onSohbetiAc,
          }}
        />
      ) : okunamadi ? (
        <div role="alert">
          <p className="help">{m.okunamadi}</p>
          <IkincilDugme simge="yenile" onClick={() => void yenile()}>
            {m.yenidenDene}
          </IkincilDugme>
        </div>
      ) : (
        <p className="help" role="status">
          {m.okunuyor}
        </p>
      )}
    </RutinSayfasi>
  );
}
