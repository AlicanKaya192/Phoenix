/** The texts for agents in the windows of other programs; Turkish is the source language. */
export const tr = {
  baslik: "Bilgisayarı kullanma",
  ayar: "Ajanlar başka programlarda çalışabilsin",
  aciklama:
    "Claude, Codex ve Gemini, senin izin verdiğin bir programın penceresini görür, tıklar ve yazar. Yeni başlayan sohbetlerde geçerlidir.",
  kipler: {
    off: "Kapalı",
    ask_every_action: "Her eylemde sor",
    ask_risky_only: "Yalnızca riskli olanda sor",
  },
  sinirlar: [
    "Hangi programa girileceği her sohbette ayrıca sorulur.",
    "Phoenix, terminaller, sistem ayarları ve parola yöneticileri hiç açılamaz.",
    "Parola alanına ajan yazamaz; onu sen yazarsın.",
    "Göndermek, silmek ya da satın almak gibi görünen düğmeler her zaman sorulur. Phoenix düğmeyi programın verdiği addan tanır; ad yanıltıcıysa fark edemez.",
    "Pencerenin görüntüsü ajanın modeline gider; ajanın programı onu kendi kaydında saklayabilir.",
    "Ctrl+Alt+Esc, sen hangi programda olursan ol, hepsini hemen kapatır.",
  ],
  acik: (ajan: string) => `${ajan} başka programlarda çalışabilir`,
  kapat: "Durdur",
  kart: {
    open: (ajan: string, uygulama: string) => `${ajan}, ${uygulama} programını kullanmak istiyor`,
    click: (ajan: string, uygulama: string) => `${ajan}, ${uygulama} penceresinde tıklamak istiyor`,
    type: (ajan: string, uygulama: string) => `${ajan}, ${uygulama} penceresine yazmak istiyor`,
    press: (ajan: string, uygulama: string) =>
      `${ajan}, ${uygulama} penceresinde tuşa basmak istiyor`,
  },
  riskli: "Riskli olabilir",
  acmaNotu:
    "Evet dersen bu sohbet o programın penceresini, içinde görünen her şeyle birlikte görür. İstediğin an durdurabilirsin.",
  yazilacak: "Yazılacaklar",
  programinAdi: "Programın verdiği ad:",
  adYok: "Program buranın adını vermiyor.",
  adimlar: {
    apps: "programlara baktı",
    open: "programı istedi",
    look: "pencereye baktı",
    click: "tıkladı",
    type: "yazdı",
    press: "tuşa bastı",
    scroll: "kaydırdı",
  },
};

export type BilgisayarMetinleri = typeof tr;
