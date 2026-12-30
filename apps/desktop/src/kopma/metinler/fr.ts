import type { KopmaMetinleri } from "./tr";

export const fr: KopmaMetinleri = {
  kapandi: (ad: string) => `Le processus de ${ad} s'est arrêté de façon inattendue`,
  yenidenBaglandi: (sayi: number) => `Reconnecté · historique complet, ${sayi} événements`,
  yaridaKaldi: "interrompu",
  baslik: (sayi: number) =>
    sayi === 1 ? "Un appel d'outil a été interrompu" : `${sayi} appels d'outil ont été interrompus`,
  seninKararin: (ad: string) => `${ad} · à vous de décider`,
  aciklama: (sayi: number) =>
    sayi === 1
      ? "Cet appel était en cours quand le processus s'est arrêté ; on ne sait pas jusqu'où il est allé. Phoenix ne relance jamais de lui-même un appel interrompu."
      : "Ces appels étaient en cours quand le processus s'est arrêté ; on ne sait pas jusqu'où ils sont allés. Phoenix ne relance jamais de lui-même des appels interrompus.",
  yenidenCalistir: "Relancer",
  baskaSoyle: "Non, ne pas relancer ; j'écris ce qu'il faut faire",
  yinelendi: "nouvelle exécution demandée",
  yinelenmedi: "non relancé",
  surdurulemedi: (ad: string) => `La session ${ad} ne peut pas reprendre là où elle s'est arrêtée`,
  surdurulemediAciklama:
    "Phoenix n'a pas pu se reconnecter pendant ce tour. La discussion est toujours enregistrée, rien n'a été supprimé. Si vous écrivez un nouveau message, il essaie encore une fois.",
  yeniOturum: "Démarrer une nouvelle session",
};
