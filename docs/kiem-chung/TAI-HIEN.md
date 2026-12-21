# Tái hiện hai lỗi phần A đã sửa

> Tài liệu này dùng để xem lại lần kiểm cũ. Mở [tồn đọng phần B](phan-b/TON-DONG.md), [cách tái hiện](phan-b/TAI-HIEN.md) hoặc [prompt hiện hành](phan-b/PROMPT.md) để nhận việc.

**Hai lỗi phần A đã sửa.** [Xem kết quả và việc phần B](README.md) · [Mã đơn](lam-ngay/02-ma-don.md) · [Thông báo](lam-ngay/04-thong-bao.md)

Thử trên máy cục bộ với dữ liệu giả. Dùng [hướng dẫn khởi tạo](https://github.com/naclnacloh2o-blip/fulfillops/blob/d8889feab624292869a56acdcfad4ab735f9bc15/README.md#L17-L46) trên project và DB riêng. Khi test tự động có ghi dữ liệu, dùng tên DB bắt đầu bằng `fulfillops_test` và các biến theo [workflow CI](https://github.com/naclnacloh2o-blip/fulfillops/blob/d8889feab624292869a56acdcfad4ab735f9bc15/.github/workflows/ci.yml#L11-L63). Không chạy thử trên DB đang dùng để demo.

Với trình duyệt thông thường, có thể thử lỗi mã đơn bằng mạng chậm rồi nhập mã ngay khi mở form. Để chủ động thứ tự và tránh phụ thuộc tốc độ gõ, dưới đây là hai đoạn dùng Playwright Python đồng bộ nếu máy đã có sẵn. `page` là tab đã đăng nhập điều phối viên trên Vite cục bộ. Chạy từng ca riêng. Nếu không có Playwright, có thể dùng một phản hồi chờ trong test giao diện hiện có rồi đối chiếu lại trên trình duyệt. Không ghi thông tin phiên ra log.

<a name="ma-don"></a>

## Mã đơn · Tạm giữ gợi ý tới khi đã nhập

Đặt trước một sản phẩm hoạt động. Mở trang `/orders`, chờ tải xong. Mã đề xuất phải khác chuỗi thử. Hai dòng assert cuối chính là điều phải đạt sau sửa.

```python
pending = []
pattern = "**/orders/suggest-code*"
def hold(route):
    pending.append(route)

page.route(pattern, hold)
try:
    page.get_by_text("+ Tạo đơn thủ công", exact=True).click()
    field = page.locator("#order-code-input")
    field.fill("qa-user-entered")
    for _ in range(50):
        if pending:
            break
        page.wait_for_timeout(100)
    assert pending, "Chưa bắt được yêu cầu gợi ý"
    before = field.input_value()
    for request in pending:
        with page.expect_response(lambda r: r.request == request.request) as answer:
            request.continue_()
        answer.value.json()
    page.wait_for_timeout(400)
    assert before == "qa-user-entered"
    assert field.input_value() == before
finally:
    page.unroute(pattern, hold)
```

<a name="thong-bao"></a>

## Thông báo · Đổi trạng thái khi yêu cầu cũ đang chờ

Mở `/notifications` có ít nhất một cảnh báo đang mở. Nếu dữ liệu trống, dùng nhân viên kho báo thiếu ở một nhiệm vụ đang soạn và chờ bộ quét tạo cảnh báo. Trước khi thử hãy xác nhận danh sách Đã xử lý trống hoặc khác danh sách Đang mở. Trong môi trường phát triển React có thể gửi hai yêu cầu khởi tạo.

```python
pending = []
pattern = "**/api/control/alerts*"
def hold_open(route):
    if "status=OPEN" in route.request.url:
        pending.append(route)
    else:
        route.continue_()

page.route(pattern, hold_open)
try:
    page.reload()
    choice = page.get_by_label("Lọc trạng thái cảnh báo")
    choice.wait_for()
    for _ in range(50):
        if pending:
            break
        page.wait_for_timeout(100)
    assert pending, "Chưa bắt được yêu cầu OPEN"
    with page.expect_response(lambda r: "control/alerts" in r.url
                              and "status=RESOLVED" in r.url) as result:
        choice.select_option("RESOLVED")
    assert result.value.status == 200
    expected = result.value.json()["items"]
    for request in pending:
        with page.expect_response(lambda r: r.request == request.request) as answer:
            request.continue_()
        answer.value.json()
    page.wait_for_timeout(400)
    cards = page.locator(".control-alert")
    assert choice.input_value() == "RESOLVED"
    assert cards.count() == len(expected)
    assert all("· RESOLVED ·" in text for text in cards.all_inner_texts())
finally:
    page.unroute(pattern, hold_open)
```

Nếu bản sửa hủy yêu cầu cũ, kiểm việc hủy và trạng thái cuối khi giao diện ổn định. Nếu chưa bắt được yêu cầu, ghi chưa tái hiện được. Không coi lỗi dựng môi trường là bằng chứng lỗi sản phẩm.
