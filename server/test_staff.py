"""학식 담당 계정 확인 (python -m unittest test_staff)
- 자기 식당 메뉴는 올릴 수 있고, 다른 식당 메뉴나 다른 관리자 기능은 못 씀
- 전체 관리자(admin)는 예전처럼 다 됨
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


if __name__ == "__main__":
    unittest.main()
