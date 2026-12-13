import { auth } from '../../lib/firebase.ts';

export async function futureApiFetch<T>(
  path: string,
  options: RequestInit = {}
): Promise<T> {
  const token = auth.currentUser ? await auth.currentUser.getIdToken() : '';
  const headers: Record<string, string> = {
    'Content-Type': 'application/json',
    ...((options.headers as Record<string, string>) || {}),
  };
  if (token) {
    headers.Authorization = `Bearer ${token}`;
  }
  const res = await fetch(`/api/future${path}`, {
    ...options,
    headers,
  });
  const data = await res.json().catch(() => ({}));
  if (!res.ok) {
    throw new Error(data.error || `Permintaan gagal (${res.status})`);
  }
  return data as T;
}

export function formatIdr(amount: number): string {
  const num = Number(amount) || 0;
  return new Intl.NumberFormat('id-ID', {
    style: 'currency',
    currency: 'IDR',
    maximumFractionDigits: 0,
  }).format(num);
}

export interface FutureSettingsData {
  id: number;
  moduleKey: string;
  brandName: string;
  slogan: string;
  parentCompany: string;
  primaryColor: string;
  electricBlueColor: string;
  emeraldColor: string;
  themePreset: string;
  customCategoriesJson: Array<{
    id: string;
    group: 'planner' | 'knowledge' | 'collection' | 'calendar';
    name: string;
    color: string;
  }>;
  customMenusJson: Array<{
    id: string;
    label: string;
    targetModule: string;
    iconName: string;
    isActive: boolean;
  }>;
  customChartsJson: Array<{
    id: string;
    title: string;
    metricSource: string;
    chartMode: '3d' | '2d';
    color: string;
    isActive: boolean;
  }>;
}

export interface FutureCustomModule {
  id: number;
  moduleSlug: string;
  title: string;
  subtitle: string;
  iconName: string;
  imageUrl: string;
  primaryColor: string;
  themeStyle: string;
  sortOrder: number;
  roleAccess: 'all' | 'authenticated' | 'admin';
  isActive: boolean;
  isPublished: boolean;
  pagesJson: Array<{
    id: string;
    title: string;
    description: string;
    features: Array<{
      id: string;
      title: string;
      kind: 'text' | 'checklist' | 'metric_card' | 'link_box' | 'embed_note';
      body: string;
      accentColor: string;
      actionUrl?: string;
    }>;
  }>;
}

export interface FutureDream {
  id: number;
  title: string;
  category: string;
  photoUrl: string;
  targetMilestone: string;
  deadlineDate: string;
  progressPercent: number;
  status: string;
  journeyNotes: string;
  updatedAt: string;
}

export interface FuturePlan {
  id: number;
  category: string;
  title: string;
  description: string;
  targetDate: string;
  priority: 'high' | 'medium' | 'low';
  status: 'planned' | 'in_progress' | 'completed';
  milestonesJson: Array<{ id: string; label: string; done: boolean }>;
  sortOrder: number;
}

export interface FutureBusinessItem {
  id: number;
  entryKind: string;
  title: string;
  industry: string;
  capitalIdr: number;
  revenueIdr: number;
  expenseIdr: number;
  salesTargetIdr: number;
  marketingStrategy: string;
  customerNotes: string;
  productsJson: Array<{ name: string; priceIdr: number; costIdr: number; unit: string }>;
  growthNotes: string;
  isTemplate: boolean;
  recordMonth: string;
}

export interface FutureFinancialRecord {
  id: number;
  recordType: 'income' | 'expense' | 'saving' | 'budget' | 'debt' | 'receivable' | 'wealth_target';
  category: string;
  title: string;
  amountIdr: number;
  recordDate: string;
  dueDate: string;
  notes: string;
  isSettled: boolean;
}

export interface FutureKnowledgeItem {
  id: number;
  slug: string;
  category: string;
  title: string;
  summary: string;
  body: string;
  mediaType: 'article' | 'image' | 'video' | 'audio';
  imageUrl: string;
  mediaUrl: string;
  authorName: string;
  createdAt: string;
}

export interface FutureCalendarEvent {
  id: number;
  title: string;
  eventCategory: string;
  eventDate: string;
  eventTime: string;
  timezone: string;
  reminderMinutesBefore: number;
  notes: string;
  isDone: boolean;
}

export interface FutureProductivityEntry {
  id: number;
  entryType: 'todo' | 'daily_note' | 'idea_book' | 'success_journal' | 'priority' | 'target_weekly' | 'target_monthly';
  title: string;
  content: string;
  priority: 'high' | 'medium' | 'low';
  dueDate: string;
  isCompleted: boolean;
  updatedAt: string;
}

export interface FutureSkillProgress {
  id: number;
  trackSlug: string;
  completedLessonsJson: string[];
  quizScore: number;
  passed: boolean;
  certificateCode: string;
}

export interface FutureCollectionBox {
  id: number;
  title: string;
  category: string;
  description: string;
  color: string;
  isFavorite: boolean;
}

export interface FutureCollectionItem {
  id: number;
  boxId: number;
  title: string;
  category: string;
  content: string;
  imageUrl: string;
  documentUrl: string;
  documentName: string;
  isFavorite: boolean;
}

export interface FutureCalculatorDef {
  id: number;
  slug: string;
  name: string;
  category: string;
  description: string;
  inputsJson: Array<{ key: string; label: string; defaultVal: number; unit: string }>;
  formulaExpr: string;
  resultUnit: string;
}

export interface FutureDocument {
  id: number;
  docType: string;
  title: string;
  content: string;
  aiDraft: string;
  shareToken: string;
  isPublicShared: boolean;
  updatedAt: string;
}

export interface FutureOverviewResponse {
  metrics: {
    dreamsTotal: number;
    achievedDreams: number;
    dreamAvgPct: number;
    plansTotal: number;
    completedPlans: number;
    plansPct: number;
    businessCount: number;
    businessCapitalIdr: number;
    businessRevenueIdr: number;
    businessExpenseIdr: number;
    businessNetProfitIdr: number;
    businessSalesTargetIdr: number;
    businessTargetPct: number;
    totalIncomeIdr: number;
    totalExpenseIdr: number;
    netCashflowIdr: number;
    totalSavingsIdr: number;
    monthlyBudgetIdr: number;
    totalDebtIdr: number;
    totalReceivableIdr: number;
    wealthTargetIdr: number;
    wealthProgressPct: number;
    todosTotal: number;
    completedTodos: number;
    productivityPct: number;
    notesAndJournalsTotal: number;
    skillsStarted: number;
    passedSkills: number;
    collectionBoxesTotal: number;
    collectionItemsTotal: number;
    documentsTotal: number;
    upcomingEventsCount: number;
  };
  analyticsPillars: Array<{ key: string; label: string; value: number; unit: string; count: number }>;
  categoryCounts: Array<{ category: string; total: number; completed: number; pct: number }>;
  monthlySeries: Array<{
    month: string;
    incomeIdr: number;
    expenseIdr: number;
    bizRevenueIdr: number;
    tasksDone: number;
  }>;
  activeReminders: FutureCalendarEvent[];
  dreams: FutureDream[];
  plans: FuturePlan[];
  businesses: FutureBusinessItem[];
  finances: FutureFinancialRecord[];
  events: FutureCalendarEvent[];
  productivity: FutureProductivityEntry[];
  skills: FutureSkillProgress[];
  boxes: FutureCollectionBox[];
  boxItems: FutureCollectionItem[];
  docs: FutureDocument[];
}
