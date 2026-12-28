import { type ReactNode, useContext, useId, useState } from "react";
import { AcilirSecim } from "../ayarlar/AcilirSecim";
import { Grup } from "../ayarlar/parcalar";
import { DilBaglami } from "../dil/dil";
import { gunFarki } from "../durum/oturumlar";
import { AjanLogosu } from "../ortak/AjanLogosu";
import { klasorAdi } from "../ortak/projeKlasoru";
import { Simge } from "../ortak/Simge";
import type { MemoryEntry } from "../protokol/uretilen/MemoryEntry";
import type { MemoryListing } from "../protokol/uretilen/MemoryListing";
import type { MemoryProject } from "../protokol/uretilen/MemoryProject";
import { useTarihMetni } from "../uygulama/tarihMetni";
import { useKucukZaman } from "../yedek/zaman";
import type { HafizaEylemleri } from "./HafizaSayfasi";
import { useHafizaMetinleri } from "./metinler";
import { modelVeAn, onerenAdi } from "./oneren";

/** The page is about the memories; a few refusals of today say enough. */
const GOSTERILEN_RET = 3;

interface KayitBolumuProps {
  liste: MemoryListing;
  eylemler: HafizaEylemleri;
  simdi: Date;
  bekliyor: boolean;
  ilkAcikKayit?: string;
  onSil: (kayit: MemoryEntry) => void;
}

/** One project's memories: what waits, what was agreed to, and what is out of use. */
export function KayitBolumu({
  liste,
  eylemler,
  simdi,
  bekliyor,
  ilkAcikKayit,
  onSil,
}: KayitBolumuProps) {
  const m = useHafizaMetinleri();
  const dil = useContext(DilBaglami);
  const [aranan, setAranan] = useState("");
  if (liste.project === null) {
    return <p className="hfz-bos">{m.projeYok}</p>;
  }
  const kucuk = (metin: string) => metin.toLocaleLowerCase(dil);
  const uyanlar = liste.entries.filter(({ text }) => kucuk(text).includes(kucuk(aranan.trim())));
  const hali = (state: MemoryEntry["state"]) => uyanlar.filter((kayit) => kayit.state === state);
  const bekleyenler = hali("waiting");
  const kayitlar = hali("kept");
  const arsiv = hali("archived");
  const metni = (kimlik: string) => liste.entries.find(({ id }) => id === kimlik)?.text;
  const ortak = { eylemler, simdi, bekliyor, metni };
  return (
    <>
      <div className="hfz-arac">
        <label className="inp hfz-ara">
          <Simge ad="search" boyut={15} />
          <input
            type="search"
            aria-label={m.ara}
            placeholder={m.ara}
            value={aranan}
            onChange={(olay) => setAranan(olay.target.value)}
          />
        </label>
        <AcilirSecim
          etiket={m.kapsam}
          secenekler={projeler(liste.projects).map(({ folder, ad, waiting, kept }) => ({
            deger: folder,
            ad,
            not: m.kayitSayisi(waiting + kept),
          }))}
          secili={liste.project}
          onSec={eylemler.projeSec}
        />
        <span className="sp" />
        <span className="faint">{m.kayitSayisi(kayitlar.length)}</span>
      </div>
      <span className="help hfz-not">{m.kapsamNotu}</span>
      <Grup baslik={m.bekleyen} ek={<span className="hfz-soluk">{m.bekleyenNotu}</span>}>
        {bekleyenler.length === 0 && (
          <p className="ay-bos">{aranan ? m.bulunamadi : m.bekleyenYok}</p>
        )}
        {bekleyenler.map((kayit) => (
          <div key={kayit.id} className="hfz-blok">
            <Oneri kayit={kayit} {...ortak} />
          </div>
        ))}
        <Yazilmayanlar liste={liste} simdi={simdi} />
      </Grup>
      <Grup baslik={m.kayitlar}>
        {kayitlar.length === 0 ? (
          <p className="ay-bos">{aranan ? m.bulunamadi : m.kayitYok}</p>
        ) : (
          <table className="hfz-tablo" aria-label={m.kayitlar}>
            <thead>
              <tr className="hfz-satir hfz-bas">
                <th>{m.kayit}</th>
                <th>{m.oneren}</th>
                <th>{m.tarih}</th>
                <td />
              </tr>
            </thead>
            <tbody>
              {kayitlar.map((kayit) => (
                <KayitSatiri
                  key={kayit.id}
                  kayit={kayit}
                  ilkAcik={kayit.id === ilkAcikKayit}
                  onSil={onSil}
                  {...ortak}
                />
              ))}
            </tbody>
          </table>
        )}
      </Grup>
      <div className="note2">
        <Simge ad="shield" boyut={14} />
        {m.veriNotu}
      </div>
      {arsiv.length > 0 && (
        <Grup baslik={m.arsiv} ek={<span className="hfz-soluk">{m.arsivNotu}</span>}>
          {arsiv.map((kayit) => (
            <div key={kayit.id} className="hfz-arsiv">
              <span className="hfz-metin">{kayit.text}</span>
              <button
                type="button"
                className="btn2 hfz-kucuk"
                disabled={bekliyor}
                aria-label={`${m.geriGetir}: ${kayit.text}`}
                onClick={() => eylemler.geriGetir(kayit)}
              >
                {m.geriGetir}
              </button>
              <CopDugmesi kayit={kayit} bekliyor={bekliyor} onSil={onSil} />
            </div>
          ))}
        </Grup>
      )}
    </>
  );
}

/** Two projects may have folders of one name; those are told apart by the whole path. */
function projeler(listelenen: readonly MemoryProject[]): (MemoryProject & { ad: string })[] {
  const adlar = listelenen.map(({ folder }) => klasorAdi(folder));
  return listelenen.map((proje, sira) => {
    const ad = adlar[sira] ?? proje.folder;
    const tek = adlar.filter((aday) => aday === ad).length === 1;
    return { ...proje, ad: tek ? ad : proje.folder };
  });
}

interface KayitProps {
  kayit: MemoryEntry;
  eylemler: HafizaEylemleri;
  simdi: Date;
  bekliyor: boolean;
  /** The text of another memory of the project. */
  metni: (kimlik: string) => string | undefined;
}

/** A proposal, whole: the user agrees to what they see. */
function Oneri({ kayit, eylemler, simdi, bekliyor, metni }: KayitProps) {
  const m = useHafizaMetinleri();
  const zaman = useKucukZaman(simdi);
  const metinKimligi = useId();
  const { origin } = kayit;
  const birlesme = origin.source.kind === "merge";
  const baslik = birlesme ? m.birlestirmeOnerisi : m.onerdi(onerenAdi(origin));
  return (
    <fieldset className="hfz-oneri" aria-label={baslik} aria-describedby={metinKimligi}>
      <div className="hfz-oneri-bas">
        <AjanLogosu tur={origin.agent} boyut={20} halka="var(--bg)" />
        <b>{baslik}</b>
        <span className="faint">{modelVeAn(origin, zaman(kayit.proposed_at_ms))}</span>
      </div>
      <span id={metinKimligi} className="hfz-metin">
        {kayit.text}
      </span>
      {kayit.stands_for.length > 0 && (
        <>
          <span className="help">{m.yerineGecer}</span>
          <Asillar kayit={kayit} metni={metni} />
        </>
      )}
      {!birlesme && (
        <span className="hfz-kaynak">
          <Simge ad="chat" boyut={13} />
          <OturumBaglantisi kayit={kayit} eylemler={eylemler} />
          {origin.source.kind === "session" && origin.source.message && (
            <span>{m.mesajAni(zaman(origin.source.message.at_ms))}</span>
          )}
        </span>
      )}
      <div className="hfz-dugmeler">
        <button
          type="button"
          className="btn2 hfz-kucuk"
          disabled={bekliyor}
          onClick={() => eylemler.cevapla(kayit, false)}
        >
          {m.reddet}
        </button>
        <button
          type="button"
          className="btn2 pri hfz-kucuk"
          disabled={bekliyor}
          onClick={() => eylemler.cevapla(kayit, true)}
        >
          {m.kaydet}
        </button>
      </div>
    </fieldset>
  );
}

function Asillar({ kayit, metni }: Pick<KayitProps, "kayit" | "metni">) {
  return (
    <ul className="hfz-asillar">
      {kayit.stands_for.map((kimlik) => (
        <li key={kimlik}>{metni(kimlik) ?? "—"}</li>
      ))}
    </ul>
  );
}

/** The session's title; it leads to the message where both are still there. */
function OturumBaglantisi({ kayit, eylemler }: Pick<KayitProps, "kayit" | "eylemler">): ReactNode {
  const m = useHafizaMetinleri();
  const { source } = kayit.origin;
  const { mesajaGit } = eylemler;
  if (source.kind === "merge" || kayit.session_title === null) {
    return <span className="faint">{m.oturumYok}</span>;
  }
  const { session_id, message } = source;
  if (!message || !mesajaGit) {
    return <span>{kayit.session_title}</span>;
  }
  return (
    <button
      type="button"
      className="lnk hfz-oturum"
      title={m.mesajaGit}
      onClick={() => mesajaGit(session_id, message.seq)}
    >
      {kayit.session_title}
    </button>
  );
}

/** Proposals that held a secret. Their text is nowhere, so there is nothing more to show. */
function Yazilmayanlar({ liste, simdi }: { liste: MemoryListing; simdi: Date }) {
  const m = useHafizaMetinleri();
  const zaman = useKucukZaman(simdi);
  return liste.log
    .flatMap((satir) =>
      satir.act === "not_written" &&
      satir.reason === "secret" &&
      gunFarki(new Date(satir.at_ms), simdi) === 0
        ? [satir]
        : [],
    )
    .slice(0, GOSTERILEN_RET)
    .map(({ seq, at_ms, by }) => (
      <div key={seq} className="mcp-uyari-satiri">
        <Simge ad="lock" boyut={15} />
        <span>{m.yazilmadi(onerenAdi(by), zaman(at_ms))}</span>
      </div>
    ));
}

interface KayitSatiriProps extends KayitProps {
  ilkAcik: boolean;
  onSil: (kayit: MemoryEntry) => void;
}

/** A row of the table; its text opens where it comes from. */
function KayitSatiri({
  kayit,
  eylemler,
  simdi,
  bekliyor,
  metni,
  ilkAcik,
  onSil,
}: KayitSatiriProps) {
  const m = useHafizaMetinleri();
  const tarih = useTarihMetni(simdi);
  const zaman = useKucukZaman(simdi);
  const izKimligi = useId();
  const [acik, setAcik] = useState(ilkAcik);
  const { origin, kept_at_ms } = kayit;
  const birlesme = origin.source.kind === "merge";
  const mesaj = origin.source.kind === "session" ? origin.source.message : null;
  return (
    <>
      <tr className="hfz-satir" data-acik={acik || undefined}>
        <td>
          <button
            type="button"
            className="hfz-ac"
            aria-expanded={acik}
            aria-controls={izKimligi}
            onClick={() => setAcik(!acik)}
          >
            {kayit.text}
          </button>
        </td>
        <td className="hfz-kim">
          <AjanLogosu tur={origin.agent} boyut={18} halka="var(--surface)" />
          <span>{birlesme ? m.birlestirme : onerenAdi(origin)}</span>
        </td>
        <td className="faint">{tarih(kept_at_ms ?? kayit.proposed_at_ms)}</td>
        <td>
          <CopDugmesi kayit={kayit} bekliyor={bekliyor} onSil={onSil} />
        </td>
      </tr>
      {acik && (
        <tr className="hfz-iz" id={izKimligi}>
          <td colSpan={4}>
            <span className="flbl">{m.kaynakIzi}</span>
            <dl>
              {birlesme ? (
                <div>
                  <dt>{m.yerineGectigi}</dt>
                  <dd>
                    <Asillar kayit={kayit} metni={metni} />
                  </dd>
                </div>
              ) : (
                <>
                  <div>
                    <dt>{m.oturum}</dt>
                    <dd>
                      <OturumBaglantisi kayit={kayit} eylemler={eylemler} />
                    </dd>
                  </div>
                  <div>
                    <dt>{m.mesaj}</dt>
                    <dd>{mesaj ? zaman(mesaj.at_ms) : "—"}</dd>
                  </div>
                </>
              )}
              <div>
                <dt>{m.oneren}</dt>
                <dd>{`${onerenAdi(origin)} · ${modelVeAn(origin, zaman(kayit.proposed_at_ms))}`}</dd>
              </div>
              {kept_at_ms !== null && (
                <div>
                  <dt>{m.onaylayan}</dt>
                  <dd>{m.sen(zaman(kept_at_ms))}</dd>
                </div>
              )}
            </dl>
            <div className="hfz-dugmeler">
              {birlesme && (
                <button
                  type="button"
                  className="btn2 hfz-kucuk"
                  disabled={bekliyor}
                  onClick={() => eylemler.birlesmeyiGeriAl(kayit)}
                >
                  <Simge ad="geri" boyut={13} />
                  {m.geriAl}
                </button>
              )}
              <button
                type="button"
                className="btn2 danger hfz-kucuk"
                disabled={bekliyor}
                onClick={() => onSil(kayit)}
              >
                <Simge ad="cop" boyut={13} />
                {m.sil}
              </button>
            </div>
          </td>
        </tr>
      )}
    </>
  );
}

interface CopDugmesiProps {
  kayit: MemoryEntry;
  bekliyor: boolean;
  onSil: (kayit: MemoryEntry) => void;
}

function CopDugmesi({ kayit, bekliyor, onSil }: CopDugmesiProps) {
  const m = useHafizaMetinleri();
  return (
    <button
      type="button"
      className="ibtn"
      disabled={bekliyor}
      aria-label={`${m.sil}: ${kayit.text}`}
      title={m.sil}
      onClick={() => onSil(kayit)}
    >
      <Simge ad="cop" boyut={15} />
    </button>
  );
}
