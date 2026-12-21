import React, { type ReactNode } from 'react';
import {
  ActivityIndicator,
  KeyboardAvoidingView,
  Modal,
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  Switch,
  Text,
  TextInput,
  View,
  type PressableProps,
  type StyleProp,
  type TextInputProps,
  type ViewStyle,
} from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { AlertTriangle, ChevronLeft, ChevronRight, X, type LucideIcon } from 'lucide-react-native';
import { colors, radius } from '../theme';
import { STATUS_STYLE, type Health } from '../lib/status';

/* ───────────── Card ───────────── */

export function Card({ children, style }: { children: ReactNode; style?: StyleProp<ViewStyle> }) {
  return <View style={[s.card, style]}>{children}</View>;
}

export function CardHeader({ title, Icon, right }: { title: string; Icon?: LucideIcon; right?: ReactNode }) {
  return (
    <View style={s.cardHeader}>
      <View style={s.row}>
        {Icon && <Icon size={16} color={colors.blueLight} />}
        <Text style={s.cardTitle}>{title}</Text>
      </View>
      {right}
    </View>
  );
}

export function SectionTitle({ children, right }: { children: ReactNode; right?: ReactNode }) {
  return (
    <View style={s.sectionTitleRow}>
      <Text style={s.sectionTitle}>{children}</Text>
      {right}
    </View>
  );
}

/* ───────────── Buttons ───────────── */

type Variant = 'primary' | 'secondary' | 'ghost' | 'danger' | 'warning';

interface ButtonProps extends Omit<PressableProps, 'children' | 'style'> {
  title: string;
  Icon?: LucideIcon;
  variant?: Variant;
  size?: 'sm' | 'md';
  loading?: boolean;
  style?: StyleProp<ViewStyle>;
}

const VARIANT_BG: Record<Variant, string> = {
  primary: colors.primary,
  secondary: colors.surface2,
  ghost: 'transparent',
  danger: '#dc2626',
  warning: '#ca8a04',
};

export function Button({ title, Icon, variant = 'primary', size = 'md', loading, disabled, style, ...rest }: ButtonProps) {
  const fg = variant === 'ghost' || variant === 'secondary' ? colors.textSoft : '#fff';
  return (
    <Pressable
      disabled={disabled || loading}
      android_ripple={{ color: 'rgba(255,255,255,0.12)', borderless: false }}
      style={({ pressed }) => [
        s.btn,
        size === 'sm' ? s.btnSm : s.btnMd,
        { backgroundColor: VARIANT_BG[variant] },
        variant === 'secondary' && { borderWidth: 1, borderColor: colors.line },
        (disabled || loading) && { opacity: 0.5 },
        pressed && Platform.OS === 'ios' && { opacity: 0.8 },
        style,
      ]}
      {...rest}
    >
      {loading ? (
        <ActivityIndicator size="small" color={fg} />
      ) : (
        <>
          {Icon && <Icon size={size === 'sm' ? 14 : 16} color={fg} />}
          <Text style={[s.btnText, size === 'sm' && { fontSize: 13 }, { color: fg }]}>{title}</Text>
        </>
      )}
    </Pressable>
  );
}

export function IconButton({
  Icon,
  label,
  onPress,
  tone = 'default',
  size = 18,
  active,
}: {
  Icon: LucideIcon;
  label: string;
  onPress: () => void;
  tone?: 'default' | 'danger';
  size?: number;
  active?: boolean;
}) {
  return (
    <Pressable
      onPress={onPress}
      accessibilityLabel={label}
      hitSlop={6}
      android_ripple={{ color: 'rgba(255,255,255,0.12)', borderless: true, radius: 20 }}
      style={[s.iconBtn, active && { backgroundColor: colors.primary }]}
    >
      <Icon size={size} color={active ? '#fff' : tone === 'danger' ? colors.redLight : colors.textSecondary} />
    </Pressable>
  );
}

/* ───────────── Status ───────────── */

export function StatusBadge({ status }: { status: Health }) {
  const st = STATUS_STYLE[status];
  return (
    <View style={[s.badge, { backgroundColor: st.bg, borderColor: st.ring }]}>
      <View style={[s.badgeDot, { backgroundColor: st.color }]} />
      <Text style={[s.badgeText, { color: st.text }]}>{st.label}</Text>
    </View>
  );
}

export function StatusDot({ status, size = 8 }: { status: Health; size?: number }) {
  return <View style={{ width: size, height: size, borderRadius: size / 2, backgroundColor: STATUS_STYLE[status].color }} />;
}

/* ───────────── Filter chip ───────────── */

export function FilterChip({
  label,
  value,
  Icon,
  active,
  onPress,
}: {
  label: string;
  value?: string;
  Icon?: LucideIcon;
  active?: boolean;
  onPress: () => void;
}) {
  return (
    <Pressable
      onPress={onPress}
      android_ripple={{ color: 'rgba(255,255,255,0.08)' }}
      style={[s.chip, active && s.chipActive]}
    >
      {Icon && <Icon size={14} color={active ? colors.blueText : colors.textSecondary} />}
      <Text style={[s.chipText, active && { color: colors.blueText }]} numberOfLines={1}>
        {value ?? label}
      </Text>
    </Pressable>
  );
}

/* ───────────── Inputs ───────────── */

export function Field({ label, hint, optional, error, children }: { label: string; hint?: string; optional?: boolean; error?: string; children: ReactNode }) {
  return (
    <View style={{ marginBottom: 14 }}>
      <Text style={s.fieldLabel}>
        {label}
        {optional && <Text style={{ color: colors.textFaint, fontWeight: '400' }}> · optional</Text>}
      </Text>
      {children}
      {error ? <Text style={s.fieldError}>{error}</Text> : hint ? <Text style={s.fieldHint}>{hint}</Text> : null}
    </View>
  );
}

export function Input(props: TextInputProps & { mono?: boolean }) {
  const { mono, style, ...rest } = props;
  return (
    <TextInput
      placeholderTextColor={colors.textFaint}
      selectionColor={colors.blueLight}
      style={[s.input, mono && { fontFamily: 'monospace' }, style]}
      {...rest}
    />
  );
}

export function Toggle({ value, onValueChange }: { value: boolean; onValueChange: (v: boolean) => void }) {
  return (
    <Switch
      value={value}
      onValueChange={onValueChange}
      trackColor={{ false: colors.lineStrong, true: colors.primary }}
      thumbColor="#fff"
    />
  );
}

/* ───────────── Empty / error ───────────── */

export function EmptyState({ Icon, title, description, action }: { Icon: LucideIcon; title: string; description?: string; action?: ReactNode }) {
  return (
    <View style={s.empty}>
      <View style={s.emptyIcon}>
        <Icon size={22} color={colors.textSecondary} />
      </View>
      <Text style={s.emptyTitle}>{title}</Text>
      {description && <Text style={s.emptyDesc}>{description}</Text>}
      {action && <View style={{ marginTop: 12 }}>{action}</View>}
    </View>
  );
}

export function ErrorBanner({ message, onRetry }: { message: string; onRetry: () => void }) {
  return (
    <View style={s.errorBanner}>
      <AlertTriangle size={16} color={colors.redLight} />
      <Text style={s.errorText} numberOfLines={2}>{message}</Text>
      <Pressable onPress={onRetry} hitSlop={8}>
        <Text style={{ color: colors.blueLight, fontSize: 13, fontWeight: '600' }}>Retry</Text>
      </Pressable>
    </View>
  );
}

/* ───────────── Pagination ───────────── */

export function Pagination({ page, pages, total, noun, onPage }: { page: number; pages: number; total: number; noun: string; onPage: (p: number) => void }) {
  if (total === 0) return null;
  return (
    <View style={s.pagination}>
      <Text style={s.paginationText}>{total} {noun}</Text>
      {pages > 1 && (
        <View style={s.row}>
          <Pressable disabled={page <= 1} onPress={() => onPage(page - 1)} style={[s.pageBtn, page <= 1 && { opacity: 0.35 }]} hitSlop={6}>
            <ChevronLeft size={16} color={colors.textSoft} />
          </Pressable>
          <Text style={[s.paginationText, { minWidth: 48, textAlign: 'center' }]}>{page} / {pages}</Text>
          <Pressable disabled={page >= pages} onPress={() => onPage(page + 1)} style={[s.pageBtn, page >= pages && { opacity: 0.35 }]} hitSlop={6}>
            <ChevronRight size={16} color={colors.textSoft} />
          </Pressable>
        </View>
      )}
    </View>
  );
}

/* ───────────── Bottom sheet ───────────── */

export function Sheet({
  visible,
  title,
  subtitle,
  onClose,
  children,
  footer,
}: {
  visible: boolean;
  title: string;
  subtitle?: string;
  onClose: () => void;
  children: ReactNode;
  footer?: ReactNode;
}) {
  const insets = useSafeAreaInsets();
  return (
    <Modal visible={visible} transparent animationType="slide" statusBarTranslucent onRequestClose={onClose}>
      <KeyboardAvoidingView behavior={Platform.OS === 'ios' ? 'padding' : 'height'} style={{ flex: 1 }}>
        <Pressable style={s.backdrop} onPress={onClose} />
        <View style={[s.sheet, { paddingBottom: Math.max(insets.bottom, 16) }]}>
          <View style={s.sheetHandle} />
          <View style={s.sheetHeader}>
            <View style={{ flex: 1 }}>
              <Text style={s.sheetTitle}>{title}</Text>
              {subtitle && <Text style={s.sheetSubtitle} numberOfLines={1}>{subtitle}</Text>}
            </View>
            <IconButton Icon={X} label="Close" onPress={onClose} />
          </View>
          <ScrollView style={{ flexGrow: 0 }} contentContainerStyle={{ paddingHorizontal: 20, paddingBottom: 8 }} keyboardShouldPersistTaps="handled">
            {children}
          </ScrollView>
          {footer && <View style={s.sheetFooter}>{footer}</View>}
        </View>
      </KeyboardAvoidingView>
    </Modal>
  );
}

export function ConfirmSheet({
  visible,
  title,
  message,
  confirmLabel = 'Delete',
  tone = 'danger',
  busy,
  error,
  onConfirm,
  onClose,
}: {
  visible: boolean;
  title: string;
  message: ReactNode;
  confirmLabel?: string;
  tone?: 'danger' | 'warning';
  busy?: boolean;
  error?: string;
  onConfirm: () => void;
  onClose: () => void;
}) {
  const tint = tone === 'danger' ? colors.redLight : colors.yellow;
  return (
    <Sheet
      visible={visible}
      title={title}
      onClose={onClose}
      footer={
        <>
          <Button title="Cancel" variant="secondary" onPress={onClose} disabled={busy} style={{ flex: 1 }} />
          <Button title={confirmLabel} variant={tone} onPress={onConfirm} loading={busy} style={{ flex: 1 }} />
        </>
      }
    >
      <View style={[s.row, { alignItems: 'flex-start', gap: 12 }]}>
        <View style={[s.confirmIcon, { backgroundColor: tone === 'danger' ? 'rgba(239,68,68,0.12)' : 'rgba(234,179,8,0.12)' }]}>
          <AlertTriangle size={18} color={tint} />
        </View>
        <Text style={{ color: colors.textSoft, fontSize: 14, lineHeight: 21, flex: 1 }}>{message}</Text>
      </View>
      {error ? <Text style={[s.fieldError, { marginTop: 12 }]}>{error}</Text> : null}
    </Sheet>
  );
}

/** Option list inside a sheet: single select, or multi select when `multi`. Empty selection = all. */
export function OptionSheet<T extends string>({
  visible,
  title,
  allLabel,
  options,
  selected,
  multi,
  onChange,
  onClose,
}: {
  visible: boolean;
  title: string;
  allLabel: string;
  options: { value: T; label: string; color?: string }[];
  selected: T[];
  multi?: boolean;
  onChange: (v: T[]) => void;
  onClose: () => void;
}) {
  const isAll = selected.length === 0;
  const pick = (v: T) => {
    if (!multi) {
      onChange([v]);
      onClose();
      return;
    }
    onChange(selected.includes(v) ? selected.filter((x) => x !== v) : [...selected, v]);
  };
  return (
    <Sheet
      visible={visible}
      title={title}
      onClose={onClose}
      footer={multi ? <Button title="Done" onPress={onClose} style={{ flex: 1 }} /> : undefined}
    >
      <OptionRow label={allLabel} checked={isAll} onPress={() => { onChange([]); if (!multi) onClose(); }} />
      <View style={{ height: 1, backgroundColor: colors.line, marginVertical: 4 }} />
      {options.map((o) => (
        <OptionRow key={o.value} label={o.label} color={o.color} checked={selected.includes(o.value)} onPress={() => pick(o.value)} multi={multi} />
      ))}
    </Sheet>
  );
}

function OptionRow({ label, checked, onPress, color, multi = true }: { label: string; checked: boolean; onPress: () => void; color?: string; multi?: boolean }) {
  return (
    <Pressable onPress={onPress} android_ripple={{ color: 'rgba(255,255,255,0.06)' }} style={s.optionRow}>
      <View style={[multi ? s.checkbox : s.radio, checked && { backgroundColor: colors.primary, borderColor: colors.primary }]}>
        {checked && <View style={multi ? s.checkMark : s.radioDot} />}
      </View>
      {color && <View style={{ width: 8, height: 8, borderRadius: 4, backgroundColor: color }} />}
      <Text style={[s.optionText, checked && { color: colors.text }]} numberOfLines={1}>{label}</Text>
    </Pressable>
  );
}

/* ───────────── Styles ───────────── */

export const s = StyleSheet.create({
  row: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  card: {
    backgroundColor: colors.surface,
    borderWidth: 1,
    borderColor: colors.line,
    borderRadius: radius.md,
  },
  cardHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 16,
    paddingVertical: 14,
    borderBottomWidth: 1,
    borderBottomColor: colors.line,
  },
  cardTitle: { color: colors.text, fontSize: 15, fontWeight: '700' },
  sectionTitleRow: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', marginBottom: 10, marginTop: 8 },
  sectionTitle: { color: colors.text, fontSize: 16, fontWeight: '700' },

  btn: { flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 6, borderRadius: 10, overflow: 'hidden' },
  btnMd: { paddingHorizontal: 16, paddingVertical: 11 },
  btnSm: { paddingHorizontal: 12, paddingVertical: 8 },
  btnText: { fontSize: 14, fontWeight: '600' },
  iconBtn: { width: 38, height: 38, borderRadius: 10, alignItems: 'center', justifyContent: 'center' },

  badge: { flexDirection: 'row', alignItems: 'center', gap: 5, borderWidth: 1, borderRadius: radius.pill, paddingHorizontal: 8, paddingVertical: 2.5 },
  badgeDot: { width: 6, height: 6, borderRadius: 3 },
  badgeText: { fontSize: 11, fontWeight: '600' },

  chip: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    backgroundColor: colors.surface,
    borderWidth: 1,
    borderColor: colors.line,
    borderRadius: 10,
    paddingHorizontal: 12,
    paddingVertical: 9,
    maxWidth: 190,
    overflow: 'hidden',
  },
  chipActive: { borderColor: 'rgba(59,130,246,0.55)', backgroundColor: 'rgba(59,130,246,0.10)' },
  chipText: { color: colors.textSoft, fontSize: 13, fontWeight: '500', flexShrink: 1 },

  fieldLabel: { color: colors.textSoft, fontSize: 13, fontWeight: '600', marginBottom: 6 },
  fieldHint: { color: colors.textMuted, fontSize: 12, marginTop: 5 },
  fieldError: { color: colors.redLight, fontSize: 12, marginTop: 5 },
  input: {
    backgroundColor: colors.field,
    borderWidth: 1,
    borderColor: colors.line,
    borderRadius: 10,
    color: colors.text,
    paddingHorizontal: 12,
    paddingVertical: 11,
    fontSize: 15,
  },

  empty: { alignItems: 'center', paddingVertical: 40, paddingHorizontal: 24 },
  emptyIcon: { width: 48, height: 48, borderRadius: 12, backgroundColor: 'rgba(42,48,64,0.6)', alignItems: 'center', justifyContent: 'center', marginBottom: 10 },
  emptyTitle: { color: colors.textSoft, fontSize: 15, fontWeight: '600' },
  emptyDesc: { color: colors.textMuted, fontSize: 13, textAlign: 'center', marginTop: 4, lineHeight: 19 },

  errorBanner: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    backgroundColor: 'rgba(239,68,68,0.10)',
    borderWidth: 1,
    borderColor: 'rgba(239,68,68,0.30)',
    borderRadius: radius.md,
    paddingHorizontal: 14,
    paddingVertical: 12,
    marginBottom: 12,
  },
  errorText: { color: '#fca5a5', fontSize: 13, flex: 1 },

  pagination: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', paddingVertical: 14 },
  paginationText: { color: colors.textMuted, fontSize: 13 },
  pageBtn: { width: 36, height: 36, borderRadius: 10, borderWidth: 1, borderColor: colors.line, backgroundColor: colors.surface, alignItems: 'center', justifyContent: 'center' },

  backdrop: { ...StyleSheet.absoluteFill, backgroundColor: 'rgba(0,0,0,0.6)' },
  sheet: {
    marginTop: 'auto',
    backgroundColor: colors.surface,
    borderTopLeftRadius: 20,
    borderTopRightRadius: 20,
    borderWidth: 1,
    borderColor: colors.line,
    maxHeight: '88%',
  },
  sheetHandle: { alignSelf: 'center', width: 40, height: 4, borderRadius: 2, backgroundColor: colors.lineStrong, marginTop: 10 },
  sheetHeader: { flexDirection: 'row', alignItems: 'center', paddingLeft: 20, paddingRight: 10, paddingTop: 8, paddingBottom: 12 },
  sheetTitle: { color: colors.text, fontSize: 17, fontWeight: '700' },
  sheetSubtitle: { color: colors.textMuted, fontSize: 12, marginTop: 2, fontFamily: 'monospace' },
  sheetFooter: { flexDirection: 'row', gap: 10, paddingHorizontal: 20, paddingTop: 12, borderTopWidth: 1, borderTopColor: colors.line },
  confirmIcon: { width: 36, height: 36, borderRadius: 10, alignItems: 'center', justifyContent: 'center' },

  optionRow: { flexDirection: 'row', alignItems: 'center', gap: 12, paddingVertical: 13, paddingHorizontal: 4 },
  optionText: { color: colors.textSoft, fontSize: 15, flex: 1 },
  checkbox: { width: 20, height: 20, borderRadius: 5, borderWidth: 1.5, borderColor: colors.lineStrong, alignItems: 'center', justifyContent: 'center' },
  checkMark: { width: 9, height: 5, borderLeftWidth: 2, borderBottomWidth: 2, borderColor: '#fff', transform: [{ rotate: '-45deg' }], marginTop: -2 },
  radio: { width: 20, height: 20, borderRadius: 10, borderWidth: 1.5, borderColor: colors.lineStrong, alignItems: 'center', justifyContent: 'center' },
  radioDot: { width: 8, height: 8, borderRadius: 4, backgroundColor: '#fff' },
});
