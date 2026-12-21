import React from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { CalendarDays, Clock, Hourglass } from 'lucide-react-native';
import { colors, radius } from '../theme';
import { STATUS_STYLE, describeCron, thresholdsLabel, trendOf } from '../lib/status';
import { timeAgo, timeUntilShort } from '../lib/time';
import { Sparkline } from './Sparkline';
import { StatusBadge } from './ui';
import type { StatusEntry } from '../types';

interface Props {
  entry: StatusEntry;
  deviceName?: string;
  onPress?: () => void;
}

function hoursSince(iso?: string) {
  return iso ? Math.floor((Date.now() - new Date(iso).getTime()) / 3_600_000) : null;
}

export function StatusCard({ entry, deviceName, onPress }: Props) {
  const cron = entry.task_config?.cron;
  const stale = !cron && entry.status !== 'healthy' ? hoursSince(entry.last_success) : null;
  const failed = entry.last_event.status === 'error';
  const st = STATUS_STYLE[entry.status];

  return (
    <Pressable onPress={onPress} android_ripple={{ color: 'rgba(255,255,255,0.06)' }} style={styles.card}>
      <View style={styles.header}>
        <View style={{ flex: 1 }}>
          <Text style={styles.device} numberOfLines={1}>{deviceName ?? entry.device_id}</Text>
          <Text style={styles.task} numberOfLines={1}>{entry.task}</Text>
        </View>
        <StatusBadge status={entry.status} />
      </View>

      <View style={styles.middle}>
        <View style={{ flex: 1, gap: 6 }}>
          {stale !== null ? (
            <View style={styles.metaRow}>
              <Hourglass size={13} color={colors.textMuted} />
              <Text style={styles.meta}>{entry.last_success ? `Stale backup > ${stale}h` : 'No successful backup yet'}</Text>
            </View>
          ) : (
            <View style={styles.metaRow}>
              <CalendarDays size={13} color={colors.textMuted} />
              <Text style={styles.meta} numberOfLines={1}>
                {thresholdsLabel(entry)} · {cron ? describeCron(cron) : 'webhook only'}
              </Text>
            </View>
          )}
          {cron ? (
            <View style={styles.metaRow}>
              <Clock size={13} color={colors.textMuted} />
              <Text style={[styles.meta, styles.mono]} numberOfLines={1}>{cron}</Text>
            </View>
          ) : null}
        </View>
        <View style={styles.count}>
          <CalendarDays size={13} color={colors.textMuted} />
          <Text style={styles.countText}>{entry.event_count}</Text>
        </View>
      </View>

      <View style={styles.footer}>
        <Text style={styles.meta} numberOfLines={1}>
          Last: <Text style={failed ? { color: colors.redLight } : undefined}>{failed ? 'failed ' : ''}{timeAgo(entry.last_event.timestamp)}</Text>
          {entry.missed_since ? (
            <Text style={{ color: colors.textMuted }}> • Missed: <Text style={{ color: st.text }}>{timeAgo(entry.missed_since)}</Text></Text>
          ) : entry.next_expected ? (
            <Text style={{ color: colors.textMuted }}> • Next: {timeUntilShort(entry.next_expected)}</Text>
          ) : null}
        </Text>
        <Sparkline data={trendOf(entry)} color={st.color} width={64} height={20} />
      </View>
    </Pressable>
  );
}

const styles = StyleSheet.create({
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
  header: { flexDirection: 'row', alignItems: 'flex-start', gap: 10 },
  device: { color: colors.text, fontSize: 15, fontWeight: '700' },
  task: { color: colors.textSoft, fontSize: 14, marginTop: 2 },
  middle: { flexDirection: 'row', alignItems: 'flex-start', gap: 10 },
  metaRow: { flexDirection: 'row', alignItems: 'center', gap: 6 },
  meta: { color: colors.textSecondary, fontSize: 12.5, flexShrink: 1 },
  mono: { fontFamily: 'monospace' },
  count: { flexDirection: 'row', alignItems: 'center', gap: 5 },
  countText: { color: colors.text, fontSize: 15, fontWeight: '700' },
  footer: { flexDirection: 'row', alignItems: 'flex-end', justifyContent: 'space-between', gap: 10 },
});
