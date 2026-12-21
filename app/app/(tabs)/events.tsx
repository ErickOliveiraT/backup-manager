import { useCallback, useEffect, useMemo, useState } from 'react';
import { Platform, Pressable, RefreshControl, ScrollView, SectionList, StyleSheet, Text, View } from 'react-native';
import { router, useLocalSearchParams } from 'expo-router';
import DateTimePicker, { type DateTimePickerEvent } from '@react-native-community/datetimepicker';
import { CalendarDays, CircleCheck, CircleX, ClipboardList, Funnel, Inbox, Monitor, Trash2, X } from 'lucide-react-native';
import { deleteEvent, getDevices, getEvents, getTasks } from '../../src/services/api';
import { usePolling } from '../../src/hooks/usePolling';
import { RowSkeleton } from '../../src/components/Skeleton';
import { Button, Card, ConfirmSheet, EmptyState, ErrorBanner, FilterChip, IconButton, OptionSheet, Pagination, Sheet } from '../../src/components/ui';
import { colors, radius } from '../../src/theme';
import type { BackupEvent, Device, Task } from '../../src/types';

type StatusFilter = '' | 'success' | 'error';
type Picker = 'status' | 'device' | 'task' | null;

const LIMIT = 25;

function dayKey(iso: string) {
  const d = new Date(iso);
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
}

function dayLabel(key: string) {
  const today = dayKey(new Date().toISOString());
  const y = new Date();
  y.setDate(y.getDate() - 1);
  if (key === today) return 'Today';
  if (key === dayKey(y.toISOString())) return 'Yesterday';
  const [yy, mm, dd] = key.split('-').map(Number);
  return new Date(yy, mm - 1, dd).toLocaleDateString('pt-BR', { weekday: 'short', day: '2-digit', month: 'short' });
}

function shortDate(iso: string) {
  const [y, m, d] = iso.split('-');
  return `${d}/${m}/${y.slice(2)}`;
}

export default function EventsScreen() {
  const params = useLocalSearchParams<{ device_id?: string; task?: string }>();

  const [events, setEvents] = useState<BackupEvent[]>([]);
  const [devices, setDevices] = useState<Device[]>([]);
  const [tasks, setTasks] = useState<Task[]>([]);
  const [total, setTotal] = useState(0);
  const [page, setPage] = useState(1);
  const [pages, setPages] = useState(1);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [error, setError] = useState('');

  const [statusFilter, setStatusFilter] = useState<StatusFilter>('');
  const [deviceFilter, setDeviceFilter] = useState('');
  const [taskFilter, setTaskFilter] = useState('');
  const [dateFrom, setDateFrom] = useState('');
  const [dateTo, setDateTo] = useState('');

  const [picker, setPicker] = useState<Picker>(null);
  const [dateTarget, setDateTarget] = useState<'from' | 'to' | null>(null);
  const [tempDate, setTempDate] = useState(new Date());

  const [deleting, setDeleting] = useState<BackupEvent | null>(null);
  const [busy, setBusy] = useState(false);
  const [deleteError, setDeleteError] = useState('');

  // Filters coming from other screens (task card, alert, recent event).
  useEffect(() => {
    if (params.device_id === undefined && params.task === undefined) return;
    setDeviceFilter(params.device_id ?? '');
    setTaskFilter(params.task ?? '');
    setStatusFilter('');
    setDateFrom('');
    setDateTo('');
    setPage(1);
  }, [params.device_id, params.task]);

  useEffect(() => {
    Promise.all([getDevices(1, 100), getTasks({ limit: 100 })])
      .then(([d, t]) => {
        setDevices(d.data);
        setTasks(t.data);
      })
      .catch(() => {});
  }, []);

  const load = useCallback(async () => {
    try {
      const res = await getEvents({
        status: statusFilter || undefined,
        device_id: deviceFilter || undefined,
        task: taskFilter || undefined,
        date_from: dateFrom || undefined,
        date_to: dateTo || undefined,
        page,
        limit: LIMIT,
      });
      setEvents(res.data);
      setTotal(res.total);
      setPages(res.pages);
      setError('');
    } catch (e: any) {
      setError(e?.message ?? 'Failed to load events');
    }
  }, [statusFilter, deviceFilter, taskFilter, dateFrom, dateTo, page]);

  useEffect(() => {
    load().finally(() => setLoading(false));
  }, [load]);
  usePolling(load, 60_000);

  const onRefresh = useCallback(async () => {
    setRefreshing(true);
    await load();
    setRefreshing(false);
  }, [load]);

  const nameOf = useCallback((id: string) => devices.find((d) => d.id === id)?.name || id, [devices]);

  const sections = useMemo(() => {
    const map = new Map<string, BackupEvent[]>();
    for (const ev of events) {
      const k = dayKey(ev.timestamp);
      map.set(k, [...(map.get(k) ?? []), ev]);
    }
    return [...map.entries()].map(([key, data]) => ({ key, title: dayLabel(key), data }));
  }, [events]);

  const taskOptions = useMemo(() => {
    const names = new Set(tasks.filter((t) => !deviceFilter || t.device_id === deviceFilter).map((t) => t.task));
    if (taskFilter) names.add(taskFilter);
    return [...names].sort().map((n) => ({ value: n, label: n }));
  }, [tasks, deviceFilter, taskFilter]);

  const setFilter = <T,>(setter: (v: T) => void) => (v: T) => {
    setPage(1);
    setter(v);
  };

  const hasFilters = !!(statusFilter || deviceFilter || taskFilter || dateFrom || dateTo);
  function clearAll() {
    setStatusFilter('');
    setDeviceFilter('');
    setTaskFilter('');
    setDateFrom('');
    setDateTo('');
    setPage(1);
    if (params.device_id || params.task) router.setParams({ device_id: undefined, task: undefined });
  }

  function openDate(target: 'from' | 'to') {
    const existing = target === 'from' ? dateFrom : dateTo;
    setTempDate(existing ? new Date(`${existing}T12:00:00`) : new Date());
    setDateTarget(target);
  }

  function applyDate(target: 'from' | 'to', d: Date) {
    const iso = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
    setPage(1);
    if (target === 'from') setDateFrom(iso);
    else setDateTo(iso);
  }

  function onAndroidDate(e: DateTimePickerEvent, selected?: Date) {
    const target = dateTarget;
    setDateTarget(null);
    if (e.type === 'set' && selected && target) applyDate(target, selected);
  }

  async function confirmDelete() {
    if (!deleting) return;
    setBusy(true);
    setDeleteError('');
    try {
      await deleteEvent(deleting.id);
      setDeleting(null);
      await load();
    } catch (e: any) {
      setDeleteError(e?.message ?? 'Failed to delete event');
    } finally {
      setBusy(false);
    }
  }

  const statusLabel = statusFilter === 'success' ? 'Success' : statusFilter === 'error' ? 'Failed' : 'All Statuses';

  return (
    <View style={styles.root}>
      <View style={styles.filterBar}>
        <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.filters}>
          <FilterChip label="Device" value={deviceFilter ? nameOf(deviceFilter) : 'All Devices'} Icon={Monitor} active={!!deviceFilter} onPress={() => setPicker('device')} />
          <FilterChip label="Task" value={taskFilter || 'All Tasks'} Icon={ClipboardList} active={!!taskFilter} onPress={() => setPicker('task')} />
          <FilterChip label="Status" value={statusLabel} Icon={Funnel} active={!!statusFilter} onPress={() => setPicker('status')} />
          <FilterChip label="From" value={dateFrom ? `From ${shortDate(dateFrom)}` : 'From'} Icon={CalendarDays} active={!!dateFrom} onPress={() => openDate('from')} />
          <FilterChip label="To" value={dateTo ? `To ${shortDate(dateTo)}` : 'To'} Icon={CalendarDays} active={!!dateTo} onPress={() => openDate('to')} />
        </ScrollView>
        <View style={styles.summary}>
          <Text style={styles.summaryText}>{loading ? 'Loading…' : `${total} event${total === 1 ? '' : 's'}`}</Text>
          {hasFilters && (
            <Pressable onPress={clearAll} hitSlop={8} style={styles.clear}>
              <X size={13} color={colors.blueLight} />
              <Text style={styles.clearText}>Clear filters</Text>
            </Pressable>
          )}
        </View>
      </View>

      <SectionList
        sections={loading ? [] : sections}
        keyExtractor={(e) => e.id}
        stickySectionHeadersEnabled
        contentContainerStyle={styles.content}
        refreshControl={<RefreshControl refreshing={refreshing} onRefresh={onRefresh} tintColor={colors.blueLight} colors={[colors.primary]} progressBackgroundColor={colors.surface} />}
        renderSectionHeader={({ section }) => (
          <View style={styles.sectionHeader}>
            <Text style={styles.sectionTitle}>{section.title}</Text>
            <Text style={styles.sectionCount}>{section.data.length}</Text>
          </View>
        )}
        renderItem={({ item: ev, index, section }) => {
          const ok = ev.status === 'success';
          const first = index === 0;
          const last = index === section.data.length - 1;
          return (
            <View style={[styles.row, first && styles.rowFirst, last && styles.rowLast, !last && styles.rowDivider]}>
              <View style={[styles.statusIcon, { backgroundColor: ok ? 'rgba(34,197,94,0.12)' : 'rgba(239,68,68,0.12)' }]}>
                {ok ? <CircleCheck size={17} color={colors.greenLight} /> : <CircleX size={17} color={colors.redLight} />}
              </View>
              <View style={{ flex: 1 }}>
                <Text style={styles.task} numberOfLines={1}>{ev.task}</Text>
                <Text style={styles.meta} numberOfLines={1}>
                  {nameOf(ev.device_id)} · {ev.source}
                </Text>
              </View>
              <View style={{ alignItems: 'flex-end' }}>
                <Text style={styles.time}>
                  {new Date(ev.timestamp).toLocaleTimeString('pt-BR', { hour: '2-digit', minute: '2-digit' })}
                </Text>
                <Text style={[styles.statusText, { color: ok ? colors.greenLight : colors.redLight }]}>{ok ? 'Success' : 'Failed'}</Text>
              </View>
              <IconButton Icon={Trash2} label="Delete event" size={16} tone="danger" onPress={() => { setDeleteError(''); setDeleting(ev); }} />
            </View>
          );
        }}
        ListHeaderComponent={
          <View>
            {error ? <ErrorBanner message={error} onRetry={onRefresh} /> : null}
            {loading && Array.from({ length: 7 }).map((_, i) => <RowSkeleton key={i} />)}
          </View>
        }
        ListEmptyComponent={
          loading ? null : (
            <Card>
              <EmptyState
                Icon={Inbox}
                title={hasFilters ? 'No events match these filters' : 'No events yet'}
                description={hasFilters ? 'Try widening the date range or clearing a filter.' : 'Events appear here as soon as a backup reports through the webhook.'}
                action={hasFilters ? <Button title="Clear filters" variant="secondary" size="sm" onPress={clearAll} /> : undefined}
              />
            </Card>
          )
        }
        ListFooterComponent={!loading ? <Pagination page={page} pages={pages} total={total} noun="events" onPage={setPage} /> : null}
      />

      <OptionSheet
        visible={picker === 'device'}
        title="Device"
        allLabel="All Devices"
        options={devices.map((d) => ({ value: d.id, label: d.name || d.id }))}
        selected={deviceFilter ? [deviceFilter] : []}
        onChange={(v) => {
          setFilter(setDeviceFilter)(v[0] ?? '');
          if (v[0] && taskFilter && !tasks.some((t) => t.device_id === v[0] && t.task === taskFilter)) setTaskFilter('');
        }}
        onClose={() => setPicker(null)}
      />
      <OptionSheet
        visible={picker === 'task'}
        title="Task"
        allLabel="All Tasks"
        options={taskOptions}
        selected={taskFilter ? [taskFilter] : []}
        onChange={(v) => setFilter(setTaskFilter)(v[0] ?? '')}
        onClose={() => setPicker(null)}
      />
      <OptionSheet
        visible={picker === 'status'}
        title="Status"
        allLabel="All Statuses"
        options={[
          { value: 'success', label: 'Success', color: colors.green },
          { value: 'error', label: 'Failed', color: colors.red },
        ]}
        selected={statusFilter ? [statusFilter] : []}
        onChange={(v) => setFilter(setStatusFilter)((v[0] ?? '') as StatusFilter)}
        onClose={() => setPicker(null)}
      />

      {/* Date pickers: native dialog on Android, sheet on iOS */}
      {dateTarget && Platform.OS === 'android' && (
        <DateTimePicker value={tempDate} mode="date" maximumDate={new Date()} onChange={onAndroidDate} />
      )}
      {Platform.OS === 'ios' && (
        <Sheet
          visible={!!dateTarget}
          title={dateTarget === 'from' ? 'From date' : 'To date'}
          onClose={() => setDateTarget(null)}
          footer={
            <>
              {(dateTarget === 'from' ? dateFrom : dateTo) ? (
                <Button title="Remove" variant="secondary" style={{ flex: 1 }}
                  onPress={() => { setPage(1); if (dateTarget === 'from') setDateFrom(''); else setDateTo(''); setDateTarget(null); }} />
              ) : null}
              <Button title="Apply" style={{ flex: 1 }} onPress={() => { if (dateTarget) applyDate(dateTarget, tempDate); setDateTarget(null); }} />
            </>
          }
        >
          <DateTimePicker value={tempDate} mode="date" display="inline" themeVariant="dark" maximumDate={new Date()}
            onChange={(_, d) => d && setTempDate(d)} />
        </Sheet>
      )}

      <ConfirmSheet
        visible={!!deleting}
        title="Delete event"
        message={deleting ? `Delete the ${deleting.status === 'success' ? 'successful' : 'failed'} ${deleting.task} event from ${nameOf(deleting.device_id)}? This can change the task status.` : ''}
        busy={busy}
        error={deleteError}
        onConfirm={confirmDelete}
        onClose={() => setDeleting(null)}
      />
    </View>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1, backgroundColor: colors.app },
  filterBar: { backgroundColor: colors.app, paddingTop: 12, borderBottomWidth: 1, borderBottomColor: colors.line },
  filters: { gap: 8, paddingHorizontal: 14 },
  summary: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', paddingHorizontal: 14, paddingVertical: 10 },
  summaryText: { color: colors.textMuted, fontSize: 12.5 },
  clear: { flexDirection: 'row', alignItems: 'center', gap: 4 },
  clearText: { color: colors.blueLight, fontSize: 12.5, fontWeight: '600' },
  content: { padding: 14, paddingTop: 4, paddingBottom: 32 },
  sectionHeader: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', backgroundColor: colors.app, paddingTop: 12, paddingBottom: 8 },
  sectionTitle: { color: colors.textSoft, fontSize: 13, fontWeight: '700', textTransform: 'capitalize' },
  sectionCount: { color: colors.textMuted, fontSize: 12 },
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    backgroundColor: colors.surface,
    borderLeftWidth: 1,
    borderRightWidth: 1,
    borderColor: colors.line,
    paddingLeft: 12,
    paddingRight: 4,
    paddingVertical: 10,
  },
  rowFirst: { borderTopWidth: 1, borderTopLeftRadius: radius.md, borderTopRightRadius: radius.md },
  rowLast: { borderBottomWidth: 1, borderBottomLeftRadius: radius.md, borderBottomRightRadius: radius.md },
  rowDivider: { borderBottomWidth: 1, borderBottomColor: colors.line },
  statusIcon: { width: 34, height: 34, borderRadius: 10, alignItems: 'center', justifyContent: 'center' },
  task: { color: colors.text, fontSize: 14, fontWeight: '600' },
  meta: { color: colors.textMuted, fontSize: 12, marginTop: 2 },
  time: { color: colors.textSoft, fontSize: 13, fontWeight: '600', fontVariant: ['tabular-nums'] },
  statusText: { fontSize: 11, marginTop: 2, fontWeight: '600' },
});
