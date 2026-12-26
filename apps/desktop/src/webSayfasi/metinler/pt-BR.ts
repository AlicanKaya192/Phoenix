import type { WebSayfasiMetinleri } from "./tr";

export const ptBR: WebSayfasiMetinleri = {
  baslik: "Abrir o Phoenix no navegador",
  ayar: "Permitir uma aba do navegador",
  aciklama:
    "Você usa o Phoenix em uma aba do navegador deste computador. O Phoenix precisa continuar aberto.",
  adres: "Nova aba",
  adresAciklama: (adres) => `Abre em ${adres}. Só se entra por este botão.`,
  portYok: "Nenhuma porta livre encontrada. Desligue e ligue de novo.",
  ac: "Abrir no navegador",
  karar: "Uma aba pode dar permissões e mudar configurações",
  kararAciklama:
    "Enquanto estiver desligado, você responde às permissões e muda as configurações só na janela do Phoenix. Se ligar, qualquer pessoa diante da aba pode dar permissões em seu nome.",
  sekmeler: (sayi) => (sayi === 1 ? "1 aba permitida" : `${sayi} abas permitidas`),
  sekmelerAciklama:
    "Uma aba desconectada fecha as conversas; para voltar, é preciso abri-la de novo.",
  cikar: "Desconectar todas",
  uyari: {
    baslik: "Permitir uma aba do navegador",
    ne: "A aba que você abre lê suas conversas, escreve mensagens e começa novas conversas.",
    risk: "Enquanto a aba ficar aberta, qualquer pessoa que sentar ao computador pode ver suas conversas.",
    koruma: "Proteção",
    korumalar: [
      "Somente 127.0.0.1; nenhum outro aparelho da rede consegue se conectar",
      "Uma aba entra com um endereço que vale uma vez e por um minuto",
      "Outras páginas e programas não conseguem entrar",
      "Permissões e configurações ficam na janela do Phoenix, a menos que você também as libere",
    ],
    vazgec: "Cancelar",
    ac: "Ligar",
    kapat: "Fechar",
  },
  okunamadi: "Não foi possível ler a configuração do navegador",
  degismedi: "A configuração do navegador não mudou",
  acilamadi: "Não foi possível abrir a aba",
  sorun: {
    locked_by_policy: "O arquivo de política deste computador não permite isso.",
    not_open: "A página está fechada agora. Desligue e ligue de novo.",
    no_files: "Os arquivos da página não foram encontrados. Reinicie o Phoenix.",
  },
  politika: "A política desliga a aba do navegador.",
  denetimKarar: "uma aba pode dar permissões",
  sekme: {
    penceredeCevapla: "Responda na janela do Phoenix",
    pencerede: "Isso é feito na janela do Phoenix.",
    yetki: (yol) =>
      `Esta aba lê e escreve conversas. Para usar também as permissões e configurações aqui, libere na janela do Phoenix em ${yol}.`,
    kabuk: "O que abre uma janela no computador não funciona no navegador.",
    kapat: "Fechar",
    disarida: "Esta aba não tem entrada",
    disaridaAciklama: (yol) =>
      `Na janela do Phoenix, vá em ${yol} e clique em “Abrir no navegador”. O endereço vale uma vez; recarregar a aba não a desconecta.`,
    kopuk: "Não foi possível alcançar o Phoenix",
    kopukAciklama:
      "O Phoenix pode estar fechado ou o acesso pelo navegador desligado. Abra o Phoenix e abra esta aba de novo por lá.",
  },
};
