import { AlertTriangle, CheckCircle2, Info, OctagonAlert } from 'lucide-react';

type Tone = 'nominal' | 'active' | 'warning' | 'danger' | 'neutral';

interface StatusIndicatorProps {
  tone: Tone;
  label: string;
  compact?: boolean;
}

const TONE_MAP: Record<Tone, { text: string; icon: typeof CheckCircle2 }> = {
  nominal: { text: 'text-[#15803D]', icon: CheckCircle2 },
  active: { text: 'text-[#0D9488]', icon: Info },
  warning: { text: 'text-[#B45309]', icon: AlertTriangle },
  danger: { text: 'text-[#C81E1E]', icon: OctagonAlert },
  neutral: { text: 'text-[#52627A]', icon: Info },
};

export function StatusIndicator({ tone, label, compact = false }: StatusIndicatorProps) {
  const { text, icon: Icon } = TONE_MAP[tone];
  return (
    <span className={`inline-flex items-center gap-1.5 font-medium whitespace-nowrap ${compact ? 'text-xs' : 'text-[13px]'} ${text}`}>
      <Icon className={compact ? 'h-3.5 w-3.5 shrink-0' : 'h-4 w-4 shrink-0'} strokeWidth={1.9} aria-hidden="true" />
      <span>{label}</span>
    </span>
  );
}
