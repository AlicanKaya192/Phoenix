import { useEffect, useId, useRef, useState } from "react";
import { IkincilDugme, SimgeDugmesi } from "../../ortak/Dugme";
import { useBirakma } from "../../ortak/useBirakma";
import type { Istemci } from "../../protokol/istemci";
import type { BoardCard } from "../../protokol/uretilen/BoardCard";
import type { BoardLane } from "../../protokol/uretilen/BoardLane";
import type { BoardReply } from "../../protokol/uretilen/BoardReply";
import type { BoardRequest } from "../../protokol/uretilen/BoardRequest";
import { type BaslatilabilirAjanlar, BaslatPaneli } from "./BaslatPaneli";
import { hataMetni } from "./hataMetni";
import { KartDuzenleyici } from "./KartDuzenleyici";
import { usePanoMetinleri } from "./metinler";
import { PanoKarti } from "./PanoKarti";
import {
  type KartOturumu,
  type KartYeri,
  komsuKart,
  SERITLER,
  seritKartlari,
  type Yon,
  yerindeMi,
} from "./panoDurumu";
import { SilmePenceresi } from "./SilmePenceresi";
import "./pano.css";

type AcikPencere =
  | { tur: "ekle"; serit: BoardLane }
  | { tur: "duzenle"; kart: BoardCard }
  | { tur: "sil"; kart: BoardCard };

export interface PanoSekmesiProps {
  cekirdek: Pick<Istemci, "istek">;
  proje: string;
  klasor: string;
  kartlar: readonly BoardCard[];
  oturumu: (kart: BoardCard) => KartOturumu | null;
  ajanlar: BaslatilabilirAjanlar | null;
  /** Asks the core; what the board becomes comes back as `kartlar`. The same function each time. */
  iste: (istek: BoardRequest) => Promise<BoardReply>;
  /** There is a session the list does not have yet. */
  onBaslatildi: () => void;
  /** The panel is about to be drawn and needs `ajanlar`. */
  onAjanlariOku: () => void;
  onOturumuAc?: (kimlik: string) => void;
  /** What stands open at first; only the sample screens choose it. */
  ilk?: { secili?: string; baslatilan?: string; silinen?: string };
}

/** Where a card would be let go, as one text: a new one is drawn only when it is another place. */
const YER_AYRACI = " ";

function yerMetni({ serit, onunde }: KartYeri): string {
  return `${serit}${YER_AYRACI}${onunde ?? ""}`;
}

function metindenYer(metin: string): KartYeri {
  const [serit, onunde] = metin.split(YER_AYRACI);
  return { serit: serit as BoardLane, onunde: onunde || null };
}

/** The place under the pointer: before the card whose upper half it is on, or after it. */
function altindakiYer(olay: globalThis.PointerEvent): string | null {
  if (!(olay.target instanceof Element)) {
    return null;
  }
  const serit = olay.target.closest<HTMLElement>("[data-serit]")?.dataset.serit;
  if (!serit) {
    return null;
  }
  const kart = olay.target.closest<HTMLElement>("[data-kart]");
  const kutu = kart?.getBoundingClientRect();
  const altYarida = kutu !== undefined && olay.clientY > kutu.top + kutu.height / 2;
  const sonraki = kart?.nextElementSibling;
  const onundeki = altYarida ? (sonraki instanceof HTMLElement ? sonraki : null) : kart;
  return yerMetni({ serit: serit as BoardLane, onunde: onundeki?.dataset.kart ?? null });
}

/** The task board of a project (v5b.py `pano`): four lanes, and the panel an agent starts from. */
export function PanoSekmesi({
  cekirdek,
  proje,
  klasor,
  kartlar,
  oturumu,
  ajanlar,
  iste,
  onBaslatildi,
  onAjanlariOku,
  onOturumuAc,
  ilk,
}: PanoSekmesiProps) {
  const m = usePanoMetinleri();
  const kimlik = useId();
  const kok = useRef<HTMLDivElement>(null);
  const [secili, setSecili] = useState(ilk?.secili ?? null);
  const [baslatilan, setBaslatilan] = useState(ilk?.baslatilan ?? null);
  const [pencere, setPencere] = useState<AcikPencere | null>(() => {
    const silinen = kartlar.find((kart) => kart.id === ilk?.silinen);
    return silinen ? { tur: "sil", kart: silinen } : null;
  });
  const [suruyor, setSuruyor] = useState(false);
  const [sorun, setSorun] = useState<string | null>(null);
  const [duyuru, setDuyuru] = useState("");
  /** A card drawn in another lane is a new element; the focus follows it there. */
  const odaklanacak = useRef<string | null>(null);

  const kartaOdaklan = (id: string) =>
    kok.current?.querySelector<HTMLElement>(`[data-kart="${CSS.escape(id)}"] .pan-ac`)?.focus();
  // biome-ignore lint/correctness/useExhaustiveDependencies: the cards are what was drawn anew
  useEffect(() => {
    if (odaklanacak.current !== null) {
      kartaOdaklan(odaklanacak.current);
      odaklanacak.current = null;
    }
  }, [kartlar]);

  /** Makes one change; gives the board after it, or says why there is none. */
  const degistir = async (istek: BoardRequest): Promise<BoardCard[] | null> => {
    setSuruyor(true);
    setSorun(null);
    try {
      const cevap = await iste(istek);
      if (cevap.kind === "cards") {
        return cevap.cards;
      }
      setSorun(cevap.kind === "refused" ? m.redler[cevap.refusal] : m.hatalar.genel);
    } catch (hata) {
      setSorun(hataMetni(hata, m));
    } finally {
      setSuruyor(false);
    }
    return null;
  };

  const pencereAc = (yeni: AcikPencere | null) => {
    setSorun(null);
    setPencere(yeni);
  };

  const tasi = async (kart: BoardCard, yer: KartYeri) => {
    if (suruyor) {
      return;
    }
    odaklanacak.current = kart.id;
    const yeni = await degistir({
      kind: "move",
      id: kart.id,
      lane: yer.serit,
      before: yer.onunde,
    });
    if (yeni === null) {
      odaklanacak.current = null;
      return;
    }
    const serit = seritKartlari(yeni, yer.serit);
    const sira = serit.findIndex((aday) => aday.id === kart.id) + 1;
    setDuyuru(m.tasindi(kart.title, m.seritler[yer.serit], sira, serit.length));
  };

  const { suruklenen, ustundeki, basla } = useBirakma(altindakiYer, (id, metin) => {
    const kart = kartlar.find((aday) => aday.id === id);
    const yer = metindenYer(metin);
    if (kart && !yerindeMi(kartlar, id, yer)) {
      void tasi(kart, yer);
    }
  });
  const ustundekiYer = ustundeki === null ? null : metindenYer(ustundeki);
  // Where it is already, there is nothing to show.
  const birakmaYeri =
    suruklenen && ustundekiYer && !yerindeMi(kartlar, suruklenen.kimlik, ustundekiYer)
      ? ustundekiYer
      : null;

  const baslatmayiAc = (kart: BoardCard) => {
    setSecili(kart.id);
    setBaslatilan(kart.id);
    onAjanlariOku();
  };

  const kartIslevleri = (kart: BoardCard, oturum: KartOturumu | null) => ({
    onSec: () => {
      setSecili(kart.id);
      // The panel is about one card: another one chosen takes its place.
      if (baslatilan !== null && baslatilan !== kart.id) {
        setBaslatilan(oturum === null || oturum.hal === "durmus" ? kart.id : null);
      }
    },
    onDuzenle: () => pencereAc({ tur: "duzenle", kart }),
    onSil: () => pencereAc({ tur: "sil", kart }),
    onBaslat: () => baslatmayiAc(kart),
    onTasi: (yer: KartYeri) => void tasi(kart, yer),
    onGez: (yon: Yon) => {
      const hedef = komsuKart(kartlar, kart.id, yon);
      if (hedef !== null) {
        kartaOdaklan(hedef);
      }
    },
    onSurukle: (olay: React.PointerEvent) => basla(kart.id, olay),
    onOturumuAc: onOturumuAc && oturum ? () => onOturumuAc(oturum.kimlik) : undefined,
  });

  const sil = async (kart: BoardCard) => {
    const komsu = komsuKart(kartlar, kart.id, "asagi") ?? komsuKart(kartlar, kart.id, "yukari");
    odaklanacak.current = komsu;
    if ((await degistir({ kind: "remove", id: kart.id })) === null) {
      odaklanacak.current = null;
      return;
    }
    setPencere(null);
    setBaslatilan((onceki) => (onceki === kart.id ? null : onceki));
    setDuyuru(m.silindi(kart.title));
    if (komsu !== null) {
      kartaOdaklan(komsu);
    } else {
      kok.current?.querySelector<HTMLElement>(".pan-arac button")?.focus();
    }
  };

  const baslatilanKart = kartlar.find((kart) => kart.id === baslatilan) ?? null;
  const oturumlar = new Map(kartlar.map((kart) => [kart.id, oturumu(kart)]));
  const calisan = [...oturumlar.values()].filter((oturum) => oturum?.hal === "calisiyor").length;
  return (
    <div ref={kok} className={baslatilanKart ? "pan-izgara panelli" : "pan-izgara"}>
      <div className="pan-arac">
        <b className="pan-kesik">{proje}</b>
        <span className="faint">
          {m.kartSayisi(kartlar.length)} · {m.calisanAjan(calisan)}
        </span>
        <span className="sp" />
        <IkincilDugme
          simge="plus"
          cesit="birincil"
          onClick={() => pencereAc({ tur: "ekle", serit: "todo" })}
        >
          {m.kartEkle}
        </IkincilDugme>
      </div>
      <p className="pan-okur" id={`${kimlik}-ipucu`}>
        {m.tusIpucu}
      </p>
      <p className="pan-okur" role="status">
        {duyuru}
      </p>
      {sorun !== null && pencere === null && (
        <p className="dos-engel pan-sorun" role="alert">
          {sorun}
        </p>
      )}
      <div className="pan-orta">
        <div className="pan-seritler">
          {SERITLER.map((serit) => {
            const kartlari = seritKartlari(kartlar, serit);
            const ustunde = birakmaYeri?.serit === serit;
            return (
              <section
                key={serit}
                className={ustunde ? "pan-serit ustunde" : "pan-serit"}
                data-serit={serit}
                aria-labelledby={`${kimlik}-${serit}`}
              >
                <div className="pan-sbas">
                  <h3 id={`${kimlik}-${serit}`} className="pan-kesik">
                    {m.seritler[serit]}
                  </h3>
                  <span className="pill">{kartlari.length}</span>
                  <span className="sp" />
                  <SimgeDugmesi
                    simge="plus"
                    boyut={14}
                    etiket={m.seriteEkle(m.seritler[serit])}
                    onClick={() => pencereAc({ tur: "ekle", serit })}
                  />
                </div>
                {kartlari.length === 0 ? (
                  <p className="help pan-bos">{m.bosSerit}</p>
                ) : (
                  <ul className={ustunde && birakmaYeri.onunde === null ? "sona" : undefined}>
                    {kartlari.map((kart) => {
                      const oturum = oturumlar.get(kart.id) ?? null;
                      return (
                        <PanoKarti
                          key={kart.id}
                          kart={kart}
                          kartlar={kartlar}
                          oturum={oturum}
                          secili={kart.id === secili}
                          suruklenen={kart.id === suruklenen?.kimlik}
                          onunde={ustunde && birakmaYeri.onunde === kart.id}
                          ipucu={`${kimlik}-ipucu`}
                          islevler={kartIslevleri(kart, oturum)}
                        />
                      );
                    })}
                  </ul>
                )}
              </section>
            );
          })}
        </div>
        {baslatilanKart && (
          <BaslatPaneli
            cekirdek={cekirdek}
            key={baslatilanKart.id}
            kart={baslatilanKart}
            ajanlar={ajanlar}
            iste={iste}
            onBasladi={() => {
              odaklanacak.current = baslatilanKart.id;
              setBaslatilan(null);
              setDuyuru(m.baslatildi(baslatilanKart.title));
              onBaslatildi();
            }}
            onKapat={() => setBaslatilan(null)}
          />
        )}
      </div>
      {pencere?.tur === "sil" ? (
        <SilmePenceresi
          kart={pencere.kart}
          oturum={oturumlar.get(pencere.kart.id) ?? null}
          sorun={sorun}
          suruyor={suruyor}
          onSil={() => void sil(pencere.kart)}
          onKapat={() => pencereAc(null)}
        />
      ) : (
        pencere && (
          <KartDuzenleyici
            kart={pencere.tur === "duzenle" ? pencere.kart : null}
            sorun={sorun}
            suruyor={suruyor}
            onKaydet={async (draft) => {
              const istek: BoardRequest =
                pencere.tur === "duzenle"
                  ? { kind: "edit", id: pencere.kart.id, draft }
                  : { kind: "add", folder: klasor, lane: pencere.serit, draft };
              if ((await degistir(istek)) !== null) {
                setPencere(null);
                if (pencere.tur === "ekle") {
                  setDuyuru(m.eklendi(draft.title.trim(), m.seritler[pencere.serit]));
                }
              }
            }}
            onKapat={() => pencereAc(null)}
          />
        )
      )}
    </div>
  );
}
