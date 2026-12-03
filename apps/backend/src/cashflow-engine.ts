import { randomUUID } from 'node:crypto';
import { AssistantError } from './cashflow-errors.js';
import { newLearningModel, predictImpulse, type WalletSignals } from './cashflow-learning.js';
import type { FinancialBand, ImpulseBand, Intervention, LearningModel, MonthPlan, Assessment, CashEvent, CashPlan, Feedback, Forecast, ForecastDay, PurchaseInput, Shortage } from './cashflow-types.js';

export const dayMs = 86_400_000;
export const localToday = () => new Date(Date.now() + 7 * 3_600_000).toISOString().slice(0, 10);
export function validDate(value: unknown): value is string {
  return typeof value === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(value)
    && Number.isFinite(Date.parse(value)) && new Date(value).toISOString().slice(0, 10) === value;
}
export function addDays(date: string, count: number) { return new Date(Date.parse(date) + count * dayMs).toISOString().slice(0, 10); }
export function addMonths(date: string, count: number) {
  const value = new Date(date);
  const day = value.getUTCDate();
  value.setUTCDate(1); value.setUTCMonth(value.getUTCMonth() + count);
  const last = new Date(Date.UTC(value.getUTCFullYear(), value.getUTCMonth() + 1, 0)).getUTCDate();
  value.setUTCDate(Math.min(day, last)); return value.toISOString().slice(0, 10);
}
export function safeMoney(value: number) {
  if (!Number.isSafeInteger(value)) throw new AssistantError(400, 'MONEY_RANGE', 'Tổng tiền vượt giới hạn VND an toàn.');
  return value;
}
function calculate(balance: number, plan: CashPlan, events: CashEvent[], optimistic: boolean): Omit<Forecast, 'optimisticDailyBudget'> {
  if (!validDate(plan.today) || !validDate(plan.payday)) throw new AssistantError(400, 'INVALID_DATE', 'Ngày kế hoạch không hợp lệ.');
  const count = Math.round((Date.parse(plan.payday) - Date.parse(plan.today)) / dayMs);
  if (count < 1 || count > 366) throw new AssistantError(400, 'INVALID_PAYDAY', 'Ngày lương phải sau hôm nay từ 1 đến 366 ngày.');
  let cash = safeMoney(balance), dailyBudget = Number.MAX_SAFE_INTEGER, reserveGap = 0;
  let shortage: Shortage | null = null;
  const days: ForecastDay[] = [];
  for (let k = 1; k <= count; k++) {
    const date = addDays(plan.today, k - 1);
    const rows = events.filter(row => row.status === 'pending' && (row.confirmed || optimistic)
      && (row.date === date || (k === 1 && row.date < date))).sort((a, b) => {
      const timeA = a.time ?? (a.direction === 'out' ? '00:00' : '23:59');
      const timeB = b.time ?? (b.direction === 'out' ? '00:00' : '23:59');
      return a.date.localeCompare(b.date) || timeA.localeCompare(timeB)
        || (a.direction === b.direction ? a.id.localeCompare(b.id) : a.direction === 'out' ? -1 : 1);
    });
    const opening = cash; let minimum = cash, income = 0, outgoing = 0;
    for (const row of rows) {
      if (row.direction === 'in') { income = safeMoney(income + row.amount); cash = safeMoney(cash + row.amount); }
      else { outgoing = safeMoney(outgoing + row.amount); cash = safeMoney(cash - row.amount); }
      minimum = Math.min(minimum, cash);
      if (cash < 0 && (!shortage || shortage.date === date && -cash > shortage.amount)) {
        shortage = { date, amount: -cash, eventTitle: row.title };
      }
    }
    if (minimum < 0 && !shortage) shortage = { date, amount: -minimum, eventTitle: 'Số dư đầu ngày' };
    const available = safeMoney(minimum - plan.reserve);
    reserveGap = Math.max(reserveGap, plan.reserve - minimum);
    dailyBudget = Math.min(dailyBudget, Math.floor(available / k));
    days.push({ date, opening, income, outgoing, closing: cash, minimum, available, events: rows });
  }
  return { dailyBudget: Math.max(0, dailyBudget), daysUntilPayday: count, days, shortage, reserveGap: Math.max(0, reserveGap) };
}
export function forecast(balance: number, plan: CashPlan, events: CashEvent[]): Forecast {
  const base = calculate(balance, plan, events, false);
  return { ...base, optimisticDailyBudget: calculate(balance, plan, events, true).dailyBudget };
}
const formatMoney = (value: number) => new Intl.NumberFormat('vi-VN').format(value) + 'đ';
const dateLabel = (date: string) => date.slice(8, 10) + '/' + date.slice(5, 7);
export function assessPurchase(balance: number, plan: CashPlan, events: CashEvent[], input: PurchaseInput, feedback: Feedback[] = [], model: LearningModel = newLearningModel(), availableBalance = balance, monthPlanRevision = plan.revision, monthPlan?: MonthPlan, wallet: WalletSignals = {}): Assessment {
  const before = forecast(balance, plan, events);
  const planned = input.plannedEventId ? events.find(row => row.id === input.plannedEventId && row.status === 'pending' && row.direction === 'out') : undefined;
  if (input.plannedEventId && !planned) throw new AssistantError(400, 'INVALID_PLANNED_ITEM', 'Khoản mua đã lên kế hoạch không còn khả dụng.');
  const purchase: CashEvent = { id: 'purchase-preview', title: input.title, amount: input.amount, direction: 'out',
    date: plan.today, time: '00:00', confirmed: true, source: 'planned', status: 'pending' };
  const after = forecast(balance, plan, [...events.filter(row => row.id !== planned?.id), purchase]);
  // Compare against the cycle-opening schedule as well as the current calendar.
  // Already settled entries are excluded. Pending edits/deletions cannot silently
  // erase the original obligations from this comparison. New current entries remain.
  const originalIds = new Set(monthPlan?.events.map(row => row.id) ?? []);
  const monthEvents = monthPlan ? [...monthPlan.events.filter(row => row.status === 'pending'
    && !events.some(current => current.id === row.id && current.status === 'settled')),
    ...events.filter(row => !originalIds.has(row.id))] : events;
  const monthPlanBefore = forecast(balance, plan, monthEvents);
  const monthPlanAfter = forecast(balance, plan, [...monthEvents.filter(row => row.id !== planned?.id), purchase]);
  const baselinePlanned = planned && monthPlan?.events.find(row => row.id === planned.id);
  const monthPlanDifference = { amount: input.amount, date: plan.today, plannedAmount: baselinePlanned?.amount ?? null,
    plannedDate: baselinePlanned?.date ?? null, priceDelta: input.amount - (baselinePlanned?.amount ?? 0),
    daysEarlier: baselinePlanned ? Math.max(0, Math.round((Date.parse(baselinePlanned.date) - Date.parse(plan.today)) / dayMs)) : 0 };
  const beforeLow = Math.min(...before.days.map(row => row.minimum), ...monthPlanBefore.days.map(row => row.minimum));
  const afterLow = Math.min(...after.days.map(row => row.minimum), ...monthPlanAfter.days.map(row => row.minimum));
  const riskAfter = monthPlanAfter.shortage && (!after.shortage || monthPlanAfter.shortage.date < after.shortage.date
    || monthPlanAfter.shortage.date === after.shortage.date && monthPlanAfter.shortage.amount > after.shortage.amount) ? monthPlanAfter : after;
  const riskBefore = riskAfter === monthPlanAfter ? monthPlanBefore : before;
  const moreRisk = afterLow < beforeLow;
  // Thin means the lowest forecast cushion is at most the reserve plus two
  // baseline spending days (at least 10% of current wallet), not a cash deficit.
  const thinThreshold = safeMoney(plan.reserve + Math.max(before.dailyBudget * 2, Math.floor(balance * .1)));
  const financialBand: FinancialBand = riskAfter.shortage ? 'broken' : afterLow <= thinThreshold || input.amount > availableBalance ? 'thin' : 'safe';
  const planScore = financialBand === 'broken' ? 95 : financialBand === 'thin' ? 80 : moreRisk ? 20 : 0;
  const context = input.context;
  const predicted = predictImpulse(context, model, wallet);
  const impulseScore = predicted.score;
  const impulseBand: ImpulseBand = impulseScore === null ? 'unknown' : impulseScore < 40 ? 'low' : impulseScore < 70 ? 'medium' : 'high';
  const intervention: Intervention = impulseBand === 'high' && financialBand !== 'safe' ? 'red'
    : impulseBand === 'low' && financialBand === 'safe' ? 'pass' : 'gentle';
  const reasons: string[] = [];
  if (predicted.features.urgency) reasons.push('Nguồn mua có yếu tố thúc giục');
  if (predicted.features.fastDecision) reasons.push('Quyết định trong chưa đầy một phút');
  if (predicted.features.recentOrders) reasons.push('Tần suất đặt đơn gần đây được đưa vào model');
  if (predicted.features.lateNight) reasons.push('Mua vào khung giờ khuya');
  if (predicted.features.planned) reasons.push('Bạn khai báo đây là khoản mua có kế hoạch');
  if (impulseScore === null) reasons.push('Chưa đủ ngữ cảnh để đánh giá bốc đồng');
  if (model.updates) reasons.push(`Model cá nhân đã nhận ${model.updates} phản hồi có nguồn`);
  if (planned) reasons.push('Đã thay khoản dự kiến bằng giá và thời điểm mua thực tế, tránh trừ hai lần');
  if (monthPlan) reasons.push(`Đã đối chiếu lịch tài chính đầu kỳ ${dateLabel(monthPlan.date)}, phiên bản ${monthPlan.revision}; loại khoản đã thanh toán khỏi dự báo.`);
  if (baselinePlanned && (monthPlanDifference.priceDelta || monthPlanDifference.daysEarlier)) reasons.push(`So lịch đầu kỳ: giá chênh ${formatMoney(monthPlanDifference.priceDelta)}, mua sớm ${monthPlanDifference.daysEarlier} ngày.`);
  let consequence = 'Khoản mua này vẫn nằm trong dòng tiền dự kiến của bạn.';
  if (riskAfter.shortage) {
    const priorDay = riskBefore.days.find(row => row.date === riskAfter.shortage!.date);
    const priorDeficit = priorDay ? Math.max(0, -priorDay.minimum) : 0;
    const extra = Math.max(0, riskAfter.shortage.amount - priorDeficit);
    consequence = priorDeficit ? `Kế hoạch đã thiếu ${formatMoney(priorDeficit)}; đơn này làm tăng thêm ${formatMoney(extra)} vào ngày ${dateLabel(riskAfter.shortage.date)}.`
      : `Đơn ${formatMoney(input.amount)} này làm ngày ${dateLabel(riskAfter.shortage.date)} bạn thiếu ${formatMoney(riskAfter.shortage.amount)} cho ${riskAfter.shortage.eventTitle}.`;
  } else if (after.reserveGap) consequence = `Sau mua, bạn xuống dưới mức dự phòng tối đa ${formatMoney(after.reserveGap)}; chưa thiếu tiền trả khoản bắt buộc.`;
  else if (financialBand === 'thin') consequence = `Sau mua, mức tiền thấp nhất là ${formatMoney(Math.max(0, afterLow))}, sát vùng đệm ${formatMoney(thinThreshold)}; chưa thiếu tiền trả khoản bắt buộc.`;
  else if (moreRisk && input.amount > before.dailyBudget) consequence = `Đơn này vượt ngân sách đều ${formatMoney(before.dailyBudget)}/ngày. Ngân sách mới là ${formatMoney(after.dailyBudget)}/ngày.`;
  if (riskAfter === monthPlanAfter && riskAfter.shortage && !after.shortage) consequence = 'Theo lịch đầu kỳ: ' + consequence;
  return { id: randomUUID(), revision: plan.revision, balance, today: plan.today, before, after, planScore, impulseScore,
    showBrake: intervention === 'red', financialBand, impulseBand, intervention, thinThreshold, availableBalance, modelVersion: model.version, impulseFeatures: predicted.features, monthPlanRevision, monthPlanBefore, monthPlanAfter, monthPlanDifference, reasons, consequence,
    mode: 'sample-rules', policyVersion: 'matrix-3x3-online-v2' };
}
