import { File } from 'expo-file-system';

import { env } from './env';
import { supabase } from './supabase';
import type {
  BudgetsOverview,
  BudgetSuggestion,
  Category,
  ConfirmResult,
  Dashboard,
  Profile,
  ProposalEdits,
  RecurringInput,
  RecurringList,
  RecurringRule,
  Report,
  ReportList,
  ReportSummary,
  ReportType,
  Transaction,
  TransactionFilters,
  TransactionInput,
  TransactionPage,
  TransactionType,
} from './types';

export class ApiError extends Error {
  constructor(
    public readonly status: number,
    message: string,
  ) {
    super(message);
  }
}

export function detailMessage(body: unknown, status: number): string {
  const detail = (body as { detail?: unknown } | null)?.detail;
  if (typeof detail === 'string') return detail;
  if (Array.isArray(detail)) return 'Nieprawidłowe dane formularza';
  return `Błąd serwera (${status})`;
}

async function request<T>(path: string, init: RequestInit = {}): Promise<T> {
  const { data } = await supabase.auth.getSession();
  const token = data.session?.access_token;
  const res = await fetch(`${env.apiUrl}${path}`, {
    ...init,
    headers: {
      'Content-Type': 'application/json',
      ...(token ? { Authorization: `Bearer ${token}` } : {}),
      ...init.headers,
    },
  });
  if (res.status === 204) return undefined as T;
  const body: unknown = await res.json().catch(() => null);
  if (!res.ok) throw new ApiError(res.status, detailMessage(body, res.status));
  return body as T;
}

async function upload<T>(path: string, form: FormData): Promise<T> {
  const { data } = await supabase.auth.getSession();
  const token = data.session?.access_token;
  const res = await fetch(`${env.apiUrl}${path}`, {
    method: 'POST',
    body: form,
    headers: token ? { Authorization: `Bearer ${token}` } : {},
  });
  const body: unknown = await res.json().catch(() => null);
  if (!res.ok) throw new ApiError(res.status, detailMessage(body, res.status));
  return body as T;
}

function query(params: Record<string, string | number | undefined>): string {
  const entries = Object.entries(params).filter(
    (e): e is [string, string | number] => e[1] !== undefined && e[1] !== '',
  );
  return entries.length ? `?${new URLSearchParams(entries.map(([k, v]) => [k, String(v)]))}` : '';
}

export const api = {
  me: () => request<Profile>('/me'),
  updateMe: (input: { display_name: string }) =>
    request<Profile>('/me', { method: 'PATCH', body: JSON.stringify(input) }),
  setOpeningBalance: (input: { amount: string; as_of: string }) =>
    request<Profile>('/me/opening-balance', { method: 'PUT', body: JSON.stringify(input) }),
  clearOpeningBalance: () => request<Profile>('/me/opening-balance', { method: 'DELETE' }),
  deleteAccount: () => request<void>('/me', { method: 'DELETE' }),
  acceptConsent: (default_currency: string) =>
    request<Profile>('/me/consent', {
      method: 'POST',
      body: JSON.stringify({ accepted: true, default_currency }),
    }),
  categories: (kind?: TransactionType) => request<Category[]>(`/categories${query({ kind })}`),
  transactions: (filters: TransactionFilters, cursor?: string) =>
    request<TransactionPage>(`/transactions${query({ ...filters, cursor, limit: 50 })}`),
  transaction: (id: string) => request<Transaction>(`/transactions/${id}`),
  createTransaction: (input: TransactionInput) =>
    request<Transaction>('/transactions', { method: 'POST', body: JSON.stringify(input) }),
  updateTransaction: (id: string, input: Partial<TransactionInput>) =>
    request<Transaction>(`/transactions/${id}`, { method: 'PATCH', body: JSON.stringify(input) }),
  deleteTransaction: (id: string) => request<void>(`/transactions/${id}`, { method: 'DELETE' }),
  confirmProposal: ({ id, edits }: { id: string; edits?: ProposalEdits }) =>
    request<ConfirmResult>(`/proposals/${id}/confirm`, {
      method: 'POST',
      ...(edits ? { body: JSON.stringify(edits) } : {}),
    }),
  budgets: (month?: string) => request<BudgetsOverview>(`/budgets${query({ month })}`),
  budgetSuggestions: () => request<BudgetSuggestion[]>('/budgets/suggestions'),
  saveBudget: ({ categoryId, amount }: { categoryId: string; amount: string }) =>
    request<unknown>(`/budgets/${categoryId}`, {
      method: 'PUT',
      body: JSON.stringify({ amount }),
    }),
  deleteBudget: (categoryId: string) =>
    request<void>(`/budgets/${categoryId}`, { method: 'DELETE' }),
  dashboard: (month?: string) => request<Dashboard>(`/dashboard${query({ month })}`),
  recurringList: () => request<RecurringList>('/recurring'),
  recurring: (id: string) => request<RecurringRule>(`/recurring/${id}`),
  createRecurring: (input: RecurringInput) =>
    request<RecurringRule>('/recurring', { method: 'POST', body: JSON.stringify(input) }),
  updateRecurring: (id: string, input: Partial<RecurringInput> & { active?: boolean }) =>
    request<RecurringRule>(`/recurring/${id}`, { method: 'PATCH', body: JSON.stringify(input) }),
  deleteRecurring: (id: string) => request<void>(`/recurring/${id}`, { method: 'DELETE' }),
  reports: (type: ReportType) => request<ReportList>(`/reports${query({ type })}`),
  report: (type: ReportType, key: string) => request<Report>(`/reports/${type}/${key}`),
  reportSummary: (type: ReportType, key: string) =>
    request<ReportSummary>(`/reports/${type}/${key}/summary`),
  rejectProposal: (id: string) => request<unknown>(`/proposals/${id}/reject`, { method: 'POST' }),
  transcribe: (uri: string) => {
    const form = new FormData();
    form.append('audio', new File(uri));
    return upload<{ text: string }>('/chat/transcribe', form);
  },
};
