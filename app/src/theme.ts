// Same palette as the web dashboard (frontend/src/index.css + Tailwind colors).
export const colors = {
  app: '#0f1117',
  surface: '#1a1f2e',
  surface2: '#212738',
  line: '#2a3040',
  lineStrong: '#3a4256',
  field: '#131722',

  text: '#f3f4f6',
  textSoft: '#d1d5db',
  textSecondary: '#9ca3af',
  textMuted: '#6b7280',
  textFaint: '#4b5563',

  primary: '#2563eb',
  primarySoft: 'rgba(59,130,246,0.15)',
  blueLight: '#60a5fa',
  blueText: '#93c5fd',

  green: '#22c55e',
  greenLight: '#4ade80',
  yellow: '#facc15',
  yellowLight: '#facc15',
  red: '#ef4444',
  redLight: '#f87171',

  // Legacy aliases (kept for any remaining usage)
  bgPrimary: '#0f1117',
  bgSecondary: '#1a1f2e',
  bgTertiary: '#2a3040',
  textPrimary: '#f3f4f6',
  border: '#2a3040',
  success: '#22c55e',
  warning: '#facc15',
  critical: '#ef4444',
} as const;

export const radius = { sm: 8, md: 12, lg: 16, pill: 999 } as const;

export type StatusColor = 'healthy' | 'warning' | 'critical';

export const statusColor: Record<StatusColor, string> = {
  healthy: colors.green,
  warning: colors.yellow,
  critical: colors.red,
};
