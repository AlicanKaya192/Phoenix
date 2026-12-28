import type { YonlendirmeMetinleri } from "./tr";

export const ko: YonlendirmeMetinleri = {
  eklerle: "조사나 어미가 붙은 단어도 찾기",
  eklerleAciklama:
    "“테스트” 규칙이 “테스트를”, “테스트에서”에도 일치하며, Phoenix의 모든 언어에서 작동합니다. 끄면 단어 자체만 인정됩니다.",
  baslik: "규칙으로 모델 선택",
  anahtar: "작업 크기에 따라 모델 선택",
  uyari:
    "켜면 모든 작업이 내가 쓴 규칙이 고른 모델로 갑니다. 작업과 코드가 다른 제공업체로 갈 수 있습니다.",
  acBasligi: "규칙이 모델을 고르게 할까요?",
  acNotu: "모델을 직접 고른 채팅에는 규칙이 적용되지 않습니다.",
  ac: "켜기",

  kurallar: "규칙 · 위에서부터 처음 맞는 규칙이 선택",
  ornek: "예시: 스위치가 켜졌을 때",
  sira: "순서",
  kosul: "조건",
  kademeVeModel: "등급과 모델",
  kademeler: { light: "가벼움", medium: "보통", heavy: "무거움" },
  bos: "아직 규칙이 없습니다. 규칙이 없으면 새 채팅은 아래 모델로 시작합니다.",
  hicbiri: "맞는 규칙이 없으면",
  hicbiriAciklama: "새 채팅은 이 모델로 시작하고, 열린 채팅은 모델을 유지합니다.",
  varsayilaniDuzenle: "맞는 규칙이 없을 때의 행 편집",
  secenekler: (kural) => `${kural}: 옵션`,
  duzenle: "편집",
  yukari: "위로 이동",
  asagi: "아래로 이동",
  kendiSecer: (ajan) => `${ajan} · 모델을 스스로 선택`,
  tasindi: (kural, sira) => `${kural}: 이제 ${sira}번`,

  isTarifi: "작업 설명",
  isTarifiOrnegi: "작업을 써 보세요. 아무것도 시작되지 않고 어떤 규칙이 고를지만 보입니다.",
  planAcikmis: "계획이 먼저 필요한 것처럼 시험",
  secenKural: "선택한 규칙:",
  eslesenYok: "맞는 규칙 없음:",
  sorulur: "먼저 물어봅니다",

  yukseltme: "등급 올리기",
  sor: "더 비싼 모델로 바꾸기 전에 묻기",
  sorAciklama: "규칙이 더 비싼 등급을 고르면 작업이 멈추고 먼저 물어봅니다.",

  ozet: {
    biri: (kelimeler) => `다음 중 하나가 있으면: ${kelimeler}`,
    hepsi: (kelimeler) => `다음이 모두 있으면: ${kelimeler}`,
    uzunluk: {
      enAz: (n) => `메시지가 ${n}자 이상이면`,
      enCok: (n) => `메시지가 ${n}자 이하이면`,
      arasi: (a, b) => `메시지가 ${a}~${b}자이면`,
    },
    dosya: {
      enAz: (n) => `파일이 ${n}개 이상이면`,
      enCok: (n) => `파일이 ${n}개 이하이면`,
      arasi: (a, b) => `파일이 ${a}~${b}개이면`,
    },
    plan: "계획이 먼저 필요하면",
  },

  form: {
    yeni: "규칙 추가",
    duzenle: "규칙 편집",
    varsayilan: "맞는 규칙이 없으면",
    ad: "조건",
    adYardimi: "편한 말로 쓰세요. 맞는지는 아래 항목이 결정합니다.",
    biri: "다음 단어 중 하나가 있음",
    hepsi: "다음 단어가 모두 있음",
    kelimeYardimi: "쉼표로 구분하세요. 단어 전체를 찾고 대소문자는 구분하지 않습니다.",
    uzunluk: "메시지 길이(글자)",
    dosya: "첨부하거나 언급한 파일",
    enAz: "최소",
    enCok: "최대",
    plan: "계획이 먼저 필요함",
    kademe: "등급",
    kademeYardimi: "비용 순서는 직접 정합니다. Phoenix는 가격을 모릅니다.",
    ajan: "에이전트",
    model: "모델",
    modelYukleniyor: "모델 목록을 가져오는 중",
    modelAlinamadi: "모델 목록을 가져오지 못했습니다",
    listedeYok: "목록에 없음",
    kaydet: "저장",
    eksik: {
      ad: "조건에 이름을 붙이세요.",
      kosul: "조건을 하나 이상 채우세요.",
      sira: "최소가 최대보다 클 수 없습니다.",
      model: "모델을 고르세요.",
    },
  },

  sorun: {
    locked_by_policy: (ajan) => `정책 파일이 허용하지 않음: ${ajan}`,
    agent_not_ready: (ajan) => `연결되지 않음: ${ajan}`,
    model_gone: (model) => `이 모델은 더 이상 목록에 없음: ${model}`,
    local_model_off: (model) => `이 로컬 모델은 켜져 있지 않음: ${model}`,
    needs_project: (ajan) => `프로젝트 없이는 작동하지 않음: ${ajan}`,
  },

  kart: {
    baslik: "더 비싼 모델로 바꿀까요?",
    kural: (no, ad) => `규칙 ${no} · ${ad}`,
    kademe: (once, sonra) => `내가 정한 순서로 ${once} → ${sonra}`,
    kademesiz: (sonra) => `내가 정한 순서로 ${sonra}`,
    evet: (model) => `예, 이 작업은 ${model} 모델로 바꾸기`,
    hayir: (model) => `아니요, ${model} 모델로 계속`,
    hayirYeni: (model) => `아니요, ${model} 모델로 시작`,
    not: "메시지는 아직 보내지 않았습니다. 승인하지 않으면 모델은 바뀌지 않습니다.",
    durdu: "메시지를 보내지 않음",
    durduNotu:
      "규칙을 건너뛰지 않았고 다른 모델도 시도하지 않았습니다. 규칙이나 에이전트를 고친 뒤 다시 보내세요.",
    kurallariAc: "규칙 열기",
  },

  secti: {
    picked: (no) => `규칙 ${no}이(가) 선택`,
    approved: (no) => `규칙 ${no} · 승인함`,
    declined: (no) => `규칙 ${no} · 거절함`,
    other_agent: (no) => `규칙 ${no} · 다른 에이전트 필요, 변경 없음`,
    varsayilan: "맞는 규칙 없음",
  },
  kuralNo: (no) => `규칙 ${no}`,

  kurallarSecsin: "규칙이 고르게 하기",
  cip: "규칙이 모델을 선택",
};
