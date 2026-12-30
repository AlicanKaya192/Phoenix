import type { KapsayiciMetinleri } from "./tr";

export const fr: KapsayiciMetinleri = {
  baslik: "Exécution dans un conteneur",
  ayar: "Exécuter l'agent dans un conteneur",
  aciklama:
    "L'agent de chaque nouveau chat s'ouvre dans son propre conteneur Docker et ne voit pas vos fichiers hors du dossier du projet. Les anciens chats continuent là où ils ont commencé.",
  motor: {
    missing:
      "Docker est introuvable sur cet ordinateur. Vous pourrez choisir ceci une fois installé.",
    not_running: "Docker est installé mais ne tourne pas. Ouvrez Docker, puis vérifiez à nouveau.",
    windows_containers:
      "Docker est réglé sur les conteneurs Windows. Passez aux conteneurs Linux dans le menu de Docker.",
  },
  yenidenDenetle: "Vérifier à nouveau",
  uyari:
    "Un conteneur n'est pas une isolation totale : il partage son noyau avec les autres conteneurs. L'agent peut écrire dans le dossier du projet et joindre les adresses que vous autorisez.",
  imaj: {
    missing: "Son conteneur n'est pas prêt. Docker télécharge environ 1 Go.",
    building: "En préparation ; cela peut prendre quelques minutes.",
    failed: "La préparation a échoué.",
    ready: "Son conteneur est prêt.",
  },
  hazirla: "Préparer",
  yenidenDene: "Réessayer",
  hazirlaniyor: "Préparation…",
  giris: (ajan: string) => `Comment ${ajan} joint son modèle`,
  girisYollari: { key: "Clé API", own: "Sa propre connexion" },
  girisAciklama: {
    key: "La clé n'entre jamais dans le conteneur ; Phoenix l'ajoute à chaque requête à l'extérieur. Vous payez ce que vous utilisez.",
    own: "Vous vous connectez une fois dans le conteneur avec votre abonnement. La connexion y reste, où l'agent pourrait la lire.",
  },
  anahtar: "Clé API",
  anahtarVar: "Une clé est enregistrée, dans le trousseau du système d'exploitation.",
  anahtarYok: "Pas encore de clé ; l'agent ne démarre pas sans elle.",
  kaydet: "Enregistrer",
  kaldir: "Retirer",
  girisYap: "Se connecter dans un terminal",
  girisDurumu: {
    var: "Connecté dans le conteneur.",
    yok: "Non connecté dans le conteneur.",
    bilinmiyor: "L'état de la connexion s'affiche une fois le conteneur prêt.",
  },
  cikis: "Adresses que le conteneur peut joindre",
  cikisBos:
    "La liste est vide : l'agent ne joint que son modèle. La recherche web, la lecture de pages et le téléchargement de paquets sont désactivés.",
  cikisDolu:
    "En plus de son modèle, l'agent ne joint que ces adresses. La recherche web propre au modèle n'est pas limitée par cette liste.",
  adres: "Adresse",
  adresIpucu: "exemple : pypi.org",
  ekle: "Ajouter",
  adresiKaldir: (adres: string) => `Retirer : ${adres}`,
  neler:
    "Les hooks et la configuration de Git ainsi que les dossiers .claude, .codex et .gemini sont en lecture seule dans le conteneur. Un agent qui s'y trouve ne peut utiliser ni votre ordinateur, ni votre navigateur, ni vos serveurs MCP. Gemini et les agents de plugins ne tournent pas dans un conteneur.",
  temizle: "Supprimer les fichiers des conteneurs",
  temizleAciklama:
    "Supprime les conteneurs préparés, les connexions qu'ils contiennent et l'historique de l'agent pour les chats commencés là.",
  sil: "Supprimer",
  temizlensinMi: "Supprimer les fichiers des conteneurs ?",
  temizleNe:
    "Les chats commencés là restent lisibles dans Phoenix, mais l'agent ne peut pas les reprendre. C'est irréversible.",
  vazgec: "Annuler",
  okunamadi: "Le réglage du conteneur n'a pas pu être lu",
  degismedi: "Le réglage du conteneur n'a pas changé",
  sorun: {
    bad_host:
      "Ce n'est pas un nom de domaine. Écrivez seulement le nom, par exemple pypi.org ; pas d'adresse IP.",
    too_many_hosts: "La liste est pleine. Retirez d'abord une adresse que vous n'utilisez pas.",
    bad_key: "Cela ne ressemble pas à une clé API.",
    vault_failed: "Le trousseau du système d'exploitation n'a pas répondu.",
    not_this_agent: "Cet agent ne tourne pas dans un conteneur.",
    no_engine: "Docker ne tourne pas.",
    image_missing: "Préparez d'abord le conteneur.",
    engine_failed:
      "Docker n'a pas pu le faire. Si un chat ouvert utilise le conteneur, fermez-le d'abord.",
  },
  isaret: "Dans un conteneur",
  isaretNotu: "L'agent de ce chat tourne dans un conteneur Docker.",
  baslamadi: "L'agent n'a pas pu démarrer dans son conteneur",
  engel: {
    not_this_agent:
      "Cet agent ne tourne pas dans un conteneur. Choisissez Claude ou Codex, ou désactivez le conteneur dans Réglages → Sécurité et autorisations.",
    no_engine:
      "Docker ne tourne pas. Ouvrez Docker ou désactivez le conteneur dans Réglages → Sécurité et autorisations.",
    image_missing:
      "Son conteneur n'est pas prêt. Préparez-le dans Réglages → Sécurité et autorisations.",
    sign_in_missing:
      "La connexion manque dans le conteneur. Ajoutez une clé ou connectez-vous dans Réglages → Sécurité et autorisations.",
    not_started:
      "Docker n'a pas pu ouvrir le conteneur. Vérifiez que Docker tourne, puis réessayez.",
  },
};
