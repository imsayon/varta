'use client';

import Link from 'next/link';
import { useEffect, useState, useRef } from 'react';
import { useAuth } from '@/shared/auth/auth-context';
import { apiClient } from '@/shared/api/api';
import { Modal } from '@/components/ui/Modal/Modal';
import { Card } from '@/components/ui/Card/Card';
import { Button } from '@/components/ui/Button/Button';
import { TextArea } from '@/components/ui/Input/Input';
import { 
  Rocket, 
  Terminal, 
  Trash2, 
  Play
} from 'lucide-react';
import { toast } from 'sonner';
import type {
  INotificationTriggerResponse,
  ISubscriber,
  ITemplate,
  TriggerNotificationInput,
} from '@/shared/types/domain';
import type { JsonObject } from '@/shared/types/json';
import styles from './TriggerStudio.module.css';

interface LogEntry {
  type: 'info' | 'success' | 'error' | 'warn';
  message: string;
  timestamp: string;
}

export function TriggerStudio() {
  const { workspace } = useAuth();
  return <StudioForm key={workspace?.id} />;
}

function StudioForm() {
  const { workspace } = useAuth();
  const [templates, setTemplates] = useState<ITemplate[]>([]);
  const [subscribers, setSubscribers] = useState<ISubscriber[]>([]);
  const [loading, setLoading] = useState(true);
  const [draftReady, setDraftReady] = useState(false);
  const [draftImported, setDraftImported] = useState(false);
  const importedDraftRef = useRef(false);

  // Form Fields
  const [selectedTemplate, setSelectedTemplate] = useState('');
  const [selectedSubscriber, setSelectedSubscriber] = useState('');
  const [payloadStr, setPayloadStr] = useState('{}');
  const [channel, setChannel] = useState<'' | 'EMAIL' | 'IN_APP' | 'WEBHOOK'>('');
  const [scheduledAt, setScheduledAt] = useState('');
  const [triggering, setTriggering] = useState(false);
  const [previewing, setPreviewing] = useState(false);
  const [preview, setPreview] = useState<Array<{ channel: string; text: string }> | null>(null);
  const idempotencyKeyRef = useRef(crypto.randomUUID());

  // Terminal Logs
  const [logs, setLogs] = useState<LogEntry[]>([]);
  const terminalEndRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const timer = window.setTimeout(() => {
      try {
        const stored = sessionStorage.getItem('varta-studio-draft');
        if (!stored) return;
        const draft: unknown = JSON.parse(stored);
        if (!draft || typeof draft !== 'object' || Array.isArray(draft)) return;
        const { payload, channel: importedChannel } = draft as { payload?: unknown; channel?: unknown };
        if (!payload || typeof payload !== 'object' || Array.isArray(payload)) return;
        if (importedChannel !== undefined && !['EMAIL', 'IN_APP', 'WEBHOOK'].includes(String(importedChannel))) return;
        setPayloadStr(JSON.stringify(payload, null, 2));
        if (importedChannel) setChannel(importedChannel as typeof channel);
        importedDraftRef.current = true;
        setDraftImported(true);
      } catch {
        // Keep a malformed local draft available for recovery instead of clearing it.
      } finally {
        setDraftReady(true);
      }
    }, 0);
    return () => window.clearTimeout(timer);
  }, []);

  const addLog = (type: LogEntry['type'], message: string) => {
    const entry: LogEntry = {
      type,
      message,
      timestamp: new Date().toLocaleTimeString()
    };
    setLogs(prev => [...prev, entry]);
  };

  useEffect(() => {
    if (!workspace || !draftReady) return;

    const loadData = async () => {
      setLoading(true);
      const [templatesRes, subscribersRes] = await Promise.all([
        apiClient.get<ITemplate[]>(`/api/v1/workspaces/${workspace.id}/templates`),
        apiClient.get<ISubscriber[]>(`/api/v1/workspaces/${workspace.id}/subscribers`)
      ]);

      if (templatesRes.success && templatesRes.data) {
        setTemplates(templatesRes.data);
        if (!importedDraftRef.current && templatesRes.data.length > 0) {
          setSelectedTemplate(templatesRes.data[0].id);
        }
      }
      if (subscribersRes.success && subscribersRes.data) {
        setSubscribers(subscribersRes.data);
        if (!importedDraftRef.current && subscribersRes.data.length > 0) {
          setSelectedSubscriber(subscribersRes.data[0].externalId);
        }
      }
      setLoading(false);
    };

    loadData();
  }, [workspace, draftReady]);

  // Auto scroll terminal to bottom
  useEffect(() => {
    if (logs.length) terminalEndRef.current?.scrollIntoView({
      behavior: window.matchMedia('(prefers-reduced-motion: reduce)').matches ? 'auto' : 'smooth',
      block: 'nearest',
    });
  }, [logs]);

  const parsePayload = (): JsonObject | null => {
    try {
      const parsed: unknown = JSON.parse(payloadStr.trim() || '{}');
      if (parsed && typeof parsed === 'object' && !Array.isArray(parsed)) return parsed as JsonObject;
    } catch {}
    toast.error('Payload must be a valid JSON object');
    return null;
  };

  const reviewMessage = async () => {
    if (!workspace || previewing) return;
    const template = templates.find(({ id }) => id === selectedTemplate);
    const subscriber = subscribers.find(({ externalId }) => externalId === selectedSubscriber);
    if (!template || !subscriber) return;
    const payload = parsePayload();
    if (!payload) return;
    const { email, inapp, webhook } = template.channels;
    const fields = [
      { channel: 'EMAIL', content: email && `${email.subject}\n\n${email.htmlBody}` },
      { channel: 'IN_APP', content: inapp && `${inapp.title}\n\n${inapp.body}` },
      { channel: 'WEBHOOK', content: webhook?.payload },
    ].filter(({ channel: destination, content }) => typeof content === 'string' && (!channel || destination === channel));
    if (!fields.length) {
      toast.error('Choose a channel with content in this template.');
      return;
    }
    setPreviewing(true);
    try {
      const rendered = await Promise.all(fields.map(async ({ channel, content }) => {
        const response = await apiClient.post<{ html: string }>(
          `/api/v1/workspaces/${workspace.id}/templates/preview`,
          { content, payload: { ...payload, subscriber, items: [], digest: false } },
        );
        if (!response.success) throw new Error(response.error.message);
        const fragment = document.createElement('template');
        fragment.innerHTML = response.data.html;
        return { channel, text: fragment.content.textContent ?? '' };
      }));
      setPreview(rendered);
    } catch (error) {
      toast.error(error instanceof Error ? error.message : 'Could not render this template.');
    } finally {
      setPreviewing(false);
    }
  };

  const handleTrigger = async (e: React.FormEvent) => {
    e.preventDefault();
    if (triggering || loading) return;
    if (!workspace || !templates.some(({ id }) => id === selectedTemplate) ||
        !subscribers.some(({ externalId }) => externalId === selectedSubscriber)) {
      toast.error('Please configure template and subscriber.');
      return;
    }

    const payload = parsePayload();
    if (!payload) return;

    setTriggering(true);
    const templateName =
      templates.find((template) => template.id === selectedTemplate)?.name ??
      selectedTemplate;
    addLog('info', `Firing trigger: template="${templateName}" recipient="${selectedSubscriber}"...`);

    const requestBody: TriggerNotificationInput = {
      templateId: selectedTemplate,
      subscriberExternalId: selectedSubscriber,
      payload,
      options: {
        ...(channel ? { channels: [channel] } : {}),
        ...(scheduledAt ? { scheduledAt: new Date(scheduledAt).toISOString() } : {}),
      },
    };

    const res = await apiClient.post<INotificationTriggerResponse>(
      `/api/v1/workspaces/${workspace.id}/notifications/trigger`,
      requestBody,
      { idempotencyKey: idempotencyKeyRef.current, retries: 2 },
    );

    setTriggering(false);

    if (res.success) {
      toast.success('Notification accepted');
      if (draftImported) {
        try { sessionStorage.removeItem('varta-studio-draft'); } catch {}
        importedDraftRef.current = false;
        setDraftImported(false);
      }
      addLog('success', 'Varta accepted your notification.');
      addLog('info', `Notification ID: ${res.data.notificationId}`);
      idempotencyKeyRef.current = crypto.randomUUID();
      if (res.data.channels && res.data.channels.length > 0) {
        addLog('success', `Resolved delivery channels: ${res.data.channels.join(', ')}`);
        addLog('info', scheduledAt ? 'Scheduled request accepted.' : 'Open Notifications to see delivery progress.');
      } else {
        addLog('warn', 'Routing result: 0 active channels. Filtered by subscriber preferences or active routing rules.');
      }
    } else {
      toast.error(res.error.message || 'Could not submit the notification.');
      addLog('error', res.error.message || 'Could not reach Varta. Check your connection and try again.');
    }
  };

  const clearLogs = () => {
    setLogs([]);
  };

  return (
    <div className={styles.container}>
      <div className={styles.header}>
        <div>
          <h1 className={styles.title}>Send a notification</h1>
          <p className={styles.subtitle}>Choose a template and recipient, then review the message and send it now or schedule it.</p>
        </div>
      </div>

      <div className={styles.layoutGrid}>
        {/* Left Side: Payload builder */}
        <Card className={styles.studioCard}>
          <h3 className={styles.cardTitle}>Message setup</h3>
          {draftImported && (
            <p className={styles.importedDraft} role="status">
              Your landing page draft is ready. Choose a template that uses your message values, then review the rendered text.
            </p>
          )}

          <form onSubmit={handleTrigger} className={styles.form}>
            <div className={styles.selectGroup}>
              <label className={styles.selectLabel} htmlFor="studio-template">Select Template</label>
              <select 
                id="studio-template"
                value={selectedTemplate}
                onChange={e => setSelectedTemplate(e.target.value)}
                disabled={loading || triggering}
                className={styles.select}
              >
                <option value="">Select a template</option>
                {templates.map(t => (
                  <option key={t.id} value={t.id}>{t.name}</option>
                ))}
              </select>
              {!loading && !templates.length && <Link className={styles.setupLink} href="/templates">Create a template</Link>}
            </div>

            <div className={styles.selectGroup}>
              <label className={styles.selectLabel} htmlFor="studio-subscriber">Recipient Subscriber</label>
              <select 
                id="studio-subscriber"
                value={selectedSubscriber}
                onChange={e => setSelectedSubscriber(e.target.value)}
                disabled={loading || triggering}
                className={styles.select}
              >
                <option value="">Select a recipient</option>
                {subscribers.map(s => (
                  <option key={s.id} value={s.externalId}>{s.externalId} ({s.email || 'No Email'})</option>
                ))}
              </select>
              {!loading && !subscribers.length && <Link className={styles.setupLink} href="/subscribers">Add a subscriber</Link>}
            </div>

            <TextArea
              label="Template Variables (JSON)"
              placeholder='{\n  "variable": "value"\n}'
              value={payloadStr}
              onChange={e => setPayloadStr(e.target.value)}
              rows={6}
              mono
              disabled={triggering}
            />

            <div className={styles.selectGroup}>
              <label className={styles.selectLabel} htmlFor="studio-channel">Channel override (optional)</label>
              <select id="studio-channel" value={channel} onChange={(event) => setChannel(event.target.value as typeof channel)} className={styles.select} disabled={triggering}>
                <option value="">Use routing and template channels</option>
                <option value="EMAIL">Email</option>
                <option value="IN_APP">In-app</option>
                <option value="WEBHOOK">Webhook</option>
              </select>
            </div>

            <div className={styles.selectGroup}>
              <label className={styles.selectLabel} htmlFor="studio-schedule">Schedule (optional)</label>
              <input id="studio-schedule" type="datetime-local" value={scheduledAt} onChange={(event) => setScheduledAt(event.target.value)} className={styles.select} disabled={triggering} />
            </div>

            <Button type="button" variant="secondary" onClick={() => void reviewMessage()}
              loading={previewing} disabled={loading || triggering || !selectedTemplate || !selectedSubscriber}>
              Review message
            </Button>
            <Button 
              type="submit" 
              variant="primary" 
              size="lg"
              loading={triggering}
              disabled={loading || !selectedTemplate || !selectedSubscriber}
              className={styles.submitBtn}
            >
              <Rocket size={18} />
              <span>{scheduledAt ? 'Schedule notification' : 'Send notification'}</span>
            </Button>
          </form>
        </Card>

        {/* Right Side: Log output */}
        <div className={styles.terminalContainer}>
          <div className={styles.terminalHeader}>
            <div className={styles.terminalTitle}>
              <Terminal size={16} />
              <span>Send activity</span>
            </div>
            {logs.length > 0 && (
              <button onClick={clearLogs} className={styles.clearBtn} title="Clear terminal">
                <Trash2 size={14} />
                <span>Clear</span>
              </button>
            )}
          </div>

          <div className={styles.terminalBody}>
            {logs.length === 0 ? (
              <div className={styles.emptyTerminal}>
                <Play size={24} className={styles.playIcon} />
                <p>After you send, this panel shows whether Varta accepted the request. Check Notifications for delivery results.</p>
              </div>
            ) : (
              <div className={styles.logList}>
                {logs.map((log, index) => (
                  <div key={index} className={`${styles.logEntry} ${styles[log.type]}`}>
                    <span className={styles.logTimestamp}>[{log.timestamp}]</span>
                    <span className={styles.logTag}>
                      {log.type === 'info' && '[INFO]'}
                      {log.type === 'success' && '[SUCCESS]'}
                      {log.type === 'warn' && '[WARN]'}
                      {log.type === 'error' && '[ERROR]'}
                    </span>
                    <span className={styles.logMsg}>{log.message}</span>
                  </div>
                ))}
                <div ref={terminalEndRef} />
              </div>
            )}
          </div>
        </div>
      </div>
      <Modal isOpen={!!preview} title="Review message" onClose={() => setPreview(null)}>
        <p className={styles.subtitle}>Rendered text from the selected template. Workspace rules and recipient preferences determine which channels are used.</p>
        {preview?.map(({ channel, text }) => (
          <section key={channel} className={styles.messagePreview}>
            <h3>{channel === 'IN_APP' ? 'In-app' : channel === 'EMAIL' ? 'Email' : 'Webhook'}</h3>
            <pre>{text || 'The template rendered no text.'}</pre>
          </section>
        ))}
      </Modal>
    </div>
  );
}
