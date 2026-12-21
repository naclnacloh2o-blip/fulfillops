"""Tái hiện phần B tại 57a5b56 trong cụm PostgreSQL do run.sh tạo riêng."""

import json
import os
import subprocess
import uuid

import requests
from pathlib import Path
from playwright.sync_api import sync_playwright, expect

root = Path(os.environ["M"]) / "out"
assert __debug__ and root.is_dir()
assert (root.parent / "pg" / "postmaster.pid").exists()
UI = os.environ["AUTH_UI_REAL_BASE_URL"]
assert (
    UI == "http://127.0.0.1:5547"
    and os.environ["AUTH_TEST_BASE_URL"] == "http://127.0.0.1:3547"
)
assert (
    os.environ["PGHOST"] == "127.0.0.1"
    and os.environ["PGPORT"] == "55637"
    and os.environ["PGDATABASE"] == "fulfillops_test_proof"
)


def sql(q):
    return subprocess.check_output(
        ["psql", "-XAtq", "-v", "ON_ERROR_STOP=1", "-c", q], text=True
    ).strip()


def rows(q):
    return json.loads(sql("select coalesce(json_agg(z),'[]') from (" + q + ") z"))


def state():
    tables = "inventories orders order_items allocations allocation_items warehouse_tasks carrier_shipments inventory_movements audit_logs".split()
    return {
        t: sql(
            "select count(*),md5(coalesce(json_agg(v order by v.id)::text,'[]')) from "
            + t
            + " v"
        )
        for t in tables
    }


def save():
    (root / "observations.json").write_text(
        json.dumps(report, ensure_ascii=False, indent=2) + "\n"
    )


def key():
    return "qa-" + str(uuid.uuid4())


report = {
    "tested_commit": subprocess.check_output(
        ["git", "rev-parse", "HEAD"], text=True
    ).strip(),
    "tested_tree": subprocess.check_output(
        ["git", "rev-parse", "HEAD^{tree}"], text=True
    ).strip(),
    "TC037_expected_from": "c897445 (PR #17, independent expectations)",
    "TC037": {},
}
agents = {}
ids = {}
C = "coordinator01"
A = "qa-b-admin"
W = "warehouse01"


def call(who, path, body=None, method=None, expect=None, key=None):
    s = agents.setdefault(who, requests.Session())
    s.trust_env = False
    headers = {"Origin": UI}
    if key:
        headers["Idempotency-Key"] = key
    if path != "/auth/login":
        headers["X-CSRF-Token"] = next(
            v for k, v in s.cookies.items() if k.endswith("_csrf")
        )
    res = s.request(
        method or ("POST" if body is not None else "GET"),
        UI + "/api" + path,
        json=body,
        headers=headers,
        timeout=12,
    )
    out = res.json() if res.content else {}
    if expect == "any":
        return res.status_code, out
    assert 200 <= res.status_code < 300, (who, path, res.status_code, str(out)[:200])
    return out


def post(path, data, who=C, **kw):
    return call(who, path, data, **kw)


def patch(path, data, who=C, **kw):
    return call(who, path, data, "PATCH", **kw)


def get(path, who=C, **kw):
    return call(who, path, **kw)


def warehouse(code):
    return post(
        "/warehouses", dict(warehouse_code=code, name="Kho " + code, address="Hà Nội")
    )["id"]


def product(code):
    return post(
        "/products",
        dict(
            product_code=code,
            name="Áo thử " + code,
            unit="cai",
            current_unit_price_vnd="150000",
        ),
    )["id"]


def init(w, p, n, **kwargs):
    return call(
        C,
        f"/warehouses/{w}/inventory/{p}",
        dict(quantity=n, reason="Kiểm kê thử", **kwargs),
        "PUT",
    )


def order(o):
    return "/orders/" + o


def rc(o):
    return "/reconciliation" + order(o)


def lot(o, aid=None):
    return next(
        x
        for x in get("/fulfillment?order_id=" + o)["items"]
        if not aid or x["id"] == aid
    )


def task(l):
    return "/fulfillment/tasks/" + l["task"]["id"]


def assign(l, w):
    return patch(task(l), dict(action="assign", assignee_id=ids[w]))


def act(l, w, a):
    return patch(task(l), dict(action=a), w)


def draft(l, **kw):
    return post(
        "/carrier-demo/shipments",
        dict(
            allocation_id=l["id"],
            carrier_id=carrier,
            handover_due_at="2030-08-12T00:00:00Z",
        ),
        key=key(),
        **kw,
    )


def ship(s):
    return "/carrier-demo/shipments/" + s["id"]


def hand(s, refuse=False, **kw):
    d = dict(
        expected_version=s["version"],
        lines=[
            dict(
                allocation_item_id=x["allocation_item_id"],
                actual_quantity=x["quantity"],
            )
            for x in s["lines"]
        ],
    )
    if refuse:
        d["reason"] = "Đối tác từ chối dù kiểm đủ"
    else:
        d["evidence"] = "QA-BB-01"
    return post(ship(s) + ("/handover-rejections" if refuse else "/handover"), d, **kw)


def result(s, ns, **kw):
    lines = [
        dict(
            allocation_item_id=x["allocation_item_id"],
            delivered_quantity=n,
            **({"reason": "Khách từ chối"} if n < x["quantity"] else {}),
        )
        for n, x in zip(ns, s["lines"])
    ]
    return post(
        "/reconciliation/shipments/" + s["id"] + "/results",
        dict(lines=lines),
        key=key(),
        **kw,
    )


def item(s):
    return s["lines"][0]["allocation_item_id"]


def ret(s, r, w, g, d, k=None, **kw):
    line = dict(allocation_item_id=item(s), eligible_quantity=g, damaged_quantity=d)
    if d:
        line["damage_reason"] = "Rách bao, hỏng hàng"
    return post(
        "/reconciliation/returns",
        dict(delivery_attempt_id=r["delivery_attempt_id"], lines=[line]),
        w,
        key=k or key(),
        **kw,
    )


def manual(code, p, n, due=None, **kw):
    return post(
        "/orders",
        dict(
            order_code=code,
            **({"expected_delivery_at": due} if due else {}),
            recipient_name="Khách thử QA",
            recipient_phone="0901000000",
            delivery_address="Hà Nội",
            items=[dict(product_id=p, quantity=n)],
        ),
        **kw,
    )


def confirm(o, w, **kw):
    return post(order(o) + "/confirm", dict(warehouse_id=w), **kw)


def sendlot(l):
    assign(l, W)
    act(l, W, "start")
    act(l, W, "ready")
    s = draft(l)
    hand(s)
    return s


def stock(p, w):
    return rows(
        f"select quantity,reserved_quantity,(select count(*) from inventory_movements where movement_type='DEDUCT' and product_id='{p}' and warehouse_id='{w}') as deductions from inventories where product_id='{p}' and warehouse_id='{w}'"
    )[0]


def prep():
    global wh, carrier
    assert sql("select count(*) from orders") == "0"
    wh = warehouse("kho-a")
    empty = warehouse("kho-c")
    off = warehouse("kho-d")
    good = warehouse("kho-b")
    carrier = post("/admin/carriers", dict(code="VC-B", name="Đối tác B"), A)["id"]
    patch("/fulfillment/staff/" + ids[W], dict(warehouse_id=wh))
    t = product("sp-037")
    for w, n in [(wh, 100), (empty, 4), (off, 12), (good, 12)]:
        init(w, t, n)
    patch("/warehouses/" + off, dict(active=False, acknowledge_warnings=True))
    o = manual("dh-037", t, 10)["id"]
    confirm(o, wh)
    l = lot(o)

    def denied(title, target, reason, src_expect):
        before = state()
        src = stock(t, wh)
        dest = stock(t, target)
        code, data = post(
            order(o) + "/reallocate",
            dict(warehouse_id=target, allocation_id=l["id"], reason="Thử TC-037"),
            expect="any",
        )
        same = state() == before
        assert (
            code == 409
            and data["code"] == reason
            and same
            and list(src.values()) == src_expect
        ), (code, data, src, same)
        assert (src, dest) == (stock(t, wh), stock(t, target))
        report["TC037"][title] = dict(
            http=code,
            code=data["code"],
            before_source=src,
            before_target=dest,
            unchanged=list(before),
            after_source=stock(t, wh),
            after_target=stock(t, target),
        )
        print("TC037", title, code, reason, src, dest, same, flush=True)
        save()

    denied("a", empty, "INSUFFICIENT_AVAILABLE_STOCK", [100, 10, 0])
    denied("b", off, "WAREHOUSE_INACTIVE", [100, 10, 0])
    sendlot(l)
    denied("c", good, "ORDER_ALREADY_HANDED_OVER", [90, 0, 1])


if not sql(f"select id from users where username='{A}'"):
    sql(
        f"""INSERT INTO users(id,username,password_hash,role,active,version,updated_at) SELECT '{uuid.uuid4()}','{A}',password_hash,'ADMIN',true,1,now() FROM users WHERE username='coordinator01'"""
    )
for who in [C, W, A]:
    ids[who] = post(
        "/auth/login",
        dict(username=who, password=os.environ["FULFILLOPS_DEMO_PASSWORD"]),
        who,
    )["user"]["id"]
prep()


def login_ui(browser):
    p = browser.new_page(
        viewport={"width": 1440, "height": 1040},
        timezone_id="Asia/Ho_Chi_Minh",
        locale="vi-VN",
    )
    p.set_default_timeout(7500)
    p.goto(UI)
    p.fill("#username", C)
    p.fill("#password", os.environ["FULFILLOPS_DEMO_PASSWORD"])
    with p.expect_response("**/api/auth/login") as login:
        p.click("button[type=submit]")
    assert login.value.status == 200
    p.locator("#username").wait_for(state="detached")
    return p


checks = report["part_B"] = {}
session = requests.Session()
session.trust_env = False
base = os.environ["AUTH_TEST_BASE_URL"] + "/api"
origin = {"Origin": UI}
login_data = dict(username=C, password=os.environ["FULFILLOPS_DEMO_PASSWORD"])
no_origin = session.post(base + "/auth/login", json=login_data, timeout=10)
assert no_origin.status_code == 400 and no_origin.json()["code"] == "ORIGIN_FORBIDDEN"
login_status = session.post(
    base + "/auth/login", json=login_data, headers=origin, timeout=10
).status_code
assert login_status == 200
csrf = {
    "X-CSRF-Token": next(v for k, v in session.cookies.items() if k.endswith("_csrf"))
}
access = checks["session"] = {
    "login_origin_no_token": login_status,
    "login_no_origin": no_origin.status_code,
}
for path in ["/orders", "/auth/logout"]:
    for label, headers in [("no_token", origin), ("no_origin", csrf)]:
        res = session.post(base + path, headers=headers, json={}, timeout=10)
        access[path + "_" + label] = res.status_code
        assert res.status_code == 403, (path, label, res.status_code)
# Gửi lại chính cookie thử sau khi đăng xuất để kiểm phiên thực sự bị thu hồi.
previous_cookies = session.cookies.copy()
assert session.get(base + "/auth/me", headers=origin, timeout=10).status_code == 200
access["logout"] = session.post(
    base + "/auth/logout", headers={**origin, **csrf}, json={}, timeout=10
).status_code
assert access["logout"] == 204
access["revoked_session"] = session.get(
    base + "/auth/me", headers=origin, cookies=previous_cookies, timeout=10
).status_code
assert access["revoked_session"] == 401
print("Phiên", access, flush=True)
checks["filters"] = {}
for param, value in [
    ("fulfillment_status", "CLOSED_SHORT"),
    ("expected_delivery_at", "2026-03-01"),
]:
    code, data = get("/orders?" + param + "=" + value, expect="any")
    checks["filters"][param] = [code, data]
    assert code == 400 and data["details"][0]["reason"] == "unknown_query_param"
save()

bprod = product("sp-b")
init(wh, bprod, 100)
o1 = manual("dh-b-10", bprod, 10, due="2030-08-13T23:59:59+07:00")["id"]
o2 = manual("dh-b-5", bprod, 5, due="2030-08-14T00:00:00+07:00")["id"]
for o in [o1, o2]:
    confirm(o, wh)
l1 = lot(o1)
assign(l1, W)
act(l1, W, "start")
act(l1, W, "ready")
s1 = draft(l1)


def edit(address, **kw):
    return patch(
        order(o1),
        dict(expected_version=get(order(o1))["version"], delivery_address=address),
        **kw,
    )


# Cố tình làm hỏng bước ghi audit trên DB tạm để quan sát rollback TC-035.
def simulate_failure(table, condition):
    assert (
        table in ("orders", "audit_logs")
        and os.environ["PGDATABASE"] == "fulfillops_test_proof"
    )
    sql(
        f"""CREATE FUNCTION fo_fail_b() RETURNS trigger LANGUAGE plpgsql AS $$
    BEGIN IF {condition} THEN RAISE EXCEPTION 'qa failure'; END IF; RETURN NEW; END $$;
    CREATE TRIGGER fo_test_b BEFORE INSERT ON {table} FOR EACH ROW EXECUTE FUNCTION fo_fail_b();"""
    )


def stop_failure(table):
    sql(f"DROP TRIGGER fo_test_b ON {table}; DROP FUNCTION fo_fail_b();")


before = state()
simulate_failure("audit_logs", "NEW.action = 'ORDER_UPDATED'")
try:
    code, data = edit("Địa chỉ thử rollback", expect="any")
finally:
    stop_failure("audit_logs")
checks["TC035"] = {"http": code, "unchanged": before == state(), "tables": list(before)}
assert code == 500 and checks["TC035"]["unchanged"]
edit("Địa chỉ giao lần đầu")
hand(get(ship(s1)), refuse=True)
edit("Địa chỉ giao sau khi hẹn lại")
hand(get(ship(s1)))
s2 = sendlot(lot(o2))
identifiers = ",".join(
    "'" + str(uuid.UUID(i)) + "'" for i in [o1, o2, s1["id"], s2["id"]]
)
checks["audit"] = rows(f"""select action, count(*) as total, count(actor_id) as actors,
count(created_at) as timestamps, count(nullif(trim(reason),'')) as reasons, count(after_state->>'evidence') as evidence
from audit_logs where entity_id in ({identifiers})
and action in ('ORDER_UPDATED','ORDER_CONFIRMED','CARRIER_SHIPMENT_HANDED_OVER')
group by action order by action""")
assert len(checks["audit"]) == 3 and all(x["total"] == 2 for x in checks["audit"])
print("Nhật ký", checks["audit"], flush=True)
save()
a2 = result(s2, [3])
ret(s2, a2, W, 1, 0)
post(
    rc(o2) + "/close-short",
    dict(
        reason="Khách dừng nhận",
        losses=[
            dict(
                allocation_item_id=item(s2),
                quantity=1,
                reason="Thất lạc khi vận chuyển",
                evidence="BB-01",
            )
        ],
    ),
)
# Cùng trạng thái đơn, kết quả khác nhau và có trường hợp không hẹn giao.
ids_for_filter = (o1, o2, sql("select id from orders where order_code='dh-037'"))
checks["filter_examples"] = []
for oid in ids_for_filter:
    head = get(order(oid))
    outcome = get("/transport" + order(oid) + "/progress")
    checks["filter_examples"].append(
        dict(
            order=head["order_code"],
            status=head["status"],
            expected_delivery_at=head.get("expected_delivery_at"),
            fulfillment_status=outcome["fulfillment_status"],
        )
    )
assert len({d["status"] for d in checks["filter_examples"]}) == 1
assert len({d["fulfillment_status"] for d in checks["filter_examples"]}) >= 2
assert len({d["expected_delivery_at"] for d in checks["filter_examples"]}) == 3
before_read = state()
progress = get("/transport" + order(o2) + "/progress")
details = get(rc(o2))
assert (
    progress["fulfillment_status"] == "CLOSED_SHORT"
    and progress["items"][0]["delivered_quantity"] == 3
)
assert (
    details["items"][0]["missing_quantity"] == 2
    and details["lots"][0]["lines"][0]["lost_quantity"] == 1
    and details["lots"][0]["lines"][0]["returned_total_quantity"] == 1
)
staff_status, _ = get("/transport" + order(o2) + "/progress", W, expect="any")
assert staff_status == 403 and before_read == state()
checks["progress"] = {
    "staff_http": staff_status,
    "read_only": True,
    "progress": progress,
    "reconciliation": details["items"],
    "lot_line": details["lots"][0]["lines"][0],
}
save()
with sync_playwright() as pw:
    # Some macOS installations use a headless shell shared with a different Playwright version.
    chrome = os.environ.get("CHROMIUM_EXECUTABLE")
    if not chrome and not Path(pw.chromium.executable_path).is_file():
        cached = sorted(
            Path.home().glob(
                "Library/Caches/ms-playwright/chromium_headless_shell-*/**/chrome-headless-shell"
            )
        )
        if cached:
            chrome = str(cached[-1])
    browser = pw.chromium.launch(headless=True, executable_path=chrome)
    p = login_ui(browser)
    p.goto(UI + "/orders", wait_until="networkidle")
    p.get_by_role("row").filter(has_text="dh-b-5").wait_for()
    p.screenshot(path=root / "loc-don.png", full_page=True)
    p.get_by_role("row").filter(has_text="dh-b-5").get_by_role(
        "button", name="Chi tiết"
    ).click()
    p.get_by_role("button", name="Tiến độ xử lý", exact=True).click()
    progress_box = p.locator('.movement-list[role="status"]')
    expect(progress_box).to_contain_text("Đã giao 3/5")
    checks["progress"]["ui"] = progress_box.inner_text()
    progress_box.screenshot(path=root / "tien-do.png")
    p.get_by_role("button", name="Nhập đơn từ CSV").click()
    csv = (
        "order_code,recipient_name,delivery_address,product_code,quantity\n"
        "qa-csv-1,Khach,Ha Noi,sp-b,1\nqa-csv-2,Khach,Ha Noi,sp-b,1\n"
    ).encode()
    p.locator("input[type=file]").set_input_files(
        dict(name="kiem-tra.csv", mimeType="text/csv", buffer=csv)
    )
    before = state()
    simulate_failure("orders", "NEW.order_code = 'qa-csv-2'")
    try:
        with p.expect_response("**/api/order-imports/csv") as event:
            p.get_by_role("button", name="Nhập đơn nháp từ CSV", exact=True).click()
        res = event.value
        assert res.status == 500, (res.status, res.text()[:180])
        alert = p.locator(".form-error[role=alert]")
        expect(alert).to_be_visible()
        p.screenshot(path=root / "loi-csv.png", full_page=True)
        reqid = res.headers.get("x-request-id")
        checks["csv"] = dict(
            http=res.status,
            body=res.json(),
            ui=alert.inner_text(),
            has_request_id=bool(reqid),
            ui_has_request_id=bool(reqid and reqid in alert.inner_text()),
            unchanged=before == state(),
            rows=int(
                sql(
                    "select count(*) from orders where order_code in ('qa-csv-1','qa-csv-2')"
                )
            ),
        )
        assert checks["csv"]["rows"] == 0 and checks["csv"]["unchanged"]
    finally:
        stop_failure("orders")
        browser.close()
save()
print("CSV", checks["csv"], flush=True)


# Đối chứng cùng file trên cùng DB sau khi gỡ lỗi thử. Lỗi dữ liệu có thể chỉ đúng dòng.
def upload(payload):
    client = agents[C]
    token = next(v for k, v in client.cookies.items() if k.endswith("_csrf"))
    return client.post(
        base + "/order-imports/csv",
        headers={**origin, "X-CSRF-Token": token},
        files={"file": ("kiem-tra.csv", payload, "text/csv")},
        timeout=10,
    )


before = state()
bad = upload(
    csv.replace(b"qa-csv-2,Khach,Ha Noi,sp-b", b"qa-csv-2,Khach,Ha Noi,sku-la")
)
err = bad.json()
assert bad.status_code == 422 and before == state(), (bad.status_code, err)
assert err["details"] == [
    {"row": 3, "field": "product_code", "reason": "PRODUCT_NOT_FOUND"}
]
checks["csv_invalid"] = dict(http=bad.status_code, body=err, unchanged=True)
ok = upload(csv)
assert ok.status_code == 201, (ok.status_code, ok.text[:140])
checks["csv_valid"] = dict(
    http=ok.status_code,
    rows=int(
        sql(
            "select count(*) from orders where status='DRAFT' and order_code in ('qa-csv-1','qa-csv-2')"
        )
    ),
)
assert checks["csv_valid"]["rows"] == 2
# Các dấu hiệu này là bằng chứng của bản gốc. Không dùng làm điều kiện đạt bản sửa.
assert sum(r["reasons"] for r in checks["audit"]) == 0
assert "missing_quantity" not in progress["items"][0]
assert checks["csv"]["has_request_id"] and not checks["csv"]["ui_has_request_id"]
save()
print("Đối chứng CSV", checks["csv_invalid"], checks["csv_valid"], flush=True)
