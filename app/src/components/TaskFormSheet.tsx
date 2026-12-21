import React, { useEffect, useState } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { createTask, updateTask } from '../services/api';
import { colors } from '../theme';
import { DEFAULT_CRITICAL_HOURS, DEFAULT_WARNING_HOURS } from '../lib/status';
import { Button, Field, Input, OptionSheet, Sheet } from './ui';
import type { Device, Task } from '../types';

const CRON_PRESETS = [
  { label: 'Daily 02:00', value: '0 2 * * *' },
  { label: 'Every 6h', value: '0 */6 * * *' },
  { label: 'Hourly', value: '0 * * * *' },
  { label: 'Weekly (Sun)', value: '0 3 * * 0' },
];

interface Props {
  visible: boolean;
  devices: Device[];
  task?: Task | null;
  defaultDeviceId?: string;
  onClose: () => void;
  onSaved: () => void;
}

export function TaskFormSheet({ visible, devices, task, defaultDeviceId, onClose, onSaved }: Props) {
  const editing = !!task;
  const [deviceId, setDeviceId] = useState('');
  const [name, setName] = useState('');
  const [cron, setCron] = useState('');
  const [warn, setWarn] = useState('');
  const [crit, setCrit] = useState('');
  const [error, setError] = useState('');
  const [saving, setSaving] = useState(false);
  const [pickerOpen, setPickerOpen] = useState(false);

  // Reset the form every time the sheet opens.
  useEffect(() => {
    if (!visible) return;
    setDeviceId(task?.device_id ?? defaultDeviceId ?? '');
    setName(task?.task ?? '');
    setCron(task?.cron ?? '');
    setWarn(task?.warning_hours !== undefined && task?.warning_hours !== null ? String(task.warning_hours) : '');
    setCrit(task?.critical_hours !== undefined && task?.critical_hours !== null ? String(task.critical_hours) : '');
    setError('');
  }, [visible, task, defaultDeviceId]);

  const w = warn === '' ? DEFAULT_WARNING_HOURS : Number(warn);
  const c = crit === '' ? DEFAULT_CRITICAL_HOURS : Number(crit);
  const thresholdError = w >= c ? 'Critical must be greater than warning' : '';
  const canSave = !thresholdError && (editing || (deviceId && name.trim()));

  async function save() {
    if (!canSave) return;
    setSaving(true);
    setError('');
    try {
      if (task) {
        await updateTask(task.id, {
          cron: cron.trim() || null,
          warning_hours: warn !== '' ? Number(warn) : null,
          critical_hours: crit !== '' ? Number(crit) : null,
        });
      } else {
        await createTask({
          device_id: deviceId,
          task: name.trim(),
          cron: cron.trim() || undefined,
          warning_hours: warn !== '' ? Number(warn) : undefined,
          critical_hours: crit !== '' ? Number(crit) : undefined,
        });
      }
      onSaved();
      onClose();
    } catch (e: any) {
      setError(e?.message ?? 'Failed to save task');
    } finally {
      setSaving(false);
    }
  }

  const deviceLabel = devices.find((d) => d.id === deviceId)?.name || deviceId || 'Select device…';

  return (
    <>
      <Sheet
        visible={visible && !pickerOpen}
        title={editing ? 'Edit task' : 'Add task'}
        subtitle={task ? `${task.device_id} / ${task.task}` : undefined}
        onClose={onClose}
        footer={
          <>
            <Button title="Cancel" variant="secondary" onPress={onClose} style={{ flex: 1 }} />
            <Button title={editing ? 'Save changes' : 'Add task'} onPress={save} loading={saving} disabled={!canSave} style={{ flex: 1 }} />
          </>
        }
      >
        {!editing && (
          <>
            <Field label="Device">
              <Pressable onPress={() => setPickerOpen(true)} style={styles.select}>
                <Text style={[styles.selectText, !deviceId && { color: colors.textFaint }]}>{deviceLabel}</Text>
              </Pressable>
            </Field>
            <Field label="Task name" hint="Must match the task field sent by the webhook.">
              <Input value={name} onChangeText={setName} placeholder="e.g. documents-backup" autoCapitalize="none" mono />
            </Field>
          </>
        )}

        <Field label="Schedule (cron)" optional hint="minute hour day month weekday — predicts the next expected run.">
          <Input value={cron} onChangeText={setCron} placeholder="0 2 * * *" autoCapitalize="none" mono />
          <View style={styles.presets}>
            {CRON_PRESETS.map((p) => (
              <Pressable key={p.value} onPress={() => setCron(p.value)} style={[styles.preset, cron === p.value && styles.presetActive]}>
                <Text style={[styles.presetText, cron === p.value && { color: colors.blueText }]}>{p.label}</Text>
              </Pressable>
            ))}
          </View>
        </Field>

        <View style={{ flexDirection: 'row', gap: 10 }}>
          <View style={{ flex: 1 }}>
            <Field label="Warning after (h)" optional>
              <Input value={warn} onChangeText={setWarn} placeholder={String(DEFAULT_WARNING_HOURS)} keyboardType="number-pad" />
            </Field>
          </View>
          <View style={{ flex: 1 }}>
            <Field label="Critical after (h)" optional>
              <Input value={crit} onChangeText={setCrit} placeholder={String(DEFAULT_CRITICAL_HOURS)} keyboardType="number-pad" />
            </Field>
          </View>
        </View>
        <Text style={[styles.hint, thresholdError ? { color: colors.redLight } : null]}>
          {thresholdError || 'Hours without a successful backup before the task turns warning / critical. Leave empty for defaults.'}
        </Text>
        {error ? <Text style={[styles.hint, { color: colors.redLight, marginTop: 8 }]}>{error}</Text> : null}
      </Sheet>

      <OptionSheet
        visible={visible && pickerOpen}
        title="Device"
        allLabel="Select device…"
        options={devices.map((d) => ({ value: d.id, label: d.name || d.id }))}
        selected={deviceId ? [deviceId] : []}
        onChange={(v) => setDeviceId(v[0] ?? '')}
        onClose={() => setPickerOpen(false)}
      />
    </>
  );
}

const styles = StyleSheet.create({
  select: {
    backgroundColor: colors.field,
    borderWidth: 1,
    borderColor: colors.line,
    borderRadius: 10,
    paddingHorizontal: 12,
    paddingVertical: 13,
  },
  selectText: { color: colors.text, fontSize: 15 },
  presets: { flexDirection: 'row', flexWrap: 'wrap', gap: 6, marginTop: 8 },
  preset: { borderWidth: 1, borderColor: colors.line, borderRadius: 8, paddingHorizontal: 10, paddingVertical: 6 },
  presetActive: { borderColor: 'rgba(59,130,246,0.6)', backgroundColor: 'rgba(59,130,246,0.10)' },
  presetText: { color: colors.textSecondary, fontSize: 12.5 },
  hint: { color: colors.textMuted, fontSize: 12, marginTop: -4, lineHeight: 17 },
});
