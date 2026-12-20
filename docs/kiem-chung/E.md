# Kiểm thử nhận hàng hoàn

[Nhận việc](README.md) · [Prompt](PROMPT.md) · [Số liệu thực nghiệm](minh-chung/doi-chieu.json)

<a name="e1"></a>

## Hàng hoàn · Bổ sung ca hoàn tốt và hỏng trong cùng một dòng

*Phần A · Mã đối chiếu `E1`*

[TC-054](https://github.com/naclnacloh2o-blip/fulfillops/blob/d8889feab624292869a56acdcfad4ab735f9bc15/docs/sprint-3/04-test-cases.md#L117) · [AC-23.2](https://github.com/naclnacloh2o-blip/fulfillops/blob/d8889feab624292869a56acdcfad4ab735f9bc15/docs/sprint-3/02-functional-specification.md#L718-L720) · [Xử lý số lượng](https://github.com/naclnacloh2o-blip/fulfillops/blob/d8889feab624292869a56acdcfad4ab735f9bc15/backend/src/modules/reconciliation/reconciliation.service.ts#L427-L455) · [Test hiện có](https://github.com/naclnacloh2o-blip/fulfillops/blob/d8889feab624292869a56acdcfad4ab735f9bc15/backend/test/reconciliation.integration.test.cjs#L266-L293).

**Điểm cần sửa là bộ test.** Bản chính tính đúng. Các ca tách riêng hàng tốt và hàng hỏng có thể bỏ lọt lỗi chỉ xảy ra khi chúng ở cùng một dòng.

| Bước | Tồn đúng | Bản chính | Bản cố ý làm sai |
|---|---:|---:|---:|
| Kho 100, bàn giao 10, giao được 6 | 90 | 90 | 90 |
| Kho gốc nhận đợt một, 2 tốt | 92 | 92 | 92 |
| Đợt hai, cùng dòng 1 tốt và 1 hỏng có lý do | 93 | 93 | **94** |

1. Viết test API với PostgreSQL trong suite đối soát đang được CI gọi. Dùng cùng một dòng hàng, hai lần nhận riêng. Sau đợt hai, tổng RETURN bằng 3, có 1 hỏng kèm lý do, số đang giữ bằng 0 và đã giao 6.
2. Trên bản sao bỏ đi, tại bước đưa hàng vào danh sách cộng tồn, thử thay lượng đủ điều kiện bằng tổng lượng tốt và hỏng. Ở lượt kiểm chứng, chỉ backend thử được cài lỗi. Cả 171 bài theo bộ chọn CI vẫn đạt. Ca độc lập báo 94 khác 93.
3. Chạy test mới trên cả hai bản. Nó phải thất bại đúng ở lượng tồn hoặc biến động trên bản sai và đạt trên bản gốc. Không đưa biến thể lỗi vào PR. Kiểm tra CI gọi đúng file test mới.

Sau khi chuẩn bị API và DB thử [theo CI](KET-QUA.md), từ gốc dự án chạy `node --test backend/test/reconciliation.integration.test.cjs`. Đối chiếu tên bài mới trong `npm run test:sprint3`.

[Kiểm tra chéo khác đã đạt](DOI-CHIEU.md) gồm hoàn tác khi ghi nhật ký nhận hoàn lỗi, hủy bù và giao bù. Không sửa logic cộng tồn chỉ vì bộ test thiếu tình huống này.
