/**
 * 임시(목업) 데이터
 * - 나중에 백엔드/DB(API)로 교체할 부분입니다.
 * - 건물 이름과 좌표(lat, lng)는 OpenStreetMap의 백석대학교 건물 위치입니다 (2026-11-16 조회).
 * - 건물 종류(type), 층별 시설(floors), 혼잡도(crowd), 평가(rating)는 화면 확인용 예시값입니다. 진리관 층 정보는 팀원 화면 값.
 * - levels: [지상 층수, 지하 층수], elevator: 엘리베이터 여부 (모르면 비워 둠)
 *   실제 자료는 자료 담당(2번)이 확인한 값으로 바꿔주세요.
 */
const CAMPUS_CENTER = { lat: 36.8397504, lng: 127.1850643 }; // OSM 백석대학교 영역 중심
const CAMPUS_LOGO = { lat: 36.8406, lng: 127.1863, name: "백석대학교", src: "icons/bu-emblem.png" }; // 운동장 동쪽

const FACILITY_TYPES = {
  convenience: "편의점",
  cafe: "카페",
  printer: "프린터",
  atm: "ATM",
  restroom: "화장실",
};

/** 지도 마커 종류: [색, 이름] */
const BUILDING_TYPES = {
  lecture: ["#4A7DFF", "강의동"],
  food: ["#FF7A2F", "식당"],
  sport: ["#14B8A6", "체육"],
  art: ["#EC4899", "예술"],
  hall: ["#F59E0B", "공연장"],
  library: ["#0EA5E9", "도서관"],
  office: ["#64748B", "행정"],
  dorm: ["#8B5CF6", "생활관"],
};

/**
 * 서버 DB 에 칸이 없는 건물 추가 정보 (서버로 열어도 이 값을 덧붙임)
 * - en: 건물 영어 이름 (요약 카드 이름 아래). 학교 공식 영문 표기를 찾지 못해, 본부동은 조원이 정한 이름,
 *   나머지는 고유 이름은 발음대로(진리관 → Jinri Hall), 쓰임이 분명한 건물은 뜻으로(체육관 → Gymnasium) 적음
 * - everyFloor: 모든 층에 있는 시설 (분류 칩·검색에 쓰임), notes: 카드 아래 안내 문장
 */
const BUILDING_EXTRAS = {
  seungri: { en: "Seungri Hall" },
  gym: { en: "Gymnasium" },
  johyung: { en: "Johyung Hall" },
  mokyang: { en: "Mokyang Hall" },
  bokji: { en: "Student Welfare Center" },
  jinri: { en: "Jinri Hall" },
  gyosu: { en: "Faculty Hall" },
  baekseokhall: { en: "Baekseok Hall" },
  insung: { en: "Inseong Hall" },
  jihye: { en: "Jihye Hall" },
  art: { en: "College of Arts Building" },
  jayu: { en: "Jayu Hall" },
  library: { en: "Baekseok Library" },
  global: { en: "Global Food Service Hall" },
  dorm: { en: "Baekseok Dormitory" },
  changjo: { en: "Changjo Hall" },
  bonbu: {
    en: "Main Administration Building",
    everyFloor: ["restroom"],
    notes: ["화장실: 각 층"],
  },
};

/**
 * 학부(과) 사무실과 주요 부서 위치, 전화번호
 * 출처: 백석대학교 「2025-2학기 수강신청 일정 안내」 학부사무실 및 주요부서 안내 (2025-07-25 게시)
 * https://www.bu.ac.kr/sites/web/intro/2025_2.html  전화번호는 모두 041-550-XXXX
 * - buildingId: 지도 건물, floor: 호수에서 읽은 층, room: 원문 위치, phones: 뒤 네 자리
 * - 지도에 없는 건물(은혜관, 음악관)은 buildingId 없이 둠 → 건물 화면에는 안 나오고 검색에서만 나옴
 */
const OFFICE_TEL_PREFIX = "041-550-";
const DEPT_OFFICES = [
  { name: "기독교학부", buildingId: "mokyang", floor: "1층", room: "목양관 103호", phones: ["2402", "2547", "2548"] },
  { name: "어문학부", buildingId: "bonbu", floor: "4층", room: "본부동 411호", phones: ["9148", "9149"] },
  { name: "사회복지학부", buildingId: "jinri", floor: "3층", room: "진리관 302호", phones: ["0541", "2597"] },
  { name: "경찰학부", buildingId: "bonbu", floor: "7층", room: "본부동 715호", phones: ["9157", "2327"] },
  { name: "경상학부", buildingId: "jihye", floor: "6층", room: "지혜관 609호", phones: ["9173", "9174"] },
  { name: "관광학부", buildingId: "bonbu", floor: "4층", room: "본부동 411호", phones: ["2328", "2824", "2823"] },
  { name: "외식산업학부", buildingId: "global", floor: "2층", room: "글로벌외식관 205호", phones: ["2034", "2056", "2956"] },
  { name: "사범학부", buildingId: "bonbu", floor: "6층", room: "본부동 601호", phones: ["9152", "9088", "9087"] },
  { name: "컴퓨터공학부", buildingId: "bonbu", floor: "7층", room: "본부동 716호", phones: ["2514", "2515", "2516", "9053"] },
  { name: "첨단IT학부", buildingId: "bonbu", floor: "7층", room: "본부동 716호", phones: ["2539", "2875"] },
  { name: "보건학부", buildingId: "johyung", floor: "6층", room: "조형관 618호", phones: ["2995", "2827", "2163", "2343"] },
  { name: "간호학과", buildingId: "johyung", floor: "6층", room: "조형관 618호", phones: ["2151", "2162", "2319"] },
  { name: "디자인영상학부", buildingId: "johyung", floor: "3층", room: "조형관 309호", phones: ["2714", "2715", "2329", "2713"] },
  { name: "디자인영상학부", label: "실습지원실", buildingId: "johyung", floor: "지하 1층", room: "조형관 B113호", phones: ["2096", "2944"], note: "가마실, 실습지원실" },
  { name: "스포츠과학부", buildingId: "gym", floor: "3층", room: "백석체육관 302호", phones: ["2107", "2108"] },
  { name: "문화예술학부", buildingId: "art", floor: "1층", room: "예술대학동 105호", phones: ["2941", "2942"] },
  { name: "문화예술학부", label: "피아노·뮤지컬 실습지원", buildingId: "art", floor: "1층", room: "예술대학동 103호", phones: ["2673"], note: "피아노/뮤지컬 실습지원" },
  { name: "문화예술학부", label: "실용음악 실습지원", buildingId: "gym", floor: "지하 1층", room: "음악관 106호 / 체육관 B103호", phones: ["2593", "0817"], note: "실용음악 실습지원" },
  { name: "문화예술학부", label: "연기예술·뮤지컬 실습지원", buildingId: "johyung", floor: "8층", room: "조형관 813-1호", phones: ["2154"], note: "연기예술/뮤지컬 실습지원" },
  { name: "자유전공학부", buildingId: "library", floor: "1층", room: "학술정보관 1층", phones: ["0666"] },
  { name: "국제학부", room: "은혜관 201호", phones: ["2220"] },
  { name: "혁신교육플랫폼대학", buildingId: "bonbu", floor: "7층", room: "본부동 715호", phones: ["0829"] },
  { name: "교양대학", buildingId: "jinri", floor: "2층", room: "진리관 2층", phones: ["0806"] },
  { name: "교수학습개발원", buildingId: "library", floor: "6층", room: "학술정보관 6층", phones: ["0726"] },
  { name: "교목실", buildingId: "baekseokhall", floor: "1층", room: "백석홀 1층", phones: ["9162", "9163", "9164"] },
  { name: "취업진로지원처", buildingId: "insung", floor: "2층", room: "인성관 2층", phones: ["0780"] },
  { name: "인성개발원", buildingId: "insung", floor: "4층", room: "인성관 4층", phones: ["0747"] },
  { name: "사회봉사센터", buildingId: "mokyang", floor: "1층", room: "목양관 1층", phones: ["2689", "0891"] },
  { name: "학생역량관리센터", buildingId: "jinri", floor: "2층", room: "진리관 211호", phones: ["9074", "9047"] },
];
/** 카드에 보일 이름: 학부·학과는 "OO학부 사무실", 실습실은 "OO학부 실습지원", 부서는 이름 그대로 */
const officeTitle = (o) => (o.label ? `${o.name} ${o.label}` : /(학부|학과)$/.test(o.name) ? `${o.name} 사무실` : o.name);

/** 층 하나: 층 이름, 시설 분류(FACILITY_TYPES 키, 분류 칩과 챗봇이 씀), 메모, 카드에 보일 이름들(없으면 시설 분류 이름) */
const fl = (floor, facilities, note = "", places) => ({ floor, facilities, note, ...(places && { places }) });
const BUILDINGS = [
  { id: "seungri", name: "승리관", lat: 36.841763, lng: 127.185758, type: "lecture", floors: [fl("1층", ["printer", "restroom"])] },
  { id: "gym", name: "체육관", lat: 36.841366, lng: 127.187434, type: "sport", floors: [fl("1층", ["restroom"])] },
  { id: "johyung", name: "조형관", lat: 36.840894, lng: 127.188438, type: "art", floors: [fl("1층", ["cafe", "convenience"], "", ["CU"]), fl("2층", ["restroom"])] },
  { id: "mokyang", name: "목양관", lat: 36.840874, lng: 127.183654, type: "lecture", floors: [fl("1층", ["restroom"]), fl("2층", ["printer"])] },
  { id: "bokji", name: "학생복지관", aliases: ["복지관"], lat: 36.840597, lng: 127.182496, type: "food",
    floors: [fl("지하 1층", [], "", ["밀겨울"]), fl("1층", ["cafe", "convenience"], "", ["카페", "세븐일레븐"]), fl("2층", ["printer", "restroom"])],
    crowd: { label: "조금 붐벼요", minutesAgo: 5, confirms: 7 } },
  { id: "jinri", name: "진리관", lat: 36.840169, lng: 127.184518, type: "lecture", levels: [5, 1], elevator: false,
    floors: [fl("1층", ["atm"], "", ["서점", "문구점", "신한은행", "우편취급국", "보건실"]), fl("지하 1층", ["convenience"], "", ["CU"])] },
  { id: "gyosu", name: "교수회관", lat: 36.839697, lng: 127.184804, type: "office", floors: [fl("1층", ["restroom"], "", ["교수회관 1층 식당"]), fl("2층", [], "", ["한식 뷔페"])] },
  { id: "baekseokhall", name: "백석홀", lat: 36.839572, lng: 127.182658, type: "hall", floors: [fl("1층", ["cafe", "restroom"])] },
  { id: "insung", name: "인성관", lat: 36.839405, lng: 127.183558, type: "lecture", floors: [fl("1층", ["printer"])] },
  { id: "bonbu", name: "본부동", lat: 36.83934, lng: 127.185784, type: "office", elevator: true,
    floors: [fl("지하 1층", [], "", ["학교생활상담센터", "도서관"]), fl("1층", ["atm"], "학사지원팀", ["신한은행 ATM", "KB국민은행 ATM"]),
      fl("3층", ["printer"]), fl("6층", ["convenience", "printer"], "", ["CU 편의점", "프린터"])] },
  { id: "jihye", name: "지혜관", lat: 36.838751, lng: 127.184338, type: "lecture",
    floors: [fl("1층", ["printer", "cafe"]), fl("3층", ["convenience"], "", ["CU"])],
    crowd: { label: "조금 붐벼요", minutesAgo: 5, confirms: 7 },
    issues: [{ facility: "printer", floor: "1층", count: 2, minutesAgo: 10 }],
    rating: { score: 4.1, parts: [["시설 상태", 4.2], ["깨끗함", 4.3], ["자리 여유", 2.6]],
      reviews: [["2026학년도 2학기, 3일 전", "2층에 콘센트가 많아서 좋아요"], ["2026학년도 2학기, 1주 전", "1층 프린터가 자주 멈춰요. 2층이 조용해요"]] } },
  { id: "art", name: "예술대학동", lat: 36.838723, lng: 127.187577, type: "art", floors: [fl("1층", ["restroom"]), fl("5층", ["convenience"], "", ["CU"])] },
  { id: "jayu", name: "자유관", lat: 36.838462, lng: 127.183223, type: "lecture", floors: [fl("1층", ["printer"])] },
  { id: "library", name: "백석학술정보관", aliases: ["도서관", "학술정보관"], lat: 36.837766, lng: 127.184041, type: "library",
    floors: [fl("1층", ["cafe", "printer"], "대출, 반납"), fl("2층", [], "", ["도서관"]), fl("3층", [], "", ["도서관"]), fl("4층", [], "", ["도서관"]), fl("5층", [], "", ["도서관"])] },
  { id: "global", name: "글로벌 외식산업관", aliases: ["외식산업관"], lat: 36.837551, lng: 127.185125, type: "food",
    floors: [fl("1층", ["cafe"], "", ["안골식당", "카페"])] },
  { id: "dorm", name: "백석생활관", aliases: ["생활관", "기숙사"], lat: 36.842568, lng: 127.185143, type: "dorm",
    floors: [fl("1층", [], "", ["백석생활관 식당"]), fl("2층", ["convenience"], "", ["GS25"])] },
  { id: "changjo", name: "창조관", lat: 36.837402, lng: 127.182419, type: "lecture", floors: [fl("1층", ["convenience"], "", ["창조관 식당", "GS25"]), fl("4층", ["printer"], "실습실")] },
];

/**
 * 곧 있을 일들 (시트 첫 화면)
 * - cat: academic(학사) / club(동아리) / festival(축제) / event(교내 행사, 전체에서만 보임)
 * - start: 시작일, end: 끝나는 날(마감일). 하루짜리는 start 만.
 * - due: 마감 카드 아래 붙는 말 (예: "접수 마감"), place: 장소와 시간
 * - 학사는 학교 홈페이지 2026년 11월 화면에서 옮긴 값. 나머지는 팀원 화면의 예시값.
 *   관리자 페이지가 생기면 운영자가 올린 값으로 바꿉니다.
 */
const EVENT_CATS = {
  academic: { label: "학사", bg: "#E3F1DA", fg: "#2F6B1F" },
  club: { label: "동아리", bg: "#FCE8D6", fg: "#A2480B" },
  festival: { label: "축제", bg: "#F9E3EC", fg: "#9C2257" },
  event: { label: "교내 행사", bg: "#DDE9FA", fg: "#1F4E9C" },
};
/* 학사일정: 백석대학교 홈페이지 학사일정(전체일정)에서 옮김 (2026-11-28 조회)
 * https://www.bu.ac.kr/web/3443/subview.do  학생과 관계없는 교직원 업무, 입시 일정은 뺌.
 * due 가 있으면 "마감 임박" 카드에 나옴. server/seed.py 의 EVENTS 도 같이 고쳐 주세요. */
const EVENTS = [
  { cat: "academic", start: "2026-09-01", title: "제2학기 개시일, 개강일" },
  { cat: "academic", start: "2026-09-15", end: "2026-09-21", title: "수강신청과목 철회 기간", due: "철회 마감" },
  { cat: "academic", start: "2026-09-24", end: "2026-09-26", title: "추석연휴" },
  { cat: "academic", start: "2026-09-28", title: "수업일수 1/4" },
  { cat: "academic", start: "2026-09-28", end: "2026-10-02", title: "중간 강의평가 기간" },
  { cat: "academic", start: "2026-10-03", title: "개천절" },
  { cat: "academic", start: "2026-10-05", title: "대체휴일" },
  { cat: "academic", start: "2026-10-09", title: "한글날" },
  { cat: "academic", start: "2026-10-26", title: "수업일수 1/2" },
  { cat: "festival", start: "2026-10-27", end: "2026-10-29", title: "진리축전" },
  { cat: "event", start: "2026-10-30", title: "백석학원 건학50주년 기념일" },
  { cat: "academic", start: "2026-11-01", title: "개교기념일" },
  { cat: "academic", start: "2026-11-09", end: "2026-12-04", title: "2027-1학기 전공변경, 전부(과) 신청 기간", due: "신청 마감" },
  { cat: "academic", start: "2026-11-23", title: "수업일수 3/4" },
  { cat: "academic", start: "2026-11-23", end: "2026-11-27", title: "기말 강의평가 기간", due: "평가 마감" },
  { cat: "academic", start: "2026-11-23", end: "2026-11-27", title: "동계 계절학기 수강신청 기간", due: "신청 마감" },
  { cat: "academic", start: "2026-12-07", end: "2026-12-09", title: "동계 계절학기 등록 기간", due: "등록 마감" },
  { cat: "academic", start: "2026-12-08", end: "2026-12-14", title: "지정보강주" },
  { cat: "academic", start: "2026-12-15", end: "2026-12-21", title: "2학기 기말고사 기간" },
  { cat: "academic", start: "2026-12-21", title: "종강일" },
  { cat: "academic", start: "2026-12-22", title: "동계방학 시작" },
  { cat: "academic", start: "2026-12-22", end: "2027-01-13", title: "동계 계절학기" },
  { cat: "academic", start: "2026-12-25", title: "성탄절" },
  { cat: "academic", start: "2026-12-29", end: "2026-12-31", title: "2학기 성적열람 기간" },
  { cat: "academic", start: "2027-01-01", title: "신정" },
  { cat: "academic", start: "2027-01-04", title: "성적마감" },
  { cat: "academic", start: "2027-01-04", end: "2027-01-15", title: "2027-1학기 재입학 신청 기간", due: "신청 마감" },
  { cat: "academic", start: "2027-01-19", end: "2027-01-20", title: "동계 계절학기 성적열람 기간" },
  { cat: "academic", start: "2027-02-01", end: "2027-02-05", title: "2027-1학기 수강신청 기간(재학생)", due: "신청 마감" },
  { cat: "academic", start: "2027-02-06", end: "2027-02-08", title: "설연휴" },
  { cat: "academic", start: "2027-02-09", title: "대체휴일" },
  { cat: "event", start: "2027-02-16", title: "2026학년도 전기 학위수여식" },
  { cat: "event", start: "2027-02-18", title: "2027학년도 신입생 입학식" },
  { cat: "academic", start: "2027-02-19", end: "2027-02-22", title: "2027-1학기 수강신청 기간(신·편입생)", due: "신청 마감" },
  { cat: "academic", start: "2027-02-22", end: "2027-02-26", title: "재학생 등록 기간", due: "등록 마감" },
  { cat: "academic", start: "2027-02-22", end: "2027-02-26", title: "조기졸업 신청 기간", due: "신청 마감" },
  { cat: "academic", start: "2027-02-23", end: "2027-03-08", title: "졸업이수학점 확인 기간" },
  { cat: "academic", start: "2027-02-23", end: "2027-03-08", title: "2027-1학기 수강신청 정정 기간(전체)", due: "정정 마감" },
];

/**
 * 학식 데이터
 * - 식당 이름, 층, 운영시간은 2번(데이터 담당) 자료. 가격은 아직 없음.
 * - 메뉴: 서버가 켜져 있으면 서버가 날짜마다 채운 메뉴(server/menu_auto.py), 서버가 없으면 아래 예시.
 *   지금은 점심만 운영하는 것으로 잡혀 있음.
 * - weeklyMenu 키: 1(월) ~ 5(금). 주말은 미운영.
 * - hours: "HH:MM ~ HH:MM" 를 "/" 로 구분
 */
const CAFETERIAS = [
  {
    id: "c1", name: "백석생활관 식당", buildingId: "dorm", floor: "1층", hours: "11:00 ~ 14:00", price: "",
    weeklyMenu: {
      1: { lunch: ["쌀밥", "육개장", "마파두부", "감자조림", "메추리알장조림", "배추김치"] },
      2: { lunch: ["흑미밥", "된장국", "고등어구이", "어묵볶음", "두부조림", "열무김치"] },
      3: { lunch: ["쌀밥", "북엇국", "닭볶음탕", "메추리알장조림", "샐러드", "단무지"] },
      4: { lunch: ["쌀밥", "떡국", "닭갈비", "감자조림", "두부조림", "총각김치"] },
      5: { lunch: ["보리밥", "어묵국", "마파두부", "잡채", "멸치볶음", "단무지"] },
    },
  },
  {
    id: "c5", name: "교수회관 2층 한식 뷔페", buildingId: "gyosu", floor: "2층", hours: "10:40 ~ 14:00", price: "7,000원",
    weeklyMenu: {
      1: { lunch: ["흑미밥", "순두부찌개", "제육볶음", "오이무침", "샐러드", "깍두기"] },
      2: { lunch: ["잡곡밥", "미역국", "갈비찜", "어묵볶음", "메추리알장조림", "열무김치"] },
      3: { lunch: ["기장밥", "떡국", "함박스테이크", "시금치나물", "오이무침", "총각김치"] },
      4: { lunch: ["기장밥", "미역국", "생선까스", "도라지무침", "멸치볶음", "열무김치"] },
      5: { lunch: ["기장밥", "청국장", "제육볶음", "콩나물무침", "계란말이", "총각김치"] },
    },
  },
  {
    id: "c3", name: "안골식당", buildingId: "global", floor: "1층", hours: "10:30 ~ 14:00", price: "7,000원",
    weeklyMenu: {
      1: { lunch: ["흑미밥", "소고기무국", "함박스테이크", "콩나물무침", "메추리알장조림", "단무지"] },
      2: { lunch: ["흑미밥", "순두부찌개", "카레", "메추리알장조림", "시금치나물", "단무지"] },
      3: { lunch: ["보리밥", "소고기무국", "훈제오리", "잡채", "숙주나물", "배추김치"] },
      4: { lunch: ["잡곡밥", "감자국", "돈까스", "콩나물무침", "메추리알장조림", "깍두기"] },
      5: { lunch: ["흑미밥", "부대찌개", "오징어볶음", "떡볶이", "두부조림", "총각김치"] },
    },
  },
  {
    id: "c4", name: "밀겨울", buildingId: "bokji", floor: "지하 1층", hours: "08:30 ~ 17:00", price: "메뉴마다 달라요",
    weeklyMenu: {
      1: { lunch: ["쌀밥", "김치찌개", "생선까스", "시금치나물", "두부조림", "단무지"] },
      2: { lunch: ["기장밥", "부대찌개", "제육볶음", "시금치나물", "메추리알장조림", "단무지"] },
      3: { lunch: ["쌀밥", "김치찌개", "오징어볶음", "콩나물무침", "두부조림", "깍두기"] },
      4: { lunch: ["잡곡밥", "소고기무국", "갈비찜", "계란말이", "메추리알장조림", "단무지"] },
      5: { lunch: ["흑미밥", "콩나물국", "갈비찜", "도라지무침", "계란말이", "깍두기"] },
    },
  },,
  {
    id: "c6", name: "창조관 식당", buildingId: "changjo", floor: "1층", hours: "11:00 ~ 14:00", price: "7,000원",
    weeklyMenu: {   // 예시 메뉴 (실제 메뉴는 관리자 화면에서 입력)
      1: { lunch: ["잡곡밥", "된장국", "닭갈비", "잡채", "콩나물무침", "배추김치"] },
      2: { lunch: ["쌀밥", "미역국", "돈까스", "감자조림", "샐러드", "깍두기"] },
      3: { lunch: ["흑미밥", "김치찌개", "불고기", "계란말이", "시금치나물", "단무지"] },
      4: { lunch: ["보리밥", "어묵국", "고등어구이", "두부조림", "숙주나물", "총각김치"] },
      5: { lunch: ["쌀밥", "육개장", "제육볶음", "떡볶이", "오이무침", "배추김치"] },
    },
  },
  { id: "c2", name: "교수회관 1층 식당", buildingId: "gyosu", floor: "1층", hours: "08:30 ~ 17:00", price: "메뉴마다 달라요" }
];

/**
 * 식당 운영 방식 (서버 DB 에 칸이 없어 여기서 덧붙임)
 * - style: buffet(한식 뷔페, 날마다 메뉴가 바뀜) / fixed(단품 메뉴: 정해진 메뉴를 골라 주문)
 * - desc: 단품 메뉴 식당 설명, menu/sides: [이름, 가격]
 * 출처: 백석대학교 자유전공학부 학교 생활 안내 「교내 학식 맛집」(운영 시간·가격),
 *       교수회관 1층 메뉴판, 밀겨울 메뉴판과 지도 앱 메뉴 (2026-12 조원 촬영)
 */
const CAFE_INFO = {
  c5: { style: "buffet" },
  c1: { style: "buffet" },
  c3: { style: "buffet" },
  c6: { style: "buffet" },
  c2: {
    style: "fixed",
    desc: "돈가스, 덮밥, 정식처럼 정해진 메뉴를 골라 주문하는 식당이에요. 카드 단말기로 직접 결제해요.",
    menu: [["치즈돈가스", 6500], ["고구마돈가스", 6500], ["치킨가스", 6000], ["수육보쌈정식", 6500], ["제육덮밥", 6000],
      ["닭갈비덮밥", 6000], ["참치회덮밥", 6000], ["알밥정식", 6000], ["카레라이스", 5500], ["설렁탕", 6500], ["냉모밀", 6000], ["닭강정", 4000]],
  },
  c4: {
    style: "fixed",
    desc: "칼국수, 시락국밥, 만둣국 같은 따뜻한 국물 요리 전문점이에요. 돈가스와 만두 같은 메뉴도 함께 팔아요.",
    menu: [["사골칼국수", 6000], ["칼칼칼국수", 6000], ["칼만둣국", 6500], ["칼칼칼만둣국", 6500], ["사골 시락국밥", 6000],
      ["순한 우삼겹시락국밥", 6500], ["얼큰 우삼겹시락국밥", 6500], ["시락비빔밥", 6500], ["제육덮밥", 6500], ["옛날 육개장", 7900],
      ["돈가스", 6500], ["떡만둣국", 6500], ["사누끼 우동", 5500], ["시원 냉모밀 (계절)", 6000], ["비빔 냉모밀 (계절)", 6000]],
    sides: [["명품 찐만두", 4900], ["갈비만두", 4900], ["철판 군만두", 3500], ["궁중 떡갈비", 3900], ["공깃밥", 1000]],
  },
};

/**
 * 교내 편의점 (브랜드별)
 * - brand: "CU" | "GS25" | "세븐일레븐" | "이마트24"
 * - buildingId: 지도에 있는 건물. 지도에 없는 건물이면 비우고 building 에 이름만 적음
 * - hours: 확인된 것만 (모르면 비워 둠 → 영업 중 표시 안 함)
 * 2026-12-12 교내 편의점 안내(조원 제공 자료)로 최신화: 지혜관 CU 3층, 예술대학동 CU 5층, 창조관 GS25 1층, 학생복지관 세븐일레븐 1층.
 * 백석학술정보관 지하 1층 세븐일레븐은 폐업해 뺌, 자유관 GS25 는 안내에 없어 뺌.
 * 건물 층 정보(BUILDINGS 의 floors)와 server/seed.py 에도 같은 위치가 들어 있어요.
 */
const CONVENIENCE_STORES = [
  { brand: "CU", buildingId: "jinri", floor: "지하 1층", hours: "" },
  { brand: "CU", buildingId: "jihye", floor: "3층", hours: "" },
  { brand: "CU", buildingId: "bonbu", floor: "6층", hours: "" },
  { brand: "CU", buildingId: "johyung", floor: "1층", hours: "" },
  { brand: "CU", buildingId: "art", floor: "5층", hours: "" },
  { brand: "GS25", buildingId: "dorm", floor: "2층", hours: "07:00 ~ 23:00" },
  { brand: "GS25", buildingId: "changjo", floor: "1층", hours: "" },
  { brand: "세븐일레븐", buildingId: "bokji", floor: "1층", hours: "" },
  { brand: "이마트24", buildingId: "", building: "은혜관", floor: "1층", hours: "" },
];

/**
 * 교내 은행, ATM
 * 2026-11-27 카카오맵 장소 정보로 정리. 층은 카카오맵에 나온 것만 (진리관 신한은행 출장소 1층).
 */
const ATMS = [
  { bank: "신한은행", kind: "출장소", buildingId: "jinri", floor: "1층" },
  { bank: "신한은행", kind: "ATM", buildingId: "jinri", floor: "" },
  { bank: "신한은행", kind: "ATM", buildingId: "bonbu", floor: "1층" },
  { bank: "신한은행", kind: "ATM", buildingId: "insung", floor: "" },
  { bank: "신한은행", kind: "ATM", buildingId: "jayu", floor: "" },
  { bank: "KB국민은행", kind: "ATM", buildingId: "jayu", floor: "" },
  { bank: "KB국민은행", kind: "ATM", buildingId: "bonbu", floor: "1층" },
  { bank: "신한은행", kind: "ATM", buildingId: "dorm", floor: "" },
  { bank: "신한은행", kind: "ATM", buildingId: "bokji", floor: "" },
];

const LOST_ITEMS = [
  { id: "l1", type: "found", title: "파란색 텀블러", buildingId: "library", place: "3층 열람실", desc: "", contact: "도서관 안내데스크", date: "2026-12-10" },
  { id: "l2", type: "lost", title: "학생증", buildingId: "jihye", place: "3층 편의점 근처", desc: "이름 김OO", contact: "오픈채팅", date: "2026-12-11" },
];

const REPORTS = [];
