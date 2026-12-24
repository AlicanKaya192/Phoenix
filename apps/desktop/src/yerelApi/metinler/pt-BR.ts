import type { YerelApiMetinleri } from "./tr";

export const ptBR: YerelApiMetinleri = {
  baslik: "API local",
  ayar: "Permitir que scripts deste computador consultem o Phoenix",
  aciklama:
    "Um script seu lê suas conversas ou escuta o que acontece. Ele não pode iniciar uma conversa, escrever uma mensagem nem dar uma permissão.",
  adres: "Endereço",
  adresAciklama: "Acessível somente a partir deste computador.",
  portYok: "Nenhuma porta livre encontrada. Desative e ative de novo.",
  anahtarlar: {
    read: {
      ad: "Chave de leitura",
      aciklama: "Lê a lista de conversas, o estado delas e o que foi escrito.",
    },
    notify: {
      ad: "Chave de notificação",
      aciklama: "Só fica sabendo que algo aconteceu; não vê nada do que foi escrito.",
    },
  },
  yok: "não criada",
  olustur: "Criar",
  yenile: "Renovar",
  yenileIpucu: "Cria uma chave nova; a antiga deixa de valer na hora.",
  kaldir: "Remover",
  kopyala: "Copiar",
  kopyalandi: "Copiada",
  kasa: "As chaves ficam no cofre de credenciais do sistema operacional.",
  nasil: (baslik) => `O script envia a chave no cabeçalho ${baslik}. Ele pode pedir:`,
  sorular: {
    status: "quantos agentes trabalham e quantos esperam por você",
    sessions: "as conversas e o estado delas",
    messages: "o que foi escrito em uma conversa",
    events: "o que acontece, ao vivo (com a chave de notificação)",
  },
  sohbetYeri: "conversa",
  uyari: {
    baslik: "Ativar a API local",
    ne: "Qualquer programa que conheça uma chave pode consultar o Phoenix, desde que rode neste computador.",
    risk: "Um programa que obtenha a chave de leitura pode ler todas as suas conversas. Dê a chave somente aos seus próprios scripts.",
    koruma: "Proteção",
    korumalar: [
      "Somente 127.0.0.1; nenhum outro dispositivo da rede consegue se conectar",
      "Páginas da web são recusadas mesmo que conheçam uma chave",
      "Chaves separadas para leitura e notificações; nenhuma existe até você criar",
      "Nenhuma chave pode iniciar trabalho nem dar permissão",
    ],
    vazgec: "Cancelar",
    ac: "Ativar",
    kapat: "Fechar",
  },
  okunamadi: "Não foi possível ler a API local",
  degismedi: "A API local não mudou",
  sorun: {
    locked_by_policy: "O arquivo de política deste computador não permite isso.",
    vault_failed: "O cofre de credenciais do sistema operacional não respondeu.",
    key_missing: "Esta chave não existe mais. Crie de novo.",
  },
  politika: "A política desativa a API local.",
  denetimOkur: "há uma chave de leitura",
};
