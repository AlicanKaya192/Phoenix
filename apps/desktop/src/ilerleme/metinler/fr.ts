import type { IlerlemeMetinleri } from "./tr";

export const fr: IlerlemeMetinleri = {
  ilerleme: "Progression",
  guncellendi: (saat) => `mis à jour à ${saat}`,
  yerinde: "Cette carte se met à jour sur place ; elle n’ajoute aucun message.",
  durum: {
    done: "terminé",
    running: "en cours",
    stopped: "resté inachevé",
    pending: "en attente",
  },
  dahaFazla: (sayi) => (sayi === 1 ? "1 étape de plus" : `${sayi} étapes de plus`),
  ajanIcerigi: "contenu de l’agent",
  agYok: "sans réseau",
  dosyaYok: "sans fichiers",
  izinYok: "sans autorisations",
  sayfa: (baslik) => `${baslik} : page montrée par l’agent`,
  yalitilmis:
    "Cadre isolé. Son contenu est une donnée ; il ne peut ni envoyer de message à l’application, ni ouvrir de fenêtre ou de lien.",
  engellendi: "Le cadre a voulu ouvrir un lien externe ; il n’a pas été ouvert.",
};
