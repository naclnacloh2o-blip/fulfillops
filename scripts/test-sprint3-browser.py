"""TC-059 through Chromium, NestJS and PostgreSQL."""
import os
import re
from uuid import uuid4

from playwright.sync_api import expect, sync_playwright
from fulfillment_browser_fixture import BASE, login, request

RUN = uuid4().hex[:8]
CODE = "browser-s3-" + RUN


def issued_fixture(page, staff_id):
    product = request(page, "POST", "/products", {
        "product_code": CODE, "name": "Hàng đi chuyến", "unit": "cai",
        "current_unit_price_vnd": "150", "unit_weight_kg": "0.500",
    }, 201)
    warehouse = request(page, "POST", "/warehouses", {
        "warehouse_code": CODE, "name": "Kho giao mẫu", "address": "Địa chỉ kho giả",
    }, 201)
    request(page, "PUT", "/warehouses/" + warehouse["id"] + "/inventory/" + product["id"], {"quantity": 5})
    saved = request(page, "POST", "/orders", {
        "order_code": CODE, "recipient_name": "Người nhận giả", "recipient_phone": "0900000123",
        "delivery_address": "Địa chỉ giao giả", "expected_delivery_at": "2035-02-01T18:00:00+07:00",
        "items": [{"product_id": product["id"], "quantity": 4}],
    }, 201)
    path = "/orders/" + saved["id"]
    request(page, "POST", path + "/confirm")
    allocation = request(page, "POST", "/fulfillment" + path + "/approve", {
        "lines": [{"order_item_id": saved["items"][0]["id"], "warehouse_id": warehouse["id"], "quantity": 4}],
    }, 201)["items"][0]
    request(page, "PATCH", "/fulfillment/staff/" + staff_id, {"warehouse_id": warehouse["id"]})
    request(page, "PATCH", "/fulfillment/tasks/" + allocation["task"]["id"], {"action": "assign", "assignee_id": staff_id})
    return product, warehouse, saved, allocation


with sync_playwright() as playwright:
    browser = playwright.chromium.launch(channel=os.environ.get("PLAYWRIGHT_CHANNEL"))
    coordinator = login(browser, "coordinator01")
    warehouse_user = login(browser, "warehouse01")
    driver = login(browser, "driver01")
    staff_id = request(warehouse_user, "GET", "/auth/me")["user"]["id"]
    driver_id = request(driver, "GET", "/auth/me")["user"]["id"]
    product, warehouse, order, allocation = issued_fixture(coordinator, staff_id)
    task = "/fulfillment/tasks/" + allocation["task"]["id"]
    for action in ("start", "ready", "issue"):
        request(warehouse_user, "PATCH", task, {"action": action})

    coordinator.goto(BASE + "/transport")
    expect(coordinator.get_by_role("heading", name="Điều phối chuyến giao")).to_be_visible()
    coordinator.get_by_label("Mã xe", exact=True).fill(CODE)
    coordinator.get_by_label("Biển số", exact=True).fill("QA-" + RUN)
    coordinator.get_by_label("Tải trọng gram", exact=True).fill("2000")
    coordinator.get_by_role("button", name="Thêm phương tiện").click()
    expect(coordinator.get_by_text("Đã lưu phương tiện.", exact=True)).to_be_visible()
    vehicle = next(row for row in request(coordinator, "GET", "/transport/resources")["vehicles"] if row["vehicle_code"] == CODE)
    coordinator.get_by_label("Kho xuất phát", exact=True).select_option(warehouse["id"])
    coordinator.get_by_label("Tài xế chuyến", exact=True).select_option(driver_id)
    coordinator.get_by_label("Phương tiện chuyến", exact=True).select_option(vehicle["id"])
    coordinator.get_by_label("Thời gian bắt đầu", exact=True).fill("2035-02-01T10:00")
    coordinator.get_by_label("Thời gian kết thúc", exact=True).fill("2035-02-01T11:00")
    coordinator.get_by_label("Chọn lô " + CODE, exact=True).check()
    coordinator.get_by_role("button", name="Tạo chuyến nháp").click()
    expect(coordinator.get_by_text("Đã tạo chuyến nháp.", exact=True)).to_be_visible()
    trip = next(row for row in request(coordinator, "GET", "/transport/trips")["items"] if row["vehicle_id"] == vehicle["id"])
    assert trip["scheduled_start_at"] == "2035-02-01T03:00:00.000Z", trip
    coordinator.get_by_role("button", name="Đánh dấu sẵn sàng").click()
    expect(coordinator.get_by_text("Đã cập nhật trạng thái chuyến.", exact=True)).to_be_visible()

    driver.goto(BASE + "/transport")
    driver.get_by_role("button", name=re.compile(trip["trip_code"])).click()
    expect(driver.get_by_text(re.compile("0900000123"))).to_be_visible()
    driver.get_by_role("button", name="Bắt đầu chuyến").click()
    outcome = driver.get_by_label("Kết quả " + CODE, exact=True)
    outcome.select_option("PARTIAL")
    driver.get_by_label("Số giao " + CODE, exact=True).fill("2")
    driver.get_by_label("Lý do " + CODE, exact=True).fill("Người nhận lấy trước hai kiện")
    save = driver.get_by_role("button", name="Ghi kết quả " + CODE)
    save.click()
    expect(driver.get_by_text(re.compile("Đã ghi nhận kết quả giao"))).to_be_visible()
    readback = request(driver, "GET", "/transport/trips/" + trip["id"])
    assert readback["allocations"][0]["items"][0]["remaining_quantity"] == 2, readback
    expect(outcome).to_have_value("FULL")
    save.click()
    expect(driver.get_by_text(re.compile("Đã ghi nhận kết quả giao"))).to_be_visible()
    driver.get_by_role("button", name="Hoàn tất chuyến").click()
    expect(driver.get_by_text("Đã cập nhật trạng thái chuyến.", exact=True)).to_be_visible()

    coordinator.goto(BASE + "/orders")
    order_row = coordinator.get_by_role("row", name=re.compile(CODE))
    order_row.get_by_role("button", name="Chi tiết").click()
    coordinator.get_by_role("button", name="Tiến độ xử lý").click()
    expect(coordinator.get_by_role("heading", name="Đã giao đủ")).to_be_visible()
    movements = request(coordinator, "GET", "/warehouses/" + warehouse["id"] + "/inventory/" + product["id"] + "/movements")["items"]
    assert [row["movement_type"] for row in movements] == ["DEDUCT", "RESERVE", "INIT"], movements
    print("TC-059 PASS: coordinator/driver UI through issued cargo, trip, partial/full result and order progress. Chromium " + browser.version)
    browser.close()
