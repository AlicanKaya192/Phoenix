import { type ReactNode, useCallback, useState } from "react";
import { Secim } from "../ayarlar/parcalar";
import { useTanimlar } from "../ekip/TanimSecimi";
import { IkincilDugme } from "../ortak/Dugme";
import { BaglantiKoptu, IstekHatasi, type Istemci } from "../protokol/istemci";
import type { Routine } from "../protokol/uretilen/Routine";
import type { RoutineDraft } from "../protokol/uretilen/RoutineDraft";
import type { RoutineReply } from "../protokol/uretilen/RoutineReply";
import type { RoutineSchedule } from "../protokol/uretilen/RoutineSchedule";
import { CanliTarifler } from "../tarif/CanliTarifler";
import { useTarifMetinleri } from "../tarif/metinler";
import { useTarifler } from "../tarif/useTarifler";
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

const CEVAP_ISLENIR_MS = 300;
const SEKMELER = ["gorevler", "tarifler", "yiginlar"] as const;
type Sekme = (typeof SEKMELER)[number];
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
  const t = useTarifMetinleri();
  const tarifler = useTarifler(cekirdek);
  const [sekme, setSekme] = useState<Sekme>("gorevler");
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

  const sekmeler = (
    <Secim
      etiket={t.sekme}
      secenekler={SEKMELER.map((deger) => ({ deger, ad: t.sekmeler[deger] }))}
      secili={sekme}
      onSec={(secilen) => {
        setSorun(null);
        setSekme(secilen);
      }}
    />
  );

  if (yazilan) {
    return (
      <RutinSayfasi
        baslik={yazilan.kimlik === null ? m.form.yeniBaslik : m.form.duzenleBaslik}
        kapsayicida={liste?.contained}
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
          tarifler={tarifler.liste?.recipes ?? []}
          ajanlar={liste?.agents ?? []}
          sinirsizAjanlar={liste?.agents_without_limit ?? []}
          kapsayicida={liste?.contained}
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
    // The run goes on a moment after its answer is taken.
    await new Promise((bitti) => setTimeout(bitti, CEVAP_ISLENIR_MS));
    await yenile();
    return null;
  };

  if (sekme !== "gorevler") {
    return (
      <CanliTarifler
        key={sekme}
        bolum={sekme}
        tarifler={tarifler}
        rutinler={liste?.routines ?? []}
        projeler={projeler}
        proje={proje}
        onKlasorSec={onKlasorSec}
        onIzin={izinVer}
        onSohbetiAc={onSohbetiAc}
        baslik={m.baslik}
        bas={bas}
        sekmeler={sekmeler}
        onKapat={onKapat}
      />
    );
  }

  const ajanAdi = (rutin: Routine) =>
    rutin.draft.recipe
      ? t.gorev.tarifle(rutin.draft.recipe.name)
      : rutinAjani(rutin, tanimlar.find(({ id }) => id === rutin.draft.definition_id)?.name);
  return (
    <RutinSayfasi
      baslik={m.baslik}
      kapsayicida={liste?.contained}
      bas={bas}
      sekmeler={sekmeler}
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
