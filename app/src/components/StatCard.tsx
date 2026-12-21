import React, { type ReactNode } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import type { LucideIcon } from 'lucide-react-native';
import { colors, radius } from '../theme';
import { STATUS_STYLE, type Health } from '../lib/status';
import { Sparkline } from './Sparkline';

interface Props {
  Icon: LucideIcon;
  label: string;
  value: string | number;
  suffix?: string;
  sub?: ReactNode;
  tone?: Health;
  trend?: number[];
  active?: boolean;
  onPress?: () => void;
}

const TONE_BG: Record<Health, string> = {
  healthy: 'rgba(34,197,94,0.10)',
  warning: 'rgba(234,179,8,0.10)',
  critical: 'rgba(239,68,68,0.10)',
};
const TONE_BORDER: Record<Health, string> = {
  healthy: 'rgba(34,197,94,0.35)',
  warning: 'rgba(234,179,8,0.35)',
  critical: 'rgba(239,68,68,0.35)',
};

export function StatCard({ Icon, label, value, suffix, sub, tone, trend, active, onPress }: Props) {
  const st = tone ? STATUS_STYLE[tone] : null;
  const body = (
    <>
      <View style={styles.top}>
        <Text style={styles.label}>{label}</Text>
        <View style={[styles.iconWrap, { backgroundColor: st ? st.bg : 'rgba(59,130,246,0.12)' }]}>
          <Icon size={15} color={st ? st.text : colors.blueLight} />
        </View>
      </View>
      <View style={styles.bottom}>
        <View style={{ flexShrink: 1 }}>
          <View style={styles.valueRow}>
            <Text style={styles.value} numberOfLines={1} adjustsFontSizeToFit>{value}</Text>
            {suffix ? <Text style={styles.suffix}>{suffix}</Text> : null}
          </View>
          {sub ? (
            typeof sub === 'string' ? (
              <Text style={[styles.sub, st && { color: st.text }]} numberOfLines={1}>{sub}</Text>
            ) : (
              sub
            )
          ) : null}
        </View>
        {tone && trend && trend.length > 0 ? <Sparkline data={trend} color={STATUS_STYLE[tone].color} width={56} height={26} /> : null}
      </View>
    </>
  );

  const cardStyle = [
    styles.card,
    tone && { backgroundColor: TONE_BG[tone], borderColor: TONE_BORDER[tone] },
    active && tone && { borderColor: STATUS_STYLE[tone].color, borderWidth: 1.5 },
  ];

  if (!onPress) return <View style={cardStyle}>{body}</View>;
  return (
    <Pressable onPress={onPress} android_ripple={{ color: 'rgba(255,255,255,0.08)' }} style={cardStyle}>
      {body}
    </Pressable>
  );
}

const styles = StyleSheet.create({
  card: {
    flex: 1,
    minHeight: 108,
    backgroundColor: colors.surface,
    borderWidth: 1,
    borderColor: colors.line,
    borderRadius: radius.md,
    padding: 14,
    justifyContent: 'space-between',
    overflow: 'hidden',
  },
  top: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'flex-start' },
  label: { color: colors.textSoft, fontSize: 13, paddingTop: 4 },
  iconWrap: { width: 30, height: 30, borderRadius: 8, alignItems: 'center', justifyContent: 'center' },
  bottom: { flexDirection: 'row', alignItems: 'flex-end', justifyContent: 'space-between', gap: 6, marginTop: 10 },
  valueRow: { flexDirection: 'row', alignItems: 'baseline', gap: 5 },
  value: { color: colors.text, fontSize: 26, fontWeight: '800' },
  suffix: { color: colors.textSoft, fontSize: 14, fontWeight: '700' },
  sub: { color: colors.textSecondary, fontSize: 12, marginTop: 4 },
});
