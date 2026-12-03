import { useEffect, useState } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import type { AssistantState } from '../../backend/src/cashflow-types';
import { money } from './ui';
import { WebIcon } from './web-icon';
import { web } from './theme/web';

export function AssistantEntry({ accountId, balance, disabled, open }: {
  accountId: string; balance?: number; disabled?: boolean; open: () => void;
}) {
  const [state, setState] = useState<AssistantState>();
  useEffect(() => {
    if (disabled) return;
    const controller = new AbortController();
    setState(undefined);
    const base = (process.env.EXPO_PUBLIC_API_BASE_URL ?? 'http://127.0.0.1:3781').replace(/\/+$/, '');
    void fetch(base + '/assistant/' + encodeURIComponent(accountId), { signal: controller.signal })
      .then(response => response.ok ? response.json() : undefined)
      .then(value => { if (!controller.signal.aborted) setState(value); })
      .catch(() => { /* Opening the assistant provides the retry control. */ });
    return () => controller.abort();
  }, [accountId, balance, disabled]);
  return <Pressable accessibilityRole="button" accessibilityLabel="Trợ lý dòng tiền" disabled={disabled}
    testID="cashflow-entry" onPress={open} style={({ pressed }) => [s.wrap, (disabled || pressed) && s.dim]}>
    <View style={s.heading}><View style={s.icon}><WebIcon name="chart" size={25} color={web.dark} /></View>
      <View style={s.flex}><Text style={s.eyebrow}>NHÌN TRƯỚC, CHI AN TÂM</Text><Text style={s.title}>Trợ lý dòng tiền</Text></View>
      <Text style={s.arrow}>›</Text></View>
    <View style={s.summary}><View style={s.flex}><Text style={s.caption}>Ngân sách an toàn mỗi ngày</Text>
      <Text style={s.budget}>{state ? money(state.forecast.dailyBudget) : 'Xem kế hoạch của bạn'}</Text></View>
      {state && <View style={s.count}><Text style={s.days}>{state.forecast.daysUntilPayday}</Text><Text style={s.countText}>ngày đến lương</Text></View>}
    </View>
    <View style={s.footer}><Text style={s.hint}>Lịch thu chi · Phanh Tay</Text><Text style={s.link}>Mở trợ lý ↗</Text></View>
  </Pressable>;
}
const s = StyleSheet.create({
  wrap: { borderRadius: 22, padding: 16, gap: 14, backgroundColor: '#FCE6F1', borderWidth: 1, borderColor: '#F5D2E3', minHeight: 48 },
  dim: { opacity: .55 }, heading: { flexDirection: 'row', alignItems: 'center', gap: 10 },
  icon: { width: 44, height: 44, borderRadius: 15, backgroundColor: '#D9F79A', alignItems: 'center', justifyContent: 'center' },
  flex: { flex: 1, minWidth: 0 }, eyebrow: { color: web.primary, fontSize: 10, fontWeight: '800', letterSpacing: .7, lineHeight: 15 },
  title: { color: web.dark, fontSize: 20, fontWeight: '800', lineHeight: 27 }, arrow: { fontSize: 30, color: web.primary },
  summary: { flexDirection: 'row', alignItems: 'center', gap: 12 }, caption: { color: '#755565', fontSize: 12, lineHeight: 18 },
  budget: { color: web.dark, fontSize: 25, lineHeight: 34, fontWeight: '800', letterSpacing: -.7 },
  count: { alignItems: 'center', paddingLeft: 12, borderLeftWidth: 1, borderColor: '#EDC9DB' },
  days: { color: web.dark, fontSize: 24, lineHeight: 29, fontWeight: '800' }, countText: { fontSize: 10, lineHeight: 15, color: '#755565' },
  footer: { borderTopWidth: 1, borderColor: '#F0CDDE', paddingTop: 10, flexDirection: 'row', justifyContent: 'space-between', flexWrap: 'wrap', gap: 8 },
  hint: { color: '#755565', fontSize: 12, lineHeight: 18 }, link: { color: web.primary, fontSize: 12, fontWeight: '800', lineHeight: 18 },
});
