/** The texts for agents in the windows of other programs; Turkish is the source language. */
export const tr = {
  baslik: "Bilgisayarı kullanma",
  ayar: "Ajanlar başka programlarda çalışabilsin",
  aciklama:
    "Claude, Codex ve Gemini, senin izin verdiğin bir programın penceresini görür, tıklar ve yazar. Açık sohbetlerde sonraki mesajından başlar; Codex'te yalnızca yeni sohbetlerde geçerlidir.",
  kipler: {
    off: "Kapalı",
    ask_every_action: "Her eylemde sor",
    ask_risky_only: "Yalnızca riskli olanda sor",
  },
  sinirlar: [
    "Hangi programa girileceği her sohbette ayrıca sorulur.",
    "Phoenix, terminaller, sistem ayarları ve parola yöneticileri sen aşağıdan açmadıkça kapalıdır.",
    "Parola alanına ajan, sen aşağıdan açmadıkça yazamaz. Orada yazanı da görmez: görüntüde üstü kapatılır. Phoenix alanı programın verdiği bilgiden tanır.",
    "Göndermek, silmek ya da satın almak gibi görünen düğmeler önce sorulur. Phoenix düğmeyi programın verdiği addan tanır; ad yanıltıcıysa fark edemez.",
    "Pencerenin görüntüsü ajanın modeline gider; ajanın programı onu kendi kaydında saklayabilir.",
    "Ctrl+Alt+Esc, sen hangi programda olursan ol, hepsini hemen kapatır.",
  ],
  acik: (ajan: string) => `${ajan} başka programlarda çalışabilir`,
  gosterir: (ajan: string) => `${ajan} sana ekranda gösterebilir, dokunamaz`,
  kapat: "Durdur",
  kart: {
    guide: (ajan: string, uygulama: string) =>
      `${ajan}, ${uygulama} penceresinde sana yol göstermek istiyor`,
    open: (ajan: string, uygulama: string) => `${ajan}, ${uygulama} programını kullanmak istiyor`,
    click: (ajan: string, uygulama: string) => `${ajan}, ${uygulama} penceresinde tıklamak istiyor`,
    drag: (ajan: string, uygulama: string) =>
      `${ajan}, ${uygulama} penceresinde sürüklemek ya da çizmek istiyor`,
    type: (ajan: string, uygulama: string) => `${ajan}, ${uygulama} penceresine yazmak istiyor`,
    press: (ajan: string, uygulama: string) =>
      `${ajan}, ${uygulama} penceresinde tuşa basmak istiyor`,
  },
  riskli: "Riskli olabilir",
  rehberNotu:
    "Evet dersen bu sohbet o pencereyi görür ve ekranında işaret gösterir. Tıklayamaz, yazamaz.",
  acmaNotu:
    "Evet dersen bu sohbet o programın penceresini, içinde görünen her şeyle birlikte görür. İstediğin an durdurabilirsin.",
  yazilacak: "Yazılacaklar",
  programinAdi: "Programın verdiği ad:",
  adYok: "Program buranın adını vermiyor.",
  adimlar: {
    guide: "göstermek için istedi",
    point: "gösterdi",
    apps: "programlara baktı",
    open: "programı istedi",
    look: "pencereye baktı",
    click: "tıkladı",
    drag: "sürükledi",
    type: "yazdı",
    press: "tuşa bastı",
    scroll: "kaydırdı",
  },
};

export type BilgisayarMetinleri = typeof tr;
