import { type ReactNode, useRef, useState } from "react";
import { IkincilDugme } from "../ortak/Dugme";
import type { Recipe } from "../protokol/uretilen/Recipe";
import type { RecipeReply } from "../protokol/uretilen/RecipeReply";
import type { RecipeRequest } from "../protokol/uretilen/RecipeRequest";
import type { Routine } from "../protokol/uretilen/Routine";
import { RutinSayfasi } from "../rutin/RutinSayfasi";
import { useTarifMetinleri } from "./metinler";
import { TarifListesi } from "./TarifListesi";
import { IceAktarPenceresi, TarifOnayi } from "./TarifPenceresi";
import type { Tarifler } from "./useTarifler";
import { YiginFormu } from "./YiginFormu";
import { YiginSayfasi } from "./YiginSayfasi";
import "../tetik/tetik.css";
import "./tarif.css";

interface CanliTariflerProps {
  bolum: "tarifler" | "yiginlar";
  tarifler: Tarifler;
  rutinler: readonly Routine[];
  projeler: readonly string[];
  proje: string | null;
  onKlasorSec: () => Promise<string | null>;
  /** Resolves to why the answer did not arrive. */
  onIzin: (kimlik: string, parmakIzi: string, izin: boolean) => Promise<string | null>;
  onSohbetiAc: (oturum: string) => void;
  baslik: string;
  bas?: ReactNode;
  sekmeler: ReactNode;
  onKapat: () => void;
}

type Gelen = { tarif: Recipe; dosya: string; yerine: boolean };

/** The recipes or the batches, kept by the core. */
export function CanliTarifler({
  bolum,
  tarifler,
  rutinler,
  projeler,
  proje,
  onKlasorSec,
  onIzin,
  onSohbetiAc,
  baslik,
  bas,
  sekmeler,
  onKapat,
}: CanliTariflerProps) {
  const m = useTarifMetinleri();
  const { liste, okunamadi, iste, yenile } = tarifler;
  const dosyaAlani = useRef<HTMLInputElement>(null);
  const [gelen, setGelen] = useState<Gelen | null>(null);
  const [onaylanan, setOnaylanan] = useState<Recipe | null>(null);
  const [yaziliyor, setYaziliyor] = useState(false);
  const [bekliyor, setBekliyor] = useState(false);
  const [sorun, setSorun] = useState<string | null>(null);

  const neden = (cevap: RecipeReply | null): string | null =>
    cevap === null ? m.olmadi : cevap.kind === "refused" ? m.redler[cevap.refusal] : null;
  const yap = async (is: () => Promise<string | null>) => {
    setBekliyor(true);
    setSorun(await is());
    setBekliyor(false);
  };
  const istegiYap = (istek: RecipeRequest) => void yap(async () => neden(await iste(istek)));

  const dosyaGeldi = async (dosya: File): Promise<string | null> => {
    const cevap = await iste({ kind: "preview", text: await dosya.text() });
    if (cevap?.kind !== "preview") {
      return neden(cevap);
    }
    setGelen({ tarif: cevap.recipe, dosya: dosya.name, yerine: cevap.replaces });
    return null;
  };

  if (yaziliyor && liste) {
    return (
      <RutinSayfasi baslik={m.yeniYigin} bas={bas} onKapat={onKapat}>
        <YiginFormu
          tarifler={liste.recipes.filter(({ approved, problem }) => approved && !problem)}
          projeler={projeler}
          proje={proje ?? ""}
          onKlasorSec={onKlasorSec}
          onBaslat={async (draft) => {
            const sebep = neden(await iste({ kind: "start_batch", draft }));
            if (sebep === null) {
              setYaziliyor(false);
            }
            return sebep;
          }}
          onVazgec={() => setYaziliyor(false)}
        />
      </RutinSayfasi>
    );
  }

  const eylem =
    bolum === "tarifler" ? (
      <>
        <input
          ref={dosyaAlani}
          type="file"
          accept=".yaml,.yml"
          hidden
          aria-label={m.iceAktar}
          onChange={(olay) => {
            const dosya = olay.target.files?.[0];
            // The same file can be taken again after it was changed.
            olay.target.value = "";
            if (dosya) {
              void yap(() => dosyaGeldi(dosya));
            }
          }}
        />
        <IkincilDugme simge="aktar" onClick={() => dosyaAlani.current?.click()}>
          {m.iceAktar}
        </IkincilDugme>
      </>
    ) : (
      <IkincilDugme
        simge="plus"
        cesit="birincil"
        devreDisi={!liste?.allowed}
        onClick={() => {
          setSorun(null);
          setYaziliyor(true);
        }}
      >
        {m.yeniYigin}
      </IkincilDugme>
    );

  return (
    <RutinSayfasi
      baslik={baslik}
      bas={bas}
      sekmeler={sekmeler}
      eylem={liste && eylem}
      onKapat={onKapat}
    >
      {liste && !liste.allowed && (
        <p className="dos-engel" role="status">
          {m.redler.locked_by_policy}
        </p>
      )}
      {sorun && (
        <p className="dos-engel" role="alert">
          {sorun}
        </p>
      )}
      {liste === null ? (
        okunamadi ? (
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
        )
      ) : bolum === "tarifler" ? (
        <TarifListesi
          liste={liste}
          rutinler={rutinler}
          onOnayla={setOnaylanan}
          onSil={({ name }) => istegiYap({ kind: "remove", name })}
          onDerinlik={(depth) => istegiYap({ kind: "set_depth", depth })}
        />
      ) : (
        <YiginSayfasi
          yiginlar={liste.batches}
          bekliyor={bekliyor}
          isler={{
            onDurdur: ({ id }) => istegiYap({ kind: "stop_batch", id }),
            onSurdur: ({ id }, spending_limit_micro_usd) =>
              istegiYap({ kind: "go_on_with_batch", id, spending_limit_micro_usd }),
            onKaldir: ({ id }) => istegiYap({ kind: "remove_batch", id }),
            onIzin: ({ request_id, fingerprint }, izin) =>
              void yap(async () => {
                const sebep = await onIzin(request_id, fingerprint, izin);
                await yenile();
                return sebep;
              }),
            onSohbetiAc,
          }}
        />
      )}
      {gelen && (
        <IceAktarPenceresi
          tarif={gelen.tarif}
          dosya={gelen.dosya}
          yerine={gelen.yerine}
          sinir={liste?.depth ?? 0}
          onAktar={async () => {
            const sebep = neden(await iste({ kind: "import", text: gelen.tarif.text }));
            if (sebep === null) {
              setGelen(null);
            }
            return sebep;
          }}
          onKapat={() => setGelen(null)}
        />
      )}
      {onaylanan && (
        <TarifOnayi
          tarif={onaylanan}
          onOnayla={async () =>
            neden(
              await iste({
                kind: "approve",
                name: onaylanan.name,
                fingerprint: onaylanan.fingerprint,
              }),
            )
          }
          onKapat={() => setOnaylanan(null)}
        />
      )}
    </RutinSayfasi>
  );
}
