import { Fragment, type ReactNode, useId } from "react";
import { Anahtar, Grup, Satir } from "../ayarlar/parcalar";
import { SimgeDugmesi } from "../ortak/Dugme";
import { Simge } from "../ortak/Simge";
import { KilitBaglami, KilitNedeni } from "../politika/KilitNedeni";
import { useKilitler } from "../politika/kilitler";
import type { McpServer } from "../protokol/uretilen/McpServer";
import { useTarihMetni } from "../uygulama/tarihMetni";
import { ucMetni } from "./komut";
import { useMcpMetinleri } from "./metinler";
import "./mcp.css";

interface McpSayfasiProps {
  sunucular: readonly McpServer[];
  simdi: Date;
  bekliyor?: boolean;
  /** Why something did not work. */
  hata?: ReactNode;
  onEkle?: () => void;
  onIceAktar?: () => void;
  onDuzenle?: (sunucu: McpServer) => void;
  onDene?: (sunucu: McpServer) => void;
  /** Shows what the user is to say yes to before the server is switched on. */
  onIncele?: (sunucu: McpServer) => void;
  onAnahtar?: (sunucu: McpServer, acik: boolean) => void;
  onHesap?: () => void;
  /** Connects an account to a server at an address, or again. */
  onBagla?: (sunucu: McpServer) => void;
  onKes?: (sunucu: McpServer) => void;
  onKaldir?: (sunucu: McpServer) => void;
  /** Set only by the design-data mode: what the design draws and this version does not have. */
  tasarim?: McpTasarimEki;
}

/** The design also writes servers to files of the CLIs and of projects. */
export interface McpTasarimEki {
  politika: string;
  dosyaSutunu: string;
  /** The file each server is in, by its id. */
  dosyalar: Readonly<Record<string, string>>;
  satirlar: ReactNode;
}

/** The MCP servers the agents may use (v5c.py `mcp_liste`). */
export function McpSayfasi({
  sunucular,
  simdi,
  bekliyor = false,
  hata,
  onEkle,
  onIceAktar,
  onDuzenle,
  onDene,
  onIncele,
  onAnahtar,
  onHesap,
  onBagla,
  onKes,
  onKaldir,
  tasarim,
}: McpSayfasiProps) {
  const m = useMcpMetinleri();
  const tarih = useTarihMetni(simdi);
  const { mcp: kilit } = useKilitler();
  const neden = useId();
  const acik = sunucular.filter((sunucu) => sunucu.enabled).length;

  const sonDeneme = ({ endpoint, last_trial, account }: McpServer): string => {
    if (account !== "none") {
      return "";
    }
    if (endpoint.kind === "address") {
      return m.denenemez;
    }
    if (!last_trial) {
      return m.denenmedi;
    }
    const zaman = tarih(last_trial.at_ms);
    return last_trial.tools === null ? m.cevapYok(zaman) : m.aracSayisi(last_trial.tools, zaman);
  };

  return (
    <>
      <div className="mcp-ust">
        <div>
          <h2>{m.sunucular}</h2>
          <p>{m.ozet(sunucular.length, acik)}</p>
          {kilit !== null && <KilitNedeni kimlik={neden}>{kilit}</KilitNedeni>}
        </div>
        <span className="sp" />
        {tasarim && (
          <span className="mcp-kilit">
            <Simge ad="lock" boyut={12} />
            {tasarim.politika}
          </span>
        )}
        <button type="button" className="btn2" onClick={onIceAktar}>
          <Simge ad="file" boyut={14} />
          {m.iceAktar}
        </button>
        <button type="button" className={onHesap ? "btn2" : "btn2 pri"} onClick={onEkle}>
          <Simge ad="plus" boyut={15} kalinlik={2} />
          {m.sunucuEkle}
        </button>
        {onHesap && (
          <button type="button" className="btn2 pri" onClick={onHesap}>
            <Simge ad="fis" boyut={15} />
            {m.hesapBagla}
          </button>
        )}
      </div>
      {hata}
      {sunucular.length === 0 ? (
        <div className="sgbox mcp-bos" role="status">
          <b>{m.bos}</b>
          <span>{m.bosAciklama}</span>
        </div>
      ) : (
        <div className="sgbox mcp-kutu">
          <table className="mcp-tablo" data-dosyali={tasarim ? true : undefined}>
            <thead>
              <tr>
                <th scope="col">{m.sutunSunucu}</th>
                {tasarim && <th scope="col">{tasarim.dosyaSutunu}</th>}
                <th scope="col">{m.sutunDurum}</th>
                <th scope="col">{m.sutunDeneme}</th>
                <th scope="col">
                  <span className="mcp-gizli">{m.sutunEylem}</span>
                </th>
              </tr>
            </thead>
            <tbody>
              {sunucular.map((sunucu) => {
                const onayli = sunucu.approval === "approved";
                const eksik = sunucu.variables.filter((degisken) => !degisken.has_value);
                const degisti = sunucu.approval === "changed";
                const bitti = sunucu.account === "ended";
                return (
                  <Fragment key={sunucu.id}>
                    <tr>
                      <td>
                        <button
                          type="button"
                          className="mcp-ad"
                          aria-label={m.duzenleAdi(sunucu.name)}
                          title={ucMetni(sunucu.endpoint)}
                          onClick={() => onDuzenle?.(sunucu)}
                        >
                          <b className="mono">{sunucu.name}</b>
                          <span className="mono">{ucMetni(sunucu.endpoint)}</span>
                        </button>
                      </td>
                      {tasarim && <td className="mcp-dosya">{tasarim.dosyalar[sunucu.id]}</td>}
                      <td>
                        <span className={onayli ? "pill mcp-onayli" : "pill mcp-onaysiz"}>
                          {!onayli
                            ? m.onaysiz
                            : sunucu.account === "none"
                              ? m.onayli
                              : m.hesapBagli}
                        </span>
                      </td>
                      <td className="mcp-deneme">{sonDeneme(sunucu)}</td>
                      <td>
                        <span className="mcp-eylem">
                          {sunucu.endpoint.kind === "command" && (
                            <button
                              type="button"
                              className="btn2 mcp-kucuk"
                              aria-label={m.deneAdi(sunucu.name)}
                              aria-describedby={kilit === null ? undefined : neden}
                              disabled={kilit !== null}
                              onClick={() => onDene?.(sunucu)}
                            >
                              {m.dene}
                            </button>
                          )}
                          {onBagla && sunucu.endpoint.kind === "address" && !bitti && (
                            <button
                              type="button"
                              className="btn2 mcp-kucuk"
                              aria-label={
                                sunucu.account === "none"
                                  ? m.baglaAdi(sunucu.name)
                                  : m.baglantiyiKesAdi(sunucu.name)
                              }
                              disabled={kilit !== null && sunucu.account === "none"}
                              onClick={() =>
                                sunucu.account === "none" ? onBagla(sunucu) : onKes?.(sunucu)
                              }
                            >
                              {sunucu.account === "none" ? m.hesapBagla : m.baglantiyiKes}
                            </button>
                          )}
                          <KilitBaglami value={kilit === null ? null : neden}>
                            <Anahtar
                              acik={sunucu.enabled}
                              etiket={sunucu.name}
                              bekliyor={bekliyor}
                              onDegistir={(yeni) => onAnahtar?.(sunucu, yeni)}
                            />
                          </KilitBaglami>
                          {onKaldir && (
                            <SimgeDugmesi
                              simge="cop"
                              boyut={15}
                              etiket={m.kaldirAdi(sunucu.name)}
                              onClick={() => onKaldir(sunucu)}
                            />
                          )}
                        </span>
                      </td>
                    </tr>
                    {(degisti || bitti || eksik.length > 0) && (
                      <tr className="mcp-uyari">
                        <td colSpan={tasarim ? 5 : 4}>
                          <span>
                            <Simge ad="alert" boyut={14} />
                            <span>
                              {eksik.length > 0
                                ? m.degerYok(eksik.map(({ name }) => name).join(", "))
                                : bitti
                                  ? m.hesapBitti
                                  : m.degisti}
                            </span>
                            <button
                              type="button"
                              className="btn2 mcp-kucuk"
                              onClick={() =>
                                (eksik.length > 0 ? onDuzenle : bitti ? onBagla : onIncele)?.(
                                  sunucu,
                                )
                              }
                            >
                              {eksik.length > 0
                                ? m.degeriGir
                                : bitti
                                  ? m.yenidenBagla
                                  : m.inceleVeOnayla}
                            </button>
                          </span>
                        </td>
                      </tr>
                    )}
                  </Fragment>
                );
              })}
            </tbody>
          </table>
        </div>
      )}
      <Grup baslik={m.neredeDurur}>
        {tasarim ? tasarim.satirlar : <Satir ad={m.tanimlar} aciklama={m.tanimlarAciklama} />}
        <Satir ad={m.sirlar} aciklama={m.sirlarAciklama}>
          <span className="pill">{m.herZamanAcik}</span>
        </Satir>
      </Grup>
      <div className="note2">
        <Simge ad="shield" boyut={14} />
        <span>{m.not}</span>
      </div>
      {!tasarim && (
        <div className="note2">
          <Simge ad="info" boyut={14} />
          <span>
            {m.sonrakiOturum} {m.kimlereVerilir}
          </span>
        </div>
      )}
    </>
  );
}
