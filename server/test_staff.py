"""학식 담당 계정, 분실물 자동 정리 확인 (python -m unittest test_staff)
- 자기 식당 메뉴는 올릴 수 있고, 다른 식당 메뉴나 다른 관리자 기능은 못 씀
- 전체 관리자(admin)는 예전처럼 다 됨
- 관리자는 '계정' 탭(/api/users)에서 학식 담당 계정을 만들고 지울 수 있음
- 올린 지 30일이 지난 분실물은 날짜가 바뀐 뒤 첫 요청에서 지워짐
"""
import os
import sqlite3
import tempfile
import unittest
from pathlib import Path

_tmp = tempfile.TemporaryDirectory()
os.environ["CAMPUS_DB"] = str(Path(_tmp.name) / "test.db")

import db  # noqa: E402  (CAMPUS_DB 를 정한 뒤에 불러와야 함)
import seed  # noqa: E402

_conn = db.connect()
db.init_schema(_conn)
seed.seed(_conn)
_conn.close()

import app as app_module  # noqa: E402
from app import app  # noqa: E402

DAY = "2026-12-14"


class StaffAccountTest(unittest.TestCase):
    def setUp(self):
        self.client = app.test_client()

    def login(self, username, password):
        res = self.client.post("/api/auth/login", json={"username": username, "password": password})
        self.assertEqual(res.status_code, 200)
        return res.get_json(), {"Authorization": f"Bearer {res.get_json()['token']}"}

    def put_menu(self, headers, cafeteria_id, items):
        return self.client.put("/api/menus", headers=headers, json={"menus": [
            {"cafeteriaId": cafeteria_id, "date": DAY, "meal": "lunch", "items": items}]})

    def menu(self, cafeteria_id):
        rows = self.client.get(f"/api/menus?from={DAY}&to={DAY}&cafeteriaId={cafeteria_id}").get_json()
        return next((m["items"] for m in rows if m["meal"] == "lunch"), [])

    def test_seed_makes_account_per_buffet(self):
        for cid, name in seed.STAFF_ACCOUNTS.items():
            data, headers = self.login(name, "menu1234")
            self.assertEqual((data["user"]["role"], data["user"]["cafeteriaId"]), ("staff", cid))
            me = self.client.get("/api/auth/me", headers=headers).get_json()
            self.assertEqual(me["cafeteriaId"], cid)

    def test_staff_saves_own_menu(self):
        _, headers = self.login(seed.STAFF_ACCOUNTS["c3"], "menu1234")
        self.assertEqual(self.put_menu(headers, "c3", ["제육볶음", "된장국"]).status_code, 200)
        self.assertEqual(self.menu("c3"), ["제육볶음", "된장국"])

    def test_staff_cannot_touch_other_cafeteria(self):
        _, headers = self.login(seed.STAFF_ACCOUNTS["c3"], "menu1234")
        before = self.menu("c5")
        self.assertEqual(self.put_menu(headers, "c5", ["남의 메뉴"]).status_code, 403)
        self.assertEqual(self.menu("c5"), before)

    def test_staff_cannot_use_admin_api(self):
        _, headers = self.login(seed.STAFF_ACCOUNTS["c1"], "menu1234")
        res = self.client.patch("/api/reports/1", headers=headers, json={"status": "done"})
        self.assertEqual(res.status_code, 403)
        res = self.client.post("/api/events", headers=headers, json={"cat": "event", "title": "x", "start": DAY})
        self.assertEqual(res.status_code, 403)

    def test_admin_saves_any_menu(self):
        _, headers = self.login("admin", "admin1234")
        self.assertEqual(self.put_menu(headers, "c6", ["카레"]).status_code, 200)
        self.assertEqual(self.menu("c6"), ["카레"])
        res = self.client.post("/api/events", headers=headers, json={"cat": "event", "title": "x", "start": DAY})
        self.assertEqual(res.status_code, 201)

    def test_migrate_adds_column_to_old_db(self):
        path = Path(_tmp.name) / "old.db"
        old = sqlite3.connect(path)
        old.execute("CREATE TABLE users (id INTEGER PRIMARY KEY, username TEXT, password_hash TEXT, role TEXT)")
        old.close()
        conn = db.connect(path)
        db.migrate(conn)
        self.assertIn("cafeteria_id", {r[1] for r in conn.execute("PRAGMA table_info(users)")})
        conn.close()

    def test_admin_creates_and_deletes_staff(self):
        _, admin = self.login("admin", "admin1234")
        res = self.client.post("/api/users", headers=admin, json={"username": "dorm2", "password": "pass1234", "cafeteriaId": "c1"})
        self.assertEqual(res.status_code, 201)
        uid = res.get_json()["id"]
        listed = self.client.get("/api/users", headers=admin).get_json()
        self.assertIn(("dorm2", "c1"), [(u["username"], u["cafeteriaId"]) for u in listed])
        self.assertNotIn("admin", [u["username"] for u in listed])

        _, staff = self.login("dorm2", "pass1234")
        self.assertEqual(self.put_menu(staff, "c1", ["카레"]).status_code, 200)
        self.assertEqual(self.put_menu(staff, "c3", ["카레"]).status_code, 403)

        self.assertEqual(self.client.delete(f"/api/users/{uid}", headers=admin).status_code, 200)
        self.assertEqual(self.put_menu(staff, "c1", ["카레"]).status_code, 401)  # 지운 계정의 토큰은 바로 막힘
        res = self.client.post("/api/auth/login", json={"username": "dorm2", "password": "pass1234"})
        self.assertEqual(res.status_code, 401)

    def test_create_staff_checks_input(self):
        _, admin = self.login("admin", "admin1234")
        bad = [
            ({"username": "angol", "password": "pass1234", "cafeteriaId": "c3"}, 409),   # 이미 있는 아이디
            ({"username": "newone", "password": "12345", "cafeteriaId": "c3"}, 400),    # 비밀번호 6자 미만
            ({"username": "newone", "password": "pass1234", "cafeteriaId": "c2"}, 400),  # 단품 메뉴 식당
            ({"username": "newone", "password": "pass1234", "cafeteriaId": "zz"}, 404),  # 없는 식당
            ({"username": "New One", "password": "pass1234", "cafeteriaId": "c3"}, 400), # 아이디 형식
        ]
        for body, status in bad:
            self.assertEqual(self.client.post("/api/users", headers=admin, json=body).status_code, status, body)

    def test_staff_cannot_manage_accounts_and_admin_cannot_be_deleted(self):
        _, staff = self.login(seed.STAFF_ACCOUNTS["c3"], "menu1234")
        self.assertEqual(self.client.get("/api/users", headers=staff).status_code, 403)
        res = self.client.post("/api/users", headers=staff, json={"username": "x1x", "password": "pass1234", "cafeteriaId": "c3"})
        self.assertEqual(res.status_code, 403)
        admin_data, admin = self.login("admin", "admin1234")
        self.assertEqual(self.client.delete(f"/api/users/{admin_data['user']['id']}", headers=admin).status_code, 404)

    def test_old_lost_items_are_cleaned_daily(self):
        conn = db.connect()
        conn.execute("INSERT INTO lost_items (type, title, date) VALUES ('lost', '31일 전', date('now', 'localtime', '-31 days'))")
        conn.execute("INSERT INTO lost_items (type, title, date) VALUES ('lost', '29일 전', date('now', 'localtime', '-29 days'))")
        conn.commit()
        conn.close()
        app_module._menus_filled_on = None  # 날짜가 바뀐 것처럼
        titles = [x["title"] for x in self.client.get("/api/lost?all=1").get_json()]
        self.assertNotIn("31일 전", titles)
        self.assertIn("29일 전", titles)


if __name__ == "__main__":
    unittest.main()
