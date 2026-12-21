import React from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { Check, X } from 'lucide-react-native';
import { colors } from '../theme';
import { timeAgo } from '../lib/time';
import { Card } from './ui';
import type { BackupEvent } from '../types';

const AVATAR = ['#3b82f6', '#10b981', '#8b5cf6', '#f59e0b', '#ec4899', '#06b6d4'];

function colorFor(id: string) {
  let h = 0;
  for (const c of id) h = (h * 31 + c.charCodeAt(0)) >>> 0;
  return AVATAR[h % AVATAR.length];
}

function initials(name: string) {
  const parts = name.trim().split(/[\s_-]+/);
  return ((parts[0]?.[0] ?? '') + (parts[1]?.[0] ?? '')).toUpperCase();
}

export function DeviceAvatar({ id, name, ok }: { id: string; name: string; ok?: boolean }) {
  return (
    <View>
      <View style={[styles.avatar, { backgroundColor: colorFor(id) }]}>
        <Text style={styles.avatarText}>{initials(name)}</Text>
      </View>
      {ok !== undefined && (
        <View style={[styles.statusDot, { backgroundColor: ok ? colors.green : colors.red }]}>
          {ok ? <Check size={8} strokeWidth={3.5} color="#fff" /> : <X size={8} strokeWidth={3.5} color="#fff" />}
        </View>
      )}
    </View>
  );
}

export function RecentEvents({
  events,
  nameOf,
  onPressEvent,
  onViewAll,
  title = 'Recent Events',
}: {
  events: BackupEvent[];
  nameOf: (id: string) => string;
  onPressEvent?: (ev: BackupEvent) => void;
  onViewAll?: () => void;
  title?: string;
}) {
  return (
    <Card style={styles.card}>
      <View style={styles.header}>
        <View style={styles.live} />
        <Text style={styles.title}>{title}</Text>
        <Text style={styles.subtitle}>Live Webhook Feed</Text>
        {onViewAll && (
          <Pressable onPress={onViewAll} hitSlop={8} style={{ marginLeft: 'auto' }}>
            <Text style={styles.link}>View all</Text>
          </Pressable>
        )}
      </View>
      {events.length === 0 && <Text style={styles.muted}>No events recorded.</Text>}
      {events.map((ev) => {
        const name = nameOf(ev.device_id);
        const ok = ev.status === 'success';
        return (
          <Pressable key={ev.id} onPress={() => onPressEvent?.(ev)} style={styles.row} android_ripple={{ color: 'rgba(255,255,255,0.05)' }}>
            <DeviceAvatar id={ev.device_id} name={name} ok={ok} />
            <View style={{ flex: 1 }}>
              <Text style={styles.main} numberOfLines={1}>
                {name} <Text style={{ color: colors.textMuted }}>•</Text> {ev.task}
              </Text>
              <Text style={[styles.sub, !ok && { color: colors.redLight }]} numberOfLines={1}>
                {ok ? 'Success' : 'Failed'} · {ev.source}
              </Text>
            </View>
            <Text style={styles.time}>{timeAgo(ev.timestamp)}</Text>
          </Pressable>
        );
      })}
    </Card>
  );
}

const styles = StyleSheet.create({
  card: { padding: 16, paddingBottom: 8 },
  header: { flexDirection: 'row', alignItems: 'center', gap: 8, marginBottom: 6 },
  live: { width: 8, height: 8, borderRadius: 4, backgroundColor: colors.green },
  title: { color: colors.text, fontSize: 15, fontWeight: '700' },
  subtitle: { color: colors.textMuted, fontSize: 12 },
  link: { color: colors.blueLight, fontSize: 13, fontWeight: '600' },
  row: { flexDirection: 'row', alignItems: 'center', gap: 12, paddingVertical: 9 },
  avatar: { width: 34, height: 34, borderRadius: 17, alignItems: 'center', justifyContent: 'center' },
  avatarText: { color: '#fff', fontSize: 12, fontWeight: '700' },
  statusDot: {
    position: 'absolute',
    right: -2,
    bottom: -2,
    width: 15,
    height: 15,
    borderRadius: 8,
    borderWidth: 2,
    borderColor: colors.surface,
    alignItems: 'center',
    justifyContent: 'center',
  },
  main: { color: colors.text, fontSize: 14, fontWeight: '500' },
  sub: { color: colors.textMuted, fontSize: 12, marginTop: 1 },
  time: { color: colors.textSecondary, fontSize: 12 },
  muted: { color: colors.textMuted, fontSize: 13, paddingVertical: 8 },
});
