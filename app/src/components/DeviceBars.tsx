import React from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { colors } from '../theme';
import { HEALTH_VALUES, STATUS_STYLE } from '../lib/status';
import { Card } from './ui';

export interface DeviceBarData {
  id: string;
  name: string;
  healthy: number;
  warning: number;
  critical: number;
}

export function DeviceBars({ data, active, onSelect }: { data: DeviceBarData[]; active?: string; onSelect?: (id: string) => void }) {
  return (
    <Card style={styles.card}>
      <Text style={styles.title}>Backups by Device</Text>
      {data.length === 0 && <Text style={styles.muted}>No devices registered.</Text>}
      {data.map((d) => {
        const total = d.healthy + d.warning + d.critical;
        const pct = total ? Math.round((d.healthy / total) * 100) : 0;
        return (
          <Pressable
            key={d.id}
            onPress={() => onSelect?.(d.id)}
            style={[styles.row, active === d.id && styles.rowActive, !!active && active !== d.id && { opacity: 0.5 }]}
          >
            <Text style={styles.name} numberOfLines={1}>{d.name}</Text>
            <View style={styles.track}>
              {HEALTH_VALUES.map((st) =>
                d[st] > 0 ? <View key={st} style={{ flex: d[st], backgroundColor: STATUS_STYLE[st].color }} /> : null,
              )}
            </View>
            <Text style={styles.pct}>{total ? `${pct}%` : '—'}</Text>
          </Pressable>
        );
      })}
      <View style={styles.legend}>
        {HEALTH_VALUES.map((st) => (
          <View key={st} style={styles.legendItem}>
            <View style={[styles.dot, { backgroundColor: STATUS_STYLE[st].color }]} />
            <Text style={styles.muted}>{STATUS_STYLE[st].label}</Text>
          </View>
        ))}
        <Text style={[styles.muted, { marginLeft: 'auto' }]}>% healthy</Text>
      </View>
    </Card>
  );
}

const styles = StyleSheet.create({
  card: { padding: 16 },
  title: { color: colors.text, fontSize: 15, fontWeight: '700', marginBottom: 8 },
  row: { flexDirection: 'row', alignItems: 'center', gap: 10, paddingVertical: 7, paddingHorizontal: 6, marginHorizontal: -6, borderRadius: 8 },
  rowActive: { backgroundColor: 'rgba(42,48,64,0.7)' },
  name: { color: colors.textSoft, fontSize: 13, width: 92 },
  track: { flex: 1, height: 9, borderRadius: 5, overflow: 'hidden', backgroundColor: colors.line, flexDirection: 'row', gap: 1 },
  pct: { color: colors.textSoft, fontSize: 13, fontWeight: '600', width: 42, textAlign: 'right' },
  legend: { flexDirection: 'row', alignItems: 'center', gap: 12, marginTop: 10 },
  legendItem: { flexDirection: 'row', alignItems: 'center', gap: 5 },
  dot: { width: 7, height: 7, borderRadius: 4 },
  muted: { color: colors.textMuted, fontSize: 12 },
});
