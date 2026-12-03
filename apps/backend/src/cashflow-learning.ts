import type { LearningModel, PurchaseContext } from './cashflow-types.js';

export function newLearningModel(): LearningModel {
  return { version: 1, updates: 0, bias: -2.2,
    weights: { urgency: 1.4, fastDecision: 1.25, recentOrders: 1.05, lateNight: 1.35, planned: -3.0,
      salaryRecency: .15, amountBalanceRatio: .4, recentSpendRatio: .3, installmentPressure: .2 },
    history: [], mode: 'online-logistic',
    limitation: 'Model tuyến tính học online từ phản hồi; điểm không phải xác suất hối hận. Quyết định mua/bỏ chỉ là tín hiệu yếu, chưa chứng minh cải thiện độ chính xác.' };
}
export type WalletSignals = { salaryRecency?: number; amountBalanceRatio?: number; recentSpendRatio?: number; installmentPressure?: number };
const unit = (value = 0) => Number.isFinite(value) ? Math.max(0, Math.min(1, value)) : 0;
export function impulseFeatures(context: PurchaseContext, wallet: WalletSignals = {}): Record<string, number> {
  return { urgency: ['flash-sale', 'livestream'].includes(context.source) ? 1 : 0,
    fastDecision: context.decisionSeconds === undefined ? 0 : context.decisionSeconds < 60 ? 1 : 0,
    recentOrders: context.recentOrders === undefined ? 0 : Math.min(1, context.recentOrders / 3),
    lateNight: context.hour !== undefined && (context.hour >= 23 || context.hour < 5) ? 1 : 0,
    planned: context.source === 'planned' ? 1 : 0, salaryRecency: unit(wallet.salaryRecency), amountBalanceRatio: unit(wallet.amountBalanceRatio),
    recentSpendRatio: unit(wallet.recentSpendRatio), installmentPressure: unit(wallet.installmentPressure) };
}
export function predictImpulse(context: PurchaseContext, model: LearningModel, wallet: WalletSignals = {}) {
  const features = impulseFeatures(context, wallet);
  if (context.source === 'unknown') return { score: null, features };
  const logit = Object.entries(features).reduce((sum, [name, value]) => sum + value * (model.weights[name] ?? 0), model.bias);
  const score = Math.round(100 / (1 + Math.exp(-Math.max(-10, Math.min(10, logit)))));
  return { score, features };
}
export function updateLearning(model: LearningModel, features: Record<string, number>, target: number, rate: number, source: string, reason: string) {
  if (model.history.some(item => item.source === source)) return;
  const logit = Object.entries(features).reduce((sum, [name, value]) => sum + value * (model.weights[name] ?? 0), model.bias);
  const prediction = 1 / (1 + Math.exp(-Math.max(-10, Math.min(10, logit))));
  const error = target - prediction;
  let delta = 0;
  for (const [name, value] of Object.entries(features)) {
    const prior = model.weights[name] ?? 0;
    const minimum = name === 'planned' ? -5 : 0;
    const maximum = name === 'planned' ? -.2 : 4;
    model.weights[name] = Math.max(minimum, Math.min(maximum, prior + rate * error * value));
    delta += Math.abs(model.weights[name] - prior);
  }
  const priorBias = model.bias;
  model.bias = Math.max(-4, Math.min(-.2, model.bias + rate * error));
  delta += Math.abs(model.bias - priorBias);
  model.version++; model.updates++;
  const at = new Date(Date.now()).toISOString();
  const nextLogit = Object.entries(features).reduce((sum, [name, value]) => sum + value * (model.weights[name] ?? 0), model.bias);
  const after = 1 / (1 + Math.exp(-Math.max(-10, Math.min(10, nextLogit))));
  model.lastUpdate = { at, source, target, rate, predictionBefore: prediction, predictionAfter: after,
    scoreBefore: Math.round(prediction * 100), scoreAfter: Math.round(after * 100), weightDelta: delta, reason };
  model.history.push({ at, source, target, reason });
  if (model.history.length > 200) model.history = model.history.slice(-200);
}
