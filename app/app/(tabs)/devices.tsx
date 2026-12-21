import { useCallback, useEffect, useMemo, useState } from 'react';
import { FlatList, Pressable, RefreshControl, StyleSheet, Text, View } from 'react-native';
import { router } from 'expo-router';
import { Bell, BellOff, Monitor, Pencil, Plus, Trash2 } from 'lucide-react-native';
import { createDevice, deleteDevice, getDevices, getStatus, updateDevice } from '../../src/services/api';
import { usePolling } from '../../src/hooks/usePolling';
import { RowSkeleton } from '../../src/components/Skeleton';
import { DeviceAvatar } from '../../src/components/RecentEvents';
import {
  Button, Card, ConfirmSheet, EmptyState, ErrorBanner, Field, IconButton, Input, Pagination, Sheet, StatusDot, Toggle,
} from '../../src/components/ui';
import type { Health } from '../../src/lib/status';
import { formatDate, timeAgo } from '../../src/lib/time';
import { colors, radius } from '../../src/theme';
import type { Device, StatusEntry } from '../../src/types';

const LIMIT = 15;

interface Summary {
  counts: Record<Health, number>;
  lastEvent: string | null;
}

function summarize(status: StatusEntry[]) {
  const map = new Map<string, Summary>();
  for (const e of status) {
    const sm = map.get(e.device_id) ?? { counts: { healthy: 0, warning: 0, critical: 0 }, lastEvent: null };
    sm.counts[e.status]++;
    if (!sm.lastEvent || e.last_event.timestamp > sm.lastEvent) sm.lastEvent = e.last_event.timestamp;
    map.set(e.device_id, sm);
  }
  return map;
}

export default function DevicesScreen() {
  const [devices, setDevices] = useState<Device[]>([]);
  const [status, setStatus] = useState<StatusEntry[]>([]);
  const [total, setTotal] = useState(0);
  const [page, setPage] = useState(1);
  const [pages, setPages] = useState(1);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [error, setError] = useState('');

  const [adding, setAdding] = useState(false);
  const [newId, setNewId] = useState('');
  const [newName, setNewName] = useState('');
  const [editing, setEditing] = useState<Device | null>(null);
  const [editName, setEditName] = useState('');
  const [deleting, setDeleting] = useState<Device | null>(null);
  const [busy, setBusy] = useState(false);
  const [formError, setFormError] = useState('');

  const load = useCallback(async (p: number) => {
    try {
      const [res, st] = await Promise.all([getDevices(p, LIMIT), getStatus()]);
      setDevices(res.data);
      setTotal(res.total);
      setPages(res.pages);
      setStatus(st);
      setError('');
    } catch (e: any) {
      setError(e?.message ?? 'Failed to load devices');
    }
  }, []);

  useEffect(() => {
    load(page).finally(() => setLoading(false));
  }, [load, page]);
  usePolling(useCallback(() => load(page), [load, page]), 60_000);

  const onRefresh = useCallback(async () => {
    setRefreshing(true);
    await load(page);
    setRefreshing(false);
  }, [load, page]);

  const summaries = useMemo(() => summarize(status), [status]);

  async function toggleAlerts(d: Device) {
    const enabled = d.notifications_enabled ?? true;
    setDevices((prev) => prev.map((x) => (x.id === d.id ? { ...x, notifications_enabled: !enabled } : x)));
    try {
      await updateDevice(d.id, { notifications_enabled: !enabled });
    } catch {
      setDevices((prev) => prev.map((x) => (x.id === d.id ? { ...x, notifications_enabled: enabled } : x)));
    }
  }

  async function run(action: () => Promise<unknown>, done: () => void) {
    setBusy(true);
    setFormError('');
    try {
      await action();
      done();
      await load(page);
    } catch (e: any) {
      setFormError(e?.message ?? 'Something went wrong');
    } finally {
      setBusy(false);
    }
  }

  const renderItem = ({ item: d }: { item: Device }) => {
    const sm = summaries.get(d.id);
    const alertsOn = d.notifications_enabled ?? true;
    return (
      <Pressable
        style={styles.card}
        android_ripple={{ color: 'rgba(255,255,255,0.05)' }}
        onPress={() => router.navigate({ pathname: '/', params: { device: d.id } })}
      >
        <View style={styles.top}>
          <DeviceAvatar id={d.id} name={d.name || d.id} />
          <View style={{ flex: 1 }}>
            <Text style={styles.name} numberOfLines={1}>{d.name || d.id}</Text>
            <Text style={styles.id} numberOfLines={1}>{d.id}</Text>
          </View>
          <IconButton Icon={Pencil} label="Rename" onPress={() => { setFormError(''); setEditName(d.name); setEditing(d); }} />
          <IconButton Icon={Trash2} label="Delete" tone="danger" onPress={() => { setFormError(''); setDeleting(d); }} />
        </View>

        <View style={styles.stats}>
          <View style={styles.stat}>
            <Text style={styles.statLabel}>Tasks</Text>
            {sm ? (
              <View style={styles.counts}>
                {(['critical', 'warning', 'healthy'] as Health[]).filter((h) => sm.counts[h] > 0).map((h) => (
                  <View key={h} style={styles.count}>
                    <StatusDot status={h} />
                    <Text style={styles.countText}>{sm.counts[h]}</Text>
                  </View>
                ))}
              </View>
            ) : (
              <Text style={styles.statMuted}>No tasks</Text>
            )}
          </View>
          <View style={styles.stat}>
            <Text style={styles.statLabel}>Last event</Text>
            <Text style={styles.statValue}>{sm?.lastEvent ? timeAgo(sm.lastEvent) : '—'}</Text>
          </View>
          <View style={styles.stat}>
            <Text style={styles.statLabel}>Registered</Text>
            <Text style={styles.statValue}>{formatDate(d.created_at)}</Text>
          </View>
        </View>

        <View style={styles.alerts}>
          {alertsOn ? <Bell size={15} color={colors.blueLight} /> : <BellOff size={15} color={colors.textMuted} />}
          <Text style={styles.alertsText}>{alertsOn ? 'Push alerts on' : 'Push alerts muted'}</Text>
          <Toggle value={alertsOn} onValueChange={() => toggleAlerts(d)} />
        </View>
      </Pressable>
    );
  };

  return (
    <View style={styles.root}>
      <FlatList
        data={loading ? [] : devices}
        keyExtractor={(d) => d.id}
        renderItem={renderItem}
        contentContainerStyle={styles.content}
        refreshControl={<RefreshControl refreshing={refreshing} onRefresh={onRefresh} tintColor={colors.blueLight} colors={[colors.primary]} progressBackgroundColor={colors.surface} />}
        ListHeaderComponent={
          <View>
            {error ? <ErrorBanner message={error} onRetry={onRefresh} /> : null}
            <View style={styles.header}>
              <Text style={styles.subtitle}>Machines that report backup events through the webhook.</Text>
              <Button title="Add" Icon={Plus} size="sm" onPress={() => { setFormError(''); setNewId(''); setNewName(''); setAdding(true); }} />
            </View>
            {loading && Array.from({ length: 5 }).map((_, i) => <RowSkeleton key={i} />)}
          </View>
        }
        ListEmptyComponent={
          loading ? null : (
            <Card>
              <EmptyState
                Icon={Monitor}
                title="No devices yet"
                description="Devices are created automatically when their first webhook arrives, or you can register one now."
                action={<Button title="Add device" Icon={Plus} size="sm" onPress={() => setAdding(true)} />}
              />
            </Card>
          )
        }
        ListFooterComponent={!loading ? <Pagination page={page} pages={pages} total={total} noun="devices" onPage={setPage} /> : null}
      />

      <Sheet
        visible={adding}
        title="Add device"
        onClose={() => setAdding(false)}
        footer={
          <>
            <Button title="Cancel" variant="secondary" onPress={() => setAdding(false)} style={{ flex: 1 }} />
            <Button
              title="Add device"
              loading={busy}
              disabled={!newId.trim() || !newName.trim()}
              onPress={() => run(() => createDevice(newId.trim(), newName.trim()), () => setAdding(false))}
              style={{ flex: 1 }}
            />
          </>
        }
      >
        <Field label="Device ID" hint="Must match the device_id field sent by the webhook.">
          <Input value={newId} onChangeText={setNewId} placeholder="e.g. notebook-linux-1" autoCapitalize="none" mono autoFocus />
        </Field>
        <Field label="Display name" error={formError || undefined}>
          <Input value={newName} onChangeText={setNewName} placeholder="e.g. Notebook Linux" />
        </Field>
      </Sheet>

      <Sheet
        visible={!!editing}
        title="Rename device"
        subtitle={editing?.id}
        onClose={() => setEditing(null)}
        footer={
          <>
            <Button title="Cancel" variant="secondary" onPress={() => setEditing(null)} style={{ flex: 1 }} />
            <Button
              title="Save"
              loading={busy}
              disabled={!editName.trim()}
              onPress={() => editing && run(() => updateDevice(editing.id, { name: editName.trim() }), () => setEditing(null))}
              style={{ flex: 1 }}
            />
          </>
        }
      >
        <Field label="Display name" error={formError || undefined}>
          <Input value={editName} onChangeText={setEditName} autoFocus />
        </Field>
      </Sheet>

      <ConfirmSheet
        visible={!!deleting}
        title="Delete device"
        message={`Delete ${deleting?.name || deleting?.id} (${deleting?.id})? This cannot be undone.`}
        busy={busy}
        error={formError}
        onConfirm={() => deleting && run(() => deleteDevice(deleting.id), () => setDeleting(null))}
        onClose={() => setDeleting(null)}
      />
    </View>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1, backgroundColor: colors.app },
  content: { padding: 14, paddingBottom: 32 },
  header: { flexDirection: 'row', alignItems: 'center', gap: 12, marginBottom: 12 },
  subtitle: { color: colors.textMuted, fontSize: 13, flex: 1, lineHeight: 18 },
  card: {
    backgroundColor: colors.surface,
    borderWidth: 1,
    borderColor: colors.line,
    borderRadius: radius.md,
    padding: 14,
    marginBottom: 10,
    gap: 12,
    overflow: 'hidden',
  },
  top: { flexDirection: 'row', alignItems: 'center', gap: 10 },
  name: { color: colors.text, fontSize: 15, fontWeight: '700' },
  id: { color: colors.textMuted, fontSize: 12, fontFamily: 'monospace', marginTop: 1 },
  stats: { flexDirection: 'row', gap: 8 },
  stat: { flex: 1, backgroundColor: colors.field, borderRadius: 10, padding: 10, gap: 4 },
  statLabel: { color: colors.textMuted, fontSize: 11, textTransform: 'uppercase', letterSpacing: 0.5 },
  statValue: { color: colors.textSoft, fontSize: 13, fontWeight: '600' },
  statMuted: { color: colors.textFaint, fontSize: 13 },
  counts: { flexDirection: 'row', gap: 10 },
  count: { flexDirection: 'row', alignItems: 'center', gap: 5 },
  countText: { color: colors.textSoft, fontSize: 13, fontWeight: '600' },
  alerts: { flexDirection: 'row', alignItems: 'center', gap: 8, borderTopWidth: 1, borderTopColor: colors.line, paddingTop: 10 },
  alertsText: { color: colors.textSecondary, fontSize: 13, flex: 1 },
});
