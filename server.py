import argparse
from contextlib import contextmanager
from datetime import datetime, timezone
from hashlib import sha256
from http import HTTPStatus
from http.server import SimpleHTTPRequestHandler, ThreadingHTTPServer
import json
from pathlib import Path
import sqlite3
from urllib.parse import urlsplit
from uuid import UUID

ROOT = Path(__file__).resolve().parent
STATUSES = ("lead", "contact", "trial", "advance", "done")
PRODUCTS = ("code", "maas")
FIELDS = ("name", "sa", "bd", "developers", "tools", "scenario", "voucher", "product", "status", "feedback", "plan")


class SaveConflict(Exception):
    pass


@contextmanager
def database(path):
    connection = sqlite3.connect(path, timeout=10)
    connection.execute("PRAGMA foreign_keys = ON")
    connection.row_factory = sqlite3.Row
    try:
        with connection:
            yield connection
    finally:
        connection.close()


def initialize(path):
    path.parent.mkdir(parents=True, exist_ok=True)
    with database(path) as db:
        db.execute("BEGIN IMMEDIATE")
        db.execute("""
            CREATE TABLE IF NOT EXISTS customers (
                id INTEGER PRIMARY KEY AUTOINCREMENT,
                name TEXT NOT NULL, contact TEXT NOT NULL, channel TEXT NOT NULL,
                product TEXT NOT NULL, status TEXT NOT NULL, feedback TEXT NOT NULL,
                plan TEXT NOT NULL, updated_at TEXT NOT NULL
            )
        """)

        db.execute("""CREATE TABLE IF NOT EXISTS feedback_entries (
            id INTEGER PRIMARY KEY, customer_id INTEGER REFERENCES customers(id) ON DELETE CASCADE,
            body TEXT NOT NULL, created_at TEXT NOT NULL)""")
        db.execute("""CREATE TABLE IF NOT EXISTS save_requests (
            request_id TEXT PRIMARY KEY NOT NULL,
            customer_id INTEGER REFERENCES customers(id) ON DELETE SET NULL,
            fingerprint TEXT NOT NULL)""")
        existing = {row["name"] for row in db.execute("PRAGMA table_info(customers)")}
        if "voucher" not in existing:
            db.execute("ALTER TABLE customers ADD COLUMN voucher TEXT NOT NULL DEFAULT ''")
        if "sa" not in existing:
            for field in ("sa", "bd", "developers", "tools", "scenario"):
                db.execute(f"ALTER TABLE customers ADD COLUMN {field} TEXT NOT NULL DEFAULT ''")
            db.execute("""INSERT INTO feedback_entries(customer_id, body, created_at)
                          SELECT id, feedback, updated_at FROM customers WHERE trim(feedback) != ''""")


def customer_data(row, entries):
    data = dict(row)
    for obsolete in ("contact", "channel", "feedback"):
        data.pop(obsolete)
    data["entries"] = entries
    return data


def feedback_by_customer(db, customer_id=None):
    query = "SELECT * FROM feedback_entries"
    args = ()
    if customer_id is not None:
        query += " WHERE customer_id = ?"
        args = (customer_id,)
    result = {}
    for entry in db.execute(query + " ORDER BY created_at DESC, id DESC", args):
        result.setdefault(entry["customer_id"], []).append(dict(entry))
    return result


def handler_for(path):
    class Handler(SimpleHTTPRequestHandler):
        def __init__(self, *args, **kwargs):
            super().__init__(*args, directory=str(ROOT / "static"), **kwargs)

        def reply(self, code, body):
            payload = json.dumps(body, ensure_ascii=False).encode("utf-8")
            self.send_response(code)
            self.send_header("Content-Type", "application/json; charset=utf-8")
            self.send_header("Cache-Control", "no-store")
            self.send_header("Content-Length", str(len(payload)))
            self.end_headers()
            self.wfile.write(payload)

        def do_GET(self):
            route = urlsplit(self.path).path
            if route == "/api/customers":
                self.api("GET")
            elif route in {"/", "/index.html", "/app.js", "/style.css",
                           "/vendor/react.js", "/vendor/react-dom.js"}:
                super().do_GET()
            else:
                self.send_error(HTTPStatus.NOT_FOUND)

        def do_POST(self):
            self.api("POST")

        def do_PATCH(self):
            self.api("PATCH")

        def do_DELETE(self):
            self.api("DELETE")

        def api(self, method):
            route = urlsplit(self.path).path.split("/")
            if route[:3] != ["", "api", "customers"]:
                return self.reply(404, {"error": "接口不存在"})
            customer_id = None
            if method in {"PATCH", "DELETE"}:
                if len(route) != 4 or not route[3].isascii() or not route[3].isdigit() or len(route[3]) > 18:
                    return self.reply(404, {"error": "客户不存在"})
                customer_id = int(route[3])
            elif len(route) != 3:
                return self.reply(404, {"error": "接口不存在"})
            try:
                changes = self.read_changes(method) if method in {"POST", "PATCH"} else {}
                with database(path) as db:
                    if method == "GET":
                        db.execute("BEGIN")
                        entries = feedback_by_customer(db)
                        rows = db.execute("SELECT * FROM customers ORDER BY updated_at DESC, id DESC")
                        result = [customer_data(row, entries.get(row["id"], [])) for row in rows]
                    elif method == "DELETE":
                        cursor = db.execute("DELETE FROM customers WHERE id = ?", (customer_id,))
                        result = {"id": customer_id} if cursor.rowcount else None
                    else:
                        result = self.save_customer(db, method, customer_id, changes)
            except SaveConflict as error:
                return self.reply(409, {"error": str(error)})
            except (ValueError, UnicodeError) as error:
                return self.reply(400, {"error": str(error)})
            except sqlite3.Error as error:
                self.log_error("SQLite: %s", error)
                return self.reply(500, {"error": "数据库操作失败，请重试"})
            if result is None:
                return self.reply(404, {"error": "客户已被删除或不存在"})
            self.reply(201 if method == "POST" else 200, result)

        def save_customer(self, db, method, customer_id, changes):
            request_id = changes.pop("request_id", None)
            expected = changes.pop("expected", {})
            # Serialize the conflict check, request lookup and the write together.
            db.execute("BEGIN IMMEDIATE")
            if request_id:
                fingerprint = sha256(json.dumps(
                    [method, customer_id, changes, expected], sort_keys=True
                ).encode("utf-8")).hexdigest()
                replay = db.execute("SELECT * FROM save_requests WHERE request_id = ?", (request_id,)).fetchone()
                if replay:
                    if replay["fingerprint"] != fingerprint:
                        raise SaveConflict("保存请求已用于其他内容")
                    return self.saved_customer(db, replay["customer_id"])

            if method == "PATCH":
                current = db.execute("SELECT * FROM customers WHERE id = ?", (customer_id,)).fetchone()
                if current is None:
                    return None
                if any(current[key] not in (previous, changes[key]) for key, previous in expected.items()):
                    raise SaveConflict("资料已在其他窗口更新，请重新打开客户资料后再修改")

            changes["updated_at"] = datetime.now(timezone.utc).isoformat()
            feedback = changes.pop("feedback", "")
            if method == "POST":
                changes.update(contact="", channel="", feedback="")
                columns = ", ".join(changes)
                values = ", ".join("?" for _ in changes)
                cursor = db.execute(f"INSERT INTO customers ({columns}) VALUES ({values})", tuple(changes.values()))
                customer_id = cursor.lastrowid
            else:
                assignments = ", ".join(f"{field} = ?" for field in changes)
                db.execute(f"UPDATE customers SET {assignments} WHERE id = ?", (*changes.values(), customer_id))
            if feedback:
                db.execute("INSERT INTO feedback_entries(customer_id, body, created_at) VALUES (?, ?, ?)",
                           (customer_id, feedback, changes["updated_at"]))
            if request_id:
                db.execute("INSERT INTO save_requests(request_id, customer_id, fingerprint) VALUES (?, ?, ?)", (request_id, customer_id, fingerprint))
            return self.saved_customer(db, customer_id)

        def saved_customer(self, db, customer_id):
            row = db.execute("SELECT * FROM customers WHERE id = ?", (customer_id,)).fetchone()
            return customer_data(row, feedback_by_customer(db, customer_id).get(customer_id, [])) if row else None

        def read_changes(self, method):
            size = int(self.headers.get("Content-Length", "0"))
            if not 0 < size <= 65536 or self.headers.get_content_type() != "application/json":
                raise ValueError("请提交有效的 JSON 数据")
            try:
                data = json.loads(self.rfile.read(size).decode("utf-8"))
            except ValueError:
                raise ValueError("请提交有效的 JSON 数据") from None
            if not isinstance(data, dict):
                raise ValueError("客户字段无效")
            request_id = data.pop("request_id", None)
            expected = data.pop("expected", {})
            if request_id is not None:
                try:
                    if not isinstance(request_id, str) or str(UUID(request_id)) != request_id:
                        raise ValueError
                except ValueError:
                    raise ValueError("保存请求编号无效") from None
            if not data or set(data).difference(FIELDS):
                raise ValueError("客户字段无效")
            if (not isinstance(expected, dict) or (method != "PATCH" and expected)
                    or any(key == "feedback" or key not in data or not isinstance(value, str)
                           for key, value in expected.items())):
                raise ValueError("客户字段无效")
            if method == "POST":
                data = {field: data.get(field, "") for field in FIELDS}
            for field, value in data.items():
                limit = 2000 if field in {"feedback", "plan", "scenario"} else 120
                if not isinstance(value, str) or len(value.strip()) > limit:
                    raise ValueError(f"字段长度超出限制（{limit} 字）或格式无效")
                data[field] = value.strip()
            developers = data.get("developers")
            if developers and not (developers.isascii() and developers.isdigit()):
                raise ValueError("研发人数须为非负整数")
            if "name" in data and not data["name"]:
                raise ValueError("请输入客户名称")
            if "product" in data:
                selected = data["product"].split(",")
                if any(item not in PRODUCTS for item in selected) or len(selected) != len(set(selected)):
                    raise ValueError("请至少选择一个有效的产品")
                data["product"] = ",".join(item for item in PRODUCTS if item in selected)
            if "status" in data and data["status"] not in STATUSES:
                raise ValueError("请选择有效的推进阶段")
            return {**data, "expected": expected, "request_id": request_id}

    return Handler


if __name__ == "__main__":
    parser = argparse.ArgumentParser()
    parser.add_argument("--port", type=int, default=8000)
    parser.add_argument("--db", type=Path, default=ROOT / "data" / "customers.sqlite3")
    args = parser.parse_args()
    initialize(args.db)
    with ThreadingHTTPServer(("127.0.0.1", args.port), handler_for(args.db)) as server:
        print(f"http://127.0.0.1:{server.server_port}", flush=True)
        try:
            server.serve_forever()
        except KeyboardInterrupt:
            pass
