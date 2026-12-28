import { useState } from "react";
import { Logo } from "../ortak/Logo";
import { Simge } from "../ortak/Simge";
import { HAZIR_KOMUTLAR, type HazirKomutlar } from "./hazirKomutlar";
import { useEkMetinleri } from "./metinler";
import type { Ekler, GelenBildirim } from "./useEkler";
import type { Yapilacaklar } from "./yapilacaklar";
import "./adaEk.css";

/** The room the closed island takes for a notification. */
export const BILDIRIM_GENISLIK = 320;

/** Another program has a notification (v4c.py `ada_kartlar`). */
export function BildirimKarti({
  bildirim,
  onKapat,
}: {
  bildirim: GelenBildirim;
  onKapat: () => void;
}) {
  const m = useEkMetinleri();
  const { program, sayi, metin } = bildirim;
  return (
    <button type="button" className="ada-bas ek-bildirim" onClick={onKapat}>
      <Logo size={30} />
      <span className="ada-yazi" role="status">
        <b>{m.yeniBildirim(program, sayi)}</b>
        <span title={metin ?? undefined}>{metin ?? m.gizli}</span>
      </span>
      {metin === null && <Simge ad="lock" boyut={15} />}
    </button>
  );
}

const saat = (anMs: number, dil: string) =>
  new Intl.DateTimeFormat(dil, { timeStyle: "short" }).format(anMs);

/** The last copies; one click puts one back. */
export function PanoListesi({
  ekler,
  dil,
  onKopyalandi,
}: {
  ekler: Pick<Ekler, "kopyalar" | "kopyala" | "unut" | "hepsiniUnut">;
  dil: string;
  onKopyalandi: () => void;
}) {
  const m = useEkMetinleri();
  const { kopyalar } = ekler;
  const kopyala = (metin: string) =>
    ekler.kopyala(metin).then(onKopyalandi, (hata: unknown) => {
      console.error("phoenix: the copy was not put back", hata);
    });
  return (
    <section className="ek-liste" aria-label={m.pano}>
      <header>
        <b>{m.pano}</b>
        <span>{kopyalar.length === 0 ? m.panoBos : m.sonKopya(kopyalar.length)}</span>
        {kopyalar.length > 0 && (
          <button type="button" className="ek-yazi" onClick={ekler.hepsiniUnut}>
            {m.hepsiniUnut}
          </button>
        )}
      </header>
      {kopyalar.length > 0 && (
        <ul>
          {kopyalar.map(({ kimlik, metin, anMs }) => (
            <li key={kimlik}>
              {metin === null ? (
                <span className="ek-metin ek-soluk">{m.maskeli}</span>
              ) : (
                <button
                  type="button"
                  className="ek-metin mono"
                  title={m.kopyala}
                  onClick={() => void kopyala(metin)}
                >
                  {metin.trim()}
                </button>
              )}
              <span className="ek-soluk mono">{saat(anMs, dil)}</span>
              <button
                type="button"
                className="ek-sil"
                aria-label={m.unut}
                title={m.unut}
                onClick={() => ekler.unut(kimlik)}
              >
                <Simge ad="x" boyut={13} />
              </button>
            </li>
          ))}
        </ul>
      )}
    </section>
  );
}

/** The user's own short list. */
export function YapilacakListesi({ yapilacaklar }: { yapilacaklar: Yapilacaklar }) {
  const m = useEkMetinleri();
  const [yeni, setYeni] = useState("");
  const { liste } = yapilacaklar;
  const biten = liste.filter(({ bitti }) => bitti).length;
  return (
    <section className="ek-liste" aria-label={m.yapilacaklar}>
      <header>
        <b>{m.yapilacaklar}</b>
        <span>{liste.length === 0 ? m.listeBos : m.bittiSayisi(biten, liste.length)}</span>
      </header>
      {liste.length > 0 && (
        <ul>
          {liste.map(({ kimlik, metin, bitti }) => (
            <li key={kimlik}>
              <label className={bitti ? "ek-metin ek-bitti" : "ek-metin"} title={metin}>
                <input
                  type="checkbox"
                  checked={bitti}
                  onChange={() => yapilacaklar.isaretle(kimlik)}
                />
                <span className="ek-kutu" aria-hidden="true">
                  {bitti && <Simge ad="check" boyut={10} kalinlik={2.8} />}
                </span>
                <span>{metin}</span>
              </label>
              <button
                type="button"
                className="ek-sil"
                aria-label={`${m.sil}: ${metin}`}
                title={m.sil}
                onClick={() => yapilacaklar.sil(kimlik)}
              >
                <Simge ad="x" boyut={13} />
              </button>
            </li>
          ))}
        </ul>
      )}
      <form
        onSubmit={(olay) => {
          olay.preventDefault();
          if (yapilacaklar.ekle(yeni)) {
            setYeni("");
          }
        }}
      >
        <input
          type="text"
          aria-label={m.yeniSatir}
          placeholder={m.yeniSatir}
          value={yeni}
          onChange={(olay) => setYeni(olay.target.value)}
        />
        <button type="submit" className="ada-dugme" disabled={yeni.trim() === ""}>
          {m.ekle}
        </button>
      </form>
    </section>
  );
}

/** What Phoenix does at a click, without an agent. */
export function HazirListesi({
  hazir,
  onYapildi,
}: {
  hazir: Pick<HazirKomutlar, "yap">;
  onYapildi: () => void;
}) {
  const m = useEkMetinleri();
  return (
    <section className="ek-liste" aria-label={m.hazir}>
      <div className="ek-komutlar">
        {HAZIR_KOMUTLAR.map(({ ad, simge, istek }) => (
          <button
            key={ad}
            type="button"
            className="ada-dugme"
            onClick={() => void hazir.yap(istek).then((oldu) => oldu && onYapildi())}
          >
            <Simge ad={simge} boyut={14} />
            {m.komutlar[ad]}
          </button>
        ))}
      </div>
      <p>{m.ipucu}</p>
    </section>
  );
}
