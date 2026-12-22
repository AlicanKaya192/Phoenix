import type { CSSProperties } from "react";
import { Avatar } from "../ortak/Avatar";
import { AJAN_ADLARI, type AjanTuru, AVATAR_HARFI, AVATAR_RENGI } from "../ortak/ajanlar";
import { IkincilDugme } from "../ortak/Dugme";
import { Simge, type SimgeAdi } from "../ortak/Simge";
import type { AgentReport } from "../protokol/uretilen/AgentReport";
import { GirisNotu, ProjeKlasoru, Tanitim } from "../sohbet/IlkAcilis";
import { useSohbetMetinleri } from "../sohbet/metinler";
import type { SohbetMetinleri } from "../sohbet/metinler/tr";
import "./baglanti.css";
import { useBaglantiMetinleri } from "./metinler";
import type { BaglantiMetinleri } from "./metinler/tr";

/** Each CLI's own pages; Phoenix only opens them and never installs or updates a CLI. */
export const KURULUM_SAYFASI: Record<AjanTuru, { kurulum: string; guncelleme: string }> = {
  claude: {
    kurulum: "https://code.claude.com/docs/en/setup#install-claude-code",
    guncelleme: "https://code.claude.com/docs/en/setup#update-claude-code",
  },
  codex: {
    kurulum: "https://developers.openai.com/codex/cli",
    guncelleme: "https://developers.openai.com/codex/cli",
  },
};

type Hal = "hazir" | "giris" | "yok" | "eski" | "yeni" | "bulunamadi";

const HAL_SIMGESI: Record<Hal, SimgeAdi> = {
  hazir: "check",
  giris: "key",
  yok: "indir",
  eski: "alert",
  yeni: "info",
  bulunamadi: "search",
};

/** What one card shows; its button is the only thing to do about that state. */
export interface Kart {
  harf: string;
  /** A colour token, such as `var(--claude)`. */
  renk: string;
  ad: string;
  surum: string;
  hal: Hal;
  durumMetni: string;
  metin: string;
  dugme: { metin: string; simge?: SimgeAdi; birincil?: boolean; onClick?: () => void };
}

interface Eylemler {
  /** Opens the CLI's own sign-in screen in a terminal. */
  onGiris: (ajan: AjanTuru) => void;
  onSayfaAc: (adres: string) => void;
  /** Starts new sessions with this agent, its warning accepted if it has one. */
  onBasla: (ajan: AjanTuru) => void;
}

function ajanKarti(
  { agent, state, version }: AgentReport,
  m: BaglantiMetinleri,
  sohbet: SohbetMetinleri,
  { onGiris, onSayfaAc, onBasla }: Eylemler,
): Kart {
  const { ad, urun } = AJAN_ADLARI[agent];
  const ortak = { harf: AVATAR_HARFI[agent], renk: AVATAR_RENGI[agent], ad: urun };
  const sayfa = KURULUM_SAYFASI[agent];
  switch (state.status) {
    case "ready":
      return {
        ...ortak,
        surum: version ? `${version} · ${m.girisYapildi}` : m.girisYapildi,
        hal: "hazir",
        durumMetni: m.hazir,
        metin: m.hazirMetni,
        dugme: {
          metin: m.basla(ad),
          simge: "arrow",
          birincil: true,
          onClick: () => onBasla(agent),
        },
      };
    case "login_required":
      return {
        ...ortak,
        surum: version ? sohbet.surumBulundu(version) : sohbet.ajanBulundu,
        hal: "giris",
        durumMetni: m.girisGerekli,
        metin: m.girisMetni(urun),
        dugme: {
          metin: sohbet.terminaliAc,
          simge: "term",
          birincil: true,
          onClick: () => onGiris(agent),
        },
      };
    case "cli_missing":
      return {
        ...ortak,
        surum: m.pathteYok,
        hal: "yok",
        durumMetni: m.kuruluDegil,
        metin: m.yokMetni,
        dugme: {
          metin: sohbet.kurulumSayfasi,
          simge: "globe",
          onClick: () => onSayfaAc(sayfa.kurulum),
        },
      };
    case "version_unsupported":
      return {
        ...ortak,
        surum: sohbet.surumBulundu(state.installed),
        hal: "eski",
        durumMetni: m.desteklenmiyor,
        metin: m.eskiMetni(state.installed, state.minimum),
        dugme: {
          metin: m.nasilGuncellerim,
          simge: "info",
          onClick: () => onSayfaAc(sayfa.guncelleme),
        },
      };
    case "version_untested":
      return {
        ...ortak,
        surum: sohbet.surumBulundu(state.installed),
        hal: "yeni",
        durumMetni: m.denenmemis,
        metin: m.yeniMetni(state.newest_known),
        dugme: { metin: m.uyariylaBaglan, onClick: () => onBasla(agent) },
      };
  }
}

interface BaglantiKartlariProps extends Eylemler {
  raporlar: readonly AgentReport[];
  /** Cards nothing reports yet; the design's sample data has one for local models. */
  ekKartlar?: readonly Kart[];
  /** Whether there are sessions to go back to; without any, this is the first run. */
  oturumVar: boolean;
  onYenidenTara: () => void;
  onKlasorSec: () => void;
}

/** The new session page while no agent can be used: what each one still needs. */
export function BaglantiKartlari({
  raporlar,
  ekKartlar = [],
  oturumVar,
  onYenidenTara,
  onKlasorSec,
  ...eylemler
}: BaglantiKartlariProps) {
  const m = useBaglantiMetinleri();
  const sohbet = useSohbetMetinleri();
  const kartlar = [...raporlar.map((rapor) => ajanKarti(rapor, m, sohbet, eylemler)), ...ekKartlar];
  const baslik = oturumVar ? m.baslik : m.ilkBaslik;
  const kopuk = oturumVar && raporlar.every((rapor) => rapor.state.status !== "ready");
  return (
    <>
      {!oturumVar && <Tanitim />}
      {kopuk && (
        <div className="bag-kopuk">
          <Simge ad="alert" boyut={18} renk="var(--warn)" />
          <div className="pcol">
            <b>{m.kopukBaslik}</b>
            <span>{m.kopukAciklama}</span>
          </div>
        </div>
      )}
      <section className="sgrp bag-bolum" aria-label={baslik}>
        <h3>
          {baslik}
          <span className="sp" />
          <button type="button" className="lnk" onClick={onYenidenTara}>
            <Simge ad="yenile" boyut={13} kalinlik={2} />
            {sohbet.yenidenTara}
          </button>
        </h3>
        <div className="bag-kartlar">
          {kartlar.map((kart) => (
            <BaglantiKarti key={kart.ad} kart={kart} />
          ))}
        </div>
      </section>
      <GirisNotu />
      {!oturumVar && <ProjeKlasoru onKlasorSec={onKlasorSec} />}
    </>
  );
}

const AVATAR_BOYUTU = 40;

function BaglantiKarti({ kart }: { kart: Kart }) {
  const { harf, renk, ad, surum, hal, durumMetni, metin, dugme } = kart;
  const yanik = hal === "hazir";
  return (
    <article
      className={yanik ? "bag-kart bag-yanik" : "bag-kart"}
      style={yanik ? ({ "--c": renk } as CSSProperties) : undefined}
      aria-label={ad}
    >
      <div className="bag-kim">
        {yanik ? (
          <span className="bag-kor">
            <Avatar harf={harf} renk={renk} boyut={AVATAR_BOYUTU} halka="transparent" />
          </span>
        ) : (
          <span className="av bag-hol" aria-hidden="true">
            {harf}
          </span>
        )}
        <div className="pcol">
          <b>{ad}</b>
          <span className="mono">{surum}</span>
        </div>
      </div>
      <span className={`bag-durum bag-${hal}`}>
        <Simge ad={HAL_SIMGESI[hal]} boyut={14} kalinlik={2} />
        {durumMetni}
      </span>
      <p>{metin}</p>
      <IkincilDugme
        simge={dugme.simge}
        cesit={dugme.birincil ? "birincil" : "normal"}
        etiket={`${ad}: ${dugme.metin}`}
        onClick={dugme.onClick}
      >
        {dugme.metin}
      </IkincilDugme>
    </article>
  );
}
