# Test Case · Tiến độ, hoàn và giao lại

**CR-001 v0.3.** Giữ ID gốc. BR-062 thêm TC-153–155; trạng thái thực thi tra trong RTM. [RTM và Gate](../specs/carrier-demo-traceability.md) · [Fixture hai kho](../business/carrier-demo.md#fixture-dùng-chung).

### `TC-141` — Tiến độ hai kho

- **AC:** `AC-FR059-01`.
- **Thao tác:** Đọc Order trước/sau phân bổ, xuất, bàn giao và kết quả A/B.
- **Kỳ vọng:** Theo dòng có đặt, phân bổ/xuất gốc, chờ, đang giao, đã giao, còn thiếu. Sau kết quả X6/Y2; thiếu X4/Y2.

### `TC-142` — Không cộng lặp khi giao lại

- **AC:** `AC-FR059-02`.
- **Thao tác:** Thực nhận đủ phần thiếu, duyệt/xuất lô con và giao đủ.
- **Kỳ vọng:** Chỉ dòng kết quả mới tăng delivered. Hàng gốc xuất X10/Y4. Có số tái xuất ở chi tiết lô; khách cuối cùng nhận X10/Y4.

### `TC-143` — Lỗi lịch sử và phần cần xử lý

- **AC:** `AC-FR059-03`.
- **Thao tác:** Đọc sau kết quả, nhận một phần, lô con thất bại lại và kết thúc thiếu có chứng cứ.
- **Kỳ vọng:** Lịch sử giữ từng attempt. Phần lỗi hiện tại giảm khi lượng được đối soát, lô con thất bại phát sinh phần mới, không trừ hai lần.

### `TC-144` — Đọc lịch sử và dữ liệu sai

- **AC:** `AC-FR059-04`.
- **Thao tác:** Đọc đơn có kết quả Trip cũ thiếu field và dữ liệu fixture vượt lượng. Kiểm quyền trực tiếp.
- **Kỳ vọng:** Không suy actor/mã giả. Không cộng trùng, dữ liệu sai báo đối soát. Listing/scope không lộ dữ liệu.

### `TC-145` — Dự kiến hoàn không phải thực nhận

- **AC:** `AC-FR060-01`.
- **Thao tác:** Coordinator kích hoạt đúng/sai state, replay cùng khóa hoặc khóa khác.
- **Kỳ vọng:** Một tín hiệu từ terminal thiếu/thất bại, ghi nguồn/người kích hoạt. Không đổi custody/phiếu/tồn.

### `TC-146` — Thực nhận hai loại

- **AC:** `AC-FR060-02`.
- **Thao tác:** Staff đúng kho nhận eligible=3, not_eligible=1 có lý do. Cố bỏ lý do và thử sai kho.
- **Kỳ vọng:** Phiếu và audit xác nhận 4 thực nhận, RETURN chỉ +3, reserved và delivered không đổi.

### `TC-147` — Nhận trả một phần và race

- **AC:** `AC-FR060-03`.
- **Thao tác:** Lô còn 4, nhận 3, sau đó hai request tranh phần 1 và retry.
- **Kỳ vọng:** Phần 1 vẫn chờ tới khi đối soát. Tổng phiếu không vượt; cùng key trả cũ. Không tăng tồn lặp.

### `TC-148` — Chứng cứ hàng không nhập hoặc không thu hồi

- **AC:** `AC-FR060-04`.
- **Thao tác:** Nhận phần hỏng bằng phiếu và thử đóng với lượng không thể thu hồi có/thiếu chứng cứ.
- **Kỳ vọng:** Chỉ phần đủ điều kiện tăng tồn. Phần còn ngoài chỉ được tất toán trong CLOSED_SHORT hợp lệ. Không phiếu giả.

### `TC-149` — Cấu hình giới hạn và mốc đếm

- **AC:** `AC-FR061-01`.
- **Thao tác:** Mặc định 2, thử cấu hình ngoài 0–10. Tạo, hủy một lô HELD rồi duyệt/xuất lại.
- **Kỳ vọng:** Hủy trước xuất không tính. Lần xuất hợp lệ ghi số 1. Lượng đã issue/đã giao không đổi khi chỉnh cấu hình.

### `TC-150` — Giới hạn theo gốc và cạnh tranh

- **AC:** `AC-FR061-02`.
- **Thao tác:** Cùng gốc có các phiếu và lô con cũ; duyệt đồng thời, thử vượt số dư/cap, hủy/đổi mã của lô đã xuất.
- **Kỳ vọng:** Không có hai lô con mở từ một gốc. Đếm distinct con đã xuất giữ nguyên khi đổi mã. Lô mới không vượt lượng trả đủ và số còn thiếu.

### `TC-151` — Từ chối đóng khi dữ liệu chưa khép

- **AC:** `AC-FR061-03`.
- **Thao tác:** Còn task/lô ở điểm xuất/đang giao hoặc phần ngoài kho thiếu chứng cứ; thử version cũ và role sai.
- **Kỳ vọng:** Không ghi outcome, tồn, audit đóng hoặc delivered. Response chỉ tình trạng cần xử lý.

### `TC-152` — Đóng thiếu và ghi bằng chứng

- **AC:** `AC-FR061-04`.
- **Thao tác:** Sau đối soát, gửi lý do/evidence và lượng không thu hồi theo từng lô; thử ghi sai quantity, replay và thao tác sau đóng.
- **Kỳ vọng:** Orders ghi CLOSED_SHORT và audit số thiếu theo dòng, giữ nguyên Order.status, delivered và tồn; không tính giao đủ. Lỗi không ghi dở.

### `TC-153` — Thu hồi trước bàn giao

- **AC** `AC-FR055-04`. Thử tiếp tục bằng đổi Carrier/hạn, sau đó yêu cầu thu hồi trên lô có nháp và trên lô chưa có nháp.
- Kiểm hủy nháp, chỗ được trả, audit, số dư không đổi, không có attempt. Lặp cùng khóa, payload khác, sai role và tranh với handover. Kiểm lô đã bàn giao không thu hồi được.

### `TC-154` — Đối soát vật lý của kho gốc

- **AC** `AC-FR055-05`. Thử kho khác, số vượt, bằng chứng thiếu, nhận từng phần và tranh lặp. Phân loại đủ điều kiện, hỏng và thiếu/mất theo dòng.
- Chỉ lượng đủ điều kiện tạo RETURN một lần. Chứng cứ đọc lại từ phiếu. Đơn còn thu hồi được hiển thị rõ và bị chặn đóng thiếu.

### `TC-155` — Tiếp tục đơn hoặc đóng thiếu sau thu hồi

- **AC** `AC-FR055-06`. Đối soát toàn bộ lô gốc, thử phân bổ lại đúng lượng hoặc đóng thiếu. Thử thu hồi lô con đã ISSUE.
- Lịch sử xuất và phiếu giữ nguyên. Thay lô gốc theo tồn khả dụng. Lượt lô con giữ nguyên ngay cả khi đủ lượng thực nhận. Sau đối soát, luồng giao lại còn chịu cap và đóng thiếu giữ số đã giao/tồn.
