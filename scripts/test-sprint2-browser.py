"""TC-046 using a real local browser, API and disposable PostgreSQL."""
import os
import re
from uuid import uuid4

from playwright.sync_api import expect, sync_playwright
from fulfillment_browser_fixture import BASE, login, request

RUN = uuid4().hex[:8]


def fixture(page):
    product = request(page, "POST", "/products", {
        "product_code": "browser-s2-" + RUN,
        "name": "Sản phẩm phân bổ thử",
        "unit": "cai",
        "current_unit_price_vnd": "100",
        "unit_weight_kg": "0.500",
    }, 201)
    warehouses = []
    for ordinal in ("a", "b"):
        warehouse = request(page, "POST", "/warehouses", {
            "warehouse_code": "browser-s2-" + RUN + "-" + ordinal,
            "name": "Kho phân bổ thử " + ordinal,
            "address": "Địa chỉ giả",
        }, 201)
        request(page, "PUT", "/warehouses/" + warehouse["id"] + "/inventory/" + product["id"], {"quantity": 3})
        warehouses.append(warehouse)
    order = request(page, "POST", "/orders", {
        "order_code": "browser-s2-" + RUN,
        "recipient_name": "Khách thử",
        "delivery_address": "Địa chỉ thử",
        "items": [{"product_id": product["id"], "quantity": 5}],
    }, 201)
    request(page, "POST", "/orders/" + order["id"] + "/confirm")
    return order, product, warehouses


with sync_playwright() as playwright:
    browser = playwright.chromium.launch(channel=os.environ.get("PLAYWRIGHT_CHANNEL"))
    coordinator = login(browser, "coordinator01")
    order, product, (first, second) = fixture(coordinator)
    coordinator.goto(BASE + "/fulfillment")
    expect(coordinator.get_by_role("heading", name="Phân bổ & thực hiện đơn")).to_be_visible()
    coordinator.get_by_label("Đơn hàng đã xác nhận").select_option(order["id"])
    coordinator.get_by_label("Kho dòng 1", exact=True).select_option(first["id"])
    coordinator.get_by_label("Số lượng dòng 1", exact=True).fill("3")
    coordinator.get_by_role("button", name=re.compile("Thêm dòng chia kho")).click()
    coordinator.get_by_label("Kho dòng 2", exact=True).select_option(second["id"])
    coordinator.get_by_label("Số lượng dòng 2", exact=True).fill("2")
    coordinator.get_by_role("button", name="Duyệt & giữ hàng").click()
    expect(coordinator.get_by_text(re.compile("Đã duyệt phương án"))).to_be_visible()

    staff_data = request(coordinator, "GET", "/fulfillment/staff")["items"]
    staff_id = request(login(browser, "warehouse01"), "GET", "/auth/me")["user"]["id"]
    staff_name = next(person["full_name"] for person in staff_data if person["id"] == staff_id)
    staff_row = coordinator.get_by_role("row").filter(has=coordinator.get_by_label("Kho làm việc của " + staff_name, exact=True))
    staff_row.get_by_role("combobox").select_option(first["id"])
    staff_row.get_by_role("button", name="Lưu kho").click()
    expect(coordinator.get_by_text(re.compile("Đã cập nhật kho làm việc"))).to_be_visible()
    coordinator.get_by_label("Người phụ trách " + first["warehouse_code"]).select_option(staff_id)
    card = coordinator.locator(".fulfillment-task").filter(has_text=first["warehouse_code"])
    card.get_by_role("button", name="Phân công").click()
    expect(card.get_by_text("Đã phân công", exact=True)).to_be_visible()

    warehouse_page = login(browser, "warehouse01")
    warehouse_page.goto(BASE + "/fulfillment")
    warehouse_task = warehouse_page.locator(".fulfillment-task").filter(has_text=first["warehouse_code"])
    expect(warehouse_task).to_be_visible()
    expect(warehouse_page.locator(".fulfillment-task").filter(has_text=second["warehouse_code"])).to_have_count(0)
    warehouse_task.get_by_role("button", name="Bắt đầu soạn").click()
    warehouse_task.get_by_label("Lý do sai lệch " + first["warehouse_code"]).fill("Kiểm đếm lại để nghiệm thu")
    warehouse_task.get_by_role("button", name="Báo sai lệch").click()
    expect(warehouse_task.get_by_text("Có sai lệch", exact=True)).to_be_visible()

    coordinator.reload()
    coordinator.get_by_label("Đơn hàng đã xác nhận").select_option(order["id"])
    coordinator.get_by_label("Lý do mở lại " + first["warehouse_code"]).fill("Đã kiểm bằng chứng")
    coordinator.get_by_role("button", name="Mở lại nhiệm vụ").click()
    expect(card.get_by_text("Đã phân công", exact=True)).to_be_visible()
    warehouse_page.reload()
    warehouse_task.get_by_role("button", name="Bắt đầu soạn").click()
    warehouse_task.get_by_role("button", name="Đánh dấu sẵn sàng").click()
    warehouse_task.get_by_role("button", name="Xuất hàng").click()
    expect(warehouse_task.get_by_text("Đã xuất", exact=True)).to_be_visible()
    movements = request(coordinator, "GET", "/warehouses/" + first["id"] + "/inventory/" + product["id"] + "/movements")["items"]
    assert [(row["movement_type"], row["after_on_hand"], row["after_reserved"]) for row in movements] == [
        ("DEDUCT", 0, 0), ("RESERVE", 3, 3), ("INIT", 3, 0),
    ], movements
    print("TC-046 PASS: browser multi-warehouse approval, assignment, discrepancy, resume and issue. Chromium " + browser.version)
    browser.close()
