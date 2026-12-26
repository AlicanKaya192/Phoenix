import { Simge } from "../ortak/Simge";
import type { PluginAbout } from "../protokol/uretilen/PluginAbout";
import type { PluginRefusal } from "../protokol/uretilen/PluginRefusal";
import { useEklentiMetinleri } from "./metinler";
import type { EklentiMetinleri } from "./metinler/tr";

interface Istek {
  anahtar: string;
  ad: string;
  /** What is to be said of it beside its name; `kotu` when nothing holds the plugin to it. */
  not?: string;
  kotu?: boolean;
  verildi: boolean;
}

/** What the user lets it do; `null` before it was asked. */
export interface Izinler {
  okur: boolean;
  yazar: boolean;
}

function istekler(
  m: EklentiMetinleri,
  about: PluginAbout,
  degerler: readonly string[],
  izinler: Izinler | null,
): Istek[] {
  const { listener, tools, agent, sites } = about;
  const sorulan = (anahtar: string, ad: string, verildi: boolean | undefined): Istek => ({
    anahtar,
    ad,
    verildi: verildi !== false,
    not: verildi === false ? m.izinYok : undefined,
  });
  return [
    ...(listener && listener.kinds.length > 0
      ? [
          {
            anahtar: "olay",
            ad: m.istek.olay(listener.kinds.map((olay) => m.olaylar[olay]).join(", ")),
            verildi: true,
          },
        ]
      : []),
    ...(listener?.reads ? [sorulan("okur", m.istek.okur, izinler?.okur)] : []),
    ...(listener?.writes ? [sorulan("yazar", m.istek.yazar, izinler?.yazar)] : []),
    ...(tools ? [{ anahtar: "arac", ad: m.istek.arac, verildi: true }] : []),
    ...(agent
      ? [{ anahtar: "ajan", ad: m.istek.ajan, not: m.ajan.sormayabilir, kotu: true, verildi: true }]
      : []),
    ...degerler.map((ad) => ({ anahtar: `deger ${ad}`, ad: m.istek.deger(ad), verildi: true })),
    ...sites.map((site) => ({
      anahtar: `site ${site}`,
      ad: m.istek.site(site),
      not: m.zorlanamaz,
      kotu: true,
      verildi: true,
    })),
  ];
}

interface EklentiIstekleriProps {
  about: PluginAbout;
  degerler: readonly string[];
  izinler?: Izinler | null;
  /** In a column, as the dialogs have it, instead of as small marks beside each other. */
  alt?: boolean;
}

/** What a plugin asks for (v5c.py `izin_hapi` and `eklenti_kur`). */
export function EklentiIstekleri({
  about,
  degerler,
  izinler = null,
  alt = false,
}: EklentiIstekleriProps) {
  const m = useEklentiMetinleri();
  return (
    <ul className={alt ? "ekl-istekler" : "ekl-haplar"} aria-label={m.istekler}>
      {istekler(m, about, degerler, izinler).map((istek) => (
        <li
          key={istek.anahtar}
          data-kotu={istek.kotu || undefined}
          data-yok={!istek.verildi || undefined}
        >
          <Simge
            ad={istek.kotu ? "alert" : istek.verildi ? "check" : "x"}
            boyut={alt ? 14 : 12}
            kalinlik={2}
          />
          <span>{istek.ad}</span>
          {istek.not && <span className="ekl-not">{istek.not}</span>}
        </li>
      ))}
    </ul>
  );
}

/** Why the core changed nothing. */
export function retMetni(m: EklentiMetinleri, politika: string, neden: PluginRefusal): string {
  switch (neden.reason) {
    case "locked_by_policy":
      return politika;
    case "file_not_understood":
      return m.retAyrinti.file_not_understood(neden.why);
    case "command_invalid":
      return m.retAyrinti.command_invalid(neden.command);
    case "value_name_invalid":
      return m.retAyrinti.value_name_invalid(neden.name);
    case "value_missing":
      return m.retAyrinti.value_missing(neden.name);
    case "link_inside":
      return m.retAyrinti.link_inside(neden.file);
    case "changed":
      return m.retAyrinti.changed(neden.file);
    default:
      return m.ret[neden.reason];
  }
}
