import type { GuvenlikMetinleri } from "./tr";

function adet(sayi: number, tekil: string, cogul: string): string {
  return `${sayi} ${sayi === 1 ? tekil : cogul}`;
}

export const ptBR: GuvenlikMetinleri = {
  yineDeSor: "Perguntar mesmo assim",
  sirDosyasi: "Antes de ler arquivos de chaves e senhas",
  sirDosyasiAciklama:
    "Arquivos como .env, .npmrc e *.pem. Com isto desligado, os agentes leem sem perguntar e o conteúdo vai para o modelo.",
  sesleZarar: "Antes de excluir, pagar ou enviar o que você pediu por voz",
  sesleZararAciklama:
    "Com isto desligado, o que você pede por voz é feito neste computador sem perguntar, mesmo que não possa ser desfeito.",
  kayitliIzinler: "Permissões salvas",
  kapaliGelir: "Permissões salvas · desativadas por padrão",
  kaydetmeyeIzinVer: "Permitir salvar uma regra pelo cartão de permissão",
  kaydetmeyeIzinVerAciklama: "As regras salvas executam os comandos correspondentes sem perguntar.",
  kayitliIzin: (sayi) => adet(sayi, "permissão salva", "permissões salvas"),
  ornekNotu: "exemplo: com a chave ligada",
  uygulanmiyor: "chave desligada: não se aplicam agora",
  kalip: "Padrão",
  arac: "Ferramenta",
  proje: "Projeto",
  sure: "Tempo restante",
  kabuk: "Shell",
  saatKaldi: (saat) => `faltam ${saat} h`,
  dakikaKaldi: (dakika) => `faltam ${dakika} min`,
  kaldir: "Remover",
  izniKaldir: (kalip) => `Remover: ${kalip}`,
  kayitNotu:
    "Uma permissão salva vale só para o projeto, a ferramenta e o padrão de entrada dela, e expira. Ela nunca passa por cima de comandos destrutivos nem de regras de proibição.",
  kayitlarOkunamadi: "Não foi possível ler as permissões salvas",
  izinKaldirilamadi: "Não foi possível remover a permissão",

  guvenlikDenetimi: "Verificação de segurança",
  henuzDenetlenmedi: "Ainda não verificado",
  sonDenetim: (zaman) => `Última verificação: ${zaman}`,
  simdiDenetle: "Verificar agora",
  denetlenemedi: "Não foi possível verificar",
  madde: (sayi) => adet(sayi, "item", "itens"),
  uyari: (sayi) => adet(sayi, "aviso", "avisos"),
  ayarGevsetildi: (sayi) => adet(sayi, "configuração afrouxada", "configurações afrouxadas"),
  yalnizBuBilgisayar: "O núcleo escuta apenas em 127.0.0.1",
  baskalariErisebilir: "O núcleo escuta em um endereço que outros computadores alcançam",
  kayitSifreli: "O registro está criptografado",
  kayitSifresiz: "O registro não está criptografado",
  kayitBakilamadi: "Não foi possível ver se o registro está criptografado",
  klasorKapali: "A pasta de regras e registros está fechada aos agentes",
  klasorKapaliAyrinti: "chamadas que citam a pasta são recusadas",
  klasorAcik: "A pasta de regras e registros está aberta aos agentes",
  acik: "ativadas",
  kapali: "desativadas",
  yeniKurulumdaki: "como em uma instalação nova",
  dahaSiki: "mais rígida que em uma instalação nova",
  gevsetildi: "afrouxada",
  baziIslemlerSorulmaz: "algumas ações são executadas sem perguntar",
  hicbirIslemSorulmaz: "nenhuma ação é perguntada",
  gecerliIzin: (sayi) => adet(sayi, "permissão válida", "permissões válidas"),
  uygulanmayanIzin: (sayi) => adet(sayi, "salva, não aplicada", "salvas, não aplicadas"),
  yedekAnahtari: "Chave dos backups",
  anahtarAktarilmadi: "nunca exportada",
  anahtarAktarildi: (zaman) => `exportada: ${zaman}`,
  ayaraGit: "Ir para a configuração",
  denetimNotu:
    "A verificação só lê; o resultado fica nesta tela. Uma configuração conta como afrouxada quando pergunta menos que em uma instalação nova.",

  tanilamaPaketi: "Pacote de diagnóstico",
  tanilamaAciklama:
    "Cria um arquivo para relatar um problema. Ele não é enviado a lugar nenhum; revise antes de compartilhar.",
  paketiOlustur: "Criar pacote",
  sonBirSaat:
    "Eventos da última hora · só tipo, horário, nome da ferramenta, decisão e indicação de erro",
  surumVeAyarlar: "Versões e resumo das configurações",
  paketteYok: "Suas mensagens, comandos, caminhos e conteúdo de arquivos: não estão no pacote",
  paketKaydedildi: "Pacote salvo.",
  paketKaydedilemedi: "Não foi possível salvar o pacote",
};
