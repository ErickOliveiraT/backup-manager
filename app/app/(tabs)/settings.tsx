import { useCallback, useEffect, useState } from 'react';
import { ActivityIndicator, Pressable, RefreshControl, ScrollView, StyleSheet, Text, View } from 'react-native';
import { useRouter } from 'expo-router';
import Constants from 'expo-constants';
import * as Clipboard from 'expo-clipboard';
import {
  Bell, BellOff, Check, CloudCheck, Copy, Eye, EyeOff, Key, LogOut, RefreshCw, ShieldCheck, TriangleAlert, User as UserIcon, Webhook,
} from 'lucide-react-native';
import { WEBHOOK_URL, getMe, regenerateApiKey, updateNotificationPreference } from '../../src/services/api';
import { clearToken } from '../../src/services/auth';
import { Button, Card, CardHeader, ConfirmSheet, ErrorBanner } from '../../src/components/ui';
import { colors, radius } from '../../src/theme';
import type { User } from '../../src/types';

type Pref = User['notification_preference'];

const PREFS: { value: Pref; label: string; description: string; Icon: typeof Bell; tint: string }[] = [
  { value: 'warning_and_critical', label: 'Critical & Warning', description: 'Notify when any task degrades.', Icon: TriangleAlert, tint: colors.yellow },
  { value: 'critical_only', label: 'Critical only', description: 'Notify only when a backup is critical.', Icon: Bell, tint: colors.redLight },
  { value: 'none', label: 'Disabled', description: 'No push notifications on this account.', Icon: BellOff, tint: colors.textSecondary },
];

export default function SettingsScreen() {
  const router = useRouter();
  const [user, setUser] = useState<User | null>(null);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [error, setError] = useState('');

  const [showKey, setShowKey] = useState(false);
  const [copied, setCopied] = useState<'key' | 'url' | null>(null);
  const [confirmRegen, setConfirmRegen] = useState(false);
  const [regenerating, setRegenerating] = useState(false);
  const [regenError, setRegenError] = useState('');

  const [pref, setPref] = useState<Pref>('none');
  const [savingPref, setSavingPref] = useState<Pref | null>(null);
  const [prefMsg, setPrefMsg] = useState<{ ok: boolean; text: string } | null>(null);
  const [confirmLogout, setConfirmLogout] = useState(false);

  const load = useCallback(async () => {
    try {
      const u = await getMe();
      setUser(u);
      setPref(u.notification_preference ?? 'none');
      setError('');
    } catch (e: any) {
      setError(e?.message ?? 'Failed to load account');
    }
  }, []);

  useEffect(() => {
    load().finally(() => setLoading(false));
  }, [load]);

  async function copy(what: 'key' | 'url') {
    const text = what === 'key' ? user?.api_key : WEBHOOK_URL;
    if (!text) return;
    await Clipboard.setStringAsync(text);
    setCopied(what);
    setTimeout(() => setCopied(null), 1800);
  }

  async function regenerate() {
    setRegenerating(true);
    setRegenError('');
    try {
      const key = await regenerateApiKey();
      setUser((u) => (u ? { ...u, api_key: key } : u));
      setShowKey(true);
      setConfirmRegen(false);
    } catch (e: any) {
      setRegenError(e?.message ?? 'Failed to regenerate the key');
    } finally {
      setRegenerating(false);
    }
  }

  // Saves as soon as an option is picked.
  async function choosePref(next: Pref) {
    if (next === pref || savingPref) return;
    const prev = pref;
    setPref(next);
    setSavingPref(next);
    setPrefMsg(null);
    try {
      await updateNotificationPreference(next);
      setPrefMsg({ ok: true, text: 'Preference saved' });
    } catch {
      setPref(prev);
      setPrefMsg({ ok: false, text: 'Could not save the preference' });
    } finally {
      setSavingPref(null);
    }
  }

  async function logout() {
    await clearToken();
    router.replace('/login');
  }

  const maskedKey = user?.api_key ? (showKey ? user.api_key : `${'•'.repeat(16)}${user.api_key.slice(-6)}`) : '—';
  const initials = (user?.name || user?.email || '?')
    .split(/\s+/)
    .map((p) => p[0])
    .slice(0, 2)
    .join('')
    .toUpperCase();

  if (loading) {
    return (
      <View style={[styles.root, { alignItems: 'center', justifyContent: 'center' }]}>
        <ActivityIndicator color={colors.blueLight} />
      </View>
    );
  }

  return (
    <ScrollView
      style={styles.root}
      contentContainerStyle={styles.content}
      refreshControl={
        <RefreshControl
          refreshing={refreshing}
          onRefresh={async () => { setRefreshing(true); await load(); setRefreshing(false); }}
          tintColor={colors.blueLight}
          colors={[colors.primary]}
          progressBackgroundColor={colors.surface}
        />
      }
    >
      {error ? <ErrorBanner message={error} onRetry={load} /> : null}

      {/* Bargrall Apps account */}
      <Card>
        <CardHeader title="Bargrall Apps account" Icon={UserIcon} right={
          <View style={styles.managed}>
            <ShieldCheck size={12} color={colors.blueText} />
            <Text style={styles.managedText}>Managed by Bargrall Apps</Text>
          </View>
        } />
        <View style={styles.profile}>
          <View style={styles.avatar}><Text style={styles.avatarText}>{initials}</Text></View>
          <View style={{ flex: 1 }}>
            <Text style={styles.name} numberOfLines={1}>{user?.name || '—'}</Text>
            <Text style={styles.email} numberOfLines={1}>{user?.email}</Text>
          </View>
        </View>
        <Text style={styles.note}>
          You sign in to Backup Manager with your Bargrall Apps account. Name, e-mail and password are managed in Bargrall Apps.
        </Text>
      </Card>

      {/* Push notifications */}
      <Card style={styles.gap}>
        <CardHeader title="Push notifications" Icon={Bell} right={savingPref ? <ActivityIndicator size="small" color={colors.blueLight} /> : undefined} />
        <View style={{ padding: 12, gap: 8 }}>
          {PREFS.map((p) => {
            const active = pref === p.value;
            return (
              <Pressable key={p.value} onPress={() => choosePref(p.value)} style={[styles.pref, active && styles.prefActive]}>
                <View style={[styles.prefIcon, { backgroundColor: active ? 'rgba(59,130,246,0.15)' : colors.field }]}>
                  <p.Icon size={16} color={active ? colors.blueLight : p.tint} />
                </View>
                <View style={{ flex: 1 }}>
                  <Text style={[styles.prefLabel, active && { color: colors.text }]}>{p.label}</Text>
                  <Text style={styles.prefDesc}>{p.description}</Text>
                </View>
                <View style={[styles.radio, active && styles.radioActive]}>{active && <View style={styles.radioDot} />}</View>
              </Pressable>
            );
          })}
          {prefMsg ? (
            <Text style={[styles.msg, { color: prefMsg.ok ? colors.greenLight : colors.redLight }]}>{prefMsg.text}</Text>
          ) : (
            <Text style={styles.msg}>Mute a single device in the Devices tab.</Text>
          )}
        </View>
      </Card>

      {/* Webhooks & API */}
      <Card style={styles.gap}>
        <CardHeader title="Webhooks & API" Icon={Webhook} />
        <View style={{ padding: 16, gap: 16 }}>
          <View>
            <Text style={styles.label}>Webhook endpoint</Text>
            <Pressable style={styles.field} onPress={() => copy('url')}>
              <Text style={styles.method}>POST</Text>
              <Text style={styles.mono} numberOfLines={1}>{WEBHOOK_URL}</Text>
              {copied === 'url' ? <Check size={15} color={colors.greenLight} /> : <Copy size={15} color={colors.textSecondary} />}
            </Pressable>
          </View>

          <View>
            <View style={styles.keyLabel}>
              <Key size={13} color={colors.blueLight} />
              <Text style={[styles.label, { marginBottom: 0 }]}>API key</Text>
            </View>
            <View style={styles.field}>
              <Text style={[styles.mono, !showKey && { letterSpacing: 1 }]} numberOfLines={1} selectable={showKey}>{maskedKey}</Text>
              <Pressable onPress={() => setShowKey((v) => !v)} hitSlop={8} accessibilityLabel={showKey ? 'Hide key' : 'Show key'}>
                {showKey ? <EyeOff size={16} color={colors.textSecondary} /> : <Eye size={16} color={colors.textSecondary} />}
              </Pressable>
            </View>
            <View style={styles.keyActions}>
              <Button title={copied === 'key' ? 'Copied' : 'Copy key'} Icon={copied === 'key' ? Check : Copy} variant="secondary" size="sm" onPress={() => copy('key')} style={{ flex: 1 }} />
              <Button title="Regenerate" Icon={RefreshCw} variant="secondary" size="sm" onPress={() => { setRegenError(''); setConfirmRegen(true); }} style={{ flex: 1 }} />
            </View>
            <Text style={styles.note2}>Send it as the api_key field of each webhook. Keep it secret.</Text>
          </View>
        </View>
      </Card>

      <Pressable style={styles.logout} onPress={() => setConfirmLogout(true)} android_ripple={{ color: 'rgba(239,68,68,0.12)' }}>
        <LogOut size={16} color={colors.redLight} />
        <Text style={styles.logoutText}>Sign out</Text>
      </Pressable>

      <View style={styles.footer}>
        <CloudCheck size={14} color={colors.textMuted} />
        <Text style={styles.footerText}>Backup Manager v{Constants.expoConfig?.version ?? '—'}</Text>
      </View>

      <ConfirmSheet
        visible={confirmRegen}
        title="Regenerate API key"
        tone="warning"
        confirmLabel="Regenerate"
        message="The current key stops working immediately. Every backup script that sends webhooks must be updated with the new key."
        busy={regenerating}
        error={regenError}
        onConfirm={regenerate}
        onClose={() => setConfirmRegen(false)}
      />
      <ConfirmSheet
        visible={confirmLogout}
        title="Sign out"
        tone="warning"
        confirmLabel="Sign out"
        message="You will stop receiving push alerts on this phone until you sign in again."
        onConfirm={logout}
        onClose={() => setConfirmLogout(false)}
      />
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1, backgroundColor: colors.app },
  content: { padding: 14, paddingBottom: 40 },
  gap: { marginTop: 14 },
  managed: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    backgroundColor: 'rgba(59,130,246,0.12)',
    borderWidth: 1,
    borderColor: 'rgba(59,130,246,0.3)',
    borderRadius: radius.pill,
    paddingHorizontal: 8,
    paddingVertical: 3,
  },
  managedText: { color: colors.blueText, fontSize: 10.5, fontWeight: '600' },
  profile: { flexDirection: 'row', alignItems: 'center', gap: 12, padding: 16, paddingBottom: 10 },
  avatar: { width: 46, height: 46, borderRadius: 23, backgroundColor: colors.primary, alignItems: 'center', justifyContent: 'center' },
  avatarText: { color: '#fff', fontSize: 16, fontWeight: '700' },
  name: { color: colors.text, fontSize: 16, fontWeight: '700' },
  email: { color: colors.textSecondary, fontSize: 13, marginTop: 2 },
  note: { color: colors.textMuted, fontSize: 12.5, lineHeight: 18, paddingHorizontal: 16, paddingBottom: 16 },
  pref: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    borderWidth: 1,
    borderColor: colors.line,
    borderRadius: 10,
    padding: 12,
  },
  prefActive: { borderColor: 'rgba(59,130,246,0.6)', backgroundColor: 'rgba(59,130,246,0.08)' },
  prefIcon: { width: 34, height: 34, borderRadius: 9, alignItems: 'center', justifyContent: 'center' },
  prefLabel: { color: colors.textSoft, fontSize: 14, fontWeight: '600' },
  prefDesc: { color: colors.textMuted, fontSize: 12, marginTop: 2 },
  radio: { width: 20, height: 20, borderRadius: 10, borderWidth: 1.5, borderColor: colors.lineStrong, alignItems: 'center', justifyContent: 'center' },
  radioActive: { borderColor: colors.primary, backgroundColor: colors.primary },
  radioDot: { width: 8, height: 8, borderRadius: 4, backgroundColor: '#fff' },
  msg: { color: colors.textMuted, fontSize: 12, paddingHorizontal: 4, paddingTop: 2 },
  label: { color: colors.textSoft, fontSize: 13, fontWeight: '600', marginBottom: 6 },
  keyLabel: { flexDirection: 'row', alignItems: 'center', gap: 6, marginBottom: 6 },
  field: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    backgroundColor: colors.field,
    borderWidth: 1,
    borderColor: colors.line,
    borderRadius: 10,
    paddingHorizontal: 12,
    paddingVertical: 11,
  },
  method: { color: colors.greenLight, fontSize: 11, fontWeight: '800' },
  mono: { color: colors.text, fontFamily: 'monospace', fontSize: 12.5, flex: 1 },
  keyActions: { flexDirection: 'row', gap: 8, marginTop: 10 },
  note2: { color: colors.textMuted, fontSize: 12, marginTop: 8 },
  logout: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
    marginTop: 14,
    backgroundColor: colors.surface,
    borderWidth: 1,
    borderColor: 'rgba(239,68,68,0.3)',
    borderRadius: radius.md,
    paddingVertical: 14,
    overflow: 'hidden',
  },
  logoutText: { color: colors.redLight, fontSize: 14, fontWeight: '600' },
  footer: { flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 6, marginTop: 22 },
  footerText: { color: colors.textMuted, fontSize: 12 },
});
