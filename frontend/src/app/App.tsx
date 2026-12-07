import React, {
  useCallback,
  useEffect,
  useState,
  type FormEvent,
  type MouseEvent,
} from "react";
import { authApi, type Role, type Session } from "../features/auth/auth-api";
import { OrdersPage } from "../features/orders/OrdersPage";
import { OrderCsvImportPage } from "../features/orders/OrderCsvImportPage";
import { CatalogInventoryPage } from "../features/catalog/CatalogInventoryPage";
import { FulfillmentPage } from "../features/fulfillment/FulfillmentPage";
import { TransportPage } from "../features/transport/TransportPage";
import { ControlPage } from "../features/control/ControlPage";
import { AdminPage } from "../features/admin/AdminPage";
import { CarrierDemoPage } from "../features/transport/CarrierDemoPage";
import { ApiError, request } from "../shared/api/client";
import { StatusBadge, SupplyChainShowcase } from "../shared/ui/ops-ui";

const roleNames: Record<Role, string> = {
  ADMIN: "Quản trị viên",
  COORDINATOR: "Điều phối viên",
  WAREHOUSE_STAFF: "Nhân viên kho",
  DRIVER: "Tài xế",
};

const featureSets: Record<
  Role,
  { icon: string; title: string; description: string; path: string }[]
> = {
  ADMIN: [],
  COORDINATOR: [
    {
      icon: "▧",
      title: "Sản phẩm",
      description: "Quản lý danh mục hàng hóa, đơn vị tính và đơn giá niêm yết.",
      path: "/products",
    },
    {
      icon: "▦",
      title: "Kho & tồn kho",
      description: "Theo dõi số dư tồn thực tế, lượng giữ hàng và biến động kho.",
      path: "/inventory",
    },
    {
      icon: "▤",
      title: "Đơn hàng",
      description: "Tiếp nhận, kiểm tra khả năng đáp ứng và theo dõi tiến độ giao.",
      path: "/orders",
    },
    {
      icon: "⇧",
      title: "Nhập đơn CSV",
      description: "Tải lên danh sách đơn hàng hàng loạt theo biểu mẫu chuẩn.",
      path: "/imports",
    },
    {
      icon: "⇄",
      title: "Phân bổ & xử lý kho",
      description: "Chia kho giữ hàng, phân công nhân sự và giám sát xuất kho.",
      path: "/fulfillment",
    },
    {
      icon: "➜",
      title: "Điều phối vận chuyển",
      description: "Lập vận đơn đối tác hoặc điều chuyến giao và đối soát kết quả.",
      path: "/transport",
    },
    {
      icon: "◉",
      title: "Trung tâm điều hành",
      description: "Giám sát cảnh báo, xử lý giao lại, đóng thiếu và chỉ số vận hành.",
      path: "/control",
    },
  ],
  WAREHOUSE_STAFF: [
    {
      icon: "▧",
      title: "Sản phẩm",
      description: "Tra cứu quy cách, đơn vị tính và thông tin hàng hóa.",
      path: "/products",
    },
    {
      icon: "▦",
      title: "Kho & tồn kho",
      description: "Kiểm tra số lượng tồn thực tế và hàng đang giữ tại từng kho.",
      path: "/inventory",
    },
    {
      icon: "▤",
      title: "Đơn hàng",
      description: "Xem chi tiết mặt hàng và số lượng cần đối chiếu khi soạn.",
      path: "/orders",
    },
    {
      icon: "⇄",
      title: "Nhiệm vụ kho",
      description: "Thực hiện soạn hàng, ghi nhận sai lệch và xác nhận xuất kho.",
      path: "/fulfillment",
    },
    {
      icon: "↩",
      title: "Nhận hàng trả",
      description: "Kiểm đếm thực tế hàng hoàn hoặc thu hồi về lại kho.",
      path: "/control",
    },
  ],
  DRIVER: [
    {
      icon: "▤",
      title: "Đơn hàng",
      description: "Xem danh mục mặt hàng và số lượng trên từng đơn giao.",
      path: "/orders",
    },
    {
      icon: "➜",
      title: "Chuyến giao của tôi",
      description: "Nhận lộ trình chuyến giao và cập nhật kết quả giao thực tế.",
      path: "/transport",
    },
  ],
};

const adminFeatures = [
  {
    icon: "⚙",
    title: "Quản trị",
    description: "Quản lý tài khoản nhân sự vận hành và năng lực đối tác vận chuyển.",
    path: "/admin",
  },
];

function followLink(
  event: MouseEvent<HTMLAnchorElement>,
  path: string,
  navigate: (path: string) => void,
) {
  if (
    event.button !== 0 ||
    event.metaKey ||
    event.ctrlKey ||
    event.shiftKey ||
    event.altKey
  )
    return;
  event.preventDefault();
  navigate(path);
}

function Brand({ light = false }: { light?: boolean }) {
  return (
    <a
      className={`brand${light ? " brand--light" : ""}`}
      href="/"
      aria-label="FulfillOps - trang chủ"
    >
      <span className="brand__mark" aria-hidden="true">
        ▣
      </span>
      <span>
        fulfill<span className="brand__ops">ops</span>
        <small>B2B LOGISTICS</small>
      </span>
    </a>
  );
}

function Login({
  onLogin,
  notice,
}: {
  onLogin: (session: Session) => void;
  notice: string;
}) {
  const [username, setUsername] = useState("");
  const [password, setPassword] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setError("");
    setBusy(true);
    try {
      onLogin(await authApi.login(username, password));
    } catch (err) {
      setError(
        err instanceof ApiError && err.status === 401
          ? "Tên đăng nhập hoặc mật khẩu chưa chính xác, hoặc tài khoản đã tạm khóa."
          : err instanceof Error
            ? err.message
            : "Không thể đăng nhập lúc này. Vui lòng thử lại.",
      );
    } finally {
      setBusy(false);
    }
  }

  return (
    <main className="login-page">
      <section className="login-story" aria-label="Giới thiệu FulfillOps">
        <Brand light />
        <div className="story-copy">
          <span className="eyebrow story-eyebrow">
            <span className="dot" /> NỀN TẢNG VẬN HÀNH KHO VẬN B2B
          </span>
          <h1>
            Điều phối xuyên suốt từ{" "}
            <em>kho xuất hàng đến bàn giao đối tác</em>
          </h1>
          <p>
            Kiểm soát chặt chẽ tồn kho khả dụng, đóng gói lô hàng, cấp mã vận
            đơn giữ chỗ đối tác và đối soát minh bạch từng kiện hàng.
          </p>
          <SupplyChainShowcase variant="login" />
          <div className="story-features">
            <span>
              01 · KHO HÀNG <b>Giữ tồn & xuất lô</b>
            </span>
            <span>
              02 · VẬN ĐƠN <b>Định danh & giữ tải</b>
            </span>
            <span>
              03 · ĐỐI TÁC <b>Bàn giao & đối soát</b>
            </span>
          </div>
        </div>
        <div className="story-footer">
          NHÓM 14 <span>·</span> HỆ THỐNG ĐIỀU PHỐI KHO VẬN FULFILLOPS
        </div>
      </section>

      <section className="login-form-area">
        <div className="mobile-brand">
          <Brand />
        </div>
        <div className="login-top">CỔNG VẬN HÀNH NỘI BỘ</div>
        <div className="login-card">
          <span className="eyebrow">XÁC THỰC NHÂN SỰ</span>
          <h2>Đăng nhập hệ thống</h2>
          <p className="login-intro">
            Sử dụng tài khoản vận hành được cấp để truy cập đúng phân quyền kho,
            điều phối hoặc quản trị.
          </p>
          {notice && (
            <div className="notice" role="status">
              {notice}
            </div>
          )}
          <form onSubmit={(event) => void submit(event)}>
            <label htmlFor="username">Tên đăng nhập</label>
            <input
              id="username"
              name="username"
              autoComplete="username"
              placeholder="Ví dụ: coordinator01, warehouse01"
              value={username}
              onChange={(e) => setUsername(e.target.value)}
              required
              maxLength={50}
            />
            <label htmlFor="password">Mật khẩu</label>
            <div className="password-wrap">
              <input
                id="password"
                name="password"
                autoComplete="current-password"
                type={showPassword ? "text" : "password"}
                placeholder="Nhập mật khẩu tài khoản"
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                required
                maxLength={256}
              />
              <button
                type="button"
                className="show-password"
                onClick={() => setShowPassword(!showPassword)}
                aria-label={showPassword ? "Ẩn mật khẩu" : "Hiện mật khẩu"}
              >
                {showPassword ? "Ẩn" : "Hiện"}
              </button>
            </div>
            {error && (
              <div className="form-error" role="alert">
                {error}
              </div>
            )}
            <button className="primary-button" type="submit" disabled={busy}>
              {busy ? "Đang đăng nhập…" : "Đăng nhập"}{" "}
              <span aria-hidden="true">→</span>
            </button>
          </form>
          <p className="access-note">
            <span aria-hidden="true">●</span> Phiên làm việc được bảo vệ theo
            vai trò vận hành; vui lòng đăng xuất sau ca trực trên thiết bị dùng
            chung.
          </p>
        </div>
        <div className="login-bottom">
          FULFILLOPS <span>·</span> QUẢN LÝ KHO VẬN & GIAO NHẬN B2B
        </div>
      </section>
    </main>
  );
}

function ConnectionStatus() {
  const [statuses, setStatuses] = useState<Record<string, string>>({});
  const [attempt, setAttempt] = useState(0);

  useEffect(() => {
    let current = true;
    for (const [label, path] of [
      ["Backend", "/api/health"],
      ["PostgreSQL", "/api/health/database"],
    ]) {
      void request<{ status: string }>(path)
        .then((data) => data.status === "ok")
        .catch(() => false)
        .then((ok) => {
          if (current)
            setStatuses((previous) => ({
              ...previous,
              [label]: ok ? "Sẵn sàng" : "Chưa sẵn sàng",
            }));
        });
    }
    return () => {
      current = false;
    };
  }, [attempt]);

  const toneFor = (val?: string) =>
    !val ? "neutral" : val === "Sẵn sàng" ? "success" : "danger";

  return (
    <section className="workspace-note" aria-label="Kết nối hệ thống">
      <div role="status">
        <p>
          <strong>Backend:</strong>{" "}
          <StatusBadge
            tone={toneFor(statuses.Backend)}
            label={statuses.Backend ?? "Đang kiểm tra…"}
          />
        </p>
        <p>
          <strong>PostgreSQL:</strong>{" "}
          <StatusBadge
            tone={toneFor(statuses.PostgreSQL)}
            label={statuses.PostgreSQL ?? "Đang kiểm tra…"}
          />
        </p>
      </div>
      <button
        type="button"
        className="secondary-button"
        onClick={() => {
          setStatuses({});
          setAttempt(attempt + 1);
        }}
      >
        Kiểm tra lại kết nối
      </button>
    </section>
  );
}

function Workspace({
  session,
  onLogout,
  busy,
  logoutError,
  path,
  navigate,
  carrierMode,
}: {
  session: Session;
  onLogout: () => void;
  busy: boolean;
  logoutError: string;
  path: string;
  navigate: (path: string) => void;
  carrierMode: boolean;
}) {
  const features =
    session.user.role === "ADMIN"
      ? carrierMode
        ? adminFeatures
        : []
      : featureSets[session.user.role].filter(
          (item) => !(carrierMode && session.user.role === "DRIVER"),
        );
  const currentFeature = features.find((item) => item.path === path);
  const knownPath = [...Object.values(featureSets).flat(), ...adminFeatures].some(
    (item) => item.path === path,
  );
  const [menuOpen, setMenuOpen] = useState(false);

  useEffect(() => {
    const pageName =
      path === "/"
        ? "Tổng quan vận hành"
        : (currentFeature?.title ?? "Không gian làm việc");
    document.title = `${pageName} | FulfillOps`;
  }, [path, currentFeature?.title]);

  return (
    <div className="workspace">
      <a className="skip-link" href="#content">
        Đến nội dung chính
      </a>
      <aside className={`sidebar${menuOpen ? " sidebar--open" : ""}`}>
        <Brand />
        <div className="sidebar-label">PHÂN HỆ NGHIỆP VỤ</div>
        <nav aria-label="Điều hướng chính">
          <a
            href="/"
            onClick={(event) => {
              followLink(event, "/", navigate);
              setMenuOpen(false);
            }}
            className={`nav-item${path === "/" ? " nav-item--active" : ""}`}
            aria-current={path === "/" ? "page" : undefined}
          >
            <span aria-hidden="true">▥</span> Tổng quan <b aria-hidden="true">›</b>
          </a>
          {features.map((item) => (
            <a
              key={item.path}
              href={item.path}
              onClick={(event) => {
                followLink(event, item.path, navigate);
                setMenuOpen(false);
              }}
              className={`nav-item${path === item.path ? " nav-item--active" : ""}`}
              aria-current={path === item.path ? "page" : undefined}
            >
              <span aria-hidden="true">{item.icon}</span>
              {item.title}
            </a>
          ))}
        </nav>
        <div className="sidebar-bottom">
          <div className="sidebar-help">
            <div className="help-icon" aria-hidden="true">
              ✓
            </div>
            <strong>Phân quyền theo ca trực</strong>
            <p>
              Mỗi thao tác kho, vận đơn và đối soát đều lưu vết người thực hiện.
            </p>
          </div>
          <div className="sidebar-foot">
            FULFILLOPS <span>© NHÓM 14</span>
          </div>
        </div>
      </aside>

      <div className="workspace-main">
        <header className="topbar">
          <button
            className="menu-toggle"
            type="button"
            aria-label="Mở điều hướng"
            aria-expanded={menuOpen}
            onClick={() => setMenuOpen(!menuOpen)}
          >
            ☰
          </button>
          <div className="breadcrumb">
            Không gian vận hành <span>/</span>{" "}
            <strong>
              {path === "/"
                ? "Tổng quan"
                : (currentFeature?.title ?? "Trang không khả dụng")}
            </strong>
          </div>
          <div className="topbar-user">
            <span className="user-avatar" aria-hidden="true">
              {session.user.username.slice(0, 1).toUpperCase()}
            </span>
            <span>
              <strong>{session.user.username}</strong>
              <small>{roleNames[session.user.role]}</small>
            </span>
          </div>
          <button
            className="logout-button"
            type="button"
            disabled={busy}
            onClick={onLogout}
          >
            {busy ? "Đang đăng xuất…" : "Đăng xuất"}{" "}
            <span aria-hidden="true">↗</span>
          </button>
        </header>

        <main id="content" className="content">
          {logoutError && (
            <div className="form-error" role="alert">
              {logoutError}
            </div>
          )}
          {path === "/" ? (
            <>
              <div className="content-head">
                <div>
                  <div className="eyebrow">
                    <span className="dot" /> BÀN LÀM VIỆC VẬN HÀNH
                  </div>
                  <h1>Xin chào, {session.user.username}</h1>
                  <p>
                    Theo dõi và xử lý công việc theo đúng phạm vi nghiệp vụ kho
                    vận được phân công.
                  </p>
                </div>
                <span className="role-pill">
                  <span className="dot" /> {roleNames[session.user.role]}
                </span>
              </div>

              <section className="welcome-banner">
                <div>
                  <span className="banner-tag">CHUỖI CUNG ỨNG KHÉP KÍN</span>
                  <h2>Điều phối liền mạch từ kho hàng đến xe tải đối tác</h2>
                  <p>
                    Mọi lô hàng xuất kho đều được kiểm tra tồn thực tế, cấp mã
                    vận đơn giữ chỗ đối tác và đối soát minh bạch cho tới khi
                    hoàn tất giao nhận.
                  </p>
                  <span className="banner-foot">
                    FULFILLOPS OPERATIONS{" "}
                    <b aria-hidden="true">→</b>
                  </span>
                </div>
                <SupplyChainShowcase variant="banner" />
              </section>

              <div className="section-heading">
                <div>
                  <span className="eyebrow muted">PHÂN HỆ ĐƯỢC CẤP QUYỀN</span>
                  <h2>Chức năng tác nghiệp</h2>
                </div>
                <span className="section-caption">THEO VAI TRÒ TÀI KHOẢN</span>
              </div>

              <div className="feature-grid">
                {features.map((item, index) => (
                  <article className="feature-card" key={item.title}>
                    <div className="feature-top">
                      <span
                        className={`feature-icon icon-${index % 3}`}
                        aria-hidden="true"
                      >
                        {item.icon}
                      </span>
                    </div>
                    <h3>{item.title}</h3>
                    <p>{item.description}</p>
                    <a
                      className="feature-bottom"
                      href={item.path}
                      onClick={(event) =>
                        followLink(event, item.path, navigate)
                      }
                    >
                      Mở {item.title.toLocaleLowerCase("vi")}{" "}
                      <span aria-hidden="true">→</span>
                    </a>
                  </article>
                ))}
              </div>

              {session.user.role === "COORDINATOR" && <ConnectionStatus />}
            </>
          ) : path === "/products" && currentFeature ? (
            <CatalogInventoryPage mode="products" role={session.user.role} />
          ) : path === "/inventory" && currentFeature ? (
            <CatalogInventoryPage mode="inventory" role={session.user.role} />
          ) : path === "/orders" && currentFeature ? (
            <OrdersPage
              role={session.user.role}
              carrierMode={carrierMode}
              onNavigateImports={
                session.user.role === "COORDINATOR"
                  ? () => navigate("/imports")
                  : undefined
              }
            />
          ) : path === "/imports" && currentFeature ? (
            <OrderCsvImportPage
              onNavigateOrders={(batchId) =>
                navigate(
                  batchId
                    ? `/orders?import_batch_id=${encodeURIComponent(batchId)}`
                    : "/orders",
                )
              }
            />
          ) : path === "/fulfillment" && currentFeature ? (
            <FulfillmentPage
              role={session.user.role}
              userId={session.user.id}
              carrierMode={carrierMode}
            />
          ) : path === "/transport" && currentFeature ? (
            carrierMode ? (
              <CarrierDemoPage />
            ) : (
              <TransportPage role={session.user.role} />
            )
          ) : path === "/control" && currentFeature ? (
            <ControlPage role={session.user.role} carrierMode={carrierMode} />
          ) : path === "/admin" && currentFeature ? (
            <AdminPage />
          ) : (
            <section className="connection-box">
              <span className="eyebrow">
                {currentFeature
                  ? "ĐANG PHÁT TRIỂN"
                  : knownPath
                    ? "GIỚI HẠN PHÂN QUYỀN"
                    : "KHÔNG TÌM THẤY"}
              </span>
              <h1>
                {currentFeature?.title ??
                  (knownPath
                    ? "Bạn không có quyền truy cập"
                    : "Không tìm thấy trang yêu cầu")}
              </h1>
              <p>
                {currentFeature
                  ? "Phân hệ này đang được hoàn thiện và chưa có dữ liệu hiển thị."
                  : "Vui lòng quay lại trang tổng quan để chọn chức năng phù hợp với vai trò của bạn."}
              </p>
              <a
                href="/"
                onClick={(event) => followLink(event, "/", navigate)}
                className="back-link"
              >
                ← Về trang tổng quan
              </a>
            </section>
          )}
          <footer className="content-footer">
            HỆ THỐNG ĐIỀU PHỐI KHO VẬN FULFILLOPS <span>© NHÓM 14</span>
          </footer>
        </main>
      </div>
    </div>
  );
}

export function App() {
  const [session, setSession] = useState<Session | null>(null);
  const [loading, setLoading] = useState(true);
  const [notice, setNotice] = useState("");
  const [error, setError] = useState("");
  const [logoutBusy, setLogoutBusy] = useState(false);
  const [path, setPath] = useState(window.location.pathname);
  const [carrierMode, setCarrierMode] = useState(false);

  const navigate = useCallback((next: string, replace = false) => {
    const nextUrl = new URL(next, window.location.origin);
    if (
      `${window.location.pathname}${window.location.search}` !==
      `${nextUrl.pathname}${nextUrl.search}`
    )
      window.history[replace ? "replaceState" : "pushState"](null, "", next);
    setPath(nextUrl.pathname);
  }, []);

  const restore = useCallback(async () => {
    setLoading(true);
    setError("");
    try {
      const restored = await authApi.me();
      setSession(restored);
      setCarrierMode(
        await authApi
          .mode()
          .then((mode) => mode.enabled)
          .catch(() => false),
      );
    } catch (err) {
      if (!(err instanceof ApiError && err.status === 401))
        setError(
          err instanceof Error
            ? err.message
            : "Không thể kết nối đến máy chủ vận hành.",
        );
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void restore();
  }, [restore]);

  useEffect(() => {
    const onExpired = () => {
      setSession(null);
      setNotice("Phiên đăng nhập đã hết hạn. Vui lòng đăng nhập lại.");
    };
    window.addEventListener("fulfillops:session-expired", onExpired);
    return () =>
      window.removeEventListener("fulfillops:session-expired", onExpired);
  }, []);

  useEffect(() => {
    if (loading) return;
    const syncRoute = () => {
      const current = window.location.pathname;
      if (!session && current !== "/login") navigate("/login", true);
      else if (session && current === "/login") navigate("/", true);
      else setPath(current);
    };
    syncRoute();
    window.addEventListener("popstate", syncRoute);
    return () => window.removeEventListener("popstate", syncRoute);
  }, [loading, session, navigate]);

  useEffect(() => {
    if (!session) return;
    const remaining = Date.parse(session.session_expires_at) - Date.now();
    const timeout = window.setTimeout(
      () => {
        setSession(null);
        setNotice("Phiên đăng nhập đã hết hạn. Vui lòng đăng nhập lại.");
      },
      Math.max(0, Math.min(remaining, 2147483647)),
    );
    return () => window.clearTimeout(timeout);
  }, [session]);

  async function logout() {
    setLogoutBusy(true);
    setError("");
    try {
      await authApi.logout();
      setSession(null);
      setNotice("Bạn đã đăng xuất khỏi hệ thống.");
    } catch (err) {
      if (err instanceof ApiError && err.status === 401) {
        setSession(null);
        setNotice("Phiên đăng nhập đã hết hạn. Vui lòng đăng nhập lại.");
      } else
        setError(err instanceof Error ? err.message : "Không thể đăng xuất.");
    } finally {
      setLogoutBusy(false);
    }
  }

  if (loading)
    return (
      <main className="status-screen" role="status">
        <span className="spinner" /> Đang kiểm tra phiên làm việc…
      </main>
    );

  if (error && !session)
    return (
      <main className="status-screen">
        <div className="connection-box">
          <Brand />
          <h1>Chưa thể kết nối</h1>
          <p>{error}</p>
          <button className="primary-button" onClick={() => void restore()}>
            Thử lại <span aria-hidden="true">↻</span>
          </button>
        </div>
      </main>
    );

  return session ? (
    <Workspace
      session={session}
      onLogout={() => void logout()}
      busy={logoutBusy}
      logoutError={error}
      path={path}
      navigate={navigate}
      carrierMode={carrierMode}
    />
  ) : (
    <Login
      onLogin={(value) => {
        setNotice("");
        setSession(value);
        void authApi
          .mode()
          .then((mode) => setCarrierMode(mode.enabled))
          .catch(() => setCarrierMode(false));
      }}
      notice={notice}
    />
  );
}
