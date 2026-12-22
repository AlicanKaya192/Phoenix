import { Grup } from "../ayarlar/parcalar";
import { SimgeDugmesi } from "../ortak/Dugme";
import { DuzenlemeSatiri, KisayolSatiri, OnayKomutlari, SayfaNotu } from "./KisayollarSayfasi";
import { KomutPaleti, type PaletSatiri } from "./KomutPaleti";
import { useKomutMetinleri } from "./metinler";

const ETKISIZ = () => {};

/** The design's palette, with commands of parts that are not built yet. */
const SATIRLAR: readonly PaletSatiri[] = [
  {
    kimlik: "worktree-ac",
    simge: "branch",
    ad: "Yeni worktree aç",
    yer: "Oturum › Worktree",
    tuslar: ["Ctrl", "Shift", "W"],
  },
  {
    kimlik: "worktree-oda",
    simge: "grid",
    ad: "Worktree'leri kontrol odasında göster",
    yer: "Görünüm › Kontrol odası",
    tuslar: [],
  },
  {
    kimlik: "worktree-terminal",
    simge: "term",
    ad: "Worktree klasöründe terminal aç",
    yer: "Görünüm › Terminal",
    tuslar: [],
  },
  {
    kimlik: "worktree-kaldir",
    simge: "x",
    ad: "Worktree'yi kaldır",
    yer: "Oturum › Worktree",
    tuslar: [],
  },
];

export function PaletOrnegi() {
  return (
    <KomutPaleti satirlar={SATIRLAR} ilkSorgu="worktree" onCalistir={ETKISIZ} onKapat={ETKISIZ} />
  );
}

/** The shortcuts page while a taken shortcut is refused. */
export function KisayollarOrnegi() {
  const m = useKomutMetinleri();
  const satir = (ad: string, ...tuslar: string[]) => (
    <KisayolSatiri ad={ad} tuslar={tuslar}>
      <SimgeDugmesi simge="edit" boyut={14} etiket={m.degistir(ad)} />
    </KisayolSatiri>
  );
  return (
    <>
      <Grup baslik="Genel">
        {satir("Yeni oturum", "Ctrl", "N")}
        {satir("Ara", "Ctrl", "K")}
        {satir("Komut paleti", "Ctrl", "Shift", "P")}
        {satir("Ayarlar", "Ctrl", ",")}
      </Grup>
      <Grup baslik="Görünüm">
        <DuzenlemeSatiri
          ad="Terminali aç ya da kapat"
          red={{ tuslar: ["Ctrl", "K"], neden: m.cakisiyor("Ctrl K", "Ara") }}
          onTus={ETKISIZ}
          onIptal={ETKISIZ}
        />
        {satir("Kontrol odası", "Ctrl", "Shift", "K")}
      </Grup>
      <OnayKomutlari />
      <Grup baslik="Ses">{satir("Bas-konuş", "Ctrl", "Alt", "Boşluk")}</Grup>
      <SayfaNotu />
    </>
  );
}
