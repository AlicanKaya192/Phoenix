import type { ReactNode } from "react";
import { useBildirimMetinleri } from "../bildirim/metinler";
import type { BildirimAyari } from "../bildirim/useBildirimler";
import { DikteAyari } from "../dikte/DikteAyari";
import { useDiscordMetinleri } from "../discord/metinler";
import type { DiscordAyari } from "../discord/useDiscordDurumu";
import { KayitAyari } from "../kayit/KayitAyari";
import { WebAyari } from "../onizleme/WebAyari";
import { TasimaAyari } from "../tasima/TasimaAyari";
import { DilSecici } from "./DilSecici";
import { useAyarMetinleri } from "./metinler";
import { Acilir, Anahtar, Grup, Satir, Secim } from "./parcalar";

interface GenelSayfasiProps {
  /** Whether Phoenix starts with the computer; `null` where that cannot be said. */
  acilistaBaslat: boolean | null;
  onAcilistaBaslat?: (acik: boolean) => void;
  /** The language list is drawn open; the design's sample shows it. */
  dilAcik?: boolean;
  /** Whether each new session gets a worktree; `null` until the core says. */
  worktree?: { acik: boolean; onDegistir: (acik: boolean) => void } | null;
  /** Whether a chat may be moved to another provider; the design has no row for it. */
  tasima?: { acik: boolean; onDegistir: (acik: boolean) => void; ilkSoru?: boolean } | null;
  /** Asked for after the design, which has no row for either. */
  bildirim?: BildirimAyari | null;
  discord?: DiscordAyari | null;
  /** The row that writes every chat out. */
  aktarma?: ReactNode;
  /** A change is being saved; the switch waits for the shell's answer. */
  bekliyor?: boolean;
  /** Why the last change was not saved, shown above the settings. */
  hata?: ReactNode;
  /** The rows nothing supports yet are drawn only in the design-data mode. */
  tumu: boolean;
}

/** The general page (v3b.py `general_page`); the live app has only the rows that work today. */
export function GenelSayfasi({
  acilistaBaslat,
  onAcilistaBaslat,
  dilAcik,
  worktree,
  tasima,
  bildirim,
  discord,
  aktarma,
  bekliyor = false,
  hata,
  tumu,
}: GenelSayfasiProps) {
  const m = useAyarMetinleri();
  const discordMetni = useDiscordMetinleri();
  const bildirimMetni = useBildirimMetinleri();
  const izinKipleri = [
    { deger: "sor", ad: m.kabukKipleri.ask_always },
    { deger: "duzenle", ad: m.duzenlemeleriKabulEt },
    { deger: "plan", ad: m.plan },
  ] as const;
  return (
    <>
      {hata}
      <Grup baslik={m.uygulama}>
        <Satir ad={m.dil} aciklama={m.arayuzDili}>
          <DilSecici ilkAcik={dilAcik} />
        </Satir>
        <DikteAyari key={m.dil} />
        {acilistaBaslat !== null && (
          <Satir ad={m.acilistaBaslat}>
            <Anahtar
              acik={acilistaBaslat}
              etiket={m.acilistaBaslat}
              onDegistir={onAcilistaBaslat}
              bekliyor={bekliyor}
            />
          </Satir>
        )}
        {bildirim && (
          <Satir ad={bildirimMetni.goster} aciklama={bildirimMetni.aciklama}>
            <Anahtar
              acik={bildirim.acik}
              etiket={bildirimMetni.goster}
              onDegistir={bildirim.onDegistir}
            />
          </Satir>
        )}
        {discord && (
          <Satir ad={discordMetni.goster} aciklama={discordMetni.gosterAciklama}>
            <Anahtar
              acik={discord.acik}
              etiket={discordMetni.goster}
              onDegistir={discord.onDegistir}
            />
          </Satir>
        )}
        {tumu && (
          <>
            <Satir ad={m.arkaPlanda} aciklama={m.arkaPlandaAciklama}>
              <Anahtar acik etiket={m.arkaPlanda} />
            </Satir>
            <Satir ad={m.guncellemeler} aciklama={m.imzaAciklama}>
              <Acilir deger={m.sorSonraKur} />
            </Satir>
          </>
        )}
      </Grup>
      {(tumu || worktree) && (
        <Grup baslik={m.oturumlar}>
          <KayitAyari />
          <Satir ad={m.worktree} aciklama={m.worktreeAciklama}>
            <Anahtar
              acik={worktree?.acik ?? true}
              etiket={m.worktree}
              onDegistir={worktree?.onDegistir}
              bekliyor={bekliyor}
            />
          </Satir>
          {tasima && <TasimaAyari {...tasima} bekliyor={bekliyor} />}
          {!tumu && <WebAyari />}
          {aktarma}
          {tumu && (
            <>
              <Satir ad={m.varsayilanIzinKipi}>
                <Secim etiket={m.varsayilanIzinKipi} secenekler={izinKipleri} secili="sor" />
              </Satir>
              <Satir ad={m.oturumGecmisi} aciklama={m.oturumGecmisiAciklama}>
                <button type="button" className="btn2">
                  {m.disaAktar}
                </button>
                <button type="button" className="btn2 danger">
                  {m.temizle}
                </button>
              </Satir>
            </>
          )}
        </Grup>
      )}
      {tumu && (
        <Grup baslik={m.gizlilik}>
          <Satir ad={m.kullanimVerisi} aciklama={m.kullanimVerisiAciklama}>
            <Anahtar acik={false} etiket={m.kullanimVerisi} />
          </Satir>
          <Satir ad={m.cokmeRaporu}>
            <Anahtar acik={false} etiket={m.cokmeRaporu} />
          </Satir>
        </Grup>
      )}
    </>
  );
}
