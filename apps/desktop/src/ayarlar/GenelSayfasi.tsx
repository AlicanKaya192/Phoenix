import { useAyarMetinleri } from "./metinler";
import * as ornek from "./ornekVeri";
import { Acilir, Anahtar, Grup, Satir, Secim } from "./parcalar";

/**
 * The general page (v3b.py `general_page`). The core supports none of it yet,
 * so only the design-data mode draws it.
 */
export function GenelSayfasi() {
  const m = useAyarMetinleri();
  const izinKipleri = [
    { deger: "sor", ad: m.kabukKipleri.ask_always },
    { deger: "duzenle", ad: m.duzenlemeleriKabulEt },
    { deger: "plan", ad: m.plan },
  ] as const;
  return (
    <>
      <Grup baslik={m.uygulama}>
        <Satir ad={m.dil} aciklama={m.arayuzDili}>
          <Secim etiket={m.dil} secenekler={ornek.DILLER} secili="tr" />
        </Satir>
        <Satir ad={m.acilistaBaslat}>
          <Anahtar acik={false} etiket={m.acilistaBaslat} />
        </Satir>
        <Satir ad={m.arkaPlanda} aciklama={m.arkaPlandaAciklama}>
          <Anahtar acik etiket={m.arkaPlanda} />
        </Satir>
        <Satir ad={m.guncellemeler} aciklama={m.imzaAciklama}>
          <Acilir deger={m.sorSonraKur} />
        </Satir>
      </Grup>
      <Grup baslik={m.oturumlar}>
        <Satir ad={m.worktree} aciklama={m.worktreeAciklama}>
          <Anahtar acik etiket={m.worktree} />
        </Satir>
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
      </Grup>
      <Grup baslik={m.gizlilik}>
        <Satir ad={m.kullanimVerisi} aciklama={m.kullanimVerisiAciklama}>
          <Anahtar acik={false} etiket={m.kullanimVerisi} />
        </Satir>
        <Satir ad={m.cokmeRaporu}>
          <Anahtar acik={false} etiket={m.cokmeRaporu} />
        </Satir>
      </Grup>
    </>
  );
}
