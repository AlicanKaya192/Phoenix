import type { YerelMetinleri } from "./tr";

const modeles = (n: number) => (n <= 1 ? `${n} modèle` : `${n} modèles`);

export const fr: YerelMetinleri = {
  ad: "Local",
  urun: "Modèles locaux",
  burada: "Sur cet ordinateur",
  acikModel: (n) => (n <= 1 ? `${n} modèle activé` : `${n} modèles activés`),
  kotaYok: "sans quota",
  modelVeSunucu: (n, sunucular) => `${modeles(n)} · ${sunucular}`,
  bulunamadiKisa: "aucun modèle trouvé",
  kapaliKisa: "recherche désactivée",
  acikYokKisa: "aucun modèle activé",
  araniyor: "recherche en cours",
  bulunamadi: "Aucun modèle local trouvé",
  bulunamadiAciklama:
    "Phoenix ne regarde que sur cet ordinateur (127.0.0.1) : Ollama, LM Studio, llama.cpp, vLLM et Jan. Démarre le serveur, puis relance la recherche.",
  kapali: "La recherche de modèles locaux est désactivée",
  kapaliDurum: "Désactivée",
  kapaliAciklama:
    "Aucun serveur n'a encore été interrogé. Une fois activée, la recherche ne concerne que les serveurs de cet ordinateur (127.0.0.1).",
  ara: "Chercher des modèles locaux",
  acikYok: "Aucun modèle local n'est activé",
  acikYokAciklama: (n) =>
    `${n <= 1 ? `${n} modèle trouvé` : `${n} modèles trouvés`}. Active celui que tu veux utiliser ; rien n'est envoyé à un modèle que tu n'as pas activé.`,
  modelSec: "Choisir un modèle",
  bulundu: (n) => (n <= 1 ? `${n} modèle trouvé` : `${n} modèles trouvés`),
  kartBulunamadi:
    "Ni Ollama ni LM Studio n'est lancé. Seuls les serveurs de cet ordinateur sont interrogés.",
  hazirMetni:
    "Phoenix n'envoie ce que tu écris qu'au serveur de cet ordinateur. Le modèle discute seulement, sans outils.",
  basla: "Commencer avec un modèle local",
  ipucu: (proje) => `${proje} · discussion seule, sans outils · Entrée envoie`,
  kullanilamiyor:
    "Ce modèle local n'est pas activé. Tu peux l'activer dans « Comptes et modèles ».",
  ucretsiz: "Les modèles locaux sont gratuits",
  bildirimler: {
    server_unreachable:
      "Le serveur du modèle ne répond pas. Démarre-le et renvoie ton message ; la session reste ouverte.",
    model_missing: "Le serveur fonctionne mais ne propose plus ce modèle.",
    refused: "Le serveur a refusé la demande. Le modèle ne tient peut-être pas en mémoire.",
    cut_short:
      "La connexion s'est coupée avant la fin de la réponse ; ce qui est arrivé est ci-dessus.",
    unreadable: "Le serveur a envoyé quelque chose d'illisible ; la réponse s'arrête ici.",
    empty: "Le modèle a donné une réponse vide.",
    length_limit:
      "La réponse a été coupée à la limite de longueur. Tu peux lui demander de continuer.",
    context_full:
      "Ce message à lui seul est trop long pour le modèle. Raccourcis-le et renvoie-le.",
    history_shortened:
      "La conversation ne tenait pas dans le modèle ; les messages les plus anciens n'ont pas compté pour cette réponse.",
    tool_call_ignored:
      "Le modèle voulait utiliser un outil. Les modèles locaux ne le peuvent pas ; rien n'a été exécuté.",
  },
};
