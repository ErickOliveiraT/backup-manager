import React from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import Svg, { Circle, Text as SvgText } from 'react-native-svg';
import { colors } from '../theme';
import { HEALTH_VALUES, STATUS_STYLE, type Health } from '../lib/status';
import { Card } from './ui';

interface Props {
  healthy: number;
  warning: number;
  critical: number;
  active?: Health | '';
  onSelect?: (s: Health) => void;
}

const SIZE = 136;
const R = 52;
const STROKE = 18;
const C = 2 * Math.PI * R;

export function DonutChart({ healthy, warning, critical, active, onSelect }: Props) {
  const counts: Record<Health, number> = { healthy, warning, critical };
  const total = healthy + warning + critical;
  const pct = (n: number) => (total ? Math.round((n / total) * 100) : 0);

  const segments = HEALTH_VALUES.reduce<{ status: Health; len: number; offset: number }[]>((acc, st) => {
    const prev = acc[acc.length - 1];
    const offset = prev ? prev.offset + prev.len : 0;
    return [...acc, { status: st, len: total ? (counts[st] / total) * C : 0, offset }];
  }, []);

  return (
    <Card style={styles.card}>
      <Text style={styles.title}>Status Distribution</Text>
      <View style={styles.body}>
        <Svg width={SIZE} height={SIZE}>
          {/* soft glow ring */}
          {segments.map((seg) =>
            seg.len > 0 ? (
              <Circle
                key={`g-${seg.status}`}
                cx={SIZE / 2}
                cy={SIZE / 2}
                r={R}
                fill="none"
                stroke={STATUS_STYLE[seg.status].color}
                strokeOpacity={0.18}
                strokeWidth={STROKE + 10}
                strokeDasharray={`0 ${seg.offset} ${seg.len} ${C}`}
                rotation={-90}
                origin={`${SIZE / 2}, ${SIZE / 2}`}
              />
            ) : null,
          )}
          <Circle cx={SIZE / 2} cy={SIZE / 2} r={R} fill="none" stroke={colors.line} strokeWidth={STROKE} />
          {segments.map((seg) =>
            seg.len > 0 ? (
              <Circle
                key={seg.status}
                cx={SIZE / 2}
                cy={SIZE / 2}
                r={R}
                fill="none"
                stroke={STATUS_STYLE[seg.status].color}
                strokeOpacity={active && active !== seg.status ? 0.35 : 1}
                strokeWidth={active === seg.status ? STROKE + 4 : STROKE}
                strokeDasharray={`0 ${seg.offset} ${seg.len} ${C}`}
                rotation={-90}
                origin={`${SIZE / 2}, ${SIZE / 2}`}
              />
            ) : null,
          )}
          <SvgText x={SIZE / 2} y={SIZE / 2 + 2} fill="#fff" fontSize={26} fontWeight="bold" textAnchor="middle">
            {total}
          </SvgText>
          <SvgText x={SIZE / 2} y={SIZE / 2 + 20} fill={colors.textSecondary} fontSize={11} textAnchor="middle">
            Total Tasks
          </SvgText>
        </Svg>
        <View style={styles.legend}>
          {HEALTH_VALUES.map((st) => (
            <Pressable
              key={st}
              onPress={() => onSelect?.(st)}
              style={[styles.legendRow, active === st && { backgroundColor: 'rgba(42,48,64,0.7)' }]}
            >
              <View style={[styles.dot, { backgroundColor: STATUS_STYLE[st].color }]} />
              <Text style={styles.legendLabel}>{STATUS_STYLE[st].label}</Text>
              <Text style={styles.legendValue}>{counts[st]}</Text>
              <Text style={styles.legendPct}>({pct(counts[st])}%)</Text>
            </Pressable>
          ))}
        </View>
      </View>
    </Card>
  );
}

const styles = StyleSheet.create({
  card: { padding: 16 },
  title: { color: colors.text, fontSize: 15, fontWeight: '700', marginBottom: 12 },
  body: { flexDirection: 'row', alignItems: 'center', gap: 14 },
  legend: { flex: 1, gap: 2 },
  legendRow: { flexDirection: 'row', alignItems: 'center', gap: 8, paddingVertical: 7, paddingHorizontal: 8, borderRadius: 8 },
  dot: { width: 9, height: 9, borderRadius: 5 },
  legendLabel: { color: colors.textSecondary, fontSize: 13, flex: 1 },
  legendValue: { color: colors.text, fontSize: 13, fontWeight: '700' },
  legendPct: { color: colors.textMuted, fontSize: 12, width: 44, textAlign: 'right' },
});
