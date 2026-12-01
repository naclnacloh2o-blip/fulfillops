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
      description: "Danh mục hàng hóa và thông tin sản phẩm.",
      path: "/products",
    },
    {
      icon: "▦",
      title: "Kho & tồn kho",
      description: "Theo dõi hàng hóa tại từng kho.",
      path: "/inventory",
    },
    {
      icon: "▤",
      title: "Đơn hàng",
      description: "Tạo, kiểm tra và theo dõi đơn hàng.",
      path: "/orders",
    },
    {
      icon: "⇧",
      title: "Nhập đơn CSV",
      description: "Đưa danh sách đơn vào hệ thống.",
      path: "/imports",
    },
    {
      icon: "⇄",
      title: "Phân bổ & xử lý kho",
      description: "Giữ hàng, phân công và theo dõi thực hiện đơn.",
      path: "/fulfillment",
    },
    {
      icon: "➜",
      title: "Điều phối vận chuyển",
      description: "Quản lý nguồn lực, lập chuyến và theo dõi giao hàng.",
      path: "/transport",
    },
    {
      icon: "◉",
      title: "Trung tâm điều hành",
      description: "Xử lý ngoại lệ, đề xuất và dashboard vận hành.",
      path: "/control",
    },
  ],
  WAREHOUSE_STAFF: [
    {
      icon: "▧",
      title: "Sản phẩm",
      description: "Tra cứu danh mục hàng hóa.",
      path: "/products",
    },
    {
      icon: "▦",
      title: "Kho & tồn kho",
      description: "Kiểm tra số lượng theo từng kho.",
      path: "/inventory",
    },
    {
      icon: "▤",
      title: "Đơn hàng",
      description: "Xem hàng hóa và số lượng cần kiểm tra.",
      path: "/orders",
    },
    {
      icon: "⇄",
      title: "Nhiệm vụ kho",
      description: "Soạn, báo sai lệch và xuất phần hàng được giao.",
      path: "/fulfillment",
    },
    {
      icon: "↩",
      title: "Nhận hàng trả",
      description: "Xác nhận hàng giao chưa thành công đã về đúng kho.",
      path: "/control",
    },
  ],
  DRIVER: [
    {
      icon: "▤",
      title: "Đơn hàng",
      description: "Xem thông tin hàng hóa và số lượng.",
      path: "/orders",
    },
    {
      icon: "➜",
      title: "Chuyến giao của tôi",
      description: "Bắt đầu chuyến và ghi kết quả giao thực tế.",
      path: "/transport",
    },
  ],
};

const adminFeatures = [{ icon: "⚙", title: "Quản trị", description: "Quản lý tài khoản và đối tác giao hàng.", path: "/admin" }];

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
        ✳
      </span>
      <span>
        fulfill<span className="brand__ops">ops</span>
        <small>WORKSPACE</small>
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
          ? "Thông tin đăng nhập không hợp lệ hoặc tài khoản không khả dụng."
          : err instanceof Error
            ? err.message
            : "Không thể đăng nhập. Vui lòng thử lại.",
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
            <span className="dot" /> KHÔNG GIAN VẬN HÀNH
          </span>
          <h1>
            Hệ thống điều phối
            <br />
            <em>đơn hàng, kho và giao nhận</em>
          </h1>
          <p>
            Tiếp nhận đơn, chuẩn bị hàng tại kho và theo dõi kết quả giao.
          </p>
          <div className="story-features">
            <span>
              01 <b>Tiếp nhận</b>
            </span>
            <span>
              02 <b>Điều phối</b>
            </span>
            <span>
              03 <b>Giao nhận</b>
            </span>
          </div>
        </div>
        <div className="story-decoration" aria-hidden="true">
          <div className="orbit orbit-one" />
          <div className="orbit orbit-two" />
          <div className="parcel">✳</div>
        </div>
        <div className="story-footer">
          NHÓM 14 <span>·</span> FULFILLOPS
        </div>
      </section>
      <section className="login-form-area">
        <div className="mobile-brand">
          <Brand />
        </div>
        <div className="login-top">
          NỀN TẢNG ĐIỀU PHỐI
        </div>
        <div className="login-card">
          <span className="eyebrow pink">CHÀO MỪNG TRỞ LẠI</span>
          <h2>Đăng nhập</h2>
          <p className="login-intro">
            Nhập thông tin tài khoản để tiếp tục công việc của bạn.
          </p>
          {notice && (
            <div className="notice" role="status">
              {notice}
            </div>
          )}
          <form onSubmit={submit}>
            <label htmlFor="username">Tên đăng nhập</label>
            <input
              id="username"
              name="username"
              autoComplete="username"
              placeholder="Nhập tên đăng nhập"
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
                placeholder="Nhập mật khẩu"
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
              <span aria-hidden="true">↗</span>
            </button>
          </form>
          <p className="access-note">
            <span aria-hidden="true">✳</span> Sử dụng tài khoản được nhóm cung
            cấp cho môi trường thử nghiệm.
          </p>
        </div>
        <div className="login-bottom">
          FULFILLOPS <span>·</span> QUẢN LÝ VẬN HÀNH PHÂN PHỐI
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
    for (const [label, path] of [["Backend", "/api/health"], ["PostgreSQL", "/api/health/database"]]) {
      void request<{ status: string }>(path)
        .then((data) => data.status === "ok")
        .catch(() => false)
        .then((ok) => {
          if (current) setStatuses((previous) => ({
            ...previous,
            [label]: ok ? "Sẵn sàng" : "Chưa sẵn sàng",
          }));
        });
    }
    return () => { current = false; };
  }, [attempt]);

  return (
    <section className="workspace-note" aria-label="Kết nối hệ thống">
      <div role="status">
        <p><strong>Backend:</strong> {statuses.Backend ?? "Đang kiểm tra…"}</p>
        <p><strong>PostgreSQL:</strong> {statuses.PostgreSQL ?? "Đang kiểm tra…"}</p>
      </div>
      <button type="button" className="logout-button" onClick={() => { setStatuses({}); setAttempt(attempt + 1); }}>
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
  const features = session.user.role === "ADMIN"
    ? (carrierMode ? adminFeatures : [])
    : featureSets[session.user.role].filter((item) => !(carrierMode && session.user.role === "DRIVER"));
  const currentFeature = features.find((item) => item.path === path);
  const knownPath = Object.values(featureSets)
    .flat()
    .some((item) => item.path === path);
  const [menuOpen, setMenuOpen] = useState(false);
  return (
    <div className="workspace">
      <a className="skip-link" href="#content">
        Đến nội dung chính
      </a>
      <aside className={`sidebar${menuOpen ? " sidebar--open" : ""}`}>
        <Brand />
        <div className="sidebar-label">KHÔNG GIAN LÀM VIỆC</div>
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
            <span>▥</span> Tổng quan <b>›</b>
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
            <div className="help-icon">✳</div>
            <strong>Cùng một hệ thống</strong>
            <p>Quản lý đơn và tồn theo quyền của tài khoản.</p>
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
            Không gian làm việc <span>/</span>{" "}
            <strong>
              {path === "/"
                ? "Tổng quan"
                : (currentFeature?.title ?? "Trang không khả dụng")}
            </strong>
          </div>
          <div className="topbar-user">
            <span className="user-avatar">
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
            {busy ? "Đang đăng xuất…" : "Đăng xuất"} <span>↗</span>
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
                  <div className="eyebrow pink">
                    <span className="dot" /> KHÔNG GIAN CỦA BẠN
                  </div>
                  <h1>
                    Xin chào, {session.user.username}{" "}
                    <span className="wave">✳</span>
                  </h1>
                  <p>Chào mừng bạn đến với không gian vận hành FulfillOps.</p>
                </div>
                <span className="role-pill">
                  <span className="dot" /> {roleNames[session.user.role]}
                </span>
              </div>
              <section className="welcome-banner">
                <div>
                  <span className="banner-tag">SẴN SÀNG CHO CÔNG VIỆC</span>
                  <h2>
                    Một nơi cho mọi
                    <br />
                    nhịp vận hành.
                  </h2>
                  <p>
                    Thông tin kết nối giữa đơn hàng, kho và giao nhận sẽ được
                    cập nhật tại đây.
                  </p>
                  <span className="banner-foot">
                    FULFILLOPS WORKSPACE <b>↗</b>
                  </span>
                </div>
                <div className="banner-art" aria-hidden="true">
                  <div className="art-square square-one">▤</div>
                  <div className="art-square square-two">▦</div>
                  <div className="art-orbit" />
                  <div className="art-center">✳</div>
                </div>
              </section>
              <div className="section-heading">
                <div>
                  <span className="eyebrow muted">KHÁM PHÁ KHÔNG GIAN</span>
                  <h2>Chức năng của bạn</h2>
                </div>
                <span className="section-caption">THEO VAI TRÒ CỦA BẠN</span>
              </div>
              <div className="feature-grid">
                {features.map((item, index) => (
                  <article className="feature-card" key={item.title}>
                    <div className="feature-top">
                      <span className={`feature-icon icon-${index}`}>
                        {item.icon}
                      </span>
                    </div>
                    <h3>{item.title}</h3>
                    <p>{item.description}</p>
                    <a className="feature-bottom" href={item.path} onClick={(event) => followLink(event, item.path, navigate)}>
                      Mở {item.title.toLocaleLowerCase("vi")} <span>↗</span>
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
             <OrderCsvImportPage onNavigateOrders={(batchId) => navigate(batchId ? `/orders?import_batch_id=${encodeURIComponent(batchId)}` : "/orders")} />
           ) : path === "/fulfillment" && currentFeature ? (
             <FulfillmentPage role={session.user.role} userId={session.user.id} carrierMode={carrierMode} />
           ) : path === "/transport" && currentFeature ? (
             carrierMode ? <CarrierDemoPage /> : <TransportPage role={session.user.role} />
           ) : path === "/control" && currentFeature ? (
             <ControlPage role={session.user.role} carrierMode={carrierMode} />
           ) : path === "/admin" && currentFeature ? (
             <AdminPage />
           ) : (
            <section className="connection-box">
              <span className="eyebrow pink">
                {currentFeature
                  ? "CẦN GÓP Ý"
                  : knownPath
                    ? "KHÔNG CÓ QUYỀN"
                    : "KHÔNG TÌM THẤY"}
              </span>
              <h1>
                {currentFeature?.title ??
                  (knownPath
                    ? "Bạn không có quyền truy cập"
                    : "Không tìm thấy trang")}
              </h1>
              <p>
                {currentFeature
                  ? "Chức năng này đang được phát triển và chưa có dữ liệu để hiển thị."
                  : "Vui lòng trở về trang tổng quan."}
              </p>
              <a
                href="/"
                onClick={(event) => followLink(event, "/", navigate)}
                className="back-link"
              >
                ← Về tổng quan
              </a>
            </section>
          )}
          <footer className="content-footer">
            FULFILLOPS <span>© NHÓM 14</span>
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
    if (`${window.location.pathname}${window.location.search}` !== `${nextUrl.pathname}${nextUrl.search}`)
      window.history[replace ? "replaceState" : "pushState"](null, "", next);
    setPath(nextUrl.pathname);
  }, []);
  const restore = useCallback(async () => {
    setLoading(true);
    setError("");
    try {
      const restored = await authApi.me();
      setSession(restored);
      setCarrierMode(await authApi.mode().then((mode) => mode.enabled).catch(() => false));
    } catch (err) {
      if (!(err instanceof ApiError && err.status === 401))
        setError(
          err instanceof Error ? err.message : "Không thể kết nối đến máy chủ.",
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
      setNotice("Bạn đã đăng xuất.");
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
            Thử lại <span>↻</span>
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
        void authApi.mode().then((mode) => setCarrierMode(mode.enabled)).catch(() => setCarrierMode(false));
      }}
      notice={notice}
    />
  );
}
