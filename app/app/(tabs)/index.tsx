import { useCallback, useEffect, useMemo, useState } from 'react';
import { FlatList, Pressable, RefreshControl, StyleSheet, Text, TextInput, View } from 'react-native';
import { router, useLocalSearchParams, useNavigation } from 'expo-router';
import {
  AlertTriangle, Bell, CheckCircle2, CircleX, Clock, Funnel, ListChecks, Monitor, Plus, Search, SearchX, X,
} from 'lucide-react-native';
import { getDevices, getEvents, getStatus } from '../../src/services/api';
import { usePolling } from '../../src/hooks/usePolling';
import { CardSkeleton, StatSkeleton } from '../../src/components/Skeleton';
import { StatCard } from '../../src/components/StatCard';
import { StatusCard } from '../../src/components/StatusCard';
import { DonutChart } from '../../src/components/DonutChart';
import { DeviceBars } from '../../src/components/DeviceBars';
import { RecentEvents } from '../../src/components/RecentEvents';
import { TaskFormSheet } from '../../src/components/TaskFormSheet';
import { Button, Card, EmptyState, ErrorBanner, FilterChip, OptionSheet, Sheet, StatusDot } from '../../src/components/ui';
import { HEALTH_VALUES, SEVERITY, STATUS_STYLE, sumHistory, type Health } from '../../src/lib/status';
import { timeAgo } from '../../src/lib/time';
import { colors } from '../../src/theme';
import type { BackupEvent, Device, StatusEntry } from '../../src/types';

const OFFLINE_AFTER_MS = 72 * 60 * 60 * 1000;

function openEvents(device_id: string, task?: string) {
  router.navigate({ pathname: '/events', params: task ? { device_id, task } : { device_id } });
}

export default function DashboardScreen() {
  const navigation = useNavigation();
  const params = useLocalSearchParams<{ device?: string }>();

  const [statuses, setStatuses] = useState<StatusEntry[]>([]);
  const [devices, setDevices] = useState<Device[]>([]);
  const [recentEvents, setRecentEvents] = useState<BackupEvent[]>([]);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [error, setError] = useState('');
  const [now, setNow] = useState(0);

  const [filterDevices, setFilterDevices] = useState<string[]>([]);
  const [filterStatuses, setFilterStatuses] = useState<Health[]>([]);
  const [query, setQuery] = useState('');
  const [sheet, setSheet] = useState<'devices' | 'statuses' | 'alerts' | 'add' | null>(null);

  // Deep link from the Devices tab: /?device=<id>
  useEffect(() => {
    if (params.device) setFilterDevices([params.device]);
  }, [params.device]);

  const load = useCallback(async () => {
    try {
      const [s, d, e] = await Promise.all([getStatus(), getDevices(1, 100), getEvents({ limit: 8 })]);
      setStatuses(s);
      setDevices(d.data);
      setRecentEvents(e.data);
      setNow(Date.now());
      setError('');
    } catch (err: any) {
      setError(err?.message ?? 'Failed to load data');
    }
  }, []);

  useEffect(() => {
    load().finally(() => setLoading(false));
  }, [load]);
  usePolling(load, 60_000);

  const onRefresh = useCallback(async () => {
    setRefreshing(true);
    await load();
    setRefreshing(false);
  }, [load]);

  const nameMap = useMemo(() => new Map(devices.map((d) => [d.id, d.name || d.id])), [devices]);
  const nameOf = useCallback((id: string) => nameMap.get(id) ?? id, [nameMap]);

  const alerts = useMemo(
    () => statuses.filter((s) => s.status !== 'healthy').sort((a, b) => SEVERITY[a.status] - SEVERITY[b.status]),
    [statuses],
  );
  const hasCritical = alerts.some((a) => a.status === 'critical');

  // Bell with alerts in the header.
  useEffect(() => {
    navigation.setOptions({
      headerRight: () => (
        <Pressable onPress={() => setSheet('alerts')} hitSlop={8} style={styles.bell} accessibilityLabel={`Alerts (${alerts.length})`}>
          <Bell size={19} color={colors.textSoft} />
          {alerts.length > 0 && (
            <View style={[styles.bellBadge, { backgroundColor: hasCritical ? colors.red : colors.yellow }]}>
              <Text style={styles.bellBadgeText}>{alerts.length > 9 ? '9+' : alerts.length}</Text>
            </View>
          )}
        </Pressable>
      ),
    });
  }, [navigation, alerts.length, hasCritical]);

  // Stats follow the device filter (not the status filter).
  const scoped = filterDevices.length ? statuses.filter((s) => filterDevices.includes(s.device_id)) : statuses;
  const scopedDevices = filterDevices.length ? devices.filter((d) => filterDevices.includes(d.id)) : devices;
  const byStatus = (st: Health) => scoped.filter((e) => e.status === st);
  const healthy = byStatus('healthy');
  const warnings = byStatus('warning');
  const criticals = byStatus('critical');
  const total = scoped.length;
  const pct = (n: number) => (total ? `${Math.round((n / total) * 100)}%` : '—');

  const lastEventOf = (id: string) =>
    statuses.filter((e) => e.device_id === id).reduce<string | null>((a, e) => (!a || e.last_event.timestamp > a ? e.last_event.timestamp : a), null);
  const online = scopedDevices.filter((d) => {
    const last = lastEventOf(d.id);
    return !!last && now - new Date(last).getTime() < OFFLINE_AFTER_MS;
  });
  const healthyDevices = online.filter((d) => statuses.filter((e) => e.device_id === d.id).every((e) => e.status === 'healthy'));
  const offline = scopedDevices.length - online.length;
  const scheduled = scoped.filter((e) => e.task_config?.cron).length;
  const latest = scoped.reduce<StatusEntry | null>((a, e) => (!a || e.last_event.timestamp > a.last_event.timestamp ? e : a), null);

  const q = query.trim().toLowerCase();
  const filtered = scoped
    .filter((e) => !filterStatuses.length || filterStatuses.includes(e.status))
    .filter((e) => !q || e.task.toLowerCase().includes(q) || nameOf(e.device_id).toLowerCase().includes(q))
    .sort((a, b) => SEVERITY[a.status] - SEVERITY[b.status] || nameOf(a.device_id).localeCompare(nameOf(b.device_id)) || a.task.localeCompare(b.task));

  const perDevice = devices.map((d) => {
    const entries = statuses.filter((e) => e.device_id === d.id);
    return {
      id: d.id,
      name: d.name || d.id,
      healthy: entries.filter((e) => e.status === 'healthy').length,
      warning: entries.filter((e) => e.status === 'warning').length,
      critical: entries.filter((e) => e.status === 'critical').length,
    };
  });

  const toggleStatus = (st: Health) => setFilterStatuses((cur) => (cur.length === 1 && cur[0] === st ? [] : [st]));
  const toggleDevice = (id: string) => setFilterDevices((cur) => (cur.length === 1 && cur[0] === id ? [] : [id]));
  const hasFilters = filterDevices.length > 0 || filterStatuses.length > 0 || !!q;
  const clearFilters = () => {
    setFilterDevices([]);
    setFilterStatuses([]);
    setQuery('');
    if (params.device) router.setParams({ device: undefined });
  };

  const deviceChip =
    filterDevices.length === 0 ? 'All Devices' : filterDevices.length === 1 ? nameOf(filterDevices[0]) : `${filterDevices.length} devices`;
  const statusChip =
    filterStatuses.length === 0 ? 'All Statuses' : filterStatuses.length === 1 ? STATUS_STYLE[filterStatuses[0]].label : `${filterStatuses.length} statuses`;

  const header = (
    <View>
      {error ? <ErrorBanner message={`Could not refresh data: ${error}`} onRetry={onRefresh} /> : null}

      {/* Search + add */}
      <View style={styles.searchRow}>
        <View style={styles.search}>
          <Search size={16} color={colors.textMuted} />
          <TextInput
            value={query}
            onChangeText={setQuery}
            placeholder="Search tasks or devices..."
            placeholderTextColor={colors.textMuted}
            selectionColor={colors.blueLight}
            style={styles.searchInput}
          />
          {query ? (
            <Pressable onPress={() => setQuery('')} hitSlop={8}>
              <X size={16} color={colors.textMuted} />
            </Pressable>
          ) : null}
        </View>
        <Pressable style={styles.addBtn} onPress={() => setSheet('add')} accessibilityLabel="Add new task" android_ripple={{ color: 'rgba(255,255,255,0.15)' }}>
          <Plus size={20} color="#fff" />
        </Pressable>
      </View>

      {/* Filters */}
      <View style={styles.filters}>
        <FilterChip label="Devices" value={deviceChip} Icon={Monitor} active={filterDevices.length > 0} onPress={() => setSheet('devices')} />
        <FilterChip label="Statuses" value={statusChip} Icon={Funnel} active={filterStatuses.length > 0} onPress={() => setSheet('statuses')} />
        {hasFilters && (
          <Pressable onPress={clearFilters} hitSlop={8} style={styles.clear}>
            <X size={14} color={colors.blueLight} />
            <Text style={styles.clearText}>Clear</Text>
          </Pressable>
        )}
      </View>

      {/* Stats */}
      {loading ? (
        <View style={styles.grid}>
          {[0, 1, 2].map((r) => (
            <View key={r} style={styles.gridRow}><StatSkeleton /><StatSkeleton /></View>
          ))}
        </View>
      ) : (
        <View style={styles.grid}>
          <View style={styles.gridRow}>
            <StatCard
              Icon={Monitor}
              label="Devices"
              value={online.length}
              suffix="Active"
              sub={
                <View style={styles.devSub}>
                  <View style={[styles.miniDot, { backgroundColor: colors.green }]} />
                  <Text style={styles.devSubText}>{healthyDevices.length} Healthy</Text>
                  <View style={[styles.miniDot, { backgroundColor: colors.red, marginLeft: 6 }]} />
                  <Text style={styles.devSubText}>{offline} Offline</Text>
                </View>
              }
            />
            <StatCard Icon={ListChecks} label="Tasks" value={total} suffix="Monitored" sub={`${scheduled} cron · ${total - scheduled} webhook`} />
          </View>
          <View style={styles.gridRow}>
            <StatCard Icon={CheckCircle2} label="Healthy" value={healthy.length} sub={pct(healthy.length)} tone="healthy" trend={sumHistory(healthy)}
              active={filterStatuses.length === 1 && filterStatuses[0] === 'healthy'} onPress={() => toggleStatus('healthy')} />
            <StatCard Icon={AlertTriangle} label="Warning" value={warnings.length} sub={pct(warnings.length)} tone="warning" trend={sumHistory(warnings)}
              active={filterStatuses.length === 1 && filterStatuses[0] === 'warning'} onPress={() => toggleStatus('warning')} />
          </View>
          <View style={styles.gridRow}>
            <StatCard Icon={CircleX} label="Critical" value={criticals.length} sub={pct(criticals.length)} tone="critical" trend={sumHistory(criticals)}
              active={filterStatuses.length === 1 && filterStatuses[0] === 'critical'} onPress={() => toggleStatus('critical')} />
            <StatCard Icon={Clock} label="Last Backup" value={latest ? timeAgo(latest.last_event.timestamp) : '—'}
              sub={latest ? `${nameOf(latest.device_id)} - ${latest.task}` : 'No events yet'} />
          </View>
        </View>
      )}

      {!loading && (
        <View style={styles.listTitle}>
          <Text style={styles.listTitleText}>Tasks</Text>
          <Text style={styles.listCount}>{filtered.length} of {total}</Text>
        </View>
      )}
      {loading && Array.from({ length: 4 }).map((_, i) => <CardSkeleton key={i} />)}
    </View>
  );

  const footer = loading ? null : (
    <View style={{ gap: 12 }}>
      {statuses.length > 0 && (
        <Pressable style={styles.addCard} onPress={() => setSheet('add')}>
          <View style={styles.addCardRow}>
            <Plus size={16} color={colors.text} />
            <Text style={styles.addCardTitle}>Add Backup Task</Text>
          </View>
          <Text style={styles.addCardSub}>Monitor a new backup task</Text>
        </Pressable>
      )}
      <DonutChart
        healthy={healthy.length}
        warning={warnings.length}
        critical={criticals.length}
        active={filterStatuses.length === 1 ? filterStatuses[0] : ''}
        onSelect={toggleStatus}
      />
      <DeviceBars data={perDevice} active={filterDevices.length === 1 ? filterDevices[0] : undefined} onSelect={toggleDevice} />
      <RecentEvents
        events={filterDevices.length ? recentEvents.filter((e) => filterDevices.includes(e.device_id)) : recentEvents}
        nameOf={nameOf}
        onPressEvent={(ev) => openEvents(ev.device_id, ev.task)}
        onViewAll={() => router.navigate('/events')}
      />
    </View>
  );

  const empty = loading ? null : statuses.length === 0 ? (
    <Card style={{ marginBottom: 12 }}>
      <EmptyState
        Icon={ListChecks}
        title="Nothing monitored yet"
        description="Tasks show up here as soon as the first webhook arrives, or you can add one now."
        action={<Button title="Add task" Icon={Plus} size="sm" onPress={() => setSheet('add')} />}
      />
    </Card>
  ) : (
    <Card style={{ marginBottom: 12 }}>
      <EmptyState
        Icon={SearchX}
        title="No tasks match these filters"
        description="Try another device, status or search term."
        action={<Button title="Clear filters" variant="secondary" size="sm" onPress={clearFilters} />}
      />
    </Card>
  );

  return (
    <View style={styles.root}>
      <FlatList
        data={loading ? [] : filtered}
        keyExtractor={(item) => `${item.device_id}:${item.task}`}
        renderItem={({ item }) => (
          <StatusCard entry={item} deviceName={nameOf(item.device_id)} onPress={() => openEvents(item.device_id, item.task)} />
        )}
        ListHeaderComponent={header}
        ListEmptyComponent={empty}
        ListFooterComponent={footer}
        contentContainerStyle={styles.content}
        keyboardShouldPersistTaps="handled"
        refreshControl={<RefreshControl refreshing={refreshing} onRefresh={onRefresh} tintColor={colors.blueLight} colors={[colors.primary]} progressBackgroundColor={colors.surface} />}
      />

      <OptionSheet
        visible={sheet === 'devices'}
        title="Devices"
        allLabel="All Devices"
        multi
        options={devices.map((d) => ({ value: d.id, label: d.name || d.id }))}
        selected={filterDevices}
        onChange={setFilterDevices}
        onClose={() => setSheet(null)}
      />
      <OptionSheet
        visible={sheet === 'statuses'}
        title="Statuses"
        allLabel="All Statuses"
        multi
        options={HEALTH_VALUES.map((st) => ({ value: st, label: STATUS_STYLE[st].label, color: STATUS_STYLE[st].color }))}
        selected={filterStatuses}
        onChange={(v) => setFilterStatuses(v as Health[])}
        onClose={() => setSheet(null)}
      />

      <Sheet visible={sheet === 'alerts'} title="Alerts" subtitle={`${alerts.length} open`} onClose={() => setSheet(null)}>
        {alerts.length === 0 ? (
          <EmptyState Icon={CheckCircle2} title="All backups are healthy" />
        ) : (
          alerts.map((a) => (
            <Pressable
              key={`${a.device_id}:${a.task}`}
              style={styles.alertRow}
              onPress={() => {
                setSheet(null);
                openEvents(a.device_id, a.task);
              }}
            >
              <StatusDot status={a.status} size={9} />
              <View style={{ flex: 1 }}>
                <Text style={styles.alertTask} numberOfLines={1}>{a.task}</Text>
                <Text style={styles.alertDevice} numberOfLines={1}>{nameOf(a.device_id)}</Text>
              </View>
              <Text style={styles.alertTime}>{timeAgo(a.last_success ?? a.last_event.timestamp)}</Text>
            </Pressable>
          ))
        )}
      </Sheet>

      <TaskFormSheet
        visible={sheet === 'add'}
        devices={devices}
        defaultDeviceId={filterDevices.length === 1 ? filterDevices[0] : ''}
        onClose={() => setSheet(null)}
        onSaved={load}
      />
    </View>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1, backgroundColor: colors.app },
  content: { padding: 14, paddingBottom: 32 },
  searchRow: { flexDirection: 'row', gap: 10, marginBottom: 10 },
  search: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    backgroundColor: colors.surface,
    borderWidth: 1,
    borderColor: colors.line,
    borderRadius: 10,
    paddingHorizontal: 12,
  },
  searchInput: { flex: 1, color: colors.text, fontSize: 14, paddingVertical: 10 },
  addBtn: { width: 46, borderRadius: 10, backgroundColor: colors.primary, alignItems: 'center', justifyContent: 'center', overflow: 'hidden' },
  filters: { flexDirection: 'row', alignItems: 'center', gap: 8, marginBottom: 14, flexWrap: 'wrap' },
  clear: { flexDirection: 'row', alignItems: 'center', gap: 4, paddingHorizontal: 6 },
  clearText: { color: colors.blueLight, fontSize: 13, fontWeight: '600' },
  grid: { gap: 10, marginBottom: 18 },
  gridRow: { flexDirection: 'row', gap: 10 },
  devSub: { flexDirection: 'row', alignItems: 'center', gap: 4, marginTop: 4 },
  devSubText: { color: colors.textSecondary, fontSize: 11.5 },
  miniDot: { width: 6, height: 6, borderRadius: 3 },
  listTitle: { flexDirection: 'row', alignItems: 'baseline', justifyContent: 'space-between', marginBottom: 10 },
  listTitleText: { color: colors.text, fontSize: 16, fontWeight: '700' },
  listCount: { color: colors.textMuted, fontSize: 12 },
  addCard: {
    borderWidth: 1.5,
    borderStyle: 'dashed',
    borderColor: colors.lineStrong,
    borderRadius: 12,
    paddingVertical: 20,
    alignItems: 'center',
    gap: 4,
  },
  addCardRow: { flexDirection: 'row', alignItems: 'center', gap: 6 },
  addCardTitle: { color: colors.text, fontSize: 15, fontWeight: '700' },
  addCardSub: { color: colors.textMuted, fontSize: 12 },
  bell: { marginRight: 16, padding: 6 },
  bellBadge: {
    position: 'absolute',
    top: 0,
    right: 0,
    minWidth: 17,
    height: 17,
    borderRadius: 9,
    paddingHorizontal: 4,
    alignItems: 'center',
    justifyContent: 'center',
    borderWidth: 2,
    borderColor: colors.surface,
  },
  bellBadgeText: { color: '#fff', fontSize: 9, fontWeight: '800' },
  alertRow: { flexDirection: 'row', alignItems: 'center', gap: 12, paddingVertical: 12, borderBottomWidth: 1, borderBottomColor: colors.line },
  alertTask: { color: colors.text, fontSize: 14, fontWeight: '600' },
  alertDevice: { color: colors.textMuted, fontSize: 12, marginTop: 1 },
  alertTime: { color: colors.textSecondary, fontSize: 12 },
});
