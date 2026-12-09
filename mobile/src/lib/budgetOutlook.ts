import type Ionicons from '@expo/vector-icons/Ionicons';
import type { ComponentProps } from 'react';

import { status } from '@/components/theme';

import type { BudgetStatus } from './types';

export type Outlook = 'ok' | 'near' | 'risk' | 'exceeded';

export const OUTLOOK: Record<
  Outlook,
  { label: string; icon: ComponentProps<typeof Ionicons>['name']; color: string }
> = {
  ok: { label: 'W limicie', icon: 'checkmark-circle', color: status.ok },
  near: { label: 'Blisko limitu', icon: 'alert-circle', color: status.warning },
  risk: { label: 'Może przekroczyć', icon: 'alert-circle', color: status.warning },
  exceeded: { label: 'Przekroczony', icon: 'close-circle', color: status.exceeded },
};

export function outlookOf(budget: {
  status: BudgetStatus;
  limit: string;
  forecast_typical?: string | null;
}): Outlook {
  if (budget.status === 'exceeded') return 'exceeded';
  if (budget.forecast_typical != null) {
    return Number(budget.forecast_typical) > Number(budget.limit) ? 'risk' : 'ok';
  }
  return budget.status === 'warning' ? 'near' : 'ok';
}
