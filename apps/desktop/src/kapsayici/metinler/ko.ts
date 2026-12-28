import type { KapsayiciMetinleri } from "./tr";

export const ko: KapsayiciMetinleri = {
  baslik: "컨테이너에서 실행",
  ayar: "에이전트를 컨테이너에서 실행",
  aciklama:
    "새 채팅의 에이전트는 자기만의 Docker 컨테이너에서 열리며 프로젝트 폴더 밖의 파일을 보지 못합니다. 이전 채팅은 시작한 곳에서 이어집니다.",
  motor: {
    missing: "이 컴퓨터에서 Docker를 찾지 못했습니다. 설치하면 선택할 수 있습니다.",
    not_running: "Docker가 설치되어 있지만 실행 중이 아닙니다. Docker를 연 뒤 다시 확인하세요.",
    windows_containers:
      "Docker가 Windows 컨테이너로 설정되어 있습니다. Docker 메뉴에서 Linux 컨테이너로 바꾸세요.",
  },
  yenidenDenetle: "다시 확인",
  uyari:
    "컨테이너는 완전한 격리가 아닙니다. 커널을 다른 컨테이너와 함께 씁니다. 에이전트는 프로젝트 폴더에 쓸 수 있고 허용한 주소에 접속할 수 있습니다.",
  imaj: {
    missing: "컨테이너가 준비되지 않았습니다. Docker가 약 1GB를 내려받습니다.",
    building: "준비 중입니다. 몇 분 걸릴 수 있습니다.",
    failed: "준비하지 못했습니다.",
    ready: "컨테이너가 준비되었습니다.",
  },
  hazirla: "준비",
  yenidenDene: "다시 시도",
  hazirlaniyor: "준비 중…",
  giris: (ajan: string) => `${ajan}: 모델에 접속하는 방법`,
  girisYollari: { key: "API 키", own: "자체 로그인" },
  girisAciklama: {
    key: "키는 컨테이너에 들어가지 않습니다. Phoenix가 밖에서 요청마다 붙입니다. 쓴 만큼 요금을 냅니다.",
    own: "컨테이너 안에서 내 구독으로 한 번 로그인합니다. 로그인 정보는 그 안에 남으며, 안의 에이전트가 읽을 수 있습니다.",
  },
  anahtar: "API 키",
  anahtarVar: "키가 운영체제의 자격 증명 저장소에 저장되어 있습니다.",
  anahtarYok: "아직 키가 없습니다. 키가 없으면 에이전트가 시작되지 않습니다.",
  kaydet: "저장",
  kaldir: "제거",
  girisYap: "터미널에서 로그인",
  girisDurumu: {
    var: "컨테이너에서 로그인했습니다.",
    yok: "컨테이너에서 로그인하지 않았습니다.",
    bilinmiyor: "로그인 상태는 컨테이너가 준비되면 표시됩니다.",
  },
  cikis: "컨테이너가 접속할 수 있는 주소",
  cikisBos:
    "목록이 비어 있습니다. 에이전트는 자기 모델에만 접속합니다. 웹 검색, 페이지 읽기, 패키지 내려받기는 꺼져 있습니다.",
  cikisDolu:
    "에이전트는 모델 외에 이 주소에만 접속합니다. 모델 자체의 웹 검색은 이 목록으로 제한되지 않습니다.",
  adres: "주소",
  adresIpucu: "예: pypi.org",
  ekle: "추가",
  adresiKaldir: (adres: string) => `제거: ${adres}`,
  neler:
    "Git 훅과 설정, .claude·.codex·.gemini 폴더는 컨테이너에서 읽기 전용입니다. 컨테이너 안의 에이전트는 내 컴퓨터, 브라우저, MCP 서버를 쓸 수 없습니다. Gemini와 플러그인 에이전트는 컨테이너에서 실행되지 않습니다.",
  temizle: "컨테이너 파일 삭제",
  temizleAciklama:
    "준비한 컨테이너와 그 안의 로그인, 그곳에서 시작한 채팅의 에이전트 기록을 삭제합니다.",
  sil: "삭제",
  temizlensinMi: "컨테이너 파일을 삭제할까요?",
  temizleNe:
    "그곳에서 시작한 채팅은 Phoenix에서 계속 읽을 수 있지만 에이전트가 이어 갈 수는 없습니다. 되돌릴 수 없습니다.",
  vazgec: "취소",
  okunamadi: "컨테이너 설정을 읽지 못했습니다",
  degismedi: "컨테이너 설정이 바뀌지 않았습니다",
  sorun: {
    bad_host: "도메인 이름이 아닙니다. pypi.org처럼 이름만 쓰세요. IP 주소는 안 됩니다.",
    too_many_hosts: "목록이 가득 찼습니다. 쓰지 않는 주소를 먼저 제거하세요.",
    bad_key: "API 키가 아닌 것 같습니다.",
    vault_failed: "운영체제의 자격 증명 저장소가 응답하지 않았습니다.",
    not_this_agent: "이 에이전트는 컨테이너에서 실행되지 않습니다.",
    no_engine: "Docker가 실행 중이 아닙니다.",
    image_missing: "먼저 컨테이너를 준비하세요.",
    engine_failed:
      "Docker가 처리하지 못했습니다. 컨테이너를 쓰는 채팅이 열려 있으면 먼저 닫으세요.",
  },
  isaret: "컨테이너",
  isaretNotu: "이 채팅의 에이전트는 Docker 컨테이너에서 실행됩니다.",
  baslamadi: "에이전트를 컨테이너에서 시작하지 못했습니다",
  engel: {
    not_this_agent:
      "이 에이전트는 컨테이너에서 실행되지 않습니다. Claude나 Codex를 고르거나 설정 → 보안 및 권한에서 컨테이너를 끄세요.",
    no_engine:
      "Docker가 실행 중이 아닙니다. Docker를 열거나 설정 → 보안 및 권한에서 컨테이너를 끄세요.",
    image_missing: "컨테이너가 준비되지 않았습니다. 설정 → 보안 및 권한에서 준비하세요.",
    sign_in_missing:
      "컨테이너 로그인이 없습니다. 설정 → 보안 및 권한에서 키를 추가하거나 로그인하세요.",
    not_started:
      "Docker가 컨테이너를 열지 못했습니다. Docker가 실행 중인지 확인하고 다시 시도하세요.",
  },
};
