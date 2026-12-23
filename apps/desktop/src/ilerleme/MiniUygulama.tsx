import { useMemo } from "react";
import type { MiniUygulama as MiniUygulamaVerisi } from "../durum/sohbet";
import { Simge } from "../ortak/Simge";
import { cerceveBelgesi } from "./cerceveBelgesi";
import "../sohbet/sohbet.css";
import "./ilerleme.css";
import { useIlerlemeMetinleri } from "./metinler";
import { useCerceveTemasi } from "./useCerceveTemasi";
import { useSaniyeliSaat } from "./useSaniyeliSaat";

/** A page the agent shows, in a frame that may do nothing at all. */
export function MiniUygulama({ uygulama }: { uygulama: MiniUygulamaVerisi }) {
  const m = useIlerlemeMetinleri();
  const saat = useSaniyeliSaat();
  const tema = useCerceveTemasi();
  const { baslik, sayfa, yukseklik, baglantiCikarildi, anMs } = uygulama;
  const belge = useMemo(() => cerceveBelgesi(sayfa, tema), [sayfa, tema]);

  return (
    <section className="ile-app" aria-label={baslik}>
      <div className="ile-app-bas">
        <Simge ad="cerceve" boyut={15} />
        <b>{baslik}</b>
        <span className="tag">{m.ajanIcerigi}</span>
        <span className="sp" />
        <span className="pill">{m.agYok}</span>
        <span className="pill">{m.dosyaYok}</span>
        <span className="pill">{m.izinYok}</span>
      </div>
      {/* A new frame for every page: loading another into this one would leave the last in the window's history. */}
      <iframe
        key={belge}
        className="ile-cerceve"
        title={m.sayfa(baslik)}
        sandbox=""
        referrerPolicy="no-referrer"
        srcDoc={belge}
        height={yukseklik}
      />
      {baglantiCikarildi ? (
        <div className="ile-app-son ile-uyari">
          <Simge ad="alert" boyut={13} />
          <span>{m.engellendi}</span>
          <span className="sp" />
          <span className="mono">{saat(anMs)}</span>
        </div>
      ) : (
        <div className="ile-app-son">
          <Simge ad="lock" boyut={13} />
          <span>{m.yalitilmis}</span>
        </div>
      )}
    </section>
  );
}
