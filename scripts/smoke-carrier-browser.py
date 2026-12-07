"""Verify the carrier demo in Chromium while blocking every non-loopback request."""
import os
from datetime import datetime
from uuid import uuid4
from urllib.parse import urlencode, urlsplit
from zoneinfo import ZoneInfo

from playwright.sync_api import expect, sync_playwright


BASE = os.environ["CARRIER_UI_BASE"]
COMPLETED_ORDER = os.environ["CARRIER_UI_ORDER"]
BROWSER_LOT = os.environ["CARRIER_UI_LOT"]
PASSWORD = os.getenv("FULFILLOPS_DEMO_PASSWORD", "FulfillOps-Demo-2026!")
assert urlsplit(BASE).hostname in ("localhost", "127.0.0.1")


def sign_in(context, username):
    page = context.new_page()
    page.goto(BASE + "/login")
    page.locator('[name="username"]').fill(username)
    page.locator('[name="password"]').fill(PASSWORD)
    page.get_by_role("button", name="Đăng nhập").click()
    page.wait_for_url(BASE + "/")
    return page


def api(context, method, path, payload=None):
    headers = {"Origin": BASE}
    if method != "GET":
        headers["X-CSRF-Token"] = next(c["value"] for c in context.cookies() if c["name"] == "fulfillops_csrf")
    response = context.request.fetch(BASE + "/api" + path, method=method, data=payload, headers=headers)
    assert response.ok, response.text()
    return response.json()


def verify(playwright):
    browser = playwright.chromium.launch(
        channel=os.getenv("CARRIER_CHROME_CHANNEL", "chrome"),
        args=["--disable-background-networking"],
    )
    context = browser.new_context(service_workers="block")
    external = []

    def local_only(route):
        target = urlsplit(route.request.url)
        origin = urlsplit(BASE)
        if target.scheme in ("data", "blob") or target.netloc == origin.netloc:
            route.continue_()
        else:
            external.append(route.request.url)
            route.abort()

    context.route("**/*", local_only)
    page = sign_in(context, "coordinator01")
    page.goto(BASE + "/orders")
    page.get_by_role("textbox", name="Tìm kiếm đơn hàng").fill(COMPLETED_ORDER)
    page.get_by_role("button", name="Tìm kiếm", exact=True).click()
    row = page.get_by_role("row").filter(has_text=COMPLETED_ORDER)
    row.get_by_role("button", name="Chi tiết").click()
    expect(page.get_by_role("heading", name="Tiến độ theo dòng")).to_be_visible()
    expect(page.get_by_text("Đã giao 10 · Còn thiếu 0", exact=False)).to_be_visible()
    expect(page.get_by_text("Đã giao 4 · Còn thiếu 0", exact=False)).to_be_visible()

    page.goto(BASE + "/transport")
    expect(page.get_by_role("heading", name="Vận đơn đối tác")).to_be_visible()
    allocations = page.request.get(BASE + "/api/carrier-demo/eligible-allocations?page_size=100").json()
    lot = next(item for item in allocations["items"] if item["id"] == BROWSER_LOT)
    date = datetime.now(ZoneInfo("Asia/Ho_Chi_Minh")).strftime("%Y-%m-%d")
    due = date + "T23:59"
    options = page.request.get(BASE + "/api/carrier-demo/carriers/eligible?" + urlencode({
        "handover_due_at": due + ":00+07:00",
        "page_size": 100,
    })).json()
    carrier = next(item for item in options["items"] if item["eligible"])
    page.get_by_label("Lô đã xuất").select_option(lot["id"])
    page.get_by_label("Hạn bàn giao", exact=True).fill(due)
    page.get_by_label("Đối tác", exact=True).select_option(carrier["id"])
    with page.expect_response(lambda r: r.url.endswith("/api/carrier-demo/shipments") and r.request.method == "POST") as created:
        page.get_by_role("button", name="Tạo và giữ chỗ").click()
    assert created.value.status == 201, created.value.text()
    draft = created.value.json()
    page.get_by_role("row").filter(has_text=draft["tracking_code"]).get_by_role("button", name="Chi tiết").click()
    page.get_by_role("button", name="Bàn giao nguyên lô").click()
    page.get_by_label("Kịch bản giao hàng").select_option("FAILED")
    page.get_by_role("button", name="Ghi kết quả giao").click()
    expect(page.get_by_text("Đã ghi nhận kết quả giao hàng từ đối tác.", exact=True)).to_be_visible()
    result = page.request.get(BASE + "/api/carrier-demo/shipments/" + draft["id"]).json()
    assert result["result"]["source"] == "DEMO_SERVICE", result
    page.get_by_role("button", name="Báo dự kiến hoàn").click()
    expect(page.get_by_text("Đã phát tín hiệu dự kiến hoàn", exact=False)).to_be_visible()

    staff_context = browser.new_context(service_workers="block")
    staff_context.route("**/*", local_only)
    staff = sign_in(staff_context, "warehouse01")
    staff_id = api(staff_context, "GET", "/auth/me")["user"]["id"]
    api(context, "PATCH", "/fulfillment/staff/" + staff_id, {"warehouse_id": lot["warehouse_id"]})
    staff.goto(BASE + "/control")
    product = lot["lines"][0]["product_code"]
    quantity = lot["lines"][0]["quantity"]
    group = staff.locator("article.control-return").filter(has_text=draft["tracking_code"])
    group.get_by_label("Số lượng trả " + product).fill(str(quantity))
    group.get_by_role("button", name="Xác nhận hàng trả " + lot["order_code"]).click()
    expect(staff.get_by_role("status").filter(has_text="Đã xác nhận phiếu trả")).to_be_visible()

    page.goto(BASE + "/control")
    page.get_by_label("Mã đơn").fill(lot["order_code"])
    page.get_by_role("button", name="Tìm đơn").click()
    page.get_by_label("Lý do xử lý").fill("Trình diễn giao lại từ lượng hoàn")
    page.get_by_label("Lô gốc", exact=True).select_option(lot["id"])
    page.get_by_label(product, exact=True).fill("1")
    with page.expect_response(lambda r: r.url.endswith("/api/control/carrier-retries") and r.request.method == "POST") as retry:
        page.get_by_role("button", name="Duyệt giao lại").click()
    assert retry.value.status == 201, retry.value.text()
    task = "/fulfillment/tasks/" + retry.value.json()["task_id"]
    api(context, "PATCH", task, {"action": "assign", "assignee_id": staff_id})
    for state in ("start", "ready", "issue"):
        api(staff_context, "PATCH", task, {"action": state})
    order = api(context, "GET", "/orders/" + lot["order_id"])
    assert any(child["retry_no"] == 1 and child["status"] == "ISSUED" for child in order["allocations"]), order
    child_id = retry.value.json()["id"]
    page.goto(BASE + "/transport")
    page.get_by_label("Lô đã xuất").select_option(child_id)
    page.get_by_label("Lý do thu hồi trước bàn giao").fill("Không thể tiếp tục bàn giao")
    page.get_by_role("button", name="Thu hồi lô chưa có vận đơn").click()
    expect(page.get_by_role("status").filter(has_text="Đã yêu cầu kho thu hồi lô")).to_be_visible()
    pending = api(context, "GET", "/orders/" + lot["order_id"])
    assert pending["items"][0]["delivery_progress"]["recall_pending_quantity"] == 1, pending
    staff.goto(BASE + "/control")
    recall_group = staff.locator("article.control-return").filter(has_text=lot["order_code"]).filter(has_text="THU HỒI TRƯỚC BÀN GIAO")
    recall_group.get_by_label("Số lượng thiếu mất " + product).fill("1")
    recall_group.get_by_label("Lý do nhận trả " + lot["order_code"]).fill("Không tìm thấy ở điểm xuất")
    recall_group.get_by_label("Chứng cứ thu hồi " + product).fill("Biên bản Chromium TC-154")
    recall_group.get_by_role("button", name="Xác nhận thu hồi " + lot["order_code"]).click()
    expect(staff.get_by_role("status").filter(has_text="Đã xác nhận phiếu trả")).to_be_visible()
    reconciled = api(context, "GET", "/orders/" + lot["order_id"])
    child = next(item for item in reconciled["allocations"] if item["id"] == child_id)
    assert child["retry_no"] == 1 and child["recall_completed_at"] and not child["attempts"], child
    assert child["receipts"][0]["lines"][0]["missing_quantity"] == 1, child
    admin_context = browser.new_context(service_workers="block")
    admin_context.route("**/*", local_only)
    admin = sign_in(admin_context, "admin01")
    admin.goto(BASE + "/admin")
    expect(admin.get_by_role("heading", name="Tài khoản và đối tác")).to_be_visible()
    admin.get_by_role("searchbox", name="Tìm tài khoản").fill("coordinator01")
    account = admin.get_by_role("row").filter(has_text="coordinator01")
    account.get_by_role("button", name="Sửa", exact=True).click()
    expect(admin.get_by_label("Mật khẩu mới")).to_be_visible()
    admin.get_by_role("button", name="Hủy sửa").click()
    code = "UI-" + uuid4().hex[:7].upper()
    creator = admin.locator("form").filter(has=admin.get_by_role("button", name="Tạo đối tác"))
    creator.get_by_label("Mã đối tác").fill(code)
    creator.get_by_label("Tên đối tác").fill("Đối tác Chromium")
    creator.get_by_label("Giới hạn lô/ngày").fill("1")
    creator.get_by_role("button", name="Tạo đối tác").click()
    expect(admin.get_by_role("status").filter(has_text="Đã tạo đối tác")).to_be_visible()
    admin.get_by_role("searchbox", name="Tìm đối tác").fill(code)
    carrier_row = admin.get_by_role("row").filter(has_text=code)
    carrier_row.get_by_role("button", name="Sửa", exact=True).click()
    editor = admin.locator("form").filter(has=admin.get_by_role("button", name="Lưu đối tác"))
    editor.get_by_label("Giới hạn lô/ngày").fill("2")
    editor.get_by_role("button", name="Lưu đối tác").click()
    expect(carrier_row.get_by_text("2", exact=True)).to_be_visible()
    assert not external, external
    print("PASS Chromium loopback only, recipient progress X10/Y4, failure/receipt/retry issue, recall and Admin capacity", draft["tracking_code"])
    browser.close()


with sync_playwright() as playwright:
    verify(playwright)
