"""TC-100: one order crosses intake, multi-warehouse allocation, trip and incident recovery."""
import os
import re
from datetime import UTC, datetime, timedelta
from uuid import uuid4

from playwright.sync_api import expect, sync_playwright
from fulfillment_browser_fixture import BASE, login, request

RUN = uuid4().hex[:8]
CODE = "browser-s4-" + RUN


def fixture(coordinator, staff_id):
    product = request(coordinator, "POST", "/products", {
        "product_code": CODE, "name": "Hàng chạy toàn bộ Sprint", "unit": "cai",
        "current_unit_price_vnd": "2000", "unit_weight_kg": "0.500",
    }, 201)
    warehouses = []
    for code in ("a", "b", "c"):
        warehouse = request(coordinator, "POST", "/warehouses", {
            "warehouse_code": CODE + "-" + code, "name": "Kho tích hợp " + code, "address": "Địa chỉ giả",
        }, 201)
        request(coordinator, "PUT", "/warehouses/" + warehouse["id"] + "/inventory/" + product["id"], {"quantity": 5})
        warehouses.append(warehouse)
    order = request(coordinator, "POST", "/orders", {
        "order_code": CODE, "recipient_name": "Người nhận giả", "delivery_address": "Địa chỉ giao giả",
        "items": [{"product_id": product["id"], "quantity": 5}],
    }, 201)
    path = "/orders/" + order["id"]
    availability = request(coordinator, "GET", path + "/availability")
    assert sum(item["status"] == "ENOUGH" for item in availability["warehouses"]) == 3
    request(coordinator, "POST", path + "/confirm")
    line_id = order["items"][0]["id"]
    held = request(coordinator, "POST", "/fulfillment" + path + "/approve", {
        "lines": [{"order_item_id": line_id, "warehouse_id": warehouse["id"], "quantity": amount}
                  for warehouse, amount in zip(warehouses, [3, 2])],
    }, 201)["items"]
    blocked = next(item for item in held if item["warehouse_id"] == warehouses[0]["id"])
    request(coordinator, "PATCH", "/fulfillment/staff/" + staff_id, {"warehouse_id": blocked["warehouse_id"]})
    request(coordinator, "PATCH", "/fulfillment/tasks/" + blocked["task"]["id"], {"action": "assign", "assignee_id": staff_id})
    return product, order, blocked, warehouses


def issue(coordinator, staff, allocation, staff_id):
    request(coordinator, "PATCH", "/fulfillment/staff/" + staff_id, {"warehouse_id": allocation["warehouse_id"]})
    path = "/fulfillment/tasks/" + allocation["task"]["id"]
    request(coordinator, "PATCH", path, {"action": "assign", "assignee_id": staff_id})
    for action in ("start", "ready", "issue"):
        request(staff, "PATCH", path, {"action": action})


def complete_trip(coordinator, driver, driver_id, allocation, schedule_index, outcome, quantity):
    vehicle = request(coordinator, "POST", "/transport/vehicles", {
        "vehicle_code": CODE + "-" + str(schedule_index), "plate_number": f"QA-{RUN}-{schedule_index}",
        "max_payload_grams": "3000",
    }, 201)
    draft = request(coordinator, "POST", "/transport/trips", {
        "warehouse_id": allocation["warehouse_id"], "driver_user_id": driver_id, "vehicle_id": vehicle["id"],
        "scheduled_start_at": f"2037-07-01T{10 + schedule_index}:00:00Z",
        "scheduled_end_at": f"2037-07-01T{11 + schedule_index}:00:00Z", "allocation_ids": [allocation["id"]],
    }, 201)
    trip_path = "/transport/trips/" + draft["id"]
    ready = request(coordinator, "POST", trip_path + "/ready", {"expected_version": draft["version"]})
    started = request(driver, "POST", trip_path + "/start", {"expected_version": ready["version"]})
    driver.goto(BASE + "/transport")
    driver.get_by_role("button", name=re.compile(draft["trip_code"])).click()
    outcome_field = driver.get_by_label("Kết quả " + CODE, exact=True)
    outcome_field.select_option(outcome)
    if outcome == "PARTIAL":
        driver.get_by_label("Số giao " + CODE, exact=True).fill(str(quantity))
        driver.get_by_label("Lý do " + CODE, exact=True).fill("Người nhận chỉ nhận một phần")
    driver.get_by_role("button", name="Ghi kết quả " + CODE, exact=True).click()
    expect(driver.get_by_text(re.compile("Đã ghi nhận kết quả giao"))).to_be_visible()
    driver.get_by_role("button", name="Hoàn tất chuyến", exact=True).click()
    expect(driver.get_by_text("Đã cập nhật trạng thái chuyến.", exact=True)).to_be_visible()
    saved = request(driver, "GET", trip_path)
    assert saved["status"] == "COMPLETED" and saved["id"] == started["id"]
    assert saved["allocations"][0]["items"][0]["delivered_quantity"] == quantity
    return saved


def recommendation_and_approval(page, kind, target, reason):
    page.get_by_label("Loại đề xuất", exact=True).select_option(kind)
    page.get_by_label("ID mục tiêu đề xuất", exact=True).fill(target)
    page.get_by_role("button", name="Sinh đề xuất", exact=True).click()
    expect(page.get_by_text("Đã sinh và lưu đề xuất.", exact=True)).to_be_visible()
    page.get_by_label("Chọn phương án hạng 1", exact=True).check()
    page.get_by_label("Lý do quyết định đề xuất", exact=True).fill(reason)
    page.get_by_role("button", name="Phê duyệt phương án", exact=True).click()
    expect(page.get_by_text("Đã phê duyệt phương án sau khi kiểm tra lại.", exact=True)).to_be_visible()


with sync_playwright() as playwright:
    browser = playwright.chromium.launch(channel=os.environ.get("PLAYWRIGHT_CHANNEL"))
    start_time = datetime.now(UTC) - timedelta(minutes=2)
    coordinator = login(browser, "coordinator01")
    staff = login(browser, "warehouse01")
    driver = login(browser, "driver01")
    staff_id = request(staff, "GET", "/auth/me")["user"]["id"]
    driver_id = request(driver, "GET", "/auth/me")["user"]["id"]
    product, order, blocked, warehouses = fixture(coordinator, staff_id)
    task_path = "/fulfillment/tasks/" + blocked["task"]["id"]
    request(staff, "PATCH", task_path, {"action": "start"})
    request(staff, "PATCH", task_path, {"action": "report", "reason": "Kho gặp sự cố trước xuất"})
    request(coordinator, "PATCH", "/warehouses/" + warehouses[0]["id"], {"active": False})

    coordinator.goto(BASE + "/control")
    expect(coordinator.get_by_role("heading", name="Trung tâm điều hành")).to_be_visible()
    coordinator.get_by_label("Lọc rule cảnh báo", exact=True).select_option("TASK_BLOCKED")
    coordinator.get_by_role("button", name="Áp dụng bộ lọc", exact=True).click()
    coordinator.get_by_role("button", name="Đánh giá cảnh báo", exact=True).click()
    alert_card = coordinator.locator(".control-alert").filter(has_text=blocked["task"]["id"])
    expect(alert_card).to_be_visible()
    alert_card.get_by_role("textbox").fill("Xác nhận sự cố trước xuất")
    alert_card.get_by_role("button", name="Nhận xử lý", exact=True).click()
    expect(alert_card.get_by_text(re.compile("Đã tiếp nhận"))).to_be_visible()
    recommendation_and_approval(coordinator, "ALLOCATION_REPLACEMENT", order["id"], "Chuyển nguồn trước xuất")
    fulfillment_path = "/fulfillment?order_id=" + order["id"]
    allocation = next(row for row in request(coordinator, "GET", fulfillment_path)["items"] if row["status"] == "HELD")
    issue(coordinator, staff, allocation, staff_id)
    delivered_part = complete_trip(coordinator, driver, driver_id, allocation, 0, "PARTIAL", 2)

    staff.goto(BASE + "/control")
    expect(staff.get_by_role("heading", name="Xác nhận hàng thực tế về kho")).to_be_visible()
    expect(staff.get_by_text(re.compile(delivered_part["trip_code"]))).to_be_visible()
    staff.get_by_label("Số lượng trả " + CODE, exact=True).fill("3")
    staff.get_by_label("Lý do nhận trả " + CODE, exact=True).fill("Đã kiểm đếm ba kiện về kho")
    staff.get_by_role("button", name="Xác nhận hàng trả " + CODE, exact=True).click()
    expect(staff.get_by_text(re.compile("Đã xác nhận phiếu trả"))).to_be_visible()

    recommendation_and_approval(coordinator, "DELIVERY_RECOVERY", allocation["id"], "Giữ đúng số đã nhận thực tế")
    next_leg = next(row for row in request(coordinator, "GET", fulfillment_path)["items"] if row["status"] == "HELD")
    issue(coordinator, staff, next_leg, staff_id)
    complete_trip(coordinator, driver, driver_id, next_leg, 1, "FULL", 3)
    progress = request(coordinator, "GET", "/transport/orders/" + order["id"] + "/progress")
    assert progress["fulfillment_status"] == "DELIVERED" and progress["items"][0]["delivered_quantity"] == 5
    movements = request(coordinator, "GET", "/warehouses/" + allocation["warehouse_id"] + "/inventory/" + product["id"] + "/movements")["items"]
    assert [row["movement_type"] for row in movements].count("RETURN") == 1, movements
    assert sum(row["delta_on_hand"] for row in movements if row["movement_type"] != "INIT") == -5

    end_time = datetime.now(UTC) + timedelta(minutes=2)
    coordinator.get_by_label("Dashboard từ UTC", exact=True).fill(start_time.strftime("%Y-%m-%dT%H:%M"))
    coordinator.get_by_label("Dashboard đến UTC", exact=True).fill(end_time.strftime("%Y-%m-%dT%H:%M"))
    coordinator.get_by_role("button", name="Tải dashboard", exact=True).click()
    expect(coordinator.locator(".control-metrics article")).to_have_count(8)
    coordinator.locator(".control-metrics article").first.get_by_role("button", name="Đối soát nguồn", exact=True).click()
    expect(coordinator.get_by_text(re.compile("Mẫu số:.*" + order["id"]))).to_be_visible()
    driver.goto(BASE + "/control")
    expect(driver.get_by_role("heading", name="Trung tâm điều hành")).to_have_count(0)
    print("TC-100 PASS: intake, 2 warehouses, blocking alert, approval, partial trip, verified return, redelivery, ledger and KPI source. Chromium " + browser.version)
    browser.close()
