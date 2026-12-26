import type { KasaMetinleri } from "./tr";

export const ptBR: KasaMetinleri = {
  baslik: "Cofre de preenchimento automático",
  aciklama:
    "O agente preenche formulários de login no próprio navegador depois que você aceita. Ele não vê seu nome de usuário nem sua senha.",
  tarayiciKapali:
    "O navegador dos agentes está desativado. O cofre só funciona quando ele está ativado.",
  kayitlar: "Logins",
  kayitYok: "Nenhum login ainda.",
  kapaliyken: "Não dá para adicionar um login com o cofre desativado.",
  kayitEkle: "Adicionar login",
  ad: "Nome do login",
  adNotu: "O agente vê este nome.",
  site: "Site",
  kullanici: "Nome de usuário",
  parola: "Senha",
  kullaniciAdi: "nome de usuário",
  parolasi: "senha",
  kaydet: "Salvar",
  vazgec: "Cancelar",
  kaldir: "Remover",
  yerelNot:
    "O próprio agente pode ter escrito um site deste computador. Não use ali uma senha que você usa em outro lugar.",
  sonDoldurmalar: "Últimos preenchimentos",
  yersiz: "endereço desconhecido",
  korumalar: "Proteções",
  okunamadi: "Não foi possível ler o cofre",
  degismedi: "O cofre não mudou",
  kaydiKaldir: (ad: string) => `${ad}: remover`,
  silme: {
    baslik: "Remover login",
    metin: (ad: string) =>
      `O nome de usuário e a senha de ${ad} serão apagados deste computador. Não dá para desfazer.`,
  },
  sonuclar: {
    filled: "preenchido, você aceitou",
    no_login: "não preenchido: nenhum login para este site",
    sent_elsewhere: "não preenchido: o formulário é enviado para outro site",
  },
  koruma: [
    {
      ad: "Os valores ficam no cofre de senhas deste computador",
      aciklama: "Eles não são gravados nos arquivos nem nos backups do Phoenix.",
    },
    {
      ad: "O agente não vê os valores",
      aciklama:
        "Eles ficam ocultos no texto da página, no registro do chat e nas capturas de tela.",
    },
    { ad: "Você é consultado toda vez", aciklama: "Seu sim vale só para aquela vez." },
    {
      ad: "Nunca preenchido em outro site",
      aciklama:
        "Nada é preenchido se a página, ou o endereço para onde o formulário é enviado, não for o site salvo.",
    },
  ],
  uyari: {
    baslik: "Ativar o cofre de preenchimento automático",
    risk: "O agente não vê os valores, mas o site preenchido os recebe. Um nome de site digitado errado entrega sua senha àquele site.",
    ac: "Ativar",
  },
  redler: {
    off: "Ative o cofre primeiro.",
    bad_name: "Dê ao login um nome de até 60 letras.",
    same_name: "Este site já tem um login com esse nome.",
    bad_place: "Digite um site, por exemplo exemplo.com ou localhost:5173.",
    no_value: "Digite um nome de usuário ou uma senha.",
    bad_value: "Este valor é longo demais ou tem um caractere que não cabe em um formulário.",
    too_many: "O cofre está cheio. Remova um login primeiro.",
    vault_failed: "O cofre de senhas deste computador não respondeu. Tente de novo.",
  },
  kart: {
    kayit: "Login",
    sayfa: "Página",
    gonderim: "Enviado para",
    alanlar: "Campos",
    eslesiyor: "corresponde",
    sayfaninKendisi: "a própria página envia",
    not: "O agente não vê os valores. O formulário é só preenchido, não enviado.",
  },
};
