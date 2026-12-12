"""
DB 초기화 + 예시 데이터 + 관리자 계정 생성

    python seed.py                       # DB 가 없을 때만 생성
    python seed.py --reset               # DB 를 지우고 새로 생성
    ADMIN_PASSWORD=비번 python seed.py    # 관리자 비밀번호 지정 (기본: admin1234)

예시 데이터는 web/js/data.js 와 같은 내용입니다.
실제 학교 자료가 더 모이면 아래 BUILDINGS / CAFETERIAS 를 교체하거나,
관리자 API(POST /api/buildings 등)로 넣으면 됩니다.
DB 구조(schema.sql)가 바뀌었으면 --reset 으로 다시 만드세요.
"""
import json
import os
import sys

from auth import hash_password
import menu_auto
from db import DB_PATH, connect, init_schema, save_building_floors

# ※ 아래 값은 web/js/data.js 와 같은 내용입니다. 한쪽을 바꾸면 다른 쪽도 같이 바꿔 주세요.
#   건물 좌표는 OpenStreetMap 의 백석대학교 건물 위치, 식당 이름·층·운영시간은 2번(데이터 담당) 자료.
FACILITY_TYPES = [('convenience', '편의점'),
 ('cafe', '카페'),
 ('printer', '프린터'),
 ('atm', 'ATM'),
 ('restroom', '화장실')]

BUILDINGS = [{'id': 'seungri',
  'name': '승리관',
  'lat': 36.841763,
  'lng': 127.185758,
  'aliases': [],
  'type': 'lecture',
  'levels': None,
  'elevator': None,
  'floors': [{'floor': '1층', 'facilities': ['printer', 'restroom'], 'note': '', 'places': []}]},
 {'id': 'gym',
  'name': '체육관',
  'lat': 36.841366,
  'lng': 127.187434,
  'aliases': [],
  'type': 'sport',
  'levels': None,
  'elevator': None,
  'floors': [{'floor': '1층', 'facilities': ['restroom'], 'note': '', 'places': []}]},
 {'id': 'johyung',
  'name': '조형관',
  'lat': 36.840894,
  'lng': 127.188438,
  'aliases': [],
  'type': 'art',
  'levels': None,
  'elevator': None,
  'floors': [{'floor': '1층', 'facilities': ['cafe', 'convenience'], 'note': '', 'places': ['CU']},
             {'floor': '2층', 'facilities': ['restroom'], 'note': '', 'places': []}]},
 {'id': 'mokyang',
  'name': '목양관',
  'lat': 36.840874,
  'lng': 127.183654,
  'aliases': [],
  'type': 'lecture',
  'levels': None,
  'elevator': None,
  'floors': [{'floor': '1층', 'facilities': ['restroom'], 'note': '', 'places': []},
             {'floor': '2층', 'facilities': ['printer'], 'note': '', 'places': []}]},
 {'id': 'bokji',
  'name': '학생복지관',
  'lat': 36.840597,
  'lng': 127.182496,
  'aliases': ['복지관'],
  'type': 'food',
  'levels': None,
  'elevator': None,
  'floors': [{'floor': '지하 1층', 'facilities': [], 'note': '', 'places': ['밀겨울']},
             {'floor': '1층', 'facilities': ['cafe', 'convenience'], 'note': '', 'places': ['카페', '세븐일레븐']},
             {'floor': '2층', 'facilities': ['printer', 'restroom'], 'note': '', 'places': []}]},
 {'id': 'jinri',
  'name': '진리관',
  'lat': 36.840169,
  'lng': 127.184518,
  'aliases': [],
  'type': 'lecture',
  'levels': [5, 1],
  'elevator': False,
  'floors': [{'floor': '1층', 'facilities': ['atm'], 'note': '', 'places': ['서점', '문구점', '신한은행', '우편취급국', '보건실']},
             {'floor': '지하 1층', 'facilities': ['convenience'], 'note': '', 'places': ['CU']}]},
 {'id': 'gyosu',
  'name': '교수회관',
  'lat': 36.839697,
  'lng': 127.184804,
  'aliases': [],
  'type': 'office',
  'levels': None,
  'elevator': None,
  'floors': [{'floor': '1층', 'facilities': ['restroom'], 'note': '', 'places': ['교수회관 1층 식당']},
             {'floor': '2층', 'facilities': [], 'note': '', 'places': ['한식 뷔페']}]},
 {'id': 'baekseokhall',
  'name': '백석홀',
  'lat': 36.839572,
  'lng': 127.182658,
  'aliases': [],
  'type': 'hall',
  'levels': None,
  'elevator': None,
  'floors': [{'floor': '1층', 'facilities': ['cafe', 'restroom'], 'note': '', 'places': []}]},
 {'id': 'insung',
  'name': '인성관',
  'lat': 36.839405,
  'lng': 127.183558,
  'aliases': [],
  'type': 'lecture',
  'levels': None,
  'elevator': None,
  'floors': [{'floor': '1층', 'facilities': ['printer'], 'note': '', 'places': []}]},
 {'id': 'bonbu',
  'name': '본부동',
  'lat': 36.83934,
  'lng': 127.185784,
  'aliases': [],
  'type': 'office',
  'levels': None,
  'elevator': True,
  'floors': [{'floor': '지하 1층', 'facilities': [], 'note': '', 'places': ['학교생활상담센터', '도서관']},
             {'floor': '1층', 'facilities': ['atm'], 'note': '학사지원팀', 'places': ['신한은행 ATM', 'KB국민은행 ATM']},
             {'floor': '3층', 'facilities': ['printer'], 'note': '', 'places': []},
             {'floor': '6층', 'facilities': ['convenience', 'printer'], 'note': '', 'places': ['CU 편의점', '프린터']}]},
 {'id': 'jihye',
  'name': '지혜관',
  'lat': 36.838751,
  'lng': 127.184338,
  'aliases': [],
  'type': 'lecture',
  'levels': None,
  'elevator': None,
  'floors': [{'floor': '1층', 'facilities': ['printer', 'cafe'], 'note': '', 'places': []},
             {'floor': '3층', 'facilities': ['convenience'], 'note': '', 'places': ['CU']}]},
 {'id': 'art',
  'name': '예술대학동',
  'lat': 36.838723,
  'lng': 127.187577,
  'aliases': [],
  'type': 'art',
  'levels': None,
  'elevator': None,
  'floors': [{'floor': '1층', 'facilities': ['restroom'], 'note': '', 'places': []},
             {'floor': '5층', 'facilities': ['convenience'], 'note': '', 'places': ['CU']}]},
 {'id': 'jayu',
  'name': '자유관',
  'lat': 36.838462,
  'lng': 127.183223,
  'aliases': [],
  'type': 'lecture',
  'levels': None,
  'elevator': None,
  'floors': [{'floor': '1층', 'facilities': ['printer'], 'note': '', 'places': []}]},
 {'id': 'library',
  'name': '백석학술정보관',
  'lat': 36.837766,
  'lng': 127.184041,
  'aliases': ['도서관', '학술정보관'],
  'type': 'library',
  'levels': None,
  'elevator': None,
  'floors': [{'floor': '1층', 'facilities': ['cafe', 'printer'], 'note': '대출, 반납', 'places': []},
             {'floor': '2층', 'facilities': [], 'note': '', 'places': ['도서관']},
             {'floor': '3층', 'facilities': [], 'note': '', 'places': ['도서관']},
             {'floor': '4층', 'facilities': [], 'note': '', 'places': ['도서관']},
             {'floor': '5층', 'facilities': [], 'note': '', 'places': ['도서관']}]},
 {'id': 'global',
  'name': '글로벌 외식산업관',
  'lat': 36.837551,
  'lng': 127.185125,
  'aliases': ['외식산업관'],
  'type': 'food',
  'levels': None,
  'elevator': None,
  'floors': [{'floor': '1층', 'facilities': ['cafe'], 'note': '', 'places': ['안골식당', '카페']}]},
 {'id': 'dorm',
  'name': '백석생활관',
  'lat': 36.842568,
  'lng': 127.185143,
  'aliases': ['생활관', '기숙사'],
  'type': 'dorm',
  'levels': None,
  'elevator': None,
  'floors': [{'floor': '1층', 'facilities': [], 'note': '', 'places': ['백석생활관 식당']},
             {'floor': '2층', 'facilities': ['convenience'], 'note': '', 'places': ['GS25']}]},
 {'id': 'changjo',
  'name': '창조관',
  'lat': 36.837402,
  'lng': 127.182419,
  'aliases': [],
  'type': 'lecture',
  'levels': None,
  'elevator': None,
  'floors': [{'floor': '1층', 'facilities': ['convenience'], 'note': '', 'places': ['창조관 식당', 'GS25']},
             {'floor': '4층', 'facilities': ['printer'], 'note': '실습실', 'places': []}]}]

CAFETERIAS = [{'id': 'c1', 'name': '백석생활관 식당', 'buildingId': 'dorm', 'floor': '1층', 'hours': '11:00 ~ 14:00', 'price': ''},
 {'id': 'c2', 'name': '교수회관 1층 식당', 'buildingId': 'gyosu', 'floor': '1층', 'hours': '08:30 ~ 17:00', 'price': '메뉴마다 달라요'},
 {'id': 'c3', 'name': '안골식당', 'buildingId': 'global', 'floor': '1층', 'hours': '10:30 ~ 14:00', 'price': '7,000원'},
 {'id': 'c4', 'name': '밀겨울', 'buildingId': 'bokji', 'floor': '지하 1층', 'hours': '08:30 ~ 17:00', 'price': '메뉴마다 달라요'},
 {'id': 'c5', 'name': '교수회관 2층 한식 뷔페', 'buildingId': 'gyosu', 'floor': '2층', 'hours': '10:40 ~ 14:00', 'price': '7,000원'},
 {'id': 'c6', 'name': '창조관 식당', 'buildingId': 'changjo', 'floor': '1층', 'hours': '11:00 ~ 14:00', 'price': '7,000원'}]

# 학식 담당 계정 (식당 id → 아이디). 날마다 메뉴가 바뀌는 뷔페 식당만. 단품 식당(c2, c4)은 메뉴판이 고정이라 없음
STAFF_ACCOUNTS = {"c1": "dorm", "c3": "angol", "c5": "gyosu", "c6": "changjo"}

# 학사·동아리·축제 일정 (web/js/data.js 의 EVENTS 와 같은 내용. 학사일정은 백석대 홈페이지 기준 2026-11-28. 운영 중에는 관리자 API 로 수정)
EVENTS = [
    {"cat": "academic", "start": "2026-09-01", "title": "제2학기 개시일, 개강일"},
    {"cat": "academic", "start": "2026-09-15", "end": "2026-09-21", "title": "수강신청과목 철회 기간", "due": "철회 마감"},
    {"cat": "academic", "start": "2026-09-24", "end": "2026-09-26", "title": "추석연휴"},
    {"cat": "academic", "start": "2026-09-28", "title": "수업일수 1/4"},
    {"cat": "academic", "start": "2026-09-28", "end": "2026-10-02", "title": "중간 강의평가 기간"},
    {"cat": "academic", "start": "2026-10-03", "title": "개천절"},
    {"cat": "academic", "start": "2026-10-05", "title": "대체휴일"},
    {"cat": "academic", "start": "2026-10-09", "title": "한글날"},
    {"cat": "academic", "start": "2026-10-26", "title": "수업일수 1/2"},
    {"cat": "festival", "start": "2026-10-27", "end": "2026-10-29", "title": "진리축전"},
    {"cat": "event", "start": "2026-10-30", "title": "백석학원 건학50주년 기념일"},
    {"cat": "academic", "start": "2026-11-01", "title": "개교기념일"},
    {"cat": "academic", "start": "2026-11-09", "end": "2026-12-04", "title": "2027-1학기 전공변경, 전부(과) 신청 기간", "due": "신청 마감"},
    {"cat": "academic", "start": "2026-11-23", "title": "수업일수 3/4"},
    {"cat": "academic", "start": "2026-11-23", "end": "2026-11-27", "title": "기말 강의평가 기간", "due": "평가 마감"},
    {"cat": "academic", "start": "2026-11-23", "end": "2026-11-27", "title": "동계 계절학기 수강신청 기간", "due": "신청 마감"},
    {"cat": "academic", "start": "2026-12-07", "end": "2026-12-09", "title": "동계 계절학기 등록 기간", "due": "등록 마감"},
    {"cat": "academic", "start": "2026-12-08", "end": "2026-12-14", "title": "지정보강주"},
    {"cat": "academic", "start": "2026-12-15", "end": "2026-12-21", "title": "2학기 기말고사 기간"},
    {"cat": "academic", "start": "2026-12-21", "title": "종강일"},
    {"cat": "academic", "start": "2026-12-22", "title": "동계방학 시작"},
    {"cat": "academic", "start": "2026-12-22", "end": "2027-01-13", "title": "동계 계절학기"},
    {"cat": "academic", "start": "2026-12-25", "title": "성탄절"},
    {"cat": "academic", "start": "2026-12-29", "end": "2026-12-31", "title": "2학기 성적열람 기간"},
    {"cat": "academic", "start": "2027-01-01", "title": "신정"},
    {"cat": "academic", "start": "2027-01-04", "title": "성적마감"},
    {"cat": "academic", "start": "2027-01-04", "end": "2027-01-15", "title": "2027-1학기 재입학 신청 기간", "due": "신청 마감"},
    {"cat": "academic", "start": "2027-01-19", "end": "2027-01-20", "title": "동계 계절학기 성적열람 기간"},
    {"cat": "academic", "start": "2027-02-01", "end": "2027-02-05", "title": "2027-1학기 수강신청 기간(재학생)", "due": "신청 마감"},
    {"cat": "academic", "start": "2027-02-06", "end": "2027-02-08", "title": "설연휴"},
    {"cat": "academic", "start": "2027-02-09", "title": "대체휴일"},
    {"cat": "event", "start": "2027-02-16", "title": "2026학년도 전기 학위수여식"},
    {"cat": "event", "start": "2027-02-18", "title": "2027학년도 신입생 입학식"},
    {"cat": "academic", "start": "2027-02-19", "end": "2027-02-22", "title": "2027-1학기 수강신청 기간(신·편입생)", "due": "신청 마감"},
    {"cat": "academic", "start": "2027-02-22", "end": "2027-02-26", "title": "재학생 등록 기간", "due": "등록 마감"},
    {"cat": "academic", "start": "2027-02-22", "end": "2027-02-26", "title": "조기졸업 신청 기간", "due": "신청 마감"},
    {"cat": "academic", "start": "2027-02-23", "end": "2027-03-08", "title": "졸업이수학점 확인 기간"},
    {"cat": "academic", "start": "2027-02-23", "end": "2027-03-08", "title": "2027-1학기 수강신청 정정 기간(전체)", "due": "정정 마감"},
]

LOST_ITEMS = [('found', '파란색 텀블러', 'library', '3층 열람실', '', '도서관 안내데스크'), ('lost', '학생증', 'jihye', '3층 편의점 근처', '이름 김OO', '오픈채팅')]


def seed(conn):
    conn.executemany("INSERT OR IGNORE INTO facility_types (key, label) VALUES (?, ?)", FACILITY_TYPES)
    for b in BUILDINGS:
        levels = b["levels"] or [None, None]
        elevator = None if b["elevator"] is None else int(b["elevator"])
        conn.execute(
            """INSERT INTO buildings (id, name, lat, lng, aliases, type, levels_above, levels_below, elevator)
               VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)""",
            (b["id"], b["name"], b["lat"], b["lng"], json.dumps(b["aliases"], ensure_ascii=False), b["type"],
             levels[0], levels[1], elevator))
        save_building_floors(conn, b["id"], b["floors"])

    for c in CAFETERIAS:
        conn.execute("INSERT INTO cafeterias (id, name, building_id, floor, hours, price) VALUES (?,?,?,?,?,?)",
                     (c["id"], c["name"], c["buildingId"], c["floor"], c["hours"], c["price"]))
    menu_auto.fill_week(conn)  # 이번 주 메뉴 (서버가 켜져 있으면 날짜가 바뀔 때마다 다시 채움)

    conn.executemany(
        "INSERT INTO lost_items (type, title, building_id, place, description, contact) VALUES (?,?,?,?,?,?)",
        LOST_ITEMS)

    conn.executemany(
        "INSERT INTO events (cat, title, start_date, end_date, due, place) VALUES (?,?,?,?,?,?)",
        [(e["cat"], e["title"], e.get("start"), e.get("end"), e.get("due", ""), e.get("place", "")) for e in EVENTS])

    username = os.environ.get("ADMIN_USERNAME", "admin")
    password = os.environ.get("ADMIN_PASSWORD", "admin1234")
    conn.execute("INSERT INTO users (username, password_hash, role) VALUES (?, ?, 'admin')",
                 (username, hash_password(password)))
    staff_pw = os.environ.get("STAFF_PASSWORD", "menu1234")
    conn.executemany("INSERT INTO users (username, password_hash, role, cafeteria_id) VALUES (?, ?, 'staff', ?)",
                     [(name, hash_password(staff_pw), cid) for cid, name in STAFF_ACCOUNTS.items()])
    conn.commit()
    print(f"관리자 계정: {username} / {password}  (배포 전 꼭 ADMIN_PASSWORD 로 바꾸세요)")
    print(f"학식 담당 계정: {', '.join(STAFF_ACCOUNTS.values())} / {staff_pw}  (자기 식당 메뉴만 올릴 수 있어요)")


if __name__ == "__main__":
    if "--reset" in sys.argv and DB_PATH.exists():
        DB_PATH.unlink()
    if DB_PATH.exists():
        print(f"이미 DB 가 있어요: {DB_PATH}  (다시 만들려면 --reset)")
        sys.exit(0)
    DB_PATH.parent.mkdir(parents=True, exist_ok=True)
    conn = connect()
    init_schema(conn)
    seed(conn)
    print(f"DB 생성 완료: {DB_PATH}")
