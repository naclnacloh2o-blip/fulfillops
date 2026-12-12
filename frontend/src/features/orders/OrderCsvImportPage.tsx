import React, { useState, type FormEvent } from "react";
import { StatusBadge } from "../../shared/ui/ops-ui";
import {
  CsvImportApiError,
  ORDER_STATUS_LABELS,
  ordersApi,
  type CsvErrorDetailItem,
  type CsvImportSuccess,
  type OrderStatus,
} from "./orders-api";

const SAMPLE_CSV_CONTENT = [
  "order_code,recipient_name,recipient_phone,delivery_address,product_code,quantity",
  "dh001,Khach hang mau A,0901234567,10 Le Loi Ha Noi,sp-keyboard-k2,10",
  "dh001,Khach hang mau A,0901234567,10 Le Loi Ha Noi,sp-mouse-mx3,5",
  "dh002,Khach hang mau B,0912345678,25 Tran Phu Ha Noi,sp-keyboard-k2,3",
].join("\n");

export function OrderCsvImportPage({
  onNavigateOrders,
}: {
  onNavigateOrders: (importBatchId?: string) => void;
}) {
  const [selectedFile, setSelectedFile] = useState<File | null>(null);
  const [busy, setBusy] = useState(false);
  const [result, setResult] = useState<CsvImportSuccess | null>(null);
  const [errorHeader, setErrorHeader] = useState("");
  const [errorCode, setErrorCode] = useState("");
  const [errorDetails, setErrorDetails] = useState<CsvErrorDetailItem[]>([]);
  const [hasMoreErrors, setHasMoreErrors] = useState(false);

  function downloadSampleCsv() {
    const blob = new Blob([SAMPLE_CSV_CONTENT], {
      type: "text/csv;charset=utf-8;",
    });
    const url = URL.createObjectURL(blob);
    const link = document.createElement("a");
    link.href = url;
    link.download = "order_import_sample.csv";
    link.click();
    URL.revokeObjectURL(url);
  }

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setResult(null);
    setErrorHeader("");
    setErrorCode("");
    setErrorDetails([]);
    setHasMoreErrors(false);

    if (!selectedFile) {
      setErrorCode("CSV_FILE_REQUIRED");
      setErrorHeader("Vui lòng chọn tệp CSV danh sách đơn hàng trước khi tải lên.");
      return;
    }

    setBusy(true);
    try {
      const response = await ordersApi.importCsv(selectedFile);
      setResult(response);
    } catch (err) {
      if (err instanceof CsvImportApiError) {
        setErrorCode(err.code);
        setErrorHeader(err.message);
        setErrorDetails(err.details);
        setHasMoreErrors(err.hasMoreErrors);
      } else {
        setErrorCode("ERROR");
        setErrorHeader(
          err instanceof Error ? err.message : "Không thể nhập tệp CSV.",
        );
      }
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="csv-import-workspace">
      <div className="content-head">
        <div>
          <div className="eyebrow">
            <span className="dot" /> TIẾP NHẬN ĐƠN HÀNG LOẠT
          </div>
          <h1>Nhập đơn hàng từ tệp CSV</h1>
          <p>
            Hệ thống kiểm tra tính hợp lệ của toàn bộ tệp trước khi ghi nhận.
            Tệp hợp lệ sẽ tạo đồng loạt các đơn hàng nháp để điều phối viên rà
            soát tồn kho và xác nhận.
          </p>
        </div>
        <div className="content-head__actions">
          <button
            type="button"
            className="secondary-button"
            onClick={downloadSampleCsv}
          >
            ↓ Tải tệp CSV mẫu (6 cột)
          </button>
          <button
            type="button"
            className="secondary-button"
            onClick={() => onNavigateOrders()}
          >
            ← Sang danh sách đơn hàng
          </button>
        </div>
      </div>

      <section className="ops-card">
        <div className="ops-card__header">
          <div>
            <h2>Biểu mẫu & tải tệp đơn hàng</h2>
            <p className="ops-card__desc">
              Hỗ trợ tệp UTF-8 tối đa 5 MiB (5.000 dòng). Nếu có bất kỳ dòng nào
              sai quy cách, toàn bộ lô nhập sẽ dừng lại để bạn chỉnh sửa.
            </p>
          </div>
        </div>

        <form onSubmit={(e) => void handleSubmit(e)}>
          <div className="ops-card__body">
            <div className="meta-grid">
              <div>
                <strong>Cấu trúc 6 cột khuyến nghị</strong>
                <code>
                  order_code,recipient_name,recipient_phone,delivery_address,product_code,quantity
                </code>
                <span className="field-hint">
                  File Sprint 2 gồm 5 cột, không có recipient_phone, vẫn được hỗ trợ.
                </span>
              </div>
              <div>
                <strong>Lưu ý mã dữ liệu</strong>
                Thay mã sản phẩm trong tệp mẫu bằng mã đang kinh doanh và mã đơn
                chưa tồn tại trên hệ thống.
              </div>
            </div>

            <div className="ops-grid ops-grid--2">
              <label htmlFor="csv-file-input">
                Chọn file CSV (.csv)
                <input
                  id="csv-file-input"
                  type="file"
                  accept=".csv,text/csv"
                  onChange={(e) =>
                    setSelectedFile(
                      e.target.files && e.target.files.length > 0
                        ? e.target.files[0]
                        : null,
                    )
                  }
                />
              </label>
            </div>
          </div>

          <div className="ops-card__footer">
            <span className="ops-card__desc">
              {selectedFile
                ? `Đã chọn tệp: ${selectedFile.name}`
                : "Chưa có tệp nào được chọn"}
            </span>
            <div className="ops-card__footer-end">
              <button
                type="submit"
                className="primary-button compact"
                disabled={busy}
              >
                {busy ? "Đang kiểm tra & nhập…" : "Nhập đơn nháp từ CSV"}
              </button>
            </div>
          </div>
        </form>
      </section>

      {result && (
        <section className="ops-card" role="status">
          <div className="ops-card__header">
            <div>
              <h2>Nhập CSV thành công</h2>
              <p className="ops-card__desc">
                Các đơn hàng vừa nhập đã sẵn sàng để kiểm tra khả năng đáp ứng
                kho và xác nhận.
              </p>
            </div>
            <StatusBadge
              status={result.status}
              label={
                ORDER_STATUS_LABELS[result.status as OrderStatus] ?? "Nháp"
              }
            />
          </div>
          <div className="ops-card__body">
            <p style={{ margin: 0, fontSize: "13.5px" }}>
              Đã khởi tạo <strong>{result.created_order_count}</strong> đơn hàng
              với tổng cộng <strong>{result.created_item_count}</strong> dòng
              hàng ở trạng thái{" "}
              <strong>
                {ORDER_STATUS_LABELS[result.status as OrderStatus] ?? "Nháp"}
              </strong>
              .
            </p>
            {result.import_batch_id && (
              <p style={{ margin: 0, fontSize: "13px" }}>
                Mã lô nhập: <strong className="code-tag">{result.import_batch_id}</strong>
              </p>
            )}
          </div>
          <div className="ops-card__footer">
            <div className="ops-card__footer-end">
              <button
                type="button"
                className="primary-button compact"
                onClick={() => onNavigateOrders(result.import_batch_id)}
              >
                Xem các đơn nháp vừa tạo →
              </button>
            </div>
          </div>
        </section>
      )}

      {errorHeader && (
        <section className="form-error" role="alert">
          <h3 style={{ margin: "0 0 6px" }}>
            Chưa có đơn hàng nào được ghi nhận ({errorCode})
          </h3>
          <p style={{ margin: "0 0 12px" }}>{errorHeader}</p>

          {hasMoreErrors && (
            <p style={{ fontWeight: 700, margin: "0 0 10px" }}>
              Bảng dưới đây liệt kê 100 dòng lỗi đầu tiên; vui lòng rà soát thêm
              các dòng còn lại trong tệp.
            </p>
          )}

          {errorDetails.length > 0 && (
            <div className="table-scroll">
              <table className="management-table">
                <thead>
                  <tr>
                    <th scope="col">Dòng trên tệp</th>
                    <th scope="col">Cột dữ liệu</th>
                    <th scope="col">Chi tiết lỗi</th>
                  </tr>
                </thead>
                <tbody>
                  {errorDetails.map((item, idx) => (
                    <tr key={idx}>
                      <td>
                        <strong>{item.row ?? "—"}</strong>
                      </td>
                      <td>{item.field ?? "—"}</td>
                      <td>
                        <code className="code-tag">{item.reason ?? "—"}</code>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </section>
      )}
    </div>
  );
}
