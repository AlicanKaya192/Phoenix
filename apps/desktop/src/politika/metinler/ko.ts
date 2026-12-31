import type { PolitikaMetinleri } from "./tr";

export const ko: PolitikaMetinleri = {
  etkin: "정책 파일이 적용 중입니다",
  etkinAciklama: "잠긴 설정은 화면, 에이전트, 휴대전화 어디에서도 느슨하게 바꿀 수 없습니다.",
  okunamadi: "정책 파일을 읽지 못했습니다",
  okunamadiAciklama:
    "Phoenix가 가장 엄격한 기본값으로 열렸습니다. 파일이 고쳐질 때까지 이 설정은 잠겨 있습니다.",
  yenidenOku: "다시 읽기",
  satir: (sayi) => `${sayi}번째 줄`,
  sorunlar: {
    place_unknown: "시스템이 파일 위치를 알려 주지 않았습니다",
    not_a_file: "파일이 아니라 폴더나 링크가 있습니다",
    too_large: "파일이 너무 큽니다",
    unreadable: "시스템이 파일 읽기를 허용하지 않았습니다",
    not_text: "파일이 UTF-8 텍스트가 아닙니다",
    syntax: "JSON 형식이 잘못되었습니다",
    version_unknown: "버전 번호가 없거나 알 수 없습니다",
    key_unknown: "알 수 없는 키가 있습니다",
    key_repeated: "같은 키가 두 번 적혀 있습니다",
    value_unknown: "알 수 없는 값이 있습니다",
  },

  enSiki: "가장 엄격한 기본값입니다.",
  enYuksekMod: (ad) => `정책이 모드를 "${ad}"까지로 제한합니다.`,
  enCok: (ad) => `정책은 최대 "${ad}"까지 허용합니다.`,
  izinVermez: (ad) => `정책이 "${ad}"을(를) 허용하지 않습니다.`,
  yalnizBunlar: "정책이 이 제공업체만 허용합니다.",
  hicbiri: "정책이 어떤 제공업체도 허용하지 않습니다.",
  kapatir: {
    mcp: "정책이 MCP 서버를 끕니다.",
    tasima: "정책상 다른 에이전트가 대화를 이어 갈 수 없습니다.",
    vault: "정책이 vault를 에이전트에게 닫습니다.",
    kayit: "정책이 권한 저장을 끕니다.",
    yerel: "정책이 로컬 모델을 허용하지 않습니다.",
    uzak: "정책이 원격 접근을 끕니다.",
    tetikleyici: "정책이 트리거를 끕니다.",
    rutin: "정책이 루틴을 끕니다.",
    eklenti: "정책이 플러그인을 끕니다.",
    bilgisayar: "정책이 컴퓨터 사용을 끕니다.",
  },
  izinVerir: "정책이 허용합니다.",
  izinVerirMcp: "정책이 허용합니다. 승인된 서버만 실행됩니다.",

  izinliSaglayicilar: "허용된 제공업체",
  yuzeyler: "정책이 다루는 범위",
  uzakErisim: "원격 접근",
  rutinler: "루틴",
  sohbetTasima: "다른 에이전트로 이어 가기",
  vaultAjanlara: "에이전트에게 vault 열기",
  not: "파일을 편집하는 사람만 정책을 바꿀 수 있습니다. Phoenix는 이 파일에 쓰지 않으며, 이 파일을 지목한 에이전트의 호출을 거부합니다.",

  ajanDurumu: "정책이 허용하지 않음",
  ajanBaslik: (urun) => `${urun}을(를) 사용할 수 없습니다`,
  ajanAciklama: "이 컴퓨터의 정책 파일이 이 제공업체를 허용하지 않습니다.",
  reddedildi: "이 컴퓨터의 정책 파일이 허용하지 않습니다.",

  denetim: {
    yok: "정책 파일이 없습니다",
    yokAyrinti: "설정은 사용자만 정합니다",
    etkinAyrinti: "설정의 상한을 정합니다",
    bozukAyrinti: "가장 엄격한 기본값이 적용됩니다",
    korunuyor: "이 계정은 정책 파일을 바꿀 수 없습니다",
    korunmuyor: "이 계정이 정책 파일을 바꿀 수 있습니다",
    korunmuyorAyrinti:
      "에이전트도 이 계정으로 실행됩니다. Phoenix는 숨겨진 경로를 볼 수 없으므로 파일을 실제로 지키는 것은 운영체제 권한입니다",
    bakilamadi: "정책 파일의 운영체제 권한을 확인하지 못했습니다",
  },
};
