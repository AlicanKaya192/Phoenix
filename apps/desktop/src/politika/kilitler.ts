import { createContext, useContext } from "react";
import { useTarayiciMetinleri } from "../ajanTarayicisi/metinler";
import { useAyarMetinleri } from "../ayarlar/metinler";
import { useBitisMetinleri } from "../bitisBildirimi/metinler";
import { useCodexIzinMetinleri } from "../codexIzinleri/metinler";
import { useGozlemciMetinleri } from "../gozlemci/metinler";
import { useHafizaMetinleri } from "../hafiza/metinler";
import { useKopruMetinleri } from "../kopru/metinler";
import { useBirlestirmeMetinleri } from "../oda/birlestirme/metinler";
import type { AjanTuru } from "../ortak/ajanlar";
import type { PolicyLimits } from "../protokol/uretilen/PolicyLimits";
import type { PolicyReport } from "../protokol/uretilen/PolicyReport";
import { useWebSayfasiMetinleri } from "../webSayfasi/metinler";
import { useYerelApiMetinleri } from "../yerelApi/metinler";
import { usePolitikaMetinleri } from "./metinler";

/** What the core said about the policy file; `null` while it has not answered. */
export const PolitikaBaglami = createContext<PolicyReport | null>(null);

/** What the policy file can hold down. */
export type Kilit =
  | "kabuk"
  | "dosya"
  | "codexOnay"
  | "codexYazma"
  | "izinKurali"
  | "kayit"
  | "saglayici"
  | "yerel"
  | "tasima"
  | "vault"
  | "hafiza"
  | "mcp"
  | "kuyruk"
  | "uzak"
  | "tetikleyici"
  | "rutin"
  | "eklenti"
  | "bilgisayar"
  | "ajanTarayicisi"
  | "yerelApi"
  | "webSayfasi"
  | "kopru"
  | "bitisBildirimi"
  | "gozlemci"
  | "ag";

/** Why each setting is locked, in the user's words; `null` for one that is not. */
export type Kilitler = Record<Kilit, string | null>;

export const SAGLAYICILAR: readonly AjanTuru[] = ["claude", "codex", "gemini", "local", "plugin"];

/** `PolicyLimits::widest()` of the core: what holds without a file. */
export const SINIRSIZ: PolicyLimits = {
  shell_mode: "never_ask",
  file_mode: "free_in_project",
  codex: { approval: "never", write_scope: "everywhere" },
  allow_rules: true,
  saved_rules: true,
  providers: [...SAGLAYICILAR],
  moving_chats: true,
  vault_for_agents: true,
  memory_for_agents: true,
  mcp_servers: true,
  merge_queue: true,
  remote_access: true,
  triggers: true,
  routines: true,
  plugins: true,
  computer_use: true,
  agent_browser: true,
  local_api: true,
  web_page: true,
  bridge: true,
  finish_notice: true,
  watcher: true,
  network: "on",
};

/**
 * The window only shows the locks. The core holds to the limits whatever is
 * asked of it, and it already answers with what is left of each setting.
 */
export function useKilitler(): Kilitler {
  const politika = useContext(PolitikaBaglami);
  const m = usePolitikaMetinleri();
  const ayar = useAyarMetinleri();
  const codex = useCodexIzinMetinleri();
  const hafiza = useHafizaMetinleri();
  const kuyruk = useBirlestirmeMetinleri();
  const yerelApi = useYerelApiMetinleri();
  const webSayfasi = useWebSayfasiMetinleri();
  const kopru = useKopruMetinleri();
  const bitis = useBitisMetinleri();
  const gozlemci = useGozlemciMetinleri();
  const tarayici = useTarayiciMetinleri();
  const limits = politika?.limits ?? SINIRSIZ;
  const bozuk = politika?.state.kind === "broken";
  const neden = (izinli: boolean, metin: string): string | null =>
    izinli ? null : bozuk ? m.enSiki : metin;

  const { shell_mode, file_mode, network, providers } = limits;
  const { approval, write_scope } = limits.codex;
  // Why no agent works at all has to be said, whatever the reason for it.
  const hicbiri = bozuk ? `${m.enSiki} ${m.hicbiri}` : m.hicbiri;
  return {
    kabuk: neden(shell_mode === "never_ask", m.enYuksekMod(ayar.kabukKipleri[shell_mode])),
    dosya: neden(file_mode === "free_in_project", m.enYuksekMod(ayar.dosyaKipleri[file_mode])),
    codexOnay: neden(approval === "never", m.enCok(codex.onay[approval].ad)),
    codexYazma: neden(write_scope === "everywhere", m.enCok(codex.yazma[write_scope].ad)),
    izinKurali: neden(limits.allow_rules, m.izinVermez(ayar.kararlar.allow)),
    kayit: neden(limits.saved_rules, m.kapatir.kayit),
    saglayici:
      providers.length === 0
        ? hicbiri
        : neden(providers.length === SAGLAYICILAR.length, m.yalnizBunlar),
    yerel: neden(providers.includes("local"), m.kapatir.yerel),
    tasima: neden(limits.moving_chats, m.kapatir.tasima),
    vault: neden(limits.vault_for_agents, m.kapatir.vault),
    hafiza: neden(limits.memory_for_agents, hafiza.politika),
    mcp: neden(limits.mcp_servers, m.kapatir.mcp),
    kuyruk: neden(limits.merge_queue, kuyruk.politika),
    uzak: neden(limits.remote_access, m.kapatir.uzak),
    tetikleyici: neden(limits.triggers, m.kapatir.tetikleyici),
    rutin: neden(limits.routines, m.kapatir.rutin),
    eklenti: neden(limits.plugins, m.kapatir.eklenti),
    bilgisayar: neden(limits.computer_use, m.kapatir.bilgisayar),
    ajanTarayicisi: neden(limits.agent_browser, tarayici.politika),
    yerelApi: neden(limits.local_api, yerelApi.politika),
    webSayfasi: neden(limits.web_page, webSayfasi.politika),
    kopru: neden(limits.bridge, kopru.politika),
    bitisBildirimi: neden(limits.finish_notice, bitis.politika),
    gozlemci: neden(limits.watcher, gozlemci.politika),
    ag: neden(network === "on", network === "ask" ? m.izinVermez(ayar.acik) : m.enCok(ayar.kapali)),
  };
}
