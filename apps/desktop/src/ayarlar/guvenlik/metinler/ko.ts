import type { GuvenlikMetinleri } from "./tr";

export const ko: GuvenlikMetinleri = {
  kapalilar: {
    baslik: "에이전트에게 닫힌 것",
    aciklama: "처음에는 모두 닫혀 있습니다. 열어도 에이전트는 매번 물어봅니다.",
    soru: "에이전트에게 열까요?",
    ac: "열기",
    acikDurumu: "에이전트에게 열림",
    turler: {
      terminals: {
        ad: "터미널",
        acarsa: "에이전트가 명령 규칙에 막히지 않고 그곳에서 명령을 실행할 수 있습니다.",
      },
      file_explorer: {
        ad: "파일 탐색기",
        acarsa: "에이전트가 컴퓨터의 모든 파일을 그곳에서 열고 옮기고 삭제할 수 있습니다.",
      },
      system_settings: {
        ad: "시스템 설정",
        acarsa:
          "에이전트가 Windows 설정, 레지스트리, 작업 관리자를 바꾸고 Windows가 묻는 내용을 볼 수 있습니다.",
      },
      password_managers: {
        ad: "비밀번호 관리자",
        acarsa: "에이전트가 화면에 보이는 비밀번호를 읽을 수 있습니다.",
      },
      other_agents: {
        ad: "다른 AI 앱",
        acarsa: "에이전트가 그곳의 에이전트에게 대신 허락할 수 있습니다.",
      },
      phoenix: {
        ad: "Phoenix 자체",
        acarsa:
          "에이전트가 자신의 권한 카드를 승인하고 Phoenix의 설정과 대화 기록을 망가뜨릴 수 있습니다.",
      },
      sign_in_files: {
        ad: "에이전트의 로그인 파일",
        acarsa: "에이전트가 Claude, Codex, Gemini 계정의 로그인 정보를 읽을 수 있습니다.",
      },
      password_fields: {
        ad: "비밀번호 칸",
        acarsa:
          "에이전트가 다른 프로그램의 비밀번호 칸에 입력할 수 있습니다. 입력한 내용은 대화 기록에 보입니다.",
      },
      system_keys: {
        ad: "시스템 단축키",
        acarsa:
          "에이전트가 Alt+Tab이나 Ctrl+Shift+Esc로 허락하지 않은 프로그램으로 넘어갈 수 있습니다.",
      },
    },
  },
  yineDeSor: "그래도 묻기",
  sirDosyasi: "키와 비밀번호 파일을 읽기 전에",
  sirDosyasiAciklama:
    ".env, .npmrc, *.pem 같은 파일입니다. 끄면 에이전트가 묻지 않고 읽으며 그 내용이 모델로 전송됩니다.",
  sesleZarar: "음성으로 요청한 삭제, 결제, 전송 전에",
  sesleZararAciklama:
    "끄면 음성으로 요청한 작업이 되돌릴 수 없더라도 묻지 않고 컴퓨터에서 실행됩니다.",
  sesleArama: "음성 채팅의 웹 검색",
  sesleAramaAciklama:
    "Phoenix 자체는 묻지 않습니다. 끄면 에이전트 프로그램에 추가한 훅도 묻지 않습니다.",
  kayitliIzinler: "저장된 허용",
  kapaliGelir: "저장된 허용 · 기본값은 꺼짐",
  kaydetmeyeIzinVer: "권한 카드에서 규칙을 저장하도록 허용",
  kaydetmeyeIzinVerAciklama: "저장된 규칙과 일치하는 명령은 묻지 않고 실행됩니다.",
  kayitliIzin: (sayi) => `저장된 허용 ${sayi}개`,
  ornekNotu: "예: 스위치가 켜져 있을 때",
  uygulanmiyor: "스위치가 꺼져 있어 지금은 적용되지 않습니다",
  kalip: "패턴",
  arac: "도구",
  proje: "프로젝트",
  sure: "남은 시간",
  kabuk: "셸",
  saatKaldi: (saat) => `${saat}시간 남음`,
  dakikaKaldi: (dakika) => `${dakika}분 남음`,
  kaldir: "삭제",
  izniKaldir: (kalip) => `삭제: ${kalip}`,
  kayitNotu:
    "저장된 허용은 해당 프로젝트, 도구, 입력 패턴에만 적용되고 기한이 지나면 끝납니다. 파괴적인 명령에 대한 확인과 금지 규칙은 넘을 수 없습니다.",
  kayitlarOkunamadi: "저장된 허용을 읽지 못했습니다",
  izinKaldirilamadi: "허용을 삭제하지 못했습니다",

  guvenlikDenetimi: "보안 점검",
  henuzDenetlenmedi: "아직 점검하지 않았습니다",
  sonDenetim: (zaman) => `마지막 점검: ${zaman}`,
  simdiDenetle: "지금 점검",
  denetlenemedi: "점검하지 못했습니다",
  madde: (sayi) => `항목 ${sayi}개`,
  uyari: (sayi) => `경고 ${sayi}개`,
  ayarGevsetildi: (sayi) => `완화된 설정 ${sayi}개`,
  yalnizBuBilgisayar: "코어가 127.0.0.1에서만 수신합니다",
  baskalariErisebilir: "코어가 다른 컴퓨터에서 접근할 수 있는 주소에서 수신합니다",
  kayitSifreli: "기록이 암호화되어 있습니다",
  kayitSifresiz: "기록이 암호화되어 있지 않습니다",
  kayitBakilamadi: "기록이 암호화되어 있는지 확인하지 못했습니다",
  klasorKapali: "규칙과 기록 폴더가 에이전트에게 닫혀 있습니다",
  klasorKapaliAyrinti: "이 폴더를 언급하는 호출은 거부됩니다",
  klasorAcik: "규칙과 기록 폴더가 에이전트에게 열려 있습니다",
  acik: "켜짐",
  kapali: "꺼짐",
  yeniKurulumdaki: "새로 설치했을 때와 같음",
  dahaSiki: "새로 설치했을 때보다 엄격함",
  gevsetildi: "완화됨",
  baziIslemlerSorulmaz: "일부 작업은 묻지 않고 실행됩니다",
  hicbirIslemSorulmaz: "어떤 작업도 묻지 않습니다",
  gecerliIzin: (sayi) => `유효한 허용 ${sayi}개`,
  uygulanmayanIzin: (sayi) => `저장된 ${sayi}개는 적용되지 않음`,
  yedekAnahtari: "백업의 키",
  anahtarAktarilmadi: "내보낸 적 없음",
  anahtarAktarildi: (zaman) => `내보냄: ${zaman}`,
  ayaraGit: "설정으로 이동",
  denetimNotu:
    "점검은 읽기만 하며 결과는 이 화면에만 남습니다. 새로 설치했을 때보다 덜 묻는 설정은 완화된 것으로 봅니다.",

  tanilamaPaketi: "진단 패키지",
  tanilamaAciklama:
    "문제를 신고할 때 쓸 파일을 만듭니다. 어디에도 업로드되지 않으니 공유하기 전에 내용을 확인하세요.",
  paketiOlustur: "패키지 만들기",
  sonBirSaat: "최근 1시간의 이벤트 · 종류, 시각, 도구 이름, 결정, 오류 여부만",
  surumVeAyarlar: "버전과 설정 요약",
  paketteYok: "메시지, 명령, 파일 경로와 파일 내용: 패키지에 없음",
  paketKaydedildi: "패키지를 저장했습니다.",
  paketKaydedilemedi: "패키지를 저장하지 못했습니다",
};
