import { count, desc, eq } from 'drizzle-orm';
import { db } from '../db/index.ts';
import {
  futureBusinessItems,
  futureCalculators,
  futureCalendarEvents,
  futureCollectionBoxes,
  futureCollectionItems,
  futureCustomModules,
  futureDocuments,
  futureDreams,
  futureFinancialRecords,
  futureKnowledgeItems,
  futurePlans,
  futureProductivityEntries,
  futureSettings,
  futureSkillsProgress,
} from '../db/schema.ts';
import {
  FUTURE_PLANNER_CATEGORIES,
  SEED_CUSTOM_CALCULATORS,
  SEED_KNOWLEDGE_ITEMS,
} from './future-seed-data.ts';

let futureBootstrapPromise: Promise<void> | null = null;

export function validateSafeFutureUrl(
  rawUrl: string,
  options: { allowDataMedia?: boolean; maxDataLength?: number } = {}
): string {
  const trimmed = String(rawUrl || '').trim();
  if (!trimmed) return '';
  if (trimmed.startsWith('/assets/') || trimmed.startsWith('/src/assets/')) {
    return trimmed;
  }
  const maxLen = options.maxDataLength ?? 6_500_000;
  if (
    options.allowDataMedia &&
    /^data:(image\/(png|jpeg|jpg|webp|gif|svg\+xml)|video\/(mp4|webm)|audio\/(mpeg|mp3|wav|ogg|webm)|application\/(pdf|json)|text\/(plain|csv|markdown));(base64|utf8|charset=utf-8),/i.test(
      trimmed
    )
  ) {
    if (trimmed.length > maxLen) {
      throw new Error('Ukuran file melebihi batas aman 4.5 MB.');
    }
    return trimmed;
  }

  let parsed: URL;
  try {
    parsed = new URL(trimmed);
  } catch {
    throw new Error('Format URL tidak valid.');
  }
  if (!['https:', 'http:'].includes(parsed.protocol)) {
    throw new Error('Protokol URL harus HTTP atau HTTPS.');
  }
  const host = parsed.hostname.toLowerCase();
  if (
    host === 'localhost' ||
    host === '127.0.0.1' ||
    host === '0.0.0.0' ||
    host === '::1' ||
    host.endsWith('.local') ||
    host.startsWith('10.') ||
    host.startsWith('192.168.') ||
    host.startsWith('169.254.') ||
    /^172\.(1[6-9]|2\d|3[01])\./.test(host)
  ) {
    throw new Error('Host jaringan lokal atau privat tidak diizinkan.');
  }
  return parsed.toString();
}

/**
 * Pure recursive-descent math expression evaluator (NO eval(), NO new Function()).
 * Supports numbers, named variables, + - * / ^ ( ), and safe math helpers:
 * sqrt, pow, round, floor, ceil, abs, min, max, log, ln, sin, cos, tan.
 */
export function evaluateSafeFormula(
  expression: string,
  variables: Record<string, number>
): number {
  const expr = String(expression || '').trim();
  if (!expr || expr.length > 300) {
    throw new Error('Rumus kosong atau terlalu panjang.');
  }

  type Token =
    | { type: 'num'; val: number }
    | { type: 'ident'; val: string }
    | { type: 'op'; val: string }
    | { type: 'paren'; val: '(' | ')' }
    | { type: 'comma' };

  const tokens: Token[] = [];
  let i = 0;
  while (i < expr.length) {
    const ch = expr[i];
    if (/\s/.test(ch)) {
      i++;
      continue;
    }
    if (/[0-9.]/.test(ch)) {
      let numStr = '';
      while (i < expr.length && /[0-9.]/.test(expr[i])) {
        numStr += expr[i++];
      }
      const val = Number(numStr);
      if (!Number.isFinite(val)) throw new Error(`Angka tidak valid: ${numStr}`);
      tokens.push({ type: 'num', val });
      continue;
    }
    if (/[a-zA-Z_]/.test(ch)) {
      let ident = '';
      while (i < expr.length && /[a-zA-Z0-9_]/.test(expr[i])) {
        ident += expr[i++];
      }
      tokens.push({ type: 'ident', val: ident });
      continue;
    }
    if ('+-*/^%'.includes(ch)) {
      tokens.push({ type: 'op', val: ch });
      i++;
      continue;
    }
    if (ch === '(' || ch === ')') {
      tokens.push({ type: 'paren', val: ch });
      i++;
      continue;
    }
    if (ch === ',') {
      tokens.push({ type: 'comma' });
      i++;
      continue;
    }
    throw new Error(`Karakter tidak diizinkan dalam rumus: "${ch}"`);
  }

  let pos = 0;
  const peek = () => tokens[pos];
  const consume = () => tokens[pos++];

  const MATH_FUNCS: Record<string, (...args: number[]) => number> = {
    sqrt: (x) => Math.sqrt(x),
    abs: (x) => Math.abs(x),
    round: (x) => Math.round(x),
    floor: (x) => Math.floor(x),
    ceil: (x) => Math.ceil(x),
    log: (x) => Math.log10(x),
    ln: (x) => Math.log(x),
    sin: (x) => Math.sin(x),
    cos: (x) => Math.cos(x),
    tan: (x) => Math.tan(x),
    pow: (a, b) => Math.pow(a, b),
    min: (...xs) => Math.min(...xs),
    max: (...xs) => Math.max(...xs),
  };

  function parseExpression(): number {
    let left = parseTerm();
    while (peek()?.type === 'op' && (peek() as { type: 'op'; val: string }).val.match(/^[+-]$/)) {
      const op = (consume() as { type: 'op'; val: string }).val;
      const right = parseTerm();
      left = op === '+' ? left + right : left - right;
    }
    return left;
  }

  function parseTerm(): number {
    let left = parsePower();
    while (peek()?.type === 'op' && ['*', '/', '%'].includes((peek() as { type: 'op'; val: string }).val)) {
      const op = (consume() as { type: 'op'; val: string }).val;
      const right = parsePower();
      if (op === '*') left *= right;
      else if (op === '/') {
        if (right === 0) throw new Error('Pembagian dengan nol tidak diperbolehkan.');
        left /= right;
      } else {
        if (right === 0) throw new Error('Modulo dengan nol tidak diperbolehkan.');
        left %= right;
      }
    }
    return left;
  }

  function parsePower(): number {
    let base = parseUnary();
    if (peek()?.type === 'op' && (peek() as { type: 'op'; val: string }).val === '^') {
      consume();
      const exp = parsePower();
      base = Math.pow(base, exp);
    }
    return base;
  }

  function parseUnary(): number {
    const tk = peek();
    if (tk?.type === 'op' && (tk.val === '+' || tk.val === '-')) {
      consume();
      const val = parseUnary();
      return tk.val === '-' ? -val : val;
    }
    return parsePrimary();
  }

  function parsePrimary(): number {
    const tk = peek();
    if (!tk) throw new Error('Ekspresi rumus tidak lengkap.');
    if (tk.type === 'num') {
      consume();
      return tk.val;
    }
    if (tk.type === 'paren' && tk.val === '(') {
      consume();
      const val = parseExpression();
      const close = consume();
      if (!close || close.type !== 'paren' || close.val !== ')') {
        throw new Error('Kurung tutup ")" hilang dalam rumus.');
      }
      return val;
    }
    if (tk.type === 'ident') {
      consume();
      const name = tk.val;
      if (peek()?.type === 'paren' && (peek() as { type: 'paren'; val: '(' | ')' }).val === '(') {
        consume();
        const fn = MATH_FUNCS[name.toLowerCase()];
        if (!fn) throw new Error(`Fungsi matematika tidak dikenal: ${name}`);
        const args: number[] = [];
        if (!(peek()?.type === 'paren' && (peek() as { type: 'paren'; val: '(' | ')' }).val === ')')) {
          args.push(parseExpression());
          while (peek()?.type === 'comma') {
            consume();
            args.push(parseExpression());
          }
        }
        const close = consume();
        if (!close || close.type !== 'paren' || close.val !== ')') {
          throw new Error(`Kurung tutup hilang setelah fungsi ${name}.`);
        }
        return fn(...args);
      }
      if (name.toLowerCase() === 'pi') return Math.PI;
      if (name.toLowerCase() === 'e') return Math.E;
      if (Object.prototype.hasOwnProperty.call(variables, name)) {
        const v = Number(variables[name]);
        return Number.isFinite(v) ? v : 0;
      }
      throw new Error(`Variabel "${name}" tidak ditemukan pada input kalkulator.`);
    }
    throw new Error('Token rumus tidak valid.');
  }

  const result = parseExpression();
  if (pos < tokens.length) {
    throw new Error('Terdapat sisa karakter rumus yang tidak dapat diproses.');
  }
  if (!Number.isFinite(result)) {
    throw new Error('Hasil perhitungan tidak valid (NaN/Infinity).');
  }
  return result;
}

export async function ensureFutureBootstrap(): Promise<void> {
  if (futureBootstrapPromise) {
    return futureBootstrapPromise;
  }
  futureBootstrapPromise = (async () => {
    try {
      const existingSettings = await db.select().from(futureSettings).limit(1);
      if (existingSettings.length === 0) {
        await db
          .insert(futureSettings)
          .values({
            moduleKey: 'genvar_future',
            brandName: 'GENVAR FUTURE & SUCCESS CENTER',
            slogan: 'ONE WORLD. ONE VISION. UNLIMITED CREATIVITY.',
            parentCompany: 'PT GENVAR WORLD — GJTV TELEVISIÓN HD',
            primaryColor: '#1D4ED8',
            electricBlueColor: '#2563EB',
            emeraldColor: '#059669',
            themePreset: 'royal_navy_future',
          })
          .onConflictDoNothing();
      }

      const [{ totalKnowledge }] = await db
        .select({ totalKnowledge: count() })
        .from(futureKnowledgeItems);
      if (Number(totalKnowledge || 0) === 0) {
        for (const item of SEED_KNOWLEDGE_ITEMS) {
          await db
            .insert(futureKnowledgeItems)
            .values({
              slug: item.slug,
              category: item.category,
              title: item.title,
              summary: item.summary,
              body: item.body,
              mediaType: item.mediaType,
              authorName: item.authorName,
              isPublished: true,
            })
            .onConflictDoNothing();
        }
      }

      const [{ totalCalc }] = await db
        .select({ totalCalc: count() })
        .from(futureCalculators);
      if (Number(totalCalc || 0) === 0) {
        for (const calc of SEED_CUSTOM_CALCULATORS) {
          await db.insert(futureCalculators).values(calc).onConflictDoNothing();
        }
      }
    } catch (err) {
      console.error('[FUTURE] Bootstrap warning:', err);
      futureBootstrapPromise = null;
      throw err;
    }
  })();
  return futureBootstrapPromise;
}

export async function computeUserFutureOverview(userId: number) {
  const [
    dreams,
    plans,
    businesses,
    finances,
    events,
    productivity,
    skills,
    boxes,
    boxItems,
    docs,
  ] = await Promise.all([
    db.select().from(futureDreams).where(eq(futureDreams.userId, userId)).orderBy(desc(futureDreams.updatedAt)),
    db.select().from(futurePlans).where(eq(futurePlans.userId, userId)).orderBy(futurePlans.sortOrder, desc(futurePlans.id)),
    db.select().from(futureBusinessItems).where(eq(futureBusinessItems.userId, userId)).orderBy(desc(futureBusinessItems.updatedAt)),
    db.select().from(futureFinancialRecords).where(eq(futureFinancialRecords.userId, userId)).orderBy(desc(futureFinancialRecords.recordDate), desc(futureFinancialRecords.id)),
    db.select().from(futureCalendarEvents).where(eq(futureCalendarEvents.userId, userId)).orderBy(futureCalendarEvents.eventDate, futureCalendarEvents.eventTime),
    db.select().from(futureProductivityEntries).where(eq(futureProductivityEntries.userId, userId)).orderBy(desc(futureProductivityEntries.updatedAt)),
    db.select().from(futureSkillsProgress).where(eq(futureSkillsProgress.userId, userId)),
    db.select().from(futureCollectionBoxes).where(eq(futureCollectionBoxes.userId, userId)).orderBy(desc(futureCollectionBoxes.updatedAt)),
    db.select().from(futureCollectionItems).where(eq(futureCollectionItems.userId, userId)).orderBy(desc(futureCollectionItems.updatedAt)),
    db.select().from(futureDocuments).where(eq(futureDocuments.userId, userId)).orderBy(desc(futureDocuments.updatedAt)),
  ]);

  // Real financial aggregations strictly from user DB entries (starts at 0 when empty)
  let totalIncomeIdr = 0;
  let totalExpenseIdr = 0;
  let totalSavingsIdr = 0;
  let monthlyBudgetIdr = 0;
  let totalDebtIdr = 0;
  let totalReceivableIdr = 0;
  let wealthTargetIdr = 0;

  for (const r of finances) {
    const amt = Number(r.amountIdr) || 0;
    if (r.recordType === 'income') totalIncomeIdr += amt;
    else if (r.recordType === 'expense') totalExpenseIdr += amt;
    else if (r.recordType === 'saving') totalSavingsIdr += amt;
    else if (r.recordType === 'budget') monthlyBudgetIdr += amt;
    else if (r.recordType === 'debt' && !r.isSettled) totalDebtIdr += amt;
    else if (r.recordType === 'receivable' && !r.isSettled) totalReceivableIdr += amt;
    else if (r.recordType === 'wealth_target') wealthTargetIdr += amt;
  }

  const netCashflowIdr = totalIncomeIdr - totalExpenseIdr;
  const wealthProgressPct =
    wealthTargetIdr > 0
      ? Math.min(100, Math.round((Math.max(0, totalSavingsIdr + netCashflowIdr) / wealthTargetIdr) * 100))
      : 0;

  // Real business metrics
  let businessCapitalIdr = 0;
  let businessRevenueIdr = 0;
  let businessExpenseIdr = 0;
  let businessSalesTargetIdr = 0;
  for (const b of businesses) {
    if (!b.isTemplate) {
      businessCapitalIdr += Number(b.capitalIdr) || 0;
      businessRevenueIdr += Number(b.revenueIdr) || 0;
      businessExpenseIdr += Number(b.expenseIdr) || 0;
      businessSalesTargetIdr += Number(b.salesTargetIdr) || 0;
    }
  }
  const businessNetProfitIdr = businessRevenueIdr - businessExpenseIdr;
  const businessTargetPct =
    businessSalesTargetIdr > 0
      ? Math.min(100, Math.round((businessRevenueIdr / businessSalesTargetIdr) * 100))
      : 0;

  // Real dreams average progress
  const dreamAvgPct =
    dreams.length > 0
      ? Math.round(dreams.reduce((acc, d) => acc + Math.max(0, Math.min(100, d.progressPercent)), 0) / dreams.length)
      : 0;
  const achievedDreams = dreams.filter((d) => d.status === 'achieved' || d.progressPercent >= 100).length;

  // Real plans progress
  const completedPlans = plans.filter((p) => p.status === 'completed').length;
  const plansPct = plans.length > 0 ? Math.round((completedPlans / plans.length) * 100) : 0;

  // Real productivity
  const todos = productivity.filter((p) => p.entryType === 'todo' || p.entryType === 'priority');
  const completedTodos = todos.filter((p) => p.isCompleted).length;
  const productivityPct = todos.length > 0 ? Math.round((completedTodos / todos.length) * 100) : 0;

  // Real skill progress
  const passedSkills = skills.filter((s) => s.passed).length;

  // Real monthly comparison series (strictly built from actual dated entries; if empty, returns empty/zeros)
  const monthBuckets = new Map<
    string,
    { month: string; incomeIdr: number; expenseIdr: number; bizRevenueIdr: number; tasksDone: number }
  >();
  const ensureMonth = (m: string) => {
    const key = m && /^\d{4}-\d{2}/.test(m) ? m.slice(0, 7) : 'Belum bertanggal';
    if (!monthBuckets.has(key)) {
      monthBuckets.set(key, {
        month: key,
        incomeIdr: 0,
        expenseIdr: 0,
        bizRevenueIdr: 0,
        tasksDone: 0,
      });
    }
    return monthBuckets.get(key)!;
  };

  for (const r of finances) {
    if (!r.recordDate) continue;
    const b = ensureMonth(r.recordDate);
    if (r.recordType === 'income' || r.recordType === 'saving') b.incomeIdr += Number(r.amountIdr) || 0;
    if (r.recordType === 'expense') b.expenseIdr += Number(r.amountIdr) || 0;
  }
  for (const biz of businesses) {
    if (biz.isTemplate || !biz.recordMonth) continue;
    const b = ensureMonth(biz.recordMonth);
    b.bizRevenueIdr += Number(biz.revenueIdr) || 0;
  }
  for (const item of productivity) {
    if (!item.isCompleted) continue;
    const dStr = item.dueDate || item.updatedAt.toISOString().slice(0, 10);
    const b = ensureMonth(dStr);
    b.tasksDone += 1;
  }

  const monthlySeries = Array.from(monthBuckets.values())
    .filter((b) => b.month !== 'Belum bertanggal')
    .sort((a, b) => a.month.localeCompare(b.month))
    .slice(-12);

  // Real 5-pillar analytics scores (0-100 strictly computed from actual records)
  const categoryCounts = FUTURE_PLANNER_CATEGORIES.map((cat) => {
    const inCat = plans.filter((p) => p.category === cat);
    const done = inCat.filter((p) => p.status === 'completed').length;
    return {
      category: cat,
      total: inCat.length,
      completed: done,
      pct: inCat.length > 0 ? Math.round((done / inCat.length) * 100) : 0,
    };
  });

  const analyticsPillars = [
    { key: 'life', label: 'Perkembangan Hidup', value: plansPct, unit: '%', count: plans.length },
    { key: 'business', label: 'Perkembangan Usaha', value: businessTargetPct, unit: '%', count: businesses.filter((b) => !b.isTemplate).length },
    { key: 'finance', label: 'Target Keuangan', value: wealthProgressPct, unit: '%', count: finances.length },
    { key: 'productivity', label: 'Produktivitas', value: productivityPct, unit: '%', count: todos.length },
    { key: 'dreams', label: 'Pencapaian Impian', value: dreamAvgPct, unit: '%', count: dreams.length },
  ];

  // Active reminders for today & upcoming 48h
  const todayStr = new Date().toISOString().slice(0, 10);
  const activeReminders = events
    .filter((ev) => !ev.isDone && ev.eventDate >= todayStr)
    .slice(0, 8);

  return {
    metrics: {
      dreamsTotal: dreams.length,
      achievedDreams,
      dreamAvgPct,
      plansTotal: plans.length,
      completedPlans,
      plansPct,
      businessCount: businesses.filter((b) => !b.isTemplate).length,
      businessCapitalIdr,
      businessRevenueIdr,
      businessExpenseIdr,
      businessNetProfitIdr,
      businessSalesTargetIdr,
      businessTargetPct,
      totalIncomeIdr,
      totalExpenseIdr,
      netCashflowIdr,
      totalSavingsIdr,
      monthlyBudgetIdr,
      totalDebtIdr,
      totalReceivableIdr,
      wealthTargetIdr,
      wealthProgressPct,
      todosTotal: todos.length,
      completedTodos,
      productivityPct,
      notesAndJournalsTotal: productivity.length - todos.length,
      skillsStarted: skills.length,
      passedSkills,
      collectionBoxesTotal: boxes.length,
      collectionItemsTotal: boxItems.length,
      documentsTotal: docs.length,
      upcomingEventsCount: activeReminders.length,
    },
    analyticsPillars,
    categoryCounts,
    monthlySeries,
    activeReminders,
    dreams,
    plans,
    businesses,
    finances,
    events,
    productivity,
    skills,
    boxes,
    boxItems,
    docs,
  };
}

export async function getPublishedDynamicModules() {
  return db
    .select()
    .from(futureCustomModules)
    .where(eq(futureCustomModules.isActive, true))
    .orderBy(futureCustomModules.sortOrder, desc(futureCustomModules.id));
}
