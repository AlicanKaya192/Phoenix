import { useContext } from "react";
import { AcilirSecim } from "../ayarlar/AcilirSecim";
import { GevsetildiIsareti } from "../ayarlar/GevsetildiIsareti";
import { Anahtar, Grup, Satir } from "../ayarlar/parcalar";
import { DilBaglami } from "../dil/dil";
import { gunFarki } from "../durum/oturumlar";
import { SeviyeSecimi, useOdemeli } from "../ortak/isSiniri";
import { Simge, type SimgeAdi } from "../ortak/Simge";
import type { Istemci } from "../protokol/istemci";
import type { MemoryFinding } from "../protokol/uretilen/MemoryFinding";
import type { MemoryListing } from "../protokol/uretilen/MemoryListing";
import type { MemoryLogEntry } from "../protokol/uretilen/MemoryLogEntry";
import { SorulanModelSecimi } from "../sorulanModel/SorulanModelSecimi";
import { ILK_SORULAN } from "../sorulanModel/sorulanModel";
import type { HafizaEylemleri } from "./HafizaSayfasi";
import { useHafizaMetinleri } from "./metinler";
import { onerenAdi } from "./oneren";

/** The daily limits that can be chosen, in cents of a dollar. */
const SINIRLAR = [10, 25, 50, 100, 200];
/** What a member may let the merging use in a day. */
const GUNLUK_SEVIYELER = [10, 50, 200] as const;
const DOLAR_SENT = 100;
const DOLAR_MIKRO = 1_000_000;

interface DenetimBolumuProps {
  cekirdek: Pick<Istemci, "istek">;
  liste: MemoryListing;
  eylemler: HafizaEylemleri;
  simdi: Date;
  bulgular: readonly MemoryFinding[] | null;
  bekliyor: boolean;
  kilit: string | null;
  onBirlestirmeyiAc: () => void;
}

interface KorumaProps {
  ad: string;
  aciklama: string;
  acik: boolean;
  /** It stands looser than it comes. */
  gevsek: boolean;
  bekliyor: boolean;
  onDegistir: (acik: boolean) => void;
}

function Koruma({ ad, aciklama, acik, gevsek, bekliyor, onDegistir }: KorumaProps) {
  return (
    <Satir ad={ad} aciklama={aciklama} isaret={gevsek && <GevsetildiIsareti />}>
      <Anahtar etiket={ad} acik={acik} bekliyor={bekliyor} onDegistir={onDegistir} />
    </Satir>
  );
}

/** What holds for the memory, how it is kept tidy, and what was done with it. */
export function DenetimBolumu({
  cekirdek,
  liste,
  eylemler,
  simdi,
  bulgular,
  bekliyor,
  kilit,
  onBirlestirmeyiAc,
}: DenetimBolumuProps) {
  const m = useHafizaMetinleri();
  const dolar = useDolar();
  const odemeli = useOdemeli();
  const { settings: ayar, log: gunluk } = liste;
  const bugun = gunluk.filter(({ at_ms }) => gunFarki(new Date(at_ms), simdi) === 0).length;
  // A limit chosen some other way is still one of the choices.
  const sinirla = (sent: number) => {
    if (sent !== ayar.merge_limit_cents) {
      eylemler.ayarla({ ...ayar, merge_limit_cents: sent });
    }
  };
  const sinirlar = [...new Set([...SINIRLAR, ayar.merge_limit_cents])].sort((a, b) => a - b);
  return (
    <>
      <Grup baslik={m.yazim}>
        <Koruma
          ad={m.yazimAd}
          aciklama={m.yazimAciklama}
          acik={!ayar.keeps_unasked}
          gevsek={ayar.keeps_unasked}
          bekliyor={bekliyor}
          onDegistir={(sorulsun) => eylemler.ayarla({ ...ayar, keeps_unasked: !sorulsun })}
        />
        <Koruma
          ad={m.sirAd}
          aciklama={m.sirAciklama}
          acik={!ayar.keeps_secrets}
          gevsek={ayar.keeps_secrets}
          bekliyor={bekliyor}
          onDegistir={(taransin) => eylemler.ayarla({ ...ayar, keeps_secrets: !taransin })}
        />
        <Koruma
          ad={m.projelerArasi}
          aciklama={m.projelerArasiAciklama}
          acik={ayar.across_projects}
          gevsek={ayar.across_projects}
          bekliyor={bekliyor}
          onDegistir={(across_projects) => eylemler.ayarla({ ...ayar, across_projects })}
        />
      </Grup>
      <Grup baslik={m.birlestirme} ek={<span className="hfz-soluk">{m.kapaliGelir}</span>}>
        <Satir ad={m.otomatik} aciklama={m.otomatikAciklama} kilit={kilit}>
          <Anahtar
            acik={ayar.merge_on}
            etiket={m.otomatik}
            bekliyor={bekliyor}
            kapali={!ayar.on}
            onDegistir={(acik) =>
              acik ? onBirlestirmeyiAc() : eylemler.ayarla({ ...ayar, merge_on: false })
            }
          />
        </Satir>
        <div className="mcp-uyari-satiri">
          <Simge ad="alert" boyut={15} />
          <span>{m.otomatikUyari}</span>
        </div>
        <Satir ad={m.ajan} aciklama={m.ajanAciklama}>
          <SorulanModelSecimi
            cekirdek={cekirdek}
            etiket={m.ajan}
            secili={{
              agent: ayar.merge_agent,
              model: ayar.merge_model ?? ILK_SORULAN.model,
            }}
            bekliyor={bekliyor}
            onSec={({ agent, model }) =>
              eylemler.ayarla({ ...ayar, merge_agent: agent, merge_model: model })
            }
          />
        </Satir>
        <Satir ad={m.sinir} aciklama={m.sinirAciklama}>
          {odemeli ? (
            <AcilirSecim
              etiket={m.sinir}
              secenekler={sinirlar.map((sent) => ({
                deger: String(sent),
                ad: m.gundeEnCok(dolar(sent / DOLAR_SENT)),
              }))}
              secili={String(ayar.merge_limit_cents)}
              onSec={(sent) => sinirla(Number(sent))}
            />
          ) : (
            <SeviyeSecimi
              etiket={m.sinir}
              seviyeler={GUNLUK_SEVIYELER}
              secili={ayar.merge_limit_cents}
              onSec={sinirla}
            />
          )}
        </Satir>
        <Koruma
          ad={m.asillari}
          aciklama={m.asillariAciklama}
          acik={!ayar.deletes_merged}
          gevsek={ayar.deletes_merged}
          bekliyor={bekliyor}
          onDegistir={(saklansin) => eylemler.ayarla({ ...ayar, deletes_merged: !saklansin })}
        />
        <Satir ad={m.lint} aciklama={m.lintAciklama}>
          <span className="pill">{m.yalnizOneri}</span>
          <button
            type="button"
            className="btn2"
            disabled={bekliyor || liste.project === null}
            onClick={eylemler.denetle}
          >
            {m.denetle}
          </button>
        </Satir>
        {bulgular && <Bulgular liste={liste} bulgular={bulgular} />}
      </Grup>
      <Grup baslik={m.gunluk} ek={<span className="hfz-soluk hfz-sag">{m.bugunOlay(bugun)}</span>}>
        {gunluk.length === 0 && <p className="ay-bos">{m.gunlukYok}</p>}
        {gunluk.map((satir) => (
          <GunlukSatiri key={satir.seq} satir={satir} liste={liste} simdi={simdi} />
        ))}
      </Grup>
    </>
  );
}

function useDolar(): (tutar: number) => string {
  const dil = useContext(DilBaglami);
  return (tutar) =>
    new Intl.NumberFormat(dil, { style: "currency", currency: "USD" }).format(tutar);
}

interface BulgularProps {
  liste: MemoryListing;
  bulgular: readonly MemoryFinding[];
}

/** What the check noticed. It changes nothing: what to do is left to the user. */
function Bulgular({ liste, bulgular }: BulgularProps) {
  const m = useHafizaMetinleri();
  const metinler = (kimlikler: readonly string[]) =>
    liste.entries.filter(({ id }) => kimlikler.includes(id));
  return (
    <div className="hfz-bulgular" role="status">
      {bulgular.length === 0 && <span className="help">{m.bulguYok}</span>}
      {bulgular.map((bulgu) => {
        const benzer = bulgu.kind === "similar";
        const ids = benzer ? bulgu.ids : [bulgu.id];
        const baslik = benzer ? m.benzer : m.dosyaYok(bulgu.path);
        return (
          <div key={`${baslik} ${ids.join(" ")}`} className="hfz-bulgu">
            <b>{baslik}</b>
            <ul className="hfz-asillar">
              {metinler(ids).map(({ id, text }) => (
                <li key={id}>{text}</li>
              ))}
            </ul>
          </div>
        );
      })}
    </div>
  );
}

interface Olay {
  simge: SimgeAdi;
  ne: string;
  ayrinti: string;
  uyari?: boolean;
}

interface GunlukSatiriProps {
  satir: MemoryLogEntry;
  liste: MemoryListing;
  simdi: Date;
}

/** A line of the log. The log holds no text; that of a memory still there is shown beside it. */
function GunlukSatiri({ satir, liste, simdi }: GunlukSatiriProps) {
  const dil = useContext(DilBaglami);
  const olay = useOlay(liste);
  const an = new Date(satir.at_ms);
  const saat = new Intl.DateTimeFormat(
    dil,
    gunFarki(an, simdi) === 0
      ? { hour: "2-digit", minute: "2-digit", hourCycle: "h23" }
      : { day: "numeric", month: "short" },
  ).format(an);
  const { simge, ne, ayrinti, uyari } = olay(satir);
  return (
    <div className={uyari ? "hfz-olay hfz-uyari" : "hfz-olay"}>
      <time className="mono faint" dateTime={an.toISOString()}>
        {saat}
      </time>
      <Simge ad={simge} boyut={14} />
      <b>{ne}</b>
      <span>{ayrinti}</span>
    </div>
  );
}

function useOlay({ entries }: MemoryListing): (satir: MemoryLogEntry) => Olay {
  const m = useHafizaMetinleri();
  const odemeli = useOdemeli();
  const dolar = useDolar();
  const { ne, ayrinti } = m;
  const metni = (kimlik: string) => entries.find(({ id }) => id === kimlik)?.text ?? "";
  return (satir) => {
    switch (satir.act) {
      case "proposed": {
        const bekliyor = entries.some(({ id, state }) => id === satir.id && state === "waiting");
        return {
          simge: "bot",
          ne: ne.onerdi(onerenAdi(satir.by)),
          ayrinti: bekliyor ? ayrinti.bekliyor : metni(satir.id),
        };
      }
      case "not_written": {
        const neden = {
          secret: ayrinti.sir,
          too_long: ayrinti.uzun,
          too_many: ayrinti.cok,
        }[satir.reason];
        return {
          simge: satir.reason === "secret" ? "lock" : "alert",
          ne: ne.onerdi(onerenAdi(satir.by)),
          ayrinti: neden,
          uyari: true,
        };
      }
      case "read":
        return {
          simge: "file",
          ne: ne.okudu(onerenAdi(satir.by)),
          ayrinti: ayrinti.okunan(satir.count),
        };
      case "saved":
        return { simge: "check", ne: ne.kaydettin, ayrinti: metni(satir.id) };
      case "declined":
        return { simge: "x", ne: ne.reddettin, ayrinti: "" };
      case "deleted":
        return { simge: "cop", ne: ne.sildin, ayrinti: "" };
      case "restored":
        return { simge: "geri", ne: ne.getirdin, ayrinti: metni(satir.id) };
      case "merged":
        return { simge: "check", ne: ne.birlestirdin, ayrinti: ayrinti.arsive(satir.count) };
      case "merge_undone":
        return { simge: "geri", ne: ne.geriAldin, ayrinti: ayrinti.arsivden(satir.count) };
      case "linted":
        return { simge: "search", ne: ne.denetim, ayrinti: ayrinti.bulgu(satir.findings) };
      case "merge_asked":
        return { simge: "hafiza", ne: ne.birlestirme, ayrinti: ayrinti.soruldu };
      case "merge_answered": {
        const { cost_micro_usd: tutar, proposals } = satir;
        return {
          simge: "hafiza",
          ne: ne.birlestirme,
          ayrinti: [
            ayrinti.oneri(proposals),
            odemeli && (tutar === null ? ayrinti.tutarYok : dolar(tutar / DOLAR_MIKRO)),
          ]
            .filter(Boolean)
            .join(" · "),
        };
      }
      case "merge_failed":
        return {
          simge: "alert",
          ne: ne.birlestirme,
          ayrinti: ayrinti.cevapYok,
          uyari: true,
        };
      case "merge_limit":
        return { simge: "alert", ne: ne.birlestirme, ayrinti: ayrinti.sinir, uyari: true };
      case "backup_restored":
        return { simge: "yedek", ne: ne.yedek, ayrinti: ayrinti.yenidenOnay(satir.count) };
    }
  };
}
