import { useCallback, useEffect, useMemo, useState } from 'react';
import { FlatList, Pressable, RefreshControl, StyleSheet, Text, View } from 'react-native';
import { router } from 'expo-router';
import * as Clipboard from 'expo-clipboard';
import { Check, ClipboardList, Clock, Copy, History, Monitor, Pencil, Plus, Trash2, Webhook } from 'lucide-react-native';
import { WEBHOOK_URL, deleteTask, getDevices, getMe, getStatus, getTasks } from '../../src/services/api';
import { usePolling } from '../../src/hooks/usePolling';
import { RowSkeleton } from '../../src/components/Skeleton';
import { TaskFormSheet } from '../../src/components/TaskFormSheet';
import {
  Button, Card, ConfirmSheet, EmptyState, ErrorBanner, FilterChip, IconButton, OptionSheet, Pagination, Sheet, StatusBadge,
} from '../../src/components/ui';
import { DEFAULT_CRITICAL_HOURS, DEFAULT_WARNING_HOURS, describeCron } from '../../src/lib/status';
import { timeAgo } from '../../src/lib/time';
import { colors, radius } from '../../src/theme';
import type { Device, StatusEntry, Task } from '../../src/types';

const LIMIT = 15;

export default function TasksScreen() {
  const [tasks, setTasks] = useState<Task[]>([]);
  const [devices, setDevices] = useState<Device[]>([]);
  const [status, setStatus] = useState<StatusEntry[]>([]);
  const [total, setTotal] = useState(0);
  const [page, setPage] = useState(1);
  const [pages, setPages] = useState(1);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [error, setError] = useState('');
  const [deviceFilter, setDeviceFilter] = useState('');

  const [sheet, setSheet] = useState<'device' | 'form' | null>(null);
  const [editing, setEditing] = useState<Task | null>(null);
  const [deleting, setDeleting] = useState<Task | null>(null);
  const [busy, setBusy] = useState(false);
  const [deleteError, setDeleteError] = useState('');

  const [payloadTask, setPayloadTask] = useState<Task | null>(null);
  const [apiKey, setApiKey] = useState('');
  const [copied, setCopied] = useState<'url' | 'payload' | null>(null);

  const load = useCallback(async (p: number, device: string) => {
    try {
      const [res, devs, st] = await Promise.all([
        getTasks({ device_id: device || undefined, page: p, limit: LIMIT }),
        getDevices(1, 100),
        getStatus(),
      ]);
      setTasks(res.data);
      setTotal(res.total);
      setPages(res.pages);
      setDevices(devs.data);
      setStatus(st);
      setError('');
    } catch (e: any) {
      setError(e?.message ?? 'Failed to load tasks');
    }
  }, []);

  useEffect(() => {
    load(page, deviceFilter).finally(() => setLoading(false));
  }, [load, page, deviceFilter]);
  usePolling(useCallback(() => load(page, deviceFilter), [load, page, deviceFilter]), 60_000);

  const onRefresh = useCallback(async () => {
    setRefreshing(true);
    await load(page, deviceFilter);
    setRefreshing(false);
  }, [load, page, deviceFilter]);

  const nameOf = useCallback((id: string) => devices.find((d) => d.id === id)?.name || id, [devices]);
  const statusOf = useMemo(() => new Map(status.map((s) => [`${s.device_id}:${s.task}`, s])), [status]);

  async function confirmDelete() {
    if (!deleting) return;
    setBusy(true);
    setDeleteError('');
    try {
      await deleteTask(deleting.id);
      setDeleting(null);
      await load(page, deviceFilter);
    } catch (e: any) {
      setDeleteError(e?.message ?? 'Failed to delete task');
    } finally {
      setBusy(false);
    }
  }

  async function showPayload(t: Task) {
    setPayloadTask(t);
    if (!apiKey) {
      try {
        setApiKey((await getMe()).api_key);
      } catch {
        /* keep the placeholder */
      }
    }
  }

  const payload = payloadTask
    ? JSON.stringify(
        {
          api_key: apiKey || '<your-api-key>',
          device_id: payloadTask.device_id,
          source: 'my-source',
          task: payloadTask.task,
          status: 'success',
        },
        null,
        2,
      )
    : '';

  async function copy(what: 'url' | 'payload') {
    await Clipboard.setStringAsync(what === 'url' ? WEBHOOK_URL : payload);
    setCopied(what);
    setTimeout(() => setCopied(null), 1800);
  }

  const renderItem = ({ item: t }: { item: Task }) => {
    const st = statusOf.get(`${t.device_id}:${t.task}`);
    return (
      <View style={styles.card}>
        <View style={styles.top}>
          <View style={{ flex: 1 }}>
            <Text style={styles.task} numberOfLines={1}>{t.task}</Text>
            <View style={styles.deviceRow}>
              <Monitor size={12} color={colors.textMuted} />
              <Text style={styles.device} numberOfLines={1}>{nameOf(t.device_id)}</Text>
            </View>
          </View>
          {st ? <StatusBadge status={st.status} /> : <Text style={styles.noData}>No events</Text>}
        </View>

        <View style={styles.meta}>
          <View style={styles.metaBox}>
            <Text style={styles.metaLabel}>Schedule</Text>
            <Text style={styles.metaValue} numberOfLines={1}>{describeCron(t.cron)}</Text>
            {t.cron ? <Text style={styles.cron} numberOfLines={1}>{t.cron}</Text> : null}
          </View>
          <View style={styles.metaBox}>
            <Text style={styles.metaLabel}>Thresholds</Text>
            <Text style={styles.metaValue}>
              <Text style={{ color: colors.yellow }}>{t.warning_hours ?? DEFAULT_WARNING_HOURS}h</Text>
              <Text style={{ color: colors.textMuted }}> / </Text>
              <Text style={{ color: colors.redLight }}>{t.critical_hours ?? DEFAULT_CRITICAL_HOURS}h</Text>
            </Text>
            {t.warning_hours === undefined && t.critical_hours === undefined ? <Text style={styles.cron}>defaults</Text> : null}
          </View>
        </View>

        <View style={styles.footer}>
          <Clock size={13} color={colors.textMuted} />
          <Text style={styles.footerText} numberOfLines={1}>
            {st ? `Last event ${timeAgo(st.last_event.timestamp)}` : 'Waiting for the first webhook'}
          </Text>
          <IconButton Icon={History} label="History" size={17}
            onPress={() => router.navigate({ pathname: '/events', params: { device_id: t.device_id, task: t.task } })} />
          <IconButton Icon={Webhook} label="Webhook payload" size={17} onPress={() => showPayload(t)} />
          <IconButton Icon={Pencil} label="Edit" size={17} onPress={() => { setEditing(t); setSheet('form'); }} />
          <IconButton Icon={Trash2} label="Delete" size={17} tone="danger" onPress={() => { setDeleteError(''); setDeleting(t); }} />
        </View>
      </View>
    );
  };

  return (
    <View style={styles.root}>
      <FlatList
        data={loading ? [] : tasks}
        keyExtractor={(t) => t.id}
        renderItem={renderItem}
        contentContainerStyle={styles.content}
        refreshControl={<RefreshControl refreshing={refreshing} onRefresh={onRefresh} tintColor={colors.blueLight} colors={[colors.primary]} progressBackgroundColor={colors.surface} />}
        ListHeaderComponent={
          <View>
            {error ? <ErrorBanner message={error} onRetry={onRefresh} /> : null}
            <View style={styles.header}>
              <FilterChip label="Devices" value={deviceFilter ? nameOf(deviceFilter) : 'All Devices'} Icon={Monitor} active={!!deviceFilter} onPress={() => setSheet('device')} />
              <View style={{ flex: 1 }} />
              <Button title="Add Task" Icon={Plus} size="sm" onPress={() => { setEditing(null); setSheet('form'); }} />
            </View>
            {loading && Array.from({ length: 5 }).map((_, i) => <RowSkeleton key={i} />)}
          </View>
        }
        ListEmptyComponent={
          loading ? null : (
            <Card>
              <EmptyState
                Icon={ClipboardList}
                title={deviceFilter ? 'No tasks for this device' : 'No tasks yet'}
                description="Register a task to set its schedule and alert thresholds. Tasks are also created by the first webhook."
                action={<Button title="Add task" Icon={Plus} size="sm" onPress={() => { setEditing(null); setSheet('form'); }} />}
              />
            </Card>
          )
        }
        ListFooterComponent={!loading ? <Pagination page={page} pages={pages} total={total} noun="tasks" onPage={setPage} /> : null}
      />

      <OptionSheet
        visible={sheet === 'device'}
        title="Device"
        allLabel="All Devices"
        options={devices.map((d) => ({ value: d.id, label: d.name || d.id }))}
        selected={deviceFilter ? [deviceFilter] : []}
        onChange={(v) => { setPage(1); setDeviceFilter(v[0] ?? ''); }}
        onClose={() => setSheet(null)}
      />

      <TaskFormSheet
        visible={sheet === 'form'}
        devices={devices}
        task={editing}
        defaultDeviceId={deviceFilter}
        onClose={() => { setSheet(null); setEditing(null); }}
        onSaved={() => load(page, deviceFilter)}
      />

      <ConfirmSheet
        visible={!!deleting}
        title="Delete task"
        message={`Delete ${deleting?.task} on ${deleting ? nameOf(deleting.device_id) : ''}? Its events are kept, but the schedule and thresholds are lost.`}
        busy={busy}
        error={deleteError}
        onConfirm={confirmDelete}
        onClose={() => setDeleting(null)}
      />

      <Sheet visible={!!payloadTask} title="Webhook payload" subtitle={payloadTask ? `${payloadTask.device_id} / ${payloadTask.task}` : undefined} onClose={() => setPayloadTask(null)}>
        <Text style={styles.label}>Endpoint</Text>
        <Pressable style={styles.endpoint} onPress={() => copy('url')}>
          <Text style={styles.method}>POST</Text>
          <Text style={styles.endpointText} numberOfLines={1}>{WEBHOOK_URL}</Text>
          {copied === 'url' ? <Check size={15} color={colors.greenLight} /> : <Copy size={15} color={colors.textSecondary} />}
        </Pressable>
        <View style={styles.payloadHead}>
          <Text style={styles.label}>Body (JSON)</Text>
          <Pressable onPress={() => copy('payload')} hitSlop={8} style={styles.copyBtn}>
            {copied === 'payload' ? <Check size={14} color={colors.greenLight} /> : <Copy size={14} color={colors.blueLight} />}
            <Text style={[styles.copyText, copied === 'payload' && { color: colors.greenLight }]}>{copied === 'payload' ? 'Copied' : 'Copy'}</Text>
          </Pressable>
        </View>
        <View style={styles.code}>
          <Text style={styles.codeText} selectable>{payload}</Text>
        </View>
        <Text style={styles.hint}>Send status "error" when the backup fails. The event time is the moment the webhook is received.</Text>
      </Sheet>
    </View>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1, backgroundColor: colors.app },
  content: { padding: 14, paddingBottom: 32 },
  header: { flexDirection: 'row', alignItems: 'center', gap: 10, marginBottom: 12 },
  card: {
    backgroundColor: colors.surface,
    borderWidth: 1,
    borderColor: colors.line,
    borderRadius: radius.md,
    padding: 14,
    paddingBottom: 6,
    marginBottom: 10,
    gap: 12,
  },
  top: { flexDirection: 'row', alignItems: 'flex-start', gap: 10 },
  task: { color: colors.text, fontSize: 15, fontWeight: '700' },
  deviceRow: { flexDirection: 'row', alignItems: 'center', gap: 5, marginTop: 3 },
  device: { color: colors.textSecondary, fontSize: 13 },
  noData: { color: colors.textFaint, fontSize: 12 },
  meta: { flexDirection: 'row', gap: 8 },
  metaBox: { flex: 1, backgroundColor: colors.field, borderRadius: 10, padding: 10, gap: 3 },
  metaLabel: { color: colors.textMuted, fontSize: 11, textTransform: 'uppercase', letterSpacing: 0.5 },
  metaValue: { color: colors.textSoft, fontSize: 13, fontWeight: '600' },
  cron: { color: colors.textMuted, fontSize: 11.5, fontFamily: 'monospace' },
  footer: { flexDirection: 'row', alignItems: 'center', gap: 4, borderTopWidth: 1, borderTopColor: colors.line, paddingTop: 4 },
  footerText: { color: colors.textMuted, fontSize: 12, flex: 1, marginLeft: 2 },
  label: { color: colors.textSoft, fontSize: 13, fontWeight: '600', marginBottom: 6 },
  endpoint: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    backgroundColor: colors.field,
    borderWidth: 1,
    borderColor: colors.line,
    borderRadius: 10,
    paddingHorizontal: 12,
    paddingVertical: 11,
    marginBottom: 16,
  },
  method: { color: colors.greenLight, fontSize: 11, fontWeight: '800' },
  endpointText: { color: colors.text, fontSize: 12.5, fontFamily: 'monospace', flex: 1 },
  payloadHead: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
  copyBtn: { flexDirection: 'row', alignItems: 'center', gap: 5, marginBottom: 6 },
  copyText: { color: colors.blueLight, fontSize: 13, fontWeight: '600' },
  code: { backgroundColor: colors.field, borderWidth: 1, borderColor: colors.line, borderRadius: 10, padding: 12 },
  codeText: { color: colors.blueText, fontFamily: 'monospace', fontSize: 12.5, lineHeight: 19 },
  hint: { color: colors.textMuted, fontSize: 12, marginTop: 10, lineHeight: 17, marginBottom: 8 },
});
