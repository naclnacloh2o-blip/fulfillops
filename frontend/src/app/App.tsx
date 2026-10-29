import { useEffect, useState } from 'react';
import { checkEndpoint } from '../shared/api/client';

type CheckState = 'loading' | 'healthy' | 'unavailable';

interface ServiceCheck {
  label: string;
  path: string;
}

const serviceChecks: ServiceCheck[] = [
  { label: 'Backend', path: '/api/health' },
  { label: 'Database', path: '/api/health/database' },
];

function statusText(state: CheckState): string {
  if (state === 'loading') return 'Đang kiểm tra';
  if (state === 'healthy') return 'Đang hoạt động';
  return 'Chưa kết nối';
}

export function App() {
  const [statuses, setStatuses] = useState<Record<string, CheckState>>(() =>
    Object.fromEntries(serviceChecks.map(({ path }) => [path, 'loading'])),
  );

  useEffect(() => {
    const controller = new AbortController();

    for (const { path } of serviceChecks) {
      checkEndpoint(path, controller.signal)
        .then(() => {
          setStatuses((current) => ({ ...current, [path]: 'healthy' }));
        })
        .catch((error: unknown) => {
          if (error instanceof DOMException && error.name === 'AbortError') return;
          setStatuses((current) => ({ ...current, [path]: 'unavailable' }));
        });
    }

    return () => controller.abort();
  }, []);

  return (
    <main className="page">
      <section className="panel" aria-labelledby="page-title">
        <p className="eyebrow">Hệ thống điều phối đơn hàng và giao nhận</p>
        <h1 id="page-title">FulfillOps</h1>
        <p className="description">Kiểm tra kết nối của khung nền tảng.</p>

        <dl className="status-list" aria-live="polite">
          {serviceChecks.map(({ label, path }) => {
            const state = statuses[path] ?? 'loading';
            return (
              <div className="status-row" key={path}>
                <dt>{label}</dt>
                <dd className={`status status--${state}`}>{statusText(state)}</dd>
              </div>
            );
          })}
        </dl>
      </section>
    </main>
  );
}
