# Test Case · Năng lực và hai thời hạn

**CR-001 v0.3 · Planned.** Giữ ID/ánh xạ tại d1d7d72. [RTM và Gate](../specs/carrier-demo-traceability.md) · [Fixture hai kho](../business/carrier-demo.md#fixture-dùng-chung).

### `TC-133` — Cấu hình giới hạn rõ ràng

- **AC:** `AC-FR057-01`.
- **Thao tác:** Admin tạo Carrier chưa có limit rồi nhập giá trị hợp lệ/sai, role khác thử đổi.
- **Kỳ vọng:** Null là chưa cấu hình và bị loại. Demo có 2, fixture race có 1, không có mặc định doanh nghiệp. Version và audit đúng.

### `TC-134` — Tìm Carrier và tạo nháp giữ chỗ

- **AC:** `AC-FR057-02`.
- **Thao tác:** Tra ngày qua hai offset cùng instant, list Carrier active/inactive/đầy; create lô đủ điều kiện.
- **Kỳ vọng:** Snapshot có count và lý do, không có lựa chọn trả lý do toàn tập. Create DRAFT giữ đúng một chỗ, không cần xác nhận riêng, tồn không đổi.

### `TC-135` — Tranh chỗ cuối

- **AC:** `AC-FR057-03`.
- **Thao tác:** Hai kết nối PostgreSQL tạo DRAFT cho hai lô ISSUED khác nhau trên cùng Carrier/ngày còn 1 chỗ.
- **Kỳ vọng:** Một commit; yêu cầu còn lại 409. Count, shipment/audit và tồn kiểm sau khi hai lệnh kết thúc.

### `TC-136` — Chuyển chỗ, hủy và giảm giới hạn

- **AC:** `AC-FR057-04`.
- **Thao tác:** Đổi nháp sang Carrier/ngày đầy rồi ngày còn chỗ, hạ limit dưới số đã cam kết, hủy nháp và bàn giao đúng ngày.
- **Kỳ vọng:** Chuyển chỗ rollback khi đích lỗi. Hủy nhả chỗ; bàn giao giữ count. Inactive chặn việc chưa nhận, giảm cap dưới cam kết bị từ chối.

### `TC-137` — Kiểm hạn và audit

- **AC:** `AC-FR058-01`.
- **Thao tác:** Tạo/đổi hạn sai định dạng, trước thời điểm ghi, hoặc sau hạn giao đã đặt. Đổi hợp lệ có version và lý do.
- **Kỳ vọng:** Giá trị sai bị chặn; audit lưu người/hạn cũ/mới/lý do; đổi sang ngày khác kiểm chỗ mới.

### `TC-138` — Biên quá hạn bàn giao

- **AC:** `AC-FR058-02`.
- **Thao tác:** Đọc trước, bằng và sau deadline trong cùng ngày. Thử bàn giao trễ cùng ngày và khi đã qua ngày.
- **Kỳ vọng:** Quá hạn chỉ sau mốc. Không scheduler/ghi state, slot không tự nhả. Cùng ngày ghi thực tế nếu hợp lệ; qua ngày phải đổi hạn.

### `TC-139` — Chỉnh hạn giao đủ

- **AC:** `AC-FR058-03`.
- **Thao tác:** Coordinator đổi hạn sau phân bổ, thử hai PATCH cùng version, hạn mâu thuẫn và Order đã hết xử lý.
- **Kỳ vọng:** Orders là nguồn duy nhất. Thay đổi hợp lệ có audit; cạnh tranh hoặc sai điều kiện giữ dữ liệu. Legacy/CSV thiếu hạn hiển thị UNSET.

### `TC-140` — Quá hạn khi giao thiếu

- **AC:** `AC-FR058-04`.
- **Thao tác:** Fixture hai kho có lô partial/failed; đọc filter trước/sau hạn và sau gia hạn, giao đủ hoặc đóng thiếu.
- **Kỳ vọng:** Chỉ đơn còn thiếu đang xử lý mới quá hạn. Không sửa kết quả hoặc Order.status và không cộng lặp qua lô con.
