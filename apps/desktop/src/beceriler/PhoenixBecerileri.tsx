import { type FormEvent, useState } from "react";
import { KayitHatasi } from "../ayarlar/GuvenlikSayfasi";
import { neden } from "../ayarlar/neden";
import { Grup, Satir } from "../ayarlar/parcalar";
import { Simge } from "../ortak/Simge";
import type { Istemci } from "../protokol/istemci";
import type { FoundSkill } from "../protokol/uretilen/FoundSkill";
import type { LibraryEntry } from "../protokol/uretilen/LibraryEntry";
import type { LibraryListing } from "../protokol/uretilen/LibraryListing";
import type { SkillChange } from "../protokol/uretilen/SkillChange";
import { useBeceriMetinleri } from "./metinler";
import { usePhoenixBeceriMetinleri } from "./phoenixMetinleri";

type Cekirdek = Pick<Istemci, "istek">;

interface Hata {
  baslik: string;
  neden: string;
}

interface PhoenixBecerileriProps {
  cekirdek: Cekirdek;
  liste: LibraryListing;
  /** Opens one of Phoenix's skills to be changed. */
  onAc: (dosya: LibraryEntry) => void;
  /** Something was added or removed: the folders are to be looked at again. */
  onDegisti: () => Promise<void>;
  onSayfaAc: (adres: string) => void;
  bekliyor: boolean;
  /** What the design draws open. */
  ilkBolum?: Bolum;
  ilkSonuc?: FoundSkill[];
}

type Bolum = "yeni" | "github";

/**
 * Phoenix's own skills, which every agent gets before those of its program.
 * Those that come with Phoenix and those on GitHub do nothing until added.
 */
export function PhoenixBecerileri({
  cekirdek,
  liste,
  onAc,
  onDegisti,
  onSayfaAc,
  bekliyor,
  ilkBolum,
  ilkSonuc,
}: PhoenixBecerileriProps) {
  const m = usePhoenixBeceriMetinleri();
  const sorunlar = useBeceriMetinleri().sorun;
  const [bolum, setBolum] = useState<Bolum | null>(ilkBolum ?? null);
  const [suren, setSuren] = useState<string | null>(null);
  const [hata, setHata] = useState<Hata | null>(null);
  const [eskiYeri, setEskiYeri] = useState<string | null>(null);
  const bizimkiler = liste.entries.filter((dosya) => dosya.own);
  const mesgul = bekliyor || suren !== null;

  /** Whether it was done; `kim` is the row that waits meanwhile. */
  const degistir = async (kim: string, change: SkillChange): Promise<boolean> => {
    const baslik = change.what === "remove" ? m.kaldirilamadi : m.degismedi;
    setSuren(kim);
    setHata(null);
    setEskiYeri(null);
    try {
      const cevap = await cekirdek.istek({ method: "change_skills", params: { change } });
      if (cevap.type !== "skills_changed") {
        return false;
      }
      if (cevap.changed.outcome === "refused") {
        setHata({ baslik, neden: m.sorun[cevap.changed.problem] });
        return false;
      }
      setEskiYeri(cevap.changed.kept_at);
      await onDegisti();
      return true;
    } catch (sorun) {
      setHata({ baslik, neden: neden(sorun) });
      return false;
    } finally {
      setSuren(null);
    }
  };

  const ac = (acilan: Bolum) => {
    setHata(null);
    setBolum(bolum === acilan ? null : acilan);
  };

  return (
    <>
      <Grup baslik={m.baslik}>
        <p className="pbc-anlatim">{m.anlatim}</p>
        {bizimkiler.length === 0 && <p className="pbc-anlatim pbc-bos">{m.bos}</p>}
        {bizimkiler.map((dosya) => (
          <Satir
            key={dosya.id}
            ad={dosya.name}
            aciklama={dosya.problem ? sorunlar[dosya.problem] : dosya.description}
          >
            {!dosya.problem && (
              <button
                type="button"
                className="btn2 bcr-kucuk"
                aria-label={`${m.duzenle}: ${dosya.name}`}
                disabled={mesgul}
                onClick={() => onAc(dosya)}
              >
                {m.duzenle}
              </button>
            )}
            <button
              type="button"
              className="btn2 bcr-kucuk"
              aria-label={`${m.kaldir}: ${dosya.name}`}
              disabled={mesgul}
              onClick={() => void degistir(dosya.name, { what: "remove", name: dosya.name })}
            >
              {m.kaldir}
            </button>
          </Satir>
        ))}
        <div className="bcr-alt pbc-dugmeler">
          <button
            type="button"
            className="btn2 bcr-kucuk"
            aria-expanded={bolum === "yeni"}
            onClick={() => ac("yeni")}
          >
            <Simge ad="plus" boyut={14} />
            {m.yeni}
          </button>
          <button
            type="button"
            className="btn2 bcr-kucuk"
            aria-expanded={bolum === "github"}
            onClick={() => ac("github")}
          >
            <Simge ad="search" boyut={14} />
            {m.githubAra}
          </button>
        </div>
        {bolum === "yeni" && (
          <YeniBeceri
            bekliyor={mesgul}
            onVazgec={() => setBolum(null)}
            onKaydet={async (yeni) => {
              if (await degistir(yeni.name, { what: "write", ...yeni })) {
                setBolum(null);
              }
            }}
          />
        )}
        {bolum === "github" && (
          <GithubArama
            cekirdek={cekirdek}
            bekliyor={mesgul}
            suren={suren}
            ekliler={new Set(bizimkiler.map((dosya) => dosya.name))}
            onEkle={(bulunan) => void degistir(bulunan.id, { what: "add_found", id: bulunan.id })}
            onSayfaAc={onSayfaAc}
            ilkSonuc={ilkSonuc}
          />
        )}
      </Grup>
      {hata && <KayitHatasi baslik={hata.baslik} neden={hata.neden} />}
      {eskiYeri !== null && (
        <div className="note2 bcr-haber" role="status">
          <Simge ad="check" boyut={14} />
          <span>
            {m.kaldirildi} <span className="mono">{eskiYeri}</span>
          </span>
        </div>
      )}
      <Grup baslik={m.hazirlar}>
        <p className="pbc-anlatim">{m.hazirAnlatim}</p>
        {liste.ready.map(({ name, added }) => {
          const metin = (m.hazir as Record<string, { ad: string; anlatim: string }>)[name];
          const ad = metin?.ad ?? name;
          return (
            <Satir key={name} ad={ad} aciklama={metin?.anlatim}>
              {added ? (
                <Eklendi />
              ) : (
                <button
                  type="button"
                  className="btn2 bcr-kucuk"
                  aria-label={`${m.ekle}: ${ad}`}
                  disabled={mesgul}
                  onClick={() => void degistir(name, { what: "add_ready", name })}
                >
                  {m.ekle}
                </button>
              )}
            </Satir>
          );
        })}
      </Grup>
    </>
  );
}

function Eklendi() {
  const m = usePhoenixBeceriMetinleri();
  return (
    <span className="pbc-eklendi">
      <Simge ad="check" boyut={14} />
      {m.eklendi}
    </span>
  );
}

interface YeniBeceriProps {
  bekliyor: boolean;
  onVazgec: () => void;
  onKaydet: (yeni: { name: string; description: string; text: string }) => Promise<void>;
}

/** What is written stays until it is saved, whatever the core answers. */
function YeniBeceri({ bekliyor, onVazgec, onKaydet }: YeniBeceriProps) {
  const m = usePhoenixBeceriMetinleri();
  const [ad, setAd] = useState("");
  const [neZaman, setNeZaman] = useState("");
  const [metin, setMetin] = useState("");
  const eksik = [ad, neZaman, metin].some((yazilan) => yazilan.trim() === "");
  return (
    <form
      className="pbc-form"
      aria-label={m.yeni}
      onSubmit={(olay) => {
        olay.preventDefault();
        if (!eksik && !bekliyor) {
          void onKaydet({ name: ad, description: neZaman.trim(), text: metin.trim() });
        }
      }}
    >
      <label>
        <span>{m.ad}</span>
        <input
          // biome-ignore lint/a11y/noAutofocus: the user has just asked to write here
          autoFocus
          className="inp mono"
          placeholder={m.adIpucu}
          maxLength={64}
          value={ad}
          onChange={(olay) => setAd(olay.target.value.toLowerCase().replace(/[\s_]+/g, "-"))}
        />
      </label>
      <label>
        <span>{m.neZaman}</span>
        <input
          className="inp"
          placeholder={m.neZamanIpucu}
          maxLength={240}
          value={neZaman}
          onChange={(olay) => setNeZaman(olay.target.value)}
        />
      </label>
      <label>
        <span>{m.metin}</span>
        <textarea
          className="inp"
          placeholder={m.metinIpucu}
          rows={6}
          value={metin}
          onChange={(olay) => setMetin(olay.target.value)}
        />
      </label>
      <div className="bcr-dugmeler">
        <button type="button" className="btn2 bcr-kucuk" onClick={onVazgec}>
          {m.vazgec}
        </button>
        <button type="submit" className="btn2 pri bcr-kucuk" disabled={eksik || bekliyor}>
          {m.kaydet}
        </button>
      </div>
    </form>
  );
}

interface GithubAramaProps {
  cekirdek: Cekirdek;
  bekliyor: boolean;
  suren: string | null;
  ekliler: ReadonlySet<string>;
  onEkle: (bulunan: FoundSkill) => void;
  onSayfaAc: (adres: string) => void;
  ilkSonuc?: FoundSkill[];
}

/** Nothing goes to GitHub until the user presses search. */
function GithubArama({
  cekirdek,
  bekliyor,
  suren,
  ekliler,
  onEkle,
  onSayfaAc,
  ilkSonuc,
}: GithubAramaProps) {
  const m = usePhoenixBeceriMetinleri();
  const [aranan, setAranan] = useState("");
  const [araniyor, setAraniyor] = useState(false);
  const [sonuc, setSonuc] = useState<FoundSkill[] | null>(ilkSonuc ?? null);
  const [hata, setHata] = useState<string | null>(null);

  const ara = async (olay: FormEvent) => {
    olay.preventDefault();
    if (araniyor || aranan.trim() === "") {
      return;
    }
    setAraniyor(true);
    setHata(null);
    setSonuc(null);
    try {
      const cevap = await cekirdek.istek({ method: "find_skills", params: { query: aranan } });
      if (cevap.type === "skills_found") {
        const { finds } = cevap;
        setSonuc(finds.outcome === "found" ? finds.skills : null);
        setHata(finds.outcome === "failed" ? m.aramaSorunu[finds.problem] : null);
      }
    } catch (sorun) {
      setHata(neden(sorun));
    } finally {
      setAraniyor(false);
    }
  };

  return (
    <div className="pbc-github">
      <form className="pbc-ara" onSubmit={(olay) => void ara(olay)}>
        <label className="bcr-ara">
          <Simge ad="search" boyut={15} />
          <input
            // biome-ignore lint/a11y/noAutofocus: the user has just asked to search here
            autoFocus
            type="search"
            aria-label={m.aramaKutusu}
            placeholder={m.aramaIpucu}
            maxLength={100}
            value={aranan}
            onChange={(olay) => setAranan(olay.target.value)}
          />
        </label>
        <button
          type="submit"
          className="btn2 pri bcr-kucuk"
          disabled={araniyor || bekliyor || aranan.trim() === ""}
        >
          {m.ara}
        </button>
        <span className="help">{m.aramaNotu}</span>
      </form>
      {araniyor && (
        <p className="help" role="status">
          {m.araniyor}
        </p>
      )}
      {hata && <KayitHatasi baslik={m.aranamadi} neden={hata} />}
      {sonuc?.length === 0 && (
        <p className="help" role="status">
          {m.bulunamadi}
        </p>
      )}
      {sonuc !== null && sonuc.length > 0 && (
        <>
          <p className="bcr-uyari" role="note">
            <Simge ad="alert" boyut={15} />
            <span>{m.baskasininMetni}</span>
          </p>
          <ul className="pbc-sonuclar" aria-label={m.aramaKutusu}>
            {sonuc.map((bulunan) => (
              <Bulunan
                key={bulunan.id}
                bulunan={bulunan}
                ekli={bulunan.taken || ekliler.has(bulunan.name)}
                iniyor={suren === bulunan.id}
                bekliyor={bekliyor}
                onEkle={() => onEkle(bulunan)}
                onSayfaAc={() => onSayfaAc(bulunan.page)}
              />
            ))}
          </ul>
        </>
      )}
    </div>
  );
}

interface BulunanProps {
  bulunan: FoundSkill;
  ekli: boolean;
  iniyor: boolean;
  bekliyor: boolean;
  onEkle: () => void;
  onSayfaAc: () => void;
}

/** Someone else's words, drawn as plain text and never as markup. */
function Bulunan({ bulunan, ekli, iniyor, bekliyor, onEkle, onSayfaAc }: BulunanProps) {
  const m = usePhoenixBeceriMetinleri();
  const [acik, setAcik] = useState(false);
  const { name, description, repository, stars, license, files, scripts } = bulunan;
  return (
    <li>
      <div className="pbc-bulunan">
        <div className="pcol">
          <b className="mono">{name}</b>
          {description !== "" && <span>{description}</span>}
          <span className="pbc-kunye">
            <button type="button" className="mono" title={m.sayfasi} onClick={onSayfaAc}>
              {repository}
            </button>
            <span>{m.yildiz(stars)}</span>
            <span>{license ?? m.lisansYok}</span>
            <span>{m.dosya(files)}</span>
          </span>
          {scripts > 0 && <span className="bcr-neden">{m.program(scripts)}</span>}
          {bulunan.hidden_text && <span className="bcr-neden">{m.gizliMetin}</span>}
        </div>
        <div className="ctl">
          <button
            type="button"
            className="btn2 bcr-kucuk"
            aria-expanded={acik}
            aria-label={`${acik ? m.metniGizle : m.metniGor}: ${name}`}
            onClick={() => setAcik(!acik)}
          >
            {acik ? m.metniGizle : m.metniGor}
          </button>
          {ekli ? (
            <Eklendi />
          ) : (
            !bulunan.hidden_text && (
              <button
                type="button"
                className="btn2 pri bcr-kucuk"
                aria-label={`${m.indirVeEkle}: ${name}`}
                aria-busy={iniyor || undefined}
                disabled={bekliyor}
                onClick={onEkle}
              >
                {m.indirVeEkle}
              </button>
            )
          )}
        </div>
      </div>
      {acik && <pre className="pbc-metin">{bulunan.text}</pre>}
    </li>
  );
}
