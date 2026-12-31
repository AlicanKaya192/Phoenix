import type { KurulumMetinleri } from "./tr";

export const en: KurulumMetinleri = {
  ekleme: "Don't add",
  eklendi: "added",
  eklenmedi: "not added",
  ajan: {
    baslik: (ad) => `Agent suggestion: ${ad}`,
    model: "Its model",
    yetkiler: "What it may do",
    sec: "Choose its model and permissions here; you can change them later in Settings › Agents.",
    nerede: "It is in Settings › Agents, where you can change or delete it.",
    roluAc: "Show the whole introduction",
    roluKapat: "Close the introduction",
    ekle: "Add",
    eklenemedi: "The agent was not added",
    adAlinmis: "You already have an agent with this name.",
  },
  kaynak: {
    baslik: "Skills on GitHub",
    sor: "The agent wants to look at the skills at this address. Phoenix does not connect to it until you press Look.",
    bak: "Look",
    bakma: "Don't look",
    yenidenBak: "Look again",
    bakiliyor: "Phoenix is looking at the skills at this address…",
    uyari:
      "Other people wrote these and nobody has checked them. Agents follow the text of a skill you add; read it first.",
    yok: "There are no skills at this address.",
    ulasilamadi:
      "The address could not be reached. The repository has to be public; check your connection too.",
    zatenVar: "already there",
    gosterilemiyor:
      "Part of its text isn't shown here as it is: it may be a masked sample password or invisible characters. You can still add it.",
    disarida: (n) =>
      n === 1
        ? "There is 1 more skill that is not shown here. Ask the agent for its folder."
        : `There are ${n.toLocaleString("en")} more skills that are not shown here. Ask the agent for their folder.`,
    secilenleriEkle: "Add selected",
    eklenenler: (adlar) => `Added: ${adlar}. Used in chats that start from now on.`,
    eklenemedi: "Some were not added",
    yapilamadi: "That did not work",
  },
};
