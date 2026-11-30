import React, { useState, type FormEvent } from "react";
import {
  CsvImportApiError,
  ordersApi,
  type CsvErrorDetailItem,
  type CsvImportSuccess,
} from "./orders-api";

const SAMPLE_CSV_CONTENT = [
  "order_code,recipient_name,delivery_address,product_code,quantity",
  "dh001,Khach hang mau A,10 Le Loi Ha Noi,sp-keyboard-k2,10",
  "dh001,Khach hang mau A,10 Le Loi Ha Noi,sp-mouse-mx3,5",
  "dh002,Khach hang mau B,25 Tran Phu Ha Noi,sp-keyboard-k2,3",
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
      setErrorHeader("Vui lòng chọn một file CSV trước khi tải lên.");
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
          err instanceof Error ? err.message : "Không thể nhập file CSV.",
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
          <div className="eyebrow pink">
            <span className="dot" /> NHẬP ĐƠN HÀNG TỪ CSV · WBS 1.8
          </div>
          <h1>Nhập đơn bằng một file CSV</h1>
          <p>
            Kiểm tra toàn bộ file trước khi ghi. File hợp lệ sẽ tạo các đơn hàng
            nháp (<strong>DRAFT</strong>) trong một transaction và cần Điều phối
            viên kiểm tra, xác nhận sau khi nhập.
          </p>
        </div>
        <div style={{ display: "flex", gap: "10px" }}>
          <button
            type="button"
            className="logout-button"
            onClick={downloadSampleCsv}
          >
            ↓ Tải CSV mẫu (5 cột)
          </button>
          <button
            type="button"
            className="logout-button"
            onClick={() => onNavigateOrders()}
          >
            ← Sang danh sách đơn hàng
          </button>
        </div>
      </div>

      <section
        className="feature-card"
        style={{ minHeight: "auto", padding: "24px", marginBottom: "24px" }}
      >
        <h2 style={{ marginTop: 0, fontSize: "18px" }}>
          Quy ước định dạng một file CSV
        </h2>
        <p>File mẫu dùng mã sản phẩm demo; hãy thay bằng mã đang hoạt động và mã đơn chưa tồn tại trong hệ thống của bạn.</p>
        <p style={{ fontSize: "13px", lineHeight: 1.6 }}>
          Header bắt buộc gồm đúng 5 tên cột (được phép đổi thứ tự nhưng không
          được thiếu, trùng hoặc thừa cột lạ):{" "}
          <code>
            order_code,recipient_name,delivery_address,product_code,quantity
          </code>
          . Mã hóa UTF-8 (chấp nhận BOM), tối đa 5 MiB và 5.000 bản ghi dữ liệu
          logic. Nếu có bất kỳ dòng nào lỗi, hệ thống không tạo đơn nào và trả
          về tối đa 100 lỗi đầu tiên.
        </p>

        <form onSubmit={(e) => void handleSubmit(e)}>
          <div style={{ margin: "18px 0" }}>
            <label
              htmlFor="csv-file-input"
              style={{
                display: "block",
                fontSize: "12px",
                fontWeight: 700,
                marginBottom: "8px",
              }}
            >
              Chọn file CSV (.csv)
            </label>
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
          </div>

          <button
            type="submit"
            className="primary-button"
            disabled={busy}
            style={{ maxWidth: "260px", marginTop: "10px" }}
          >
            {busy ? "Đang kiểm tra & nhập…" : "Nhập đơn nháp từ CSV"}{" "}
            <span>⇧</span>
          </button>
        </form>
      </section>

      {result && (
        <section
          className="notice"
          role="status"
          style={{ padding: "18px 20px" }}
        >
          <h3 style={{ margin: "0 0 8px" }}>Nhập CSV thành công!</h3>
          <p style={{ margin: "0 0 12px" }}>
            Đã tạo <strong>{result.created_order_count}</strong> đơn hàng và{" "}
            <strong>{result.created_item_count}</strong> dòng sản phẩm ở trạng
            thái <strong>{result.status}</strong>. Vui lòng chuyển sang danh
            sách đơn hàng để kiểm tra khả năng đáp ứng và xác nhận đơn.
          </p>
          {result.import_batch_id && (
            <p style={{ margin: "0 0 12px" }}>
              Mã lô nhập: <strong>{result.import_batch_id}</strong>
            </p>
          )}
          <button
            type="button"
            className="logout-button"
            onClick={() => onNavigateOrders(result.import_batch_id)}
          >
            Xem các đơn nháp vừa tạo →
          </button>
        </section>
      )}

      {errorHeader && (
        <section
          className="form-error"
          role="alert"
          style={{ padding: "18px 20px" }}
        >
          <h3 style={{ margin: "0 0 6px" }}>
            Không có đơn nào được nhập ({errorCode})
          </h3>
          <p style={{ margin: "0 0 12px" }}>{errorHeader}</p>

          {hasMoreErrors && (
            <p style={{ fontWeight: 700, margin: "0 0 10px" }}>
              Danh sách dưới đây hiển thị 100 lỗi đầu tiên; file vẫn còn các lỗi
              khác cần kiểm tra thêm.
            </p>
          )}

          {errorDetails.length > 0 && (
            <div style={{ overflowX: "auto" }}>
              <table
                style={{
                  width: "100%",
                  borderCollapse: "collapse",
                  fontSize: "12px",
                  background: "#fff",
                }}
              >
                <thead>
                  <tr
                    style={{
                      borderBottom: "1px solid #efc7d4",
                      textAlign: "left",
                    }}
                  >
                    <th style={{ padding: "8px" }}>
                      Dòng vật lý bắt đầu (row)
                    </th>
                    <th style={{ padding: "8px" }}>Cột / Trường (field)</th>
                    <th style={{ padding: "8px" }}>Mã lý do lỗi (reason)</th>
                  </tr>
                </thead>
                <tbody>
                  {errorDetails.map((item, idx) => (
                    <tr
                      key={idx}
                      style={{ borderBottom: "1px solid #f7dce3" }}
                    >
                      <td style={{ padding: "8px", fontWeight: 700 }}>
                        {item.row ?? "—"}
                      </td>
                      <td style={{ padding: "8px" }}>{item.field ?? "—"}</td>
                      <td style={{ padding: "8px", fontFamily: "monospace" }}>
                        {item.reason ?? "—"}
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
