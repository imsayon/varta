'use client';

import { useCallback, useEffect, useState } from 'react';
import Link from 'next/link';
import { Modal } from '@/components/ui/Modal/Modal';
import styles from './NotificationLog.module.css';
import { Button } from '@/components/ui/Button/Button';
import { useAuth } from '@/shared/auth/auth-context';
import { apiClient } from '@/shared/api/api';
import type { INotification, NotificationStatus } from '@/shared/types/domain';

const statuses: Array<{ label: string; value: '' | NotificationStatus }> = [
  { label: 'All', value: '' },
  { label: 'Accepted', value: 'PENDING' },
  { label: 'Queued', value: 'ENQUEUED' },
  { label: 'Partial', value: 'PARTIAL' },
  { label: 'Delivered', value: 'DELIVERED' },
  { label: 'Failed', value: 'FAILED' },
];

export function NotificationLog({ initialStatus }: { initialStatus?: string }) {
  const { workspace } = useAuth();
  return <WorkspaceNotificationLog key={workspace?.id} initialStatus={initialStatus} />;
}

function WorkspaceNotificationLog({ initialStatus }: { initialStatus?: string }) {
  const { workspace } = useAuth();
  const [items, setItems] = useState<INotification[]>([]);
  const [selected, setSelected] = useState<INotification | null>(null);
  const [status, setStatus] = useState<'' | NotificationStatus>(() => statuses.find(({ value }) => value === initialStatus)?.value ?? '');
  const [search, setSearch] = useState('');
  const [cursor, setCursor] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const load = useCallback(async (append = false, nextCursor?: string | null, signal?: AbortSignal) => {
    if (!workspace) return;
    setLoading(true);
    setError(null);
    const res = await apiClient.get<INotification[]>(`/api/v1/workspaces/${workspace.id}/notifications`, {
      params: { limit: 25, status: status || undefined, search: search || undefined, cursor: nextCursor || undefined },
      signal,
    });
    if (signal?.aborted) return;
    if (res.success) {
      setItems((current) => append ? [...current, ...res.data.filter((item) => !current.some((existing) => existing.id === item.id))] : res.data);
      setCursor(typeof res.meta.cursor === 'string' ? res.meta.cursor : null);
    } else {
      setError(res.error.message);
      if (!append) setItems([]);
    }
    setLoading(false);
  }, [workspace, status, search]);

  useEffect(() => {
    const controller = new AbortController();
    const timer = window.setTimeout(() => void load(false, null, controller.signal), 0);
    return () => {
      window.clearTimeout(timer);
      controller.abort();
    };
  }, [load]);

  const openDetail = async (id: string) => {
    if (!workspace) return;
    const res = await apiClient.get<INotification>(`/api/v1/workspaces/${workspace.id}/notifications/${id}`);
    if (res.success) setSelected(res.data);
    else setError(res.error.message);
  };

  const resend = async (notification: INotification) => {
    if (!workspace || !window.confirm("Resend creates a new notification and consumes one run from your quota. Continue?")) return;
    const res = await apiClient.post(`/api/v1/workspaces/${workspace.id}/notifications/${notification.id}/retry`);
    if (res.success) await load();
    else setError(res.error.message);
  };

  return (
    <div className="dashboard-page">
      <div className="dashboard-header">
        <div><h1 className="dashboard-title">Notifications</h1><p className="dashboard-subtitle">Find a notification, check which channels succeeded, and see why an attempt failed.</p></div>
      </div>
      <div className="dashboard-toolbar">
        <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}>
          {statuses.map((item) => <button key={item.label} type="button" className="dashboard-btn-secondary" aria-pressed={status === item.value} onClick={() => setStatus(item.value)}>{item.label}</button>)}
        </div>
        <label><span className="sr-only">Search notifications</span><input className="dashboard-input" value={search} onChange={(event) => setSearch(event.target.value)} placeholder="Template, subscriber, or idempotency key" /></label>
      </div>
      {error && <div role="alert" className="dashboard-error">{error}</div>}
      {loading && items.length === 0 ? <p>Loading notifications…</p> : items.length === 0 ? (
        !error && (search || status ? <p>No notifications match these filters.</p> : <p>No notifications yet. <Link href="/studio">Send a notification from Studio.</Link></p>)
      ) : (
        <div className="dashboard-table-card">
          <table className="dashboard-table">
            <thead><tr><th>Template</th><th>Subscriber</th><th>Channels</th><th>Status</th><th>Accepted</th><th>Action</th></tr></thead>
            <tbody>{items.map((item) => <tr key={item.id}>
              <td>{item.template?.name || item.templateId}</td><td>{item.subscriber?.externalId || item.subscriberId}</td><td>{item.channels.join(', ')}</td><td>{statuses.find(({ value }) => value === item.status)?.label ?? item.status}</td><td>{new Date(item.createdAt).toLocaleString()}</td>
              <td><Button size="sm" variant="secondary" onClick={() => void openDetail(item.id)}>View attempts</Button>{item.status === 'FAILED' && <Button size="sm" onClick={() => void resend(item)}>Resend</Button>}</td>
            </tr>)}</tbody>
          </table>
          {cursor && <div style={{ padding: 16 }}><Button variant="secondary" loading={loading} onClick={() => void load(true, cursor)}>Load more</Button></div>}
        </div>
      )}
      {selected && selected.workspaceId === workspace?.id && <Modal
        isOpen
        title="Notification detail"
        onClose={() => setSelected(null)}
        maxWidth="860px"
      >
        <div className={styles.detail}>
          <div className={styles.summary}>
            <strong>{selected.template?.name || selected.templateId}</strong>
            <span>{selected.subscriber?.name || selected.subscriber?.externalId || selected.subscriberId}</span>
            <span>Accepted {new Date(selected.createdAt).toLocaleString()}</span>
            <code>{selected.id}</code>
          </div>
          <div className={styles.channels}>
            <h3>Channel outcomes</h3>
            {selected.deliveries?.length ? selected.deliveries.map((delivery) => (
              <div key={delivery.id}>
                <strong>{delivery.channel}</strong>
                <span>{delivery.status}{delivery.provider ? ` via ${delivery.provider}` : ''}</span>
                {delivery.lastError && <p>{delivery.lastError}</p>}
              </div>
            )) : <p>No channel outcomes have been recorded.</p>}
          </div>
          <div className={styles.attempts}>
            <h3>Delivery attempts</h3>
            {selected.deliveryAttempts?.length ? <ol>
              {selected.deliveryAttempts.map((attempt) => (
                <li key={attempt.id}>
                  <strong>Attempt {attempt.attemptNumber} · {attempt.channel}</strong>
                  <span>{attempt.status}{attempt.durationMs == null ? '' : ` · ${attempt.durationMs} ms`}</span>
                  {attempt.finishedAt && <time dateTime={attempt.finishedAt}>{new Date(attempt.finishedAt).toLocaleString()}</time>}
                  {attempt.errorMessage && <p>{attempt.errorMessage}</p>}
                </li>
              ))}
            </ol> : <p>No attempts have been recorded.</p>}
            <p>{selected.readAt ? `Marked read ${new Date(selected.readAt).toLocaleString()}` : 'No read event recorded.'}</p>
          </div>
        </div>
      </Modal>}
    </div>
  );
}
