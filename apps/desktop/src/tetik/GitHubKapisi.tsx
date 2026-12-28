import { type FormEvent, useId, useState } from "react";
import { AcilirSecim } from "../ayarlar/AcilirSecim";
import { GevsetildiIsareti } from "../ayarlar/GevsetildiIsareti";
import { Anahtar, Grup, Satir } from "../ayarlar/parcalar";
import { SimgeDugmesi } from "../ortak/Dugme";
import { Simge } from "../ortak/Simge";
import type { GitHubEvent } from "../protokol/uretilen/GitHubEvent";
import type { GitHubWatch } from "../protokol/uretilen/GitHubWatch";
import type { TriggerListing } from "../protokol/uretilen/TriggerListing";
import { RutinPenceresi } from "../rutin/RutinPenceresi";
import type { GorevAdi } from "./GirisKapisi";
import type { TetikIstegi } from "./KancaPenceresi";
import { useTetikMetinleri } from "./metinler";
import type { TetikMetinleri } from "./metinler/tr";

const OLAYLAR: readonly GitHubEvent[] = ["pull_request", "issue"];

interface GitHubKapisiProps {
  liste: Pick<TriggerListing, "github" | "github_on">;
  gorevler: readonly GorevAdi[];
  kilit: string | null;
  bekliyor: boolean;
  onIste: TetikIstegi;
}

/** Tasks that start when something is opened in a repository on GitHub. */
export function GitHubKapisi({ liste, gorevler, kilit, bekliyor, onIste }: GitHubKapisiProps) {
  const metinler = useTetikMetinleri();
  const m = metinler.github;
  const [soruyor, setSoruyor] = useState(false);
  const acik = liste.github_on && kilit === null;
  return (
    <>
      <Grup baslik={m.baslik} ek={!acik && <span className="tet-kapali">{metinler.kapali}</span>}>
        <Satir
          ad={m.baslik}
          aciklama={m.aciklama}
          kilit={kilit}
          isaret={acik && <GevsetildiIsareti />}
        >
          <Anahtar
            acik={acik}
            etiket={m.baslik}
            bekliyor={bekliyor}
            kapali={!acik && liste.github.length === 0}
            onDegistir={(on) =>
              on ? setSoruyor(true) : void onIste({ kind: "switch_github", on: false })
            }
          />
        </Satir>
        {liste.github.map((biri) => (
          <Satir
            key={biri.id}
            ad={`${biri.repository} · ${m.olaylar[biri.event]}`}
            aciklama={durumu(biri, acik, gorevler, m)}
          >
            <SimgeDugmesi
              simge="x"
              etiket={`${m.sil}: ${biri.repository}`}
              onClick={() => void onIste({ kind: "remove_github", id: biri.id })}
            />
          </Satir>
        ))}
        {/* Without one the group above says what is missing. */}
        {gorevler.length > 0 && (
          <YeniSatir gorevler={gorevler} kapali={bekliyor || kilit !== null} onIste={onIste} />
        )}
        <p className="help">{m.bakar}</p>
        <p className="tet-dip">{m.veri}</p>
      </Grup>
      {soruyor && (
        <RutinPenceresi
          simge="simsek"
          baslik={m.uyari.baslik}
          onKapat={() => setSoruyor(false)}
          onayDugmesi={
            <button
              type="button"
              className="btn2 pri"
              onClick={() => {
                setSoruyor(false);
                void onIste({ kind: "switch_github", on: true });
              }}
            >
              {m.uyari.ac}
            </button>
          }
        >
          <p className="rtn-ne">{m.uyari.ne}</p>
          <p className="rtn-risk">
            <Simge ad="alert" boyut={15} />
            <span>{m.uyari.risk}</span>
          </p>
        </RutinPenceresi>
      )}
    </>
  );
}

/** Which task it starts, and what keeps it from being told. */
function durumu(
  biri: GitHubWatch,
  acik: boolean,
  gorevler: readonly GorevAdi[],
  m: TetikMetinleri["github"],
): string {
  const gorev = gorevler.find(({ id }) => id === biri.routine_id)?.ad;
  const durum = biri.problem
    ? m.sorunlar[biri.problem]
    : acik && biri.looked_ms === null
      ? m.ilkBakis
      : null;
  return [gorev, durum].filter(Boolean).join(" · ");
}

interface YeniSatirProps {
  gorevler: readonly GorevAdi[];
  kapali: boolean;
  onIste: TetikIstegi;
}

function YeniSatir({ gorevler, kapali, onIste }: YeniSatirProps) {
  const { github: m } = useTetikMetinleri();
  const alan = useId();
  const [depo, setDepo] = useState("");
  const [olay, setOlay] = useState<GitHubEvent>("pull_request");
  const [secilen, setSecilen] = useState<string | null>(null);
  const gorev = gorevler.find(({ id }) => id === secilen) ?? gorevler[0];
  const ekle = async (gonderme: FormEvent) => {
    gonderme.preventDefault();
    if (!gorev || depo.trim() === "") {
      return;
    }
    const istek = { event: olay, repository: depo, routine_id: gorev.id };
    if ((await onIste({ kind: "add_github", ...istek })) === null) {
      setDepo("");
    }
  };
  return (
    <form className="tet-github" onSubmit={(gonderme) => void ekle(gonderme)}>
      <label className="flbl" htmlFor={alan}>
        {m.depo}
      </label>
      <input
        id={alan}
        type="text"
        className="inp mono"
        placeholder={m.depoIpucu}
        spellCheck={false}
        value={depo}
        onChange={(degisen) => setDepo(degisen.target.value)}
      />
      <AcilirSecim
        etiket={m.olay}
        secenekler={OLAYLAR.map((deger) => ({ deger, ad: m.olaylar[deger] }))}
        secili={olay}
        onSec={setOlay}
      />
      <AcilirSecim
        etiket={m.gorev}
        secenekler={gorevler.map(({ id, ad }) => ({ deger: id, ad }))}
        secili={gorev?.id ?? ""}
        onSec={setSecilen}
      />
      <button type="submit" className="btn2" disabled={kapali || depo.trim() === ""}>
        <Simge ad="plus" boyut={14} />
        {m.ekle}
      </button>
    </form>
  );
}
