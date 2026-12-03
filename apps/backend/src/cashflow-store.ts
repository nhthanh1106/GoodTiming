import { randomUUID } from 'node:crypto';
import { newLearningModel, updateLearning, impulseFeatures } from './cashflow-learning.js';
import type { DebtCandidate } from './cashflow-claude.js';
import type { DatabaseSync } from 'node:sqlite';
import { AssistantError } from './cashflow-errors.js';
import { addDays, addMonths, assessPurchase, forecast, localToday, safeMoney, validDate } from './cashflow-engine.js';
import type { AssistantState, CashEvent, CashEventInput, CashPlan, EventSource, Feedback, Proposal, Purchase, PurchaseContext, PurchaseInput, MerchantIntent } from './cashflow-types.js';

type Stored = Omit<AssistantState, 'balance' | 'forecast' | 'availableBalance' | 'protectedAmount' | 'serverNow'> & { clockMode?: 'live' | 'fixed' };
type Data = Record<string, unknown>;
type Atomic = <T>(operation: () => T) => T;
const nowIso = () => new Date(Date.now()).toISOString();
const fail = (message: string, code = 'INVALID_REQUEST', status = 400): never => { throw new AssistantError(status, code, message); };
function object(value: unknown, keys: string[]): Data {
  if (!value || typeof value !== 'object' || Array.isArray(value)) return fail('Dữ liệu phải là một object.');
  const row = value as Data;
  if (Object.keys(row).some(key => !keys.includes(key))) return fail('Có trường dữ liệu không được hỗ trợ.');
  return row;
}
function text(value: unknown, name: string, max = 120, allowEmpty = false): string {
  if (typeof value !== 'string' || value.length > max || !allowEmpty && !value.trim()) return fail(name + ' không hợp lệ.');
  return value.trim();
}
function amount(value: unknown, allowZero = false): number {
  if (typeof value !== 'number' || !Number.isSafeInteger(value) || value < (allowZero ? 0 : 1)) return fail('Số tiền phải là số nguyên VND hợp lệ.', 'INVALID_AMOUNT');
  return value;
}
function boolean(value: unknown): boolean { if (typeof value !== 'boolean') return fail('Giá trị xác nhận không hợp lệ.'); return value; }
function date(value: unknown): string { if (!validDate(value)) return fail('Ngày phải có dạng YYYY-MM-DD và tồn tại.', 'INVALID_DATE'); return value; }
function enumeration<T extends string>(value: unknown, choices: readonly T[]): T {
  if (!choices.includes(value as T)) return fail('Giá trị lựa chọn không hợp lệ.'); return value as T;
}
function integer(value: unknown, min: number, max: number): number {
  if (typeof value !== 'number' || !Number.isInteger(value) || value < min || value > max) return fail('Giá trị số ngoài phạm vi cho phép.'); return value;
}
const eventKeys = ['title', 'amount', 'direction', 'date', 'confirmed', 'source', 'party', 'time', 'recurrence', 'autoRemind'];
const sources: EventSource[] = ['manual', 'bill', 'installment', 'group', 'chat', 'screenshot', 'recurring', 'planned'];
function eventInput(value: unknown): CashEventInput {
  const row = object(value, eventKeys);
  const result: CashEventInput = { title: text(row.title, 'Tên khoản'), amount: amount(row.amount),
    direction: enumeration(row.direction, ['in', 'out']), date: date(row.date), confirmed: boolean(row.confirmed),
    source: row.source === undefined ? 'manual' : enumeration(row.source, sources) };
  if (row.party !== undefined) result.party = text(row.party, 'Người liên quan', 80, true);
  if (row.time !== undefined && row.time !== '') {
    if (typeof row.time !== 'string' || !/^(?:[01]\d|2[0-3]):[0-5]\d$/.test(row.time)) return fail('Giờ phải có dạng HH:mm.');
    result.time = row.time;
  }
  result.recurrence = row.recurrence === undefined ? 'none' : enumeration(row.recurrence, ['none', 'monthly'] as const);
  result.autoRemind = row.autoRemind === undefined ? false : boolean(row.autoRemind);
  return result;
}
function contextInput(value: unknown): PurchaseContext {
  const row = object(value, ['source', 'decisionSeconds', 'recentOrders', 'hour']);
  return { source: enumeration(row.source, ['livestream', 'flash-sale', 'planned', 'normal', 'unknown']),
    ...(row.decisionSeconds !== undefined ? { decisionSeconds: integer(row.decisionSeconds, 0, 86400) } : {}),
    ...(row.recentOrders !== undefined ? { recentOrders: integer(row.recentOrders, 0, 10000) } : {}),
    ...(row.hour !== undefined ? { hour: integer(row.hour, 0, 23) } : {}) };
}

export function createCashflowStore(db: DatabaseSync, atomic: Atomic) {
  db.exec(`CREATE TABLE IF NOT EXISTS assistant_state (
    account_id TEXT PRIMARY KEY REFERENCES accounts(id) ON DELETE CASCADE, payload TEXT NOT NULL
  ) STRICT;
  CREATE TABLE IF NOT EXISTS assistant_journal (
    id TEXT PRIMARY KEY, account_id TEXT NOT NULL REFERENCES accounts(id) ON DELETE CASCADE,
    event_id TEXT UNIQUE, purchase_id TEXT UNIQUE, amount INTEGER NOT NULL CHECK(amount > 0),
    direction TEXT NOT NULL CHECK(direction IN ('in','out')), kind TEXT NOT NULL, created_at TEXT NOT NULL
  ) STRICT;
  CREATE TABLE IF NOT EXISTS assistant_requests (
    account_id TEXT NOT NULL REFERENCES accounts(id) ON DELETE CASCADE, request_key TEXT NOT NULL,
    signature TEXT NOT NULL, PRIMARY KEY(account_id, request_key)
  ) STRICT;
  CREATE TABLE IF NOT EXISTS assistant_pocket_journal (
    id TEXT PRIMARY KEY, account_id TEXT NOT NULL REFERENCES accounts(id) ON DELETE CASCADE,
    event_id TEXT NOT NULL, delta INTEGER NOT NULL CHECK(delta != 0), kind TEXT NOT NULL, created_at TEXT NOT NULL
  ) STRICT;`);
  const account = (id: string) => {
    const row = db.prepare('SELECT id,name,balance FROM accounts WHERE id=?').get(id) as { id: string; name: string; balance: number } | undefined;
    if (!row) return fail('Không tìm thấy tài khoản.', 'ACCOUNT_NOT_FOUND', 404);
    return row;
  };
  function seed(accountId: string): Stored {
    account(accountId); const today = localToday();
    const rent = accountId === 'A' ? 900_000 : 180_000;
    const state: Stored = { accountId, pocketAllocations: [], salaryCalls: [], learningModel: newLearningModel(), monthPlan: { date: today, revision: 1, events: [] }, merchantIntents: [], scoringMode: 'online-logistic', clockMode: 'live', plan: { today, payday: addDays(today, 10), reserve: 0, revision: 1, autoRemind: false },
      events: [
        { id: randomUUID(), title: 'Tiền phòng', amount: rent, direction: 'out', date: addDays(today, 3), confirmed: true,
          source: 'bill', status: 'pending', recurrence: 'monthly', party: 'Chủ nhà', autoRemind: false },
        { id: randomUUID(), title: 'Bình trả tiền ăn nhóm', amount: 200_000, direction: 'in', date: addDays(today, 2), confirmed: false,
          source: 'group', status: 'pending', party: 'Bình', autoRemind: false },
      ], proposals: [], purchases: [], reminders: [], feedback: [], analysisMode: 'sample-rules',
      sampleHistory: [1, 2].map(month => ({ id: 'history-internet-' + month, title: 'Internet gia đình', amount: 120_000,
        date: addMonths(today, -month), direction: 'out', source: 'sample-history' })) };
    state.monthPlan.events = structuredClone(state.events);
    return state;
  }
  function load(id: string): Stored {
    account(id);
    const row = db.prepare('SELECT payload FROM assistant_state WHERE account_id=?').get(id) as { payload: string } | undefined;
    if (row) {
      const state = JSON.parse(row.payload) as Stored;
      let migrated = !state.pocketAllocations || !state.salaryCalls || !state.merchantIntents || !state.learningModel || !state.monthPlan || state.scoringMode !== 'online-logistic';
      state.pocketAllocations ??= []; state.salaryCalls ??= []; state.merchantIntents ??= [];
      state.learningModel ??= newLearningModel(); state.scoringMode = 'online-logistic';
      const defaults = newLearningModel().weights;
      let addedFeatures = false;
      for (const key of Object.keys(defaults)) if (state.learningModel.weights[key] === undefined) {
        state.learningModel.weights[key] = defaults[key]; addedFeatures = true;
      }
      if (addedFeatures) { state.learningModel.version++; migrated = true; }
      state.monthPlan ??= { date: state.plan.today, revision: state.plan.revision, events: structuredClone(state.events) };
      const now = localToday();
      if (state.clockMode !== 'fixed' && state.plan.today !== now) {
        state.plan.today = now;
        while (state.plan.payday <= now) state.plan.payday = addMonths(state.plan.payday, 1);
        save(state);
      }
      expandRecurring(state);
      migrated = migratePurchases(state) || migrated;
      if (migrated) save(state, false);
      return state;
    }
    const state = seed(id); save(state, false); return state;
  }
  function save(state: Stored, bump = true) {
    expandRecurring(state);
    for (const allocation of [...state.pocketAllocations]) {
      const event = state.events.find(row => row.id === allocation.eventId && row.status === 'pending');
      if (!event || event.amount !== allocation.amount || event.date !== allocation.date) releaseAllocation(state, allocation.eventId, 'schedule-changed');
    }
    if (bump) state.plan.revision++;
    db.prepare('INSERT INTO assistant_state(account_id,payload) VALUES (?,?) ON CONFLICT(account_id) DO UPDATE SET payload=excluded.payload')
      .run(state.accountId, JSON.stringify(state));
  }
  // Materialize each upcoming month before forecasting. The original anchor keeps
  // Jan 31 -> Feb 28 -> Mar 31, rather than drifting permanently to the 28th.
  function expandRecurring(state: Stored) {
    const templates = new Map<string, CashEvent>();
    for (const row of state.events.filter(row => row.recurrence === 'monthly')) {
      const seriesId = row.seriesId ?? row.id;
      row.seriesId = seriesId; row.seriesAnchor ??= row.date;
      if (!templates.has(seriesId)) templates.set(seriesId, row);
    }
    for (const [seriesId, template] of templates) {
      const anchor = template.seriesAnchor!;
      const monthOffset = (Number(state.plan.today.slice(0, 4)) - Number(anchor.slice(0, 4))) * 12
        + Number(state.plan.today.slice(5, 7)) - Number(anchor.slice(5, 7));
      const lastOffset = (Number(state.plan.payday.slice(0, 4)) - Number(anchor.slice(0, 4))) * 12
        + Number(state.plan.payday.slice(5, 7)) - Number(anchor.slice(5, 7)) + 1;
      for (let offset = Math.max(1, monthOffset - 1); offset <= lastOffset; offset++) {
        const dueDate = addMonths(anchor, offset);
        if (dueDate < state.plan.today || dueDate >= state.plan.payday) continue;
        if (state.events.some(row => (row.seriesId ?? row.id) === seriesId && row.date === dueDate)) continue;
        state.events.push({ ...template, id: randomUUID(), date: dueDate, seriesId, seriesAnchor: anchor,
          status: 'pending', settlementId: undefined });
      }
    }
  }
  function migratePurchases(state: Stored) {
    let changed = false;
    for (const row of state.purchases) {
      const legacyAssessment = !row.assessment.impulseFeatures || row.assessment.modelVersion === undefined
        || !row.assessment.financialBand || !row.assessment.intervention || ['preview', 'held'].includes(row.status) && row.assessment.policyVersion !== 'matrix-3x3-online-v2';
      if (row.status === 'held' && row.holdMinutes !== 10) {
        const oldDeadline = Date.parse(row.holdUntil ?? '');
        const created = Date.parse(row.createdAt);
        const start = Number.isFinite(oldDeadline) ? oldDeadline - 48 * 3_600_000 : Number.isFinite(created) ? created : Date.now();
        row.holdUntil = new Date(start + 600_000).toISOString(); row.holdMinutes = 10; row.holdCycle ??= 1;
        row.reviewDue = Date.parse(row.holdUntil) <= Date.now(); changed = true;
      }
      if (!legacyAssessment) continue;
      if (['preview', 'held'].includes(row.status)) {
        const input: PurchaseInput = { title: row.title, amount: row.amount, context: row.context, ...(row.plannedEventId ? { plannedEventId: row.plannedEventId } : {}) };
        try {
          row.assessment = assessPurchase(account(state.accountId).balance, state.plan, state.events, input, state.feedback,
            state.learningModel, available(state), state.monthPlan.revision, state.monthPlan);
        } catch (error) {
          if (!(error instanceof AssistantError) || error.code !== 'INVALID_PLANNED_ITEM') throw error;
          // Keep the old checkout and its status, but invalidate payment until the
          // user explicitly refreshes the now-unavailable linked plan item.
          row.assessment = assessPurchase(account(state.accountId).balance, state.plan, state.events, { ...input, plannedEventId: undefined }, state.feedback,
            state.learningModel, available(state), state.monthPlan.revision, state.monthPlan);
          row.assessment.revision = -1;
          row.assessment.reasons.push('Khoản kế hoạch được liên kết ở phiên bản cũ không còn khả dụng; cần kiểm tra lại trước khi mua.');
        }
        row.assessment.reasons.push('Checkout phiên bản cũ được tính lại theo ma trận hiện tại; số dư và trạng thái đơn được giữ nguyên.');
      } else {
        // Historic scores remain historic. Only fill compatibility metadata and
        // observed input features; do not claim the old decision used the new model.
        row.assessment.impulseFeatures ??= impulseFeatures(row.context);
        row.assessment.modelVersion ??= 0; row.assessment.monthPlanRevision ??= 0;
        row.assessment.availableBalance ??= row.assessment.balance;
        row.assessment.thinThreshold ??= 0;
        row.assessment.financialBand ??= row.assessment.after.shortage ? 'broken' : row.assessment.after.reserveGap || row.assessment.planScore >= 70 ? 'thin' : 'safe';
        row.assessment.impulseBand ??= row.assessment.impulseScore === null ? 'unknown' : row.assessment.impulseScore < 40 ? 'low' : row.assessment.impulseScore < 70 ? 'medium' : 'high';
        row.assessment.intervention ??= row.assessment.showBrake ? 'red' : row.assessment.impulseBand === 'low' && row.assessment.financialBand === 'safe' ? 'pass' : 'gentle';
        const note = 'Đánh giá lịch sử từ phiên bản cũ; điểm đã lưu không được tính lại bằng model mới.';
        if (!row.assessment.reasons.includes(note)) row.assessment.reasons.push(note);
      }
      changed = true;
    }
    return changed;
  }
  function view(state: Stored): AssistantState {
    const balance = account(state.accountId).balance;
    const protectedAmount = protectedTotal(state);
    for (const row of state.purchases) row.reviewDue = row.status === 'held' && !!row.holdUntil && Date.parse(row.holdUntil) <= Date.now();
    return { ...state, serverNow: nowIso(), balance, protectedAmount, availableBalance: balance - protectedAmount, forecast: forecast(balance, state.plan, state.events) };
  }
  function mutate(id: string, change: (state: Stored) => void, bump = true): AssistantState {
    return atomic(() => { const state = load(id); change(state); save(state, bump); return view(state); });
  }
  function findEvent(state: Stored, id: string) {
    const row = state.events.find(event => event.id === id);
    if (!row) return fail('Không tìm thấy khoản thu chi.', 'EVENT_NOT_FOUND', 404); return row;
  }
  function findPurchase(state: Stored, id: string) {
    const row = state.purchases.find(purchase => purchase.id === id);
    if (!row) return fail('Không tìm thấy khoản mua.', 'PURCHASE_NOT_FOUND', 404); return row;
  }
  function rememberKey(accountId: string, rawKey: unknown, signature: string) {
    const key = text(rawKey, 'Mã yêu cầu', 128);
    if (!/^[A-Za-z0-9_-]+$/.test(key)) return fail('Mã yêu cầu không hợp lệ.');
    const prior = db.prepare('SELECT signature FROM assistant_requests WHERE account_id=? AND request_key=?').get(accountId, key) as { signature: string } | undefined;
    if (prior && prior.signature !== signature) return fail('Mã yêu cầu đã dùng cho thao tác khác.', 'KEY_REUSED', 409);
    if (!prior) db.prepare('INSERT INTO assistant_requests(account_id,request_key,signature) VALUES (?,?,?)').run(accountId, key, signature);
    return !!prior;
  }
  function cancelReminders(state: Stored, eventId: string) {
    for (const row of state.reminders.filter(row => row.eventId === eventId && row.status === 'queued')) row.status = 'cancelled';
  }
  function nextOccurrence(state: Stored, row: CashEvent) {
    if (row.recurrence !== 'monthly') return;
    const anchor = row.seriesAnchor ?? row.date;
    const offset = (Number(row.date.slice(0, 4)) - Number(anchor.slice(0, 4))) * 12
      + Number(row.date.slice(5, 7)) - Number(anchor.slice(5, 7)) + 1;
    const nextDate = addMonths(anchor, offset), seriesId = row.seriesId ?? row.id;
    if (!state.events.some(event => (event.seriesId ?? event.id) === seriesId && event.date === nextDate)) {
      state.events.push({ ...row, id: randomUUID(), date: nextDate, seriesId, seriesAnchor: anchor, status: 'pending', settlementId: undefined });
    }
  }
  function protectedTotal(state: Stored) { return state.pocketAllocations.reduce((sum, row) => safeMoney(sum + row.amount), 0); }
  function available(state: Stored) { return account(state.accountId).balance - protectedTotal(state); }
  function ownAllocation(state: Stored, eventId: string | undefined) { return state.pocketAllocations.find(row => row.eventId === eventId)?.amount ?? 0; }
  function fixedEvents(state: Stored) { return state.events.filter(row => row.status === 'pending' && row.direction === 'out' && row.confirmed
    && (['bill', 'installment', 'recurring'].includes(row.source) || row.recurrence === 'monthly') && row.date < state.plan.payday); }
  function releaseAllocation(state: Stored, eventId: string, reason: string) {
    const allocation = state.pocketAllocations.find(row => row.eventId === eventId);
    if (!allocation) return;
    db.prepare('INSERT INTO assistant_pocket_journal(id,account_id,event_id,delta,kind,created_at) VALUES (?,?,?,?,?,?)')
      .run(randomUUID(), state.accountId, eventId, -allocation.amount, reason, nowIso());
    state.pocketAllocations = state.pocketAllocations.filter(row => row.eventId !== eventId);
  }
  function merchantStatus(state: Stored, row: Purchase, status: MerchantIntent['status']) {
    const intent = state.merchantIntents.find(item => item.id === row.merchantIntentId);
    if (!intent) return;
    intent.status = status;
    const url = new URL(intent.returnUrl); url.searchParams.set('intent', intent.id); url.searchParams.set('status', status);
    intent.resultUrl = url.toString();
  }
  function learnDecision(state: Stored, row: Purchase, choice: 'buy' | 'cancel') {
    if (row.context.source === 'unknown') return;
    updateLearning(state.learningModel, row.assessment.impulseFeatures ?? impulseFeatures(row.context), choice === 'cancel' ? .65 : .35, .24,
      'decision:' + row.id, choice === 'cancel' ? 'Bỏ đơn là tín hiệu yếu về bốc đồng, không phải nhãn hối hận chắc chắn.'
        : 'Vẫn mua là tín hiệu yếu về nhu cầu; cần phản hồi sau sử dụng để xác minh.');
  }
  function parseDebt(state: Stored, source: string, kind: 'chat' | 'screenshot', selfName = '', image?: {imageHash: string; confidence: number; engine: string; warnings: string[]}) {
    const lines = source.split(/[\n;]/).map(line => line.trim()).filter(Boolean).slice(0, 30);
    const normalize = (value: string) => value.normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/đ/g, 'd').toLowerCase().trim();
    let added = 0;
    for (const line of lines) {
      if (kind === 'screenshot' && !/nợ|\bno\b|\d[\d.,]*\s*(?:k|đ|vnd|triệu|trieu|nghìn|nghin|ngàn|ngan)/i.test(line)) continue;
      if (state.proposals.some(item => item.source === kind && item.sourceSpan === line && item.imageHash === image?.imageHash)) continue;
      const match = line.match(/(\d[\d.,]*)\s*(triệu|trieu|tr|nghìn|nghin|ngàn|ngan|k|đ|vnd|đồng)/i);
      const rawNumber = match?.[1] ?? '';
      const numeric = /^\d{1,3}([.,]\d{3})+$/.test(rawNumber) ? rawNumber.replace(/[.,]/g, '') : rawNumber.replace(',', '.');
      const parsed = match ? Number(numeric) * (/^(triệu|trieu|tr)$/i.test(match[2]) ? 1_000_000 : /^(k|nghìn|nghin|ngàn|ngan)$/i.test(match[2]) ? 1000 : 1) : null;
      const cash = parsed !== null && Number.isSafeInteger(parsed) && parsed > 0 ? parsed : null;
      const dateMatch = line.match(/(?:ngày\s*)?(\d{1,2})[/-](\d{1,2})(?:[/-](\d{4}))?/i);
      const dueDate = dateMatch ? `${dateMatch[3] ?? state.plan.today.slice(0, 4)}-${dateMatch[2].padStart(2, '0')}-${dateMatch[1].padStart(2, '0')}` : null;
      const relation = line.match(/^(.{1,60}?)\s+(?:nợ|no)\s+(.+?)(?=\s*\d|[,.:]|$)/i);
      let debtor = relation?.[1]?.trim() ?? '', creditor = relation?.[2]?.trim() ?? '';
      let direction: 'in' | 'out' | null = null, party = '';
      const isSelf = (value: string) => selfName && normalize(value) === normalize(selfName);
      if (relation && selfName) {
        if (isSelf(creditor) && !isSelf(debtor)) { direction = 'in'; party = debtor; }
        if (isSelf(debtor) && !isSelf(creditor)) { direction = 'out'; party = creditor; }
      } else if (relation && kind === 'chat') {
        const me = (value: string) => /^(tôi|toi|mình)$/i.test(value.trim());
        if (me(creditor) && !me(debtor)) { direction = 'in'; party = debtor; }
        if (me(debtor) && !me(creditor)) { direction = 'out'; party = creditor; }
      }
      const ambiguous = /(?:không|khong|chưa|chua)\s+(?:còn\s+)?(?:nợ|no)|(?:đã|da)\s+(?:trả|tra)|(?:trả|tra)\s+(?:xong|rồi|roi)|(?:nếu|neu|có thể|co the|hình như|hinh nhu)|[?]/i.test(line)
        || (line.match(/\s(?:nợ|no)\s/gi)?.length ?? 0) > 1;
      if (ambiguous) { direction = null; party = ''; }
      // A screenshot's first-person pronoun belongs to its speaker, not necessarily
      // the uploader. Keep direction UNKNOWN unless explicit owner names match.
      const checkedDate = dueDate && validDate(dueDate) ? dueDate : null;
      const missingFields = [!cash ? 'amount' : '', !checkedDate ? 'date' : '', !direction ? 'direction' : '', !party ? 'party' : ''].filter(Boolean);
      state.proposals.push({ id: randomUUID(), title: party ? (direction === 'in' ? party + ' trả nợ' : 'Trả nợ ' + party) : 'Khoản nợ cần xác nhận',
        amount: cash, date: checkedDate, direction, party, debtor, creditor, sourceSpan: line, source: kind, missingFields, status: 'pending',
        ...(image ? { imageHash: image.imageHash, ocrConfidence: image.confidence, ocrEngine: image.engine, ocrWarnings: [...image.warnings, ...(ambiguous ? ['Câu phủ định, đã trả hoặc có điều kiện: cần xác nhận; không suy diễn chiều nợ.'] : [])] } : {}) });
      added++;
    }
    if (!added && image && !state.proposals.some(row => row.imageHash === image.imageHash)) state.proposals.push({ id: randomUUID(), title: 'Ảnh cần kiểm tra thủ công', amount: null, date: null,
      direction: null, party: '', sourceSpan: source, source: 'screenshot', missingFields: ['amount', 'date', 'direction', 'party'], status: 'pending',
      imageHash: image.imageHash, ocrConfidence: image.confidence, ocrEngine: image.engine, ocrWarnings: [...image.warnings, 'Chưa tìm được câu nợ rõ ràng. Không tự tạo giao dịch.'] });
  }
  function previewPurchase(state: Stored, input: PurchaseInput, purchaseId?: string): Purchase {
    const balance = account(state.accountId).balance;
    const existing = purchaseId ? findPurchase(state, purchaseId) : undefined;
    if (existing && !['held', 'preview'].includes(existing.status)) return fail('Khoản mua đã kết thúc.', 'PURCHASE_CLOSED', 409);
    if (existing?.merchantIntentId) {
      const intent = state.merchantIntents.find(row => row.id === existing.merchantIntentId);
      if (!intent || intent.amount !== input.amount || intent.title !== input.title || input.plannedEventId
        || ['source', 'decisionSeconds', 'recentOrders', 'hour'].some(key => intent.context[key as keyof PurchaseContext] !== input.context[key as keyof PurchaseContext]))
        return fail('Thông tin đơn hàng phải khớp yêu cầu từ cửa hàng mẫu.', 'MERCHANT_INTENT_MISMATCH', 409);
    }
    const journal = db.prepare('SELECT amount,direction,kind,created_at FROM assistant_journal WHERE account_id=?').all(state.accountId) as { amount: number; direction: string; kind: string; created_at: string }[];
    const age = (date: string) => (Date.now() - Date.parse(date)) / 86_400_000;
    const salary = journal.filter(row => row.kind === 'salary-received-local' && age(row.created_at) >= 0).sort((a,b) => b.created_at.localeCompare(a.created_at))[0];
    const transfers = db.prepare('SELECT amount,created_at FROM transfers WHERE sender=?').all(state.accountId) as { amount: number; created_at: string }[];
    const recentOut = [...journal.filter(row => row.direction === 'out'), ...transfers].filter(row => age(row.created_at) >= 0 && age(row.created_at) <= 7).reduce((sum,row) => safeMoney(sum + row.amount), 0);
    const installments = state.events.filter(row => row.source === 'installment' && row.confirmed && row.direction === 'out' && row.status === 'pending' && row.date < state.plan.payday).reduce((sum,row) => safeMoney(sum + row.amount),0);
    const wallet = { salaryRecency: salary ? Math.max(0,1-age(salary.created_at)/3) : 0, amountBalanceRatio: input.amount / Math.max(1,balance),
      recentSpendRatio: recentOut / Math.max(1,balance), installmentPressure: installments / Math.max(1,balance) };
    const assessment = assessPurchase(balance, state.plan, state.events, input, state.feedback, state.learningModel, available(state), state.monthPlan.revision, state.monthPlan, wallet);
    const row: Purchase = { ...existing, id: existing?.id ?? randomUUID(), title: input.title, amount: input.amount, context: input.context,
      plannedEventId: input.plannedEventId, createdAt: existing?.createdAt ?? nowIso(), status: existing?.status ?? 'preview', assessment };
    if (existing) Object.assign(existing, row); else state.purchases.unshift(row);
    return row;
  }
  return {
    claudeProposals(id: string, candidates: DebtCandidate[], model: string, source: 'chat' | 'screenshot', selfName: string, imageHash?: string) {
      return mutate(id, state => {
        const normalize = (value: string) => value.normalize('NFC').trim().toLocaleLowerCase('vi');
        for (const item of candidates) {
          const self = (value: string | null) => !!value && !(source === 'screenshot' && ['tôi','mình','bạn'].includes(normalize(value))) && (selfName ? normalize(value) === normalize(selfName) : source === 'chat' && ['tôi','mình'].includes(normalize(value)));
          let direction: 'in' | 'out' | null = null, party = '';
          if (!item.uncertain && self(item.creditor) && !self(item.debtor) && item.debtor) { direction = 'in'; party = item.debtor; }
          if (!item.uncertain && self(item.debtor) && !self(item.creditor) && item.creditor) { direction = 'out'; party = item.creditor; }
          if (state.proposals.some(row => row.extractionProvider === 'claude' && row.sourceSpan === item.sourceSpan && row.amount === item.amount && row.date === item.date && row.direction === direction && row.imageHash === imageHash)) continue;
          state.proposals.push({ id: randomUUID(), title: item.title, amount: item.amount, date: item.date, party, direction, source, sourceSpan: item.sourceSpan,
            debtor: item.debtor ?? '', creditor: item.creditor ?? '', extractionProvider: 'claude', extractionModel: model, imageHash,
            ocrEngine: source === 'screenshot' ? 'Claude Vision · ' + model : undefined,
            ocrWarnings: ['Claude có thể hiểu sai; cần kiểm tra câu nguồn, người nợ, số tiền, ngày và chiều tiền.', ...(item.uncertain ? ['Nội dung chưa chắc chắn; không tự suy ra chiều khoản nợ.'] : [])],
            missingFields: [!item.amount ? 'amount' : '', !item.date ? 'date' : '', !direction ? 'direction' : '', !party ? 'party' : ''].filter(Boolean), status: 'pending' });
        }
      }, false);
    },
    availableBalance(id: string) { return available(load(id)); },
    state(id: string) { return atomic(() => view(load(id))); },
    salaryReceive(id: string, raw: unknown) {
      const input = object(raw, ['amount', 'key']); const cash = amount(input.amount);
      return mutate(id, state => {
        if (rememberKey(id, input.key, 'salary:' + cash)) return;
        const balance = safeMoney(account(id).balance + cash), journalId = randomUUID();
        db.prepare('UPDATE accounts SET balance=? WHERE id=?').run(balance, id);
        db.prepare('INSERT INTO assistant_journal(id,account_id,amount,direction,kind,created_at) VALUES (?,?,?,?,?,?)')
          .run(journalId, id, cash, 'in', 'salary-received-local', nowIso());
        // An explicitly recorded salary starts a new financial planning cycle.
        state.plan.payday = addMonths(state.plan.today, 1); expandRecurring(state);
        state.monthPlan = { date: state.plan.today, revision: state.plan.revision + 1, events: structuredClone(state.events) };
        const fixed = fixedEvents(state), fixedCostTotal = fixed.reduce((sum, row) => safeMoney(sum + row.amount), 0);
        state.salaryCalls.unshift({ id: randomUUID(), salaryAmount: cash, receivedAt: nowIso(), status: 'ringing', eventIds: fixed.map(row => row.id), fixedCostTotal,
          message: `Bạn vừa ghi nhận lương ${cash.toLocaleString('vi-VN')}đ. Hãy giữ riêng ${fixedCostTotal.toLocaleString('vi-VN')}đ cho ${fixed.length} khoản cố định. Tiền chỉ được khóa sau khi bạn xác nhận.` });
      });
    },
    salaryCallAction(id: string, callId: string, raw: unknown) {
      const input = object(raw, ['action']); const action = enumeration(input.action, ['answer', 'dismiss', 'done']);
      return mutate(id, state => {
        const call = state.salaryCalls.find(row => row.id === callId);
        if (!call) return fail('Không tìm thấy cuộc gọi nhắc lương.', 'CALL_NOT_FOUND', 404);
        if (['completed', 'dismissed'].includes(call.status)) return;
        if (action === 'answer') { call.status = 'answered'; call.answeredAt ??= nowIso(); }
        if (action === 'dismiss') call.status = 'dismissed';
        if (action === 'done') { call.status = 'completed'; call.completedAt = nowIso(); }
      }, false);
    },
    lockPocket(id: string, raw: unknown) {
      const input = object(raw, ['eventIds', 'key']);
      if (!Array.isArray(input.eventIds) || !input.eventIds.length || input.eventIds.length > 100) return fail('Chọn từ 1 đến 100 khoản cố định.');
      const eventIds = [...new Set(input.eventIds.map(value => text(value, 'Mã khoản', 80)))].sort();
      return mutate(id, state => {
        if (rememberKey(id, input.key, 'lock:' + eventIds.join(','))) return;
        const eligible = fixedEvents(state);
        const selected = eventIds.map(eventId => eligible.find(row => row.id === eventId) ?? fail('Chỉ giữ riêng khoản chi cố định đã xác nhận trong kỳ.', 'NOT_FIXED_EVENT', 409));
        const newRows = selected.filter(row => !state.pocketAllocations.some(item => item.eventId === row.id));
        const added = newRows.reduce((sum, row) => safeMoney(sum + row.amount), 0);
        if (available(state) < added) return fail('Số dư khả dụng chưa đủ để giữ riêng các khoản đã chọn.', 'INSUFFICIENT_BALANCE', 409);
        for (const row of newRows) {
          state.pocketAllocations.push({ eventId: row.id, title: row.title, amount: row.amount, date: row.date, lockedAt: nowIso() });
          db.prepare('INSERT INTO assistant_pocket_journal(id,account_id,event_id,delta,kind,created_at) VALUES (?,?,?,?,?,?)')
            .run(randomUUID(), id, row.id, row.amount, 'user-confirmed-lock', nowIso());
        }
      });
    },
    releasePocket(id: string, raw: unknown) {
      const input = object(raw, ['eventId', 'key']); const eventId = text(input.eventId, 'Mã khoản', 80);
      return mutate(id, state => { if (!rememberKey(id, input.key, 'release:' + eventId)) releaseAllocation(state, eventId, 'user-confirmed-release'); });
    },
    resetLearning(id: string) { return mutate(id, state => { state.learningModel = newLearningModel(); }); },
    refund(id: string, purchaseId: string, raw: unknown) {
      const input = object(raw, ['key', 'reason']); const reason = enumeration(input.reason, ['changed-mind', 'fault', 'other']);
      return mutate(id, state => {
        const row = findPurchase(state, purchaseId);
        rememberKey(id, input.key, 'refund:' + purchaseId + ':' + reason);
        if (row.refundTransactionId) return;
        if (row.status !== 'bought' || !row.transactionId) return fail('Chỉ xác nhận hoàn tiền khoản đã thanh toán.', 'NOT_PAID', 409);
        const next = safeMoney(account(id).balance + row.amount), journalId = randomUUID();
        db.prepare('UPDATE accounts SET balance=? WHERE id=?').run(next, id);
        db.prepare('INSERT INTO assistant_journal(id,account_id,purchase_id,amount,direction,kind,created_at) VALUES (?,?,?,?,?,?,?)')
          .run(journalId, id, 'refund:' + row.id, row.amount, 'in', 'confirmed-refund', nowIso());
        row.refundTransactionId = journalId; row.refundedAmount = row.amount; row.refundedAt = nowIso();
        merchantStatus(state, row, 'refunded');
        if (reason === 'changed-mind' && row.context.source !== 'unknown') updateLearning(state.learningModel, row.assessment.impulseFeatures ?? impulseFeatures(row.context), 1, .8,
          'refund:' + purchaseId, 'Người dùng xác nhận đã hoàn tiền do đổi ý. Hoàn tiền lỗi hàng không được xem là bốc đồng.');
      });
    },
    createMerchantIntent(id: string, raw: unknown): MerchantIntent {
      const input = object(raw, ['title', 'amount', 'context', 'returnUrl']);
      const title = text(input.title, 'Tên món'), cash = amount(input.amount), context = contextInput(input.context);
      const returnUrl = text(input.returnUrl, 'URL quay lại', 1000);
      let url: URL; try { url = new URL(returnUrl); } catch { return fail('URL quay lại không hợp lệ.'); }
      if (url.protocol !== 'http:' || !['localhost', '127.0.0.1', '[::1]'].includes(url.hostname) || !['48338', '48340', '48341', '48344', '8081'].includes(url.port)
        || url.username || url.password) return fail('Chỉ cho phép URL cửa hàng thử nghiệm loopback được cấu hình.', 'UNSAFE_RETURN_URL');
      return atomic(() => {
        const state = load(id), intentId = randomUUID();
        const payment = new URL(url.origin + '/'); payment.searchParams.set('merchant', intentId); payment.searchParams.set('account', id); payment.hash = 'cashflow';
        const row: MerchantIntent = { id: intentId, title, amount: cash, context, returnUrl: url.toString(), createdAt: nowIso(), status: 'pending', paymentUrl: payment.toString() };
        state.merchantIntents.unshift(row); save(state, false); return row;
      });
    },
    merchantIntent(id: string, intentId: string): MerchantIntent {
      const state = load(id), row = state.merchantIntents.find(item => item.id === intentId);
      if (!row) return fail('Không tìm thấy yêu cầu thanh toán mẫu.', 'INTENT_NOT_FOUND', 404); return row;
    },
    openMerchantIntent(id: string, intentId: string): Purchase {
      return atomic(() => {
        const state = load(id), intent = state.merchantIntents.find(row => row.id === intentId);
        if (!intent) return fail('Không tìm thấy yêu cầu thanh toán mẫu.', 'INTENT_NOT_FOUND', 404);
        if (!['pending', 'held'].includes(intent.status)) return fail('Yêu cầu thanh toán đã kết thúc.', 'INTENT_CLOSED', 409);
        const row = previewPurchase(state, { title: intent.title, amount: intent.amount, context: intent.context }, intent.purchaseId);
        row.merchantIntentId = intent.id; intent.purchaseId = row.id; save(state, false); return row;
      });
    },

    clear() { db.exec('DELETE FROM assistant_pocket_journal; DELETE FROM assistant_requests; DELETE FROM assistant_journal; DELETE FROM assistant_state;'); },
    plan(id: string, raw: unknown) {
      const input = object(raw, ['today', 'payday', 'reserve', 'autoRemind']);
      return mutate(id, state => {
        const today = input.today === undefined ? state.plan.today : date(input.today);
        if (input.today !== undefined) state.clockMode = 'fixed';
        const payday = input.payday === undefined ? state.plan.payday : date(input.payday);
        const reserve = input.reserve === undefined ? state.plan.reserve : amount(input.reserve, true);
        const autoRemind = input.autoRemind === undefined ? state.plan.autoRemind : boolean(input.autoRemind);
        state.plan = { ...state.plan, today, payday, reserve, autoRemind };
        forecast(account(id).balance, state.plan, state.events);
        if (!autoRemind) for (const row of state.reminders.filter(row => row.status === 'queued')) row.status = 'cancelled';
      });
    },
    addEvent(id: string, raw: unknown) {
      const input = eventInput(raw);
      return mutate(id, state => state.events.push({ ...input, source: input.source ?? 'manual', id: randomUUID(), status: 'pending' }));
    },
    editEvent(id: string, eventId: string, raw: unknown) {
      const input = object(raw, eventKeys);
      return mutate(id, state => {
        const row = findEvent(state, eventId);
        if (row.status !== 'pending') return fail('Khoản đã ghi nhận không thể sửa.', 'EVENT_SETTLED', 409);
        const { id: ignoredId, status, seriesId, seriesAnchor, settlementId, ...prior } = row;
        if (row.recurrence === 'monthly') {
          const rootId = row.seriesId ?? row.id, cutoff = row.date;
          // Editing a monthly item applies from this occurrence onward. Settled
          // history is kept; future pending instances are rebuilt once.
          for (const older of state.events.filter(item => (item.seriesId ?? item.id) === rootId && item.date < cutoff)) older.recurrence = 'none';
          state.events = state.events.filter(item => item.id === row.id || (item.seriesId ?? item.id) !== rootId
            || item.date < cutoff || item.status === 'settled');
          row.seriesId = rootId;
        }
        releaseAllocation(state, row.id, 'event-edited');
        Object.assign(row, eventInput({ ...prior, ...input }));
        if (row.recurrence === 'monthly') row.seriesAnchor = row.date;
        if (!row.autoRemind || !row.party) cancelReminders(state, row.id);
      });
    },
    removeEvent(id: string, eventId: string) {
      return mutate(id, state => {
        const row = findEvent(state, eventId);
        if (row.status !== 'pending') return fail('Khoản đã ghi nhận không thể xóa.', 'EVENT_SETTLED', 409);
        if (row.recurrence === 'monthly') {
          const rootId = row.seriesId ?? row.id, cutoff = row.date;
          const removed = state.events.filter(item => (item.seriesId ?? item.id) === rootId && item.date >= cutoff && item.status === 'pending');
          for (const older of state.events.filter(item => (item.seriesId ?? item.id) === rootId && item.date < cutoff)) older.recurrence = 'none';
          state.events = state.events.filter(item => !removed.includes(item));
          for (const item of removed) { cancelReminders(state, item.id); releaseAllocation(state, item.id, 'event-removed'); }
        } else { state.events = state.events.filter(event => event.id !== eventId); cancelReminders(state, eventId); releaseAllocation(state, eventId, 'event-removed'); }
      });
    },
    settle(id: string, eventId: string, raw: unknown) {
      const input = object(raw, ['key']);
      return mutate(id, state => {
        const row = findEvent(state, eventId);
        rememberKey(id, input.key, 'settle:' + eventId);
        if (row.status === 'settled') return;
        const balance = account(id).balance;
        if (row.direction === 'out' && available(state) + ownAllocation(state, row.id) < row.amount) return fail('Số dư không đủ để ghi nhận khoản chi.', 'INSUFFICIENT_BALANCE', 409);
        const next = safeMoney(balance + (row.direction === 'in' ? row.amount : -row.amount));
        const journalId = randomUUID();
        db.prepare('UPDATE accounts SET balance=? WHERE id=?').run(next, id);
        db.prepare('INSERT INTO assistant_journal(id,account_id,event_id,amount,direction,kind,created_at) VALUES (?,?,?,?,?,?,?)')
          .run(journalId, id, row.id, row.amount, row.direction, 'event-settlement', nowIso());
        releaseAllocation(state, row.id, 'event-settlement');
        row.status = 'settled'; row.settlementId = journalId; row.confirmed = true;
        cancelReminders(state, row.id); nextOccurrence(state, row);
      });
    },
    batch(id: string, raw: unknown) {
      const input = object(raw, ['kind', 'title', 'total', 'date', 'count', 'parties', 'direction']);
      const kind = enumeration(input.kind, ['installments', 'group']);
      const title = text(input.title, 'Tên khoản'), total = amount(input.total), dueDate = date(input.date);
      const count = integer(input.count, 2, 24), direction = input.direction === undefined ? 'out' : enumeration(input.direction, ['in', 'out']);
      if (total < count) return fail('Tổng tiền phải đủ để chia các phần nguyên VND.');
      const parties = kind === 'group' ? (Array.isArray(input.parties) && input.parties.length === count
        ? input.parties.map(party => text(party, 'Thành viên', 80)) : fail('Số thành viên phải bằng số phần chia.')) : [];
      return mutate(id, state => {
        const base = Math.floor(total / count), remainder = total % count, seriesId = randomUUID();
        for (let index = 0; index < count; index++) state.events.push({ id: randomUUID(), title: title + (kind === 'installments' ? ` · kỳ ${index + 1}/${count}` : ' · ' + parties[index]),
          amount: base + (index < remainder ? 1 : 0), direction, date: kind === 'installments' ? addMonths(dueDate, index) : dueDate,
          confirmed: true, source: kind === 'installments' ? 'installment' : 'group', status: 'pending', seriesId,
          party: parties[index] ?? '', recurrence: 'none', autoRemind: false });
      });
    },
    extract(id: string, raw: unknown) {
      const input = object(raw, ['text']); const source = text(input.text, 'Nội dung chat', 8000);
      return mutate(id, state => parseDebt(state, source, 'chat'), false);
    },
    extractImage(id: string, result: {text: string; confidence: number; engine: string; imageHash: string; warnings: string[]}, selfName?: string) {
      return mutate(id, state => parseDebt(state, result.text.slice(0, 8000), 'screenshot', selfName ?? '', result), false);
    },
    confirm(id: string, proposalId: string, raw: unknown) {
      const input = object(raw, eventKeys);
      return mutate(id, state => {
        const proposal = state.proposals.find(item => item.id === proposalId);
        if (!proposal) return fail('Không tìm thấy đề xuất.', 'PROPOSAL_NOT_FOUND', 404);
        if (proposal.status === 'confirmed') return;
        if (proposal.status !== 'pending') return fail('Đề xuất đã được bỏ qua.', 'PROPOSAL_CLOSED', 409);
        const event = eventInput({ ...input, source: proposal.source, recurrence: proposal.source === 'recurring' ? 'monthly' : 'none' });
        const eventId = randomUUID();
        state.events.push({ ...event, source: proposal.source, id: eventId, status: 'pending' });
        proposal.status = 'confirmed'; proposal.eventId = eventId;
      });
    },
    dismiss(id: string, proposalId: string) {
      return mutate(id, state => {
        const row = state.proposals.find(item => item.id === proposalId);
        if (!row) return fail('Không tìm thấy đề xuất.', 'PROPOSAL_NOT_FOUND', 404);
        if (row.status === 'pending') row.status = 'dismissed';
      }, false);
    },
    recurring(id: string) {
      return mutate(id, state => {
        const groups = new Map<string, typeof state.sampleHistory>();
        for (const row of state.sampleHistory.filter(row => row.date >= addMonths(state.plan.today, -2) && row.date <= state.plan.today)) groups.set(row.title, [...(groups.get(row.title) ?? []), row]);
        for (const [title, rows] of groups) {
          const sorted = rows.sort((a, b) => a.date.localeCompare(b.date));
          if (sorted.length < 2 || !sorted.every(row => row.amount === sorted[0].amount)
            || !sorted.every((row, index) => index === 0 || addMonths(sorted[index - 1].date, 1) === row.date)) continue;
          if (state.events.some(row => row.title === title && row.status === 'pending') || state.proposals.some(row => row.source === 'recurring' && row.title === title)) continue;
          const latest = sorted[sorted.length - 1]; let nextDate = addMonths(latest.date, 1);
          while (nextDate < state.plan.today) nextDate = addMonths(nextDate, 1);
          state.proposals.push({ id: randomUUID(), title, amount: latest.amount, direction: latest.direction, date: nextDate,
            party: '', source: 'recurring', sourceSpan: sorted.map(row => `${row.date}: ${row.amount}đ`).join('; '), missingFields: [], status: 'pending' });
        }
      }, false);
    },
    preview(id: string, raw: unknown): Purchase {
      const data = object(raw, ['title', 'amount', 'plannedEventId', 'context', 'purchaseId']);
      const input: PurchaseInput = { title: text(data.title, 'Tên món'), amount: amount(data.amount), context: contextInput(data.context),
        ...(data.plannedEventId ? { plannedEventId: text(data.plannedEventId, 'Mã kế hoạch', 80) } : {}) };
      return atomic(() => {
        const state = load(id);
        const row = previewPurchase(state, input, data.purchaseId ? text(data.purchaseId, 'Mã khoản mua', 80) : undefined);
        save(state, false); return row;
      });
    },
    decision(id: string, purchaseId: string, raw: unknown) {
      const input = object(raw, ['choice', 'assessmentId', 'key']);
      const choice = enumeration(input.choice, ['hold', 'buy', 'cancel']);
      const assessmentId = text(input.assessmentId, 'Mã đánh giá', 80);
      return atomic(() => {
        const state = load(id), row = findPurchase(state, purchaseId);
        if (rememberKey(id, input.key, 'purchase:' + purchaseId + ':' + choice + ':' + assessmentId)) return view(state);
        if (row.status === 'bought' && choice === 'buy' || row.status === 'cancelled' && choice === 'cancel') return view(state);
        if (row.status === 'bought' || row.status === 'cancelled') return fail('Khoản mua đã kết thúc.', 'PURCHASE_CLOSED', 409);
        if (row.assessment.id !== assessmentId) return fail('Đánh giá đã thay đổi. Hãy kiểm tra lại.', 'STALE_ASSESSMENT', 409);
        if (choice === 'cancel') { row.status = 'cancelled'; learnDecision(state, row, 'cancel'); merchantStatus(state, row, 'cancelled'); save(state, false); return view(state); }
        if (choice === 'hold') {
          if (row.status !== 'held' || !row.holdUntil || Date.parse(row.holdUntil) <= Date.now()) {
            row.holdUntil = new Date(Date.now() + 10 * 60_000).toISOString(); row.holdCycle = (row.holdCycle ?? 0) + 1;
          }
          row.status = 'held'; row.holdMinutes = 10; row.reviewDue = false; merchantStatus(state, row, 'held'); save(state, false); return view(state);
        }
        const currentBalance = account(id).balance;
        if (row.assessment.revision !== state.plan.revision || row.assessment.balance !== currentBalance || row.assessment.today !== state.plan.today || row.assessment.modelVersion !== state.learningModel.version || row.assessment.availableBalance !== available(state)) {
          return fail('Dòng tiền đã thay đổi. Hãy kiểm tra lại khoản mua trước khi tiếp tục.', 'STALE_ASSESSMENT', 409);
        }
        if (available(state) + ownAllocation(state, row.plannedEventId) < row.amount) return fail('Số dư khả dụng không đủ; tiền cố định đang được giữ riêng.', 'INSUFFICIENT_BALANCE', 409);
        const journalId = randomUUID(), balanceAfter = currentBalance - row.amount;
        db.prepare('UPDATE accounts SET balance=? WHERE id=?').run(balanceAfter, id);
        db.prepare('INSERT INTO assistant_journal(id,account_id,purchase_id,amount,direction,kind,created_at) VALUES (?,?,?,?,?,?,?)')
          .run(journalId, id, row.id, row.amount, 'out', 'purchase', nowIso());
        if (row.plannedEventId) {
          const event = findEvent(state, row.plannedEventId);
          if (event.status !== 'pending') return fail('Khoản trong kế hoạch đã được ghi nhận.', 'STALE_ASSESSMENT', 409);
          releaseAllocation(state, event.id, 'planned-purchase');
          event.status = 'settled'; event.settlementId = journalId; cancelReminders(state, event.id); nextOccurrence(state, event);
        }
        learnDecision(state, row, 'buy'); merchantStatus(state, row, 'paid');
        row.status = 'bought'; row.transactionId = journalId; row.balanceAfter = balanceAfter;
        save(state); return view(state);
      });
    },
    feedback(id: string, purchaseId: string, raw: unknown) {
      const input = object(raw, ['kind', 'reason']);
      const kind = enumeration(input.kind, ['regret', 'unused', 'returned-fault', 'returned-change-mind', 'useful'] as const);
      const reason = text(input.reason, 'Lý do phản hồi', 500, true);
      return mutate(id, state => {
        const row = findPurchase(state, purchaseId);
        if (!['bought', 'cancelled'].includes(row.status)) return fail('Chỉ phản hồi khoản đã mua hoặc đã bỏ.', 'PURCHASE_OPEN', 409);
        const prior = state.feedback.find(item => item.purchaseId === purchaseId);
        if (prior) Object.assign(prior, { kind, reason, createdAt: nowIso() });
        else state.feedback.push({ id: randomUUID(), purchaseId, kind, reason, createdAt: nowIso() });
        if (kind !== 'returned-fault' && row.context.source !== 'unknown') updateLearning(state.learningModel, row.assessment.impulseFeatures ?? impulseFeatures(row.context), kind === 'useful' ? 0 : 1, .8,
          'feedback:' + purchaseId + ':' + kind, kind === 'useful' ? 'Người dùng xác nhận đã dùng hữu ích.' : 'Phản hồi trực tiếp về hối hận/không dùng/đổi ý, mạnh hơn quyết định mua hoặc bỏ.');
      });
    },
    reminders(id: string, automatic = false) {
      return mutate(id, state => {
        const hour = new Date(Date.now() + 7 * 3_600_000).getUTCHours();
        if (automatic && (hour >= 22 || hour < 8)) return;
        for (const purchase of state.purchases.filter(row => row.status === 'held' && row.holdUntil && Date.parse(row.holdUntil) <= Date.now())) {
          const eventId = 'purchase:' + purchase.id + ':' + (purchase.holdCycle ?? 1);
          purchase.reviewDue = true;
          if (!state.reminders.some(row => row.eventId === eventId)) state.reminders.push({ id: randomUUID(), eventId,
            party: 'Bạn', text: `Đã đủ 10 phút. Bạn có muốn xem lại ${purchase.title}? Giá và tồn kho cần kiểm tra lại.`,
            date: state.plan.today, status: 'delivered-local', channel: 'local', sentAt: nowIso() });
        }
        for (const row of state.reminders.filter(row => row.status === 'queued')) {
          const event = state.events.find(event => event.id === row.eventId);
          if (!event || event.status === 'settled' || !event.autoRemind || !state.plan.autoRemind) row.status = 'cancelled';
        }
        if (!state.plan.autoRemind) return;
        for (const event of state.events.filter(event => event.direction === 'in' && event.status === 'pending' && event.autoRemind && event.party && event.date <= state.plan.today)) {
          const prior = state.reminders.find(row => row.eventId === event.id && row.date === state.plan.today);
          if (prior) continue;
          state.reminders.push({ id: randomUUID(), eventId: event.id, party: event.party!,
            text: `Chào ${event.party}, mình nhắc khoản ${event.title} ${event.amount.toLocaleString('vi-VN')}đ đến hạn ${event.date}. Nếu bạn đã trả rồi, báo mình nhé.`,
            date: state.plan.today, status: 'delivered-local', channel: 'local', sentAt: nowIso() });
        }
      }, false);
    },
    scenario(id: string, raw: unknown) {
      const data = object(raw, ['name']); const scenario = enumeration(data.name, ['rent-risk', 'comfortable', 'already-short']);
      return mutate(id, state => {
        const original = seed(id); const balance = account(id).balance;
        for (const allocation of [...state.pocketAllocations]) releaseAllocation(state, allocation.eventId, 'scenario-reset');
        for (const call of state.salaryCalls.filter(row => ['ringing', 'answered'].includes(row.status))) call.status = 'dismissed';
        state.clockMode = 'live'; state.plan = { ...original.plan, revision: state.plan.revision };
        state.events = [...state.events.filter(row => row.status === 'settled').map(row => ({ ...row, recurrence: 'none' as const })), ...original.events];
        if (scenario === 'comfortable') state.events = state.events.filter(row => row.source !== 'bill' || row.status === 'settled');
        if (scenario === 'already-short') state.events.find(row => row.title === 'Tiền phòng' && row.status === 'pending')!.amount = safeMoney(balance + 500_000);
        state.monthPlan = { date: state.plan.today, revision: state.plan.revision + 1, events: structuredClone(state.events) };
        state.proposals = []; for (const reminder of state.reminders.filter(row => row.status === 'queued')) reminder.status = 'cancelled';
      });
    },
  };
}

export type CashflowStore = ReturnType<typeof createCashflowStore>;
