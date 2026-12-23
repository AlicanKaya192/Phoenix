/** The command palette and the shortcuts page (v5b.py `palet`); most commands take their name from the menu they are in. */
export const tr = {
  palet: "Komut paleti",
  yerTutucu: "Komut ara",
  komutlar: "Komutlar",
  menudekiYeri: "menüdeki yeri",
  yok: "Eşleşen komut yok.",
  onayNotu: "Onay veren komutlar palette yoktur; izin yalnızca kartın kendisinden verilir.",
  gez: "gez",
  calistir: "çalıştır",
  yerler: { oturumMenusu: "Oturum menüsü", baslik: "Sohbet başlığı", cevapAlti: "Cevabın altı" },
  bolmeyeGec: "Rakamla bölmeye geç",
  /** Why a command cannot run now. */
  engeller: {
    sohbeteDon: "Önce sohbete dön",
    zatenAcik: "Zaten açık",
    oturumYok: "Açık oturum yok",
    klasorYok: "Bu oturumun klasörü bilinmiyor",
    turSuruyor: "Ajan çalışırken yapılamaz",
    saltOkunur: "Bu oturum yalnızca okunur",
    tekBolme: "Yalnızca bir bölme açık",
    bosBolme: "Bu bölme zaten boş",
  },

  gruplar: { genel: "Genel", gorunum: "Görünüm", oturum: "Oturum" },
  degistir: (ad: string) => `${ad}: kısayolu değiştir`,
  atanmadi: "kısayol yok",
  tuslaraBas: "Yeni tuşlara bas",
  varsayilan: "Varsayılan",
  /** `tuslar` such as "Ctrl K". */
  cakisiyor: (tuslar: string, ad: string) =>
    `${tuslar}, "${ad}" komutunda kullanılıyor; kaydedilmedi.`,
  kabulEdilmez: {
    yalin: "Ctrl ya da Alt ile birlikte bas; tek başına bu tuş yazı yazar.",
    ayrilmis: "Enter, Esc ve Tab kısayol olamaz; pencerelerde ve yazarken kullanılır.",
    sistem: "Bu tuşları işletim sistemi kullanır.",
    duzenleme: "Bu tuşlar yazıyı düzenlemek için kullanılır.",
    taninmadi: "Bu tuş kısayol olamaz.",
    rakam: "Bu kısayolda bir rakama bas; dokuz rakamın hepsi çalışır.",
  },
  onayKomutlari: "Onay komutları",
  izinVer: "İzin ver",
  hepsiniOnayla: "Hepsini onayla",
  yalnizcaKarttan: "Yalnızca izin kartından verilir.",
  atanamaz: "kısayol atanamaz",
  sayfaNotu:
    "Onay veren komutlar palete ve kısayola bağlanmaz. Paletteki her komut menüde de bulunur.",
  tuslar: { ctrl: "Ctrl", alt: "Alt", shift: "Shift", bosluk: "Boşluk" },
};

export type KomutMetinleri = typeof tr;
