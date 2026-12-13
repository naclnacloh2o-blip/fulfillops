"""Sprint 3 browser acceptance on a disposable local application and PostgreSQL database."""
import os
import re
import subprocess
from pathlib import Path
from urllib.parse import urlparse
from uuid import uuid4

from playwright.sync_api import expect, sync_playwright

from fulfillment_browser_fixture import BASE, login, request


database = os.environ.get("AUTH_TEST_DATABASE_URL", "")
parsed = urlparse(database)
if (
    parsed.scheme not in {"postgres", "postgresql"}
    or parsed.hostname not in {"localhost", "127.0.0.1"}
    or not parsed.path.startswith("/fulfillops_test")
):
    raise SystemExit("AUTH_TEST_DATABASE_URL must target a disposable local Sprint 3 database.")

code = "s3-browser-" + uuid4().hex[:10]
carrier_code = code.upper()
staff_username = f"wh-{code}"
staff_id = str(uuid4())
proof_dir = os.environ.get("SPRINT3_BROWSER_PROOF_DIR")
subprocess.run(
    ["psql", database, "-X", "-v", "ON_ERROR_STOP=1", "-c",
     f"""INSERT INTO carriers (code,name) VALUES ('{carrier_code}','Đối tác thử trình duyệt');
         INSERT INTO users (id,username,full_name,password_hash,role,active,updated_at)
         SELECT '{staff_id}','{staff_username}','Nhân viên thử trình duyệt',password_hash,role,true,now()
         FROM users WHERE username='warehouse01';"""],
    check=True, capture_output=True, text=True,
)


def evidence(page, filename):
    if proof_dir:
        output = Path(proof_dir)
        output.mkdir(parents=True, exist_ok=True)
        page.screenshot(path=output / filename, full_page=True)


with sync_playwright() as playwright:
    browser = playwright.chromium.launch(channel=os.environ.get("PLAYWRIGHT_CHANNEL"))
    co = login(browser, "coordinator01")
    staff = login(browser, staff_username)
    assert request(staff, "GET", "/auth/me")["user"]["id"] == staff_id
    warehouse = request(co, "POST", "/warehouses", {
        "warehouse_code": code, "name": "Kho thử trình duyệt", "address": "Địa chỉ kho thử",
    }, 201)
    products = []
    for suffix in ("-a", "-b"):
        product = request(co, "POST", "/products", {
            "product_code": code + suffix, "name": "Hàng thử " + suffix,
            "unit": "cai", "current_unit_price_vnd": "150",
        }, 201)
        products.append(product)
        request(co, "PUT", f"/warehouses/{warehouse['id']}/inventory/{product['id']}", {
            "quantity": 2, "reason": "Kiểm kê thử trình duyệt",
        })

    co.goto(BASE + "/orders")
    co.get_by_role("button", name=re.compile("Tạo đơn thủ công")).click()
    expect(co.get_by_label("Mã đơn hàng", exact=False)).not_to_have_value("")
    co.get_by_label("Mã đơn hàng", exact=False).fill(code)
    co.get_by_label("Tên người nhận", exact=False).fill("Người nhận thử trình duyệt")
    co.get_by_label("Điện thoại người nhận").fill("0900000312")
    co.get_by_label("Địa chỉ giao hàng", exact=False).fill("Địa chỉ giao hàng thử")
    co.get_by_label("Sản phẩm dòng 1").select_option(products[0]["id"])
    co.get_by_label("Đơn giá dòng 1").fill("175")
    co.get_by_role("button", name=re.compile("Thêm dòng sản phẩm")).click()
    co.get_by_label("Sản phẩm dòng 2").select_option(products[1]["id"])
    co.get_by_role("button", name=re.compile("Lưu đơn nháp")).click()
    expect(co.get_by_role("status").get_by_text(re.compile("Đã tạo đơn hàng nháp"))).to_be_visible()
    co.get_by_role("button", name="Kiểm tra khả năng đáp ứng").click()
    co.get_by_label("Kho giữ đủ hàng").select_option(warehouse["id"])
    co.get_by_role("button", name="Xác nhận và giữ hàng").click()
    expect(co.get_by_text(re.compile("Đã xác nhận đơn, giữ đủ hàng"))).to_be_visible()

    order = request(co, "GET", f"/orders?q={code}")["items"][0]
    path = f"/fulfillment?order_id={order['id']}"
    allocation = request(co, "GET", path)["items"][0]
    assert allocation["task"]["status"] == "PENDING"
    # Direct API also verifies the order only appears after assigning its task.
    request(staff, "GET", f"/orders/{order['id']}", status=404)
    request(co, "PATCH", f"/fulfillment/staff/{staff_id}", {"warehouse_id": warehouse["id"]})
    co.goto(BASE + "/fulfillment")
    co.get_by_label("Đơn hàng đã xác nhận").select_option(order["id"])
    task = co.locator(".fulfillment-task").filter(has_text=code)
    task.get_by_label(f"Người phụ trách {warehouse['warehouse_code']}").select_option(staff_id)
    task.get_by_role("button", name="Phân công", exact=True).click()
    expect(task.get_by_text("Đã phân công", exact=True)).to_be_visible()

    staff.goto(BASE + "/fulfillment")
    task = staff.locator(".fulfillment-task").filter(has_text=code)
    task.get_by_role("button", name="Bắt đầu soạn", exact=True).click()
    task.get_by_role("button", name="Đánh dấu sẵn sàng", exact=True).click()
    expect(task.get_by_text("Sẵn sàng bàn giao cho đối tác.")).to_be_visible()
    scoped = request(staff, "GET", f"/orders/{order['id']}")
    assert "recipient_name" not in scoped and "order_total_vnd" not in scoped
    assert all("unit_price_vnd_snapshot" not in item for item in scoped["items"])
    evidence(staff, "sprint-3-ready.png")
    staff.goto(BASE + "/admin/carriers")
    expect(staff.get_by_text("GIỚI HẠN PHÂN QUYỀN", exact=True)).to_be_visible()

    co.goto(BASE + "/transport")
    co.get_by_label("Tìm lô phân bổ").fill(code)
    with co.expect_response(lambda response: "eligible-allocations" in response.url and code in response.url):
        co.get_by_role("button", name="Tìm lô", exact=True).click()
    co.get_by_label("Lô phân bổ", exact=True).select_option(allocation["id"])
    co.get_by_label("Đối tác vận chuyển", exact=True).select_option(label=f"{carrier_code} · Đối tác thử trình duyệt")
    co.get_by_role("button", name="Tạo vận đơn nháp").click()
    expect(co.get_by_text(re.compile("Đã tạo vận đơn"))).to_be_visible()
    co.get_by_label("Chứng cứ bàn giao").fill("Biên bản thử Chromium")
    co.get_by_role("button", name="Xác nhận bàn giao nguyên lô").click()
    expect(co.get_by_role("heading", name="Ghi kết quả giao hàng")).to_be_visible()
    damaged_code = products[1]["product_code"]
    co.get_by_label(f"Số khách nhận {damaged_code}").fill("0")
    co.get_by_label(f"Lý do chưa giao {damaged_code}").fill("Khách từ chối một mặt hàng")
    co.get_by_role("button", name="Xác nhận kết quả").click()
    expect(co.get_by_text("Đã ghi kết quả giao hàng.", exact=True)).to_be_visible()

    staff.goto(BASE + "/control")
    returned = staff.locator("article").filter(has_text=code)
    returned.get_by_label(f"Hàng hỏng {damaged_code}").fill("1")
    returned.get_by_label(f"Lý do hỏng {damaged_code}").fill("Vỡ bao bì")
    returned.get_by_role("button", name="Xác nhận thực nhận").click()
    expect(staff.get_by_text("Không có hàng hoàn chờ nhận")).to_be_visible()

    co.goto(BASE + "/control")
    co.get_by_label("Mã đơn hàng hoặc ID").fill(code)
    co.get_by_role("button", name="Tải đối soát").click()
    co.get_by_label("Lý do kết thúc đơn").fill("Khách đồng ý nhận phần đã giao")
    co.get_by_role("button", name="Đóng đơn giao thiếu").click()
    expect(co.get_by_text("Đã đóng thiếu", exact=True)).to_be_visible()
    expect(co.get_by_text(re.compile("Vỡ bao bì"))).to_be_visible()
    evidence(co, "sprint-3-closed-short.png")
    outcome = request(co, "GET", f"/reconciliation/orders/{order['id']}")
    assert outcome["fulfillment_outcome"] == "CLOSED_SHORT"
    assert [item["delivered_quantity"] for item in outcome["items"]] == [1, 0]
    assert sum(line["returned_damaged_quantity"] for line in outcome["lots"][0]["lines"]) == 1
    assert sum(line["outside_warehouse_quantity"] for line in outcome["lots"][0]["lines"]) == 0
    print(f"PASS Chromium Sprint 3: {code} · {order['id']} · PARTIAL 1/2 · damaged 1 · CLOSED_SHORT")
    browser.close()
