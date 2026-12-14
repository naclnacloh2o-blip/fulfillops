"""Run TC-036/037 through Chromium, Vite, NestJS and disposable PostgreSQL."""
import os
import re
from uuid import uuid4

from playwright.sync_api import expect, sync_playwright

BASE = os.environ.get("AUTH_UI_REAL_BASE_URL", "")
if not re.fullmatch(r"http://(?:127\.0\.0\.1|localhost):\d+", BASE):
    raise SystemExit("AUTH_UI_REAL_BASE_URL must point to the local Vite test server.")
if os.environ.get("FULFILLOPS_TEST_ALLOW_WRITES") != "yes":
    raise SystemExit("Use a disposable local setup and set FULFILLOPS_TEST_ALLOW_WRITES=yes.")
PASSWORD = os.environ.get("FULFILLOPS_DEMO_PASSWORD", "FulfillOps-Demo-2026!")
RUN = uuid4().hex[:8]
SKU = f"browser-sp-{RUN}"
WAREHOUSE = f"browser-kho-{RUN}"
ORDER = f"browser-dh-{RUN}"


def login(browser, username):
    page = browser.new_page(viewport={"width": 1360, "height": 960})
    page.goto(BASE)
    page.get_by_label("Tên đăng nhập").fill(username)
    page.get_by_label("Mật khẩu", exact=True).fill(PASSWORD)
    page.get_by_role("button", name="Đăng nhập").click()
    expect(page.get_by_text(re.compile(f"Xin chào, {username}"))).to_be_visible()
    return page


def create_catalog_and_adjust_inventory(page):
    page.goto(BASE + "/products")
    expect(page.get_by_role("heading", name="Quản lý sản phẩm")).to_be_visible()
    page.get_by_role("button", name=re.compile("Thêm sản phẩm")).click()
    page.get_by_label("Mã sản phẩm", exact=True).fill(SKU)
    page.get_by_label("Tên sản phẩm").fill("Sản phẩm kiểm thử UI")
    page.get_by_label("Đơn giá VND").fill("100")
    page.get_by_role("button", name="Lưu sản phẩm").click()
    expect(page.get_by_text("Đã lưu sản phẩm.")).to_be_visible()
    page.get_by_role("row", name=re.compile(SKU)).get_by_role("button", name="Sửa").click()
    page.get_by_label("Đơn giá VND").fill("125")
    page.get_by_role("button", name="Lưu sản phẩm").click()
    expect(page.get_by_role("row", name=re.compile(SKU))).to_contain_text("125")

    page.goto(BASE + "/inventory")
    page.get_by_role("button", name=re.compile("Thêm kho")).click()
    page.get_by_label("Mã kho").fill(WAREHOUSE)
    page.get_by_label("Tên kho").fill("Kho kiểm thử UI")
    page.get_by_label("Địa chỉ kho", exact=True).fill("Địa chỉ giả")
    page.get_by_role("button", name="Lưu kho").click()
    page.get_by_label("Tìm kho").fill(WAREHOUSE)
    page.get_by_role("button", name=re.compile(WAREHOUSE)).click()
    page.get_by_role("combobox", name=re.compile("Sản phẩm")).select_option(
        label=f"{SKU} · Sản phẩm kiểm thử UI"
    )
    expect(page.get_by_text(re.compile("chưa ghi nhận tồn kho"))).to_be_visible()
    page.get_by_label("Số lượng tồn mới").fill("0")
    page.get_by_role("button", name="Cập nhật tồn kho").click()
    expect(page.get_by_text("Đã cập nhật tồn kho.")).to_be_visible()
    expect(page.get_by_role("row", name=re.compile(SKU))).to_contain_text("0")
    page.get_by_label("Số lượng tồn mới").fill("4")
    page.get_by_role("button", name="Cập nhật tồn kho").click()
    expect(page.get_by_role("row", name=re.compile(SKU))).to_contain_text("4")
    page.get_by_role("button", name=re.compile("Lịch sử biến động", re.I)).click()
    expect(page.get_by_text(re.compile(r"ADJUST"), exact=False)).to_be_visible()
    print("TC-036 PASS: browser created catalog, warehouse, known-zero stock, versioned adjustment and ledger.")


def edit_manual_order(page):
    page.goto(BASE + "/orders")
    page.get_by_role("button", name=re.compile("Tạo đơn thủ công")).click()
    page.locator("#order-code-input").fill(ORDER + "-tay")
    page.locator("#recipient-name-input").fill("Khách tạo tay")
    page.locator("#delivery-address-input").fill("Địa chỉ tạo tay")
    product = page.get_by_label("Sản phẩm dòng 1")
    product.select_option(value=product.get_by_role("option", name=re.compile(SKU)).get_attribute("value"))
    page.get_by_role("button", name=re.compile("Lưu đơn nháp")).click()
    expect(page.get_by_text(re.compile("Đã tạo đơn hàng nháp"))).to_be_visible()
    page.get_by_role("button", name=re.compile("Xác nhận đơn")).click()
    expect(page.get_by_text(re.compile("Đã chuyển đơn hàng sang trạng thái CONFIRMED"))).to_be_visible()
    page.get_by_role("button", name=re.compile("Sửa đơn")).click()
    changed_address = f"Địa chỉ hiệu chỉnh {RUN}"
    page.locator("#delivery-address-input").fill(changed_address)
    page.get_by_role("button", name=re.compile("Lưu cập nhật đơn")).click()
    expect(page.get_by_text(changed_address, exact=True)).to_be_visible()
    print("TC-037 PASS: browser manual order, confirm and versioned edit.")


def import_and_cancel_order(page):
    page.goto(BASE + "/imports")
    csv = f"order_code,recipient_name,delivery_address,product_code,quantity\n{ORDER},Khách thử UI,Địa chỉ giao thử,{SKU},2\n"
    page.locator("#csv-file-input").set_input_files({
        "name": "browser.csv", "mimeType": "text/csv", "buffer": csv.encode(),
    })
    page.get_by_role("button", name=re.compile("Nhập đơn nháp từ CSV")).click()
    expect(page.get_by_text(re.compile("Nhập CSV thành công"))).to_be_visible()
    page.get_by_role("button", name=re.compile("Xem các đơn nháp vừa tạo")).click()
    expect(page).to_have_url(re.compile(r"/orders\?import_batch_id=[a-f0-9-]{36}"))
    expect(page.get_by_role("row", name=re.compile(ORDER))).to_be_visible()
    expect(page.get_by_role("table").get_by_role("row")).to_have_count(2)
    page.get_by_role("row", name=re.compile(ORDER)).get_by_role("button", name="Chi tiết").click()
    page.get_by_role("button", name=re.compile("Kiểm tra khả năng đáp ứng")).click()
    expect(page.get_by_text(re.compile(WAREHOUSE + ".*Kho kiểm thử UI"))).to_be_visible()
    page.get_by_role("button", name=re.compile("Xác nhận đơn")).click()
    expect(page.get_by_text(re.compile("Đã chuyển đơn hàng sang trạng thái CONFIRMED"))).to_be_visible()
    page.get_by_label("Lý do hủy", exact=True).fill("Đổi lịch kiểm thử")
    page.get_by_role("button", name=re.compile(r"Hủy đơn \(CANCEL\)")).click()
    expect(page.get_by_text(re.compile("Đã chuyển sang CANCELLED|Đã chuyển sang trạng thái CANCELLED|đơn hàng đã chuyển sang trạng thái CANCELLED", re.I))).to_be_visible()
    page.get_by_role("button", name="Lịch sử thay đổi", exact=True).click()
    expect(page.get_by_role("heading", name="Lịch sử thay đổi đơn hàng")).to_be_visible()
    expect(page.get_by_text("ORDER_CANCELLED", exact=True)).to_be_visible()
    expect(page.get_by_text("Đổi lịch kiểm thử", exact=True).last).to_be_visible()
    print("TC-037 PASS: browser import, linked batch, availability, confirm, cancel reason and audit.")


with sync_playwright() as playwright:
    browser = playwright.chromium.launch(channel=os.environ.get("PLAYWRIGHT_CHANNEL"))
    coordinator = login(browser, "coordinator01")
    status = coordinator.get_by_role("region", name="Kết nối hệ thống")
    expect(status.get_by_text(re.compile(r"Backend:\s+Sẵn sàng"))).to_be_visible()
    expect(status.get_by_text(re.compile(r"PostgreSQL:\s+Sẵn sàng"))).to_be_visible()
    create_catalog_and_adjust_inventory(coordinator)
    edit_manual_order(coordinator)
    import_and_cancel_order(coordinator)
    warehouse_user = login(browser, "warehouse01")
    warehouse_user.goto(BASE + "/inventory")
    expect(warehouse_user.get_by_role("heading", name="Quản lý kho và tồn kho")).to_be_visible()
    expect(warehouse_user.get_by_role("button", name=re.compile("Thêm kho|Cập nhật tồn kho"))).to_have_count(0)
    driver = login(browser, "driver01")
    driver.goto(BASE + "/products")
    expect(driver.get_by_role("heading", name="Quản lý sản phẩm")).to_have_count(0)
    driver.goto(BASE + "/orders")
    expect(driver.get_by_role("heading", name="Đơn hàng")).to_be_visible()
    expect(driver.get_by_role("button", name=re.compile("Tạo đơn|Lịch sử thay đổi"))).to_have_count(0)
    print("TC-036/037 PASS: warehouse read-only, driver workspace restrictions. Chromium " + browser.version)
    browser.close()
