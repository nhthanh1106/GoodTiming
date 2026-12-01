import type { PropsWithChildren } from 'react';
import { ActivityIndicator, Pressable, StyleSheet, Text, TextInput, View } from 'react-native';
import { colors as color, layout, radius, space, type } from './theme/tokens';

export { color };

export const money = (amount: number) => new Intl.NumberFormat('vi-VN').format(amount) + ' ₫';
export const dateLabel = (value: string) => new Intl.DateTimeFormat('vi-VN', {
  dateStyle: 'short', timeStyle: 'short', timeZone: 'Asia/Ho_Chi_Minh',
}).format(new Date(value));

type ButtonProps = { label: string; onPress: () => void; secondary?: boolean; disabled?: boolean };

export function Button({ label, onPress, secondary, disabled }: ButtonProps) {
  return <Pressable accessibilityRole="button" accessibilityState={{ disabled }} disabled={disabled}
    onPress={onPress} style={({ pressed }) => [styles.button, secondary && styles.secondary, (pressed || disabled) && styles.dim]}>
    <Text style={[styles.buttonText, secondary && styles.secondaryText]}>{label}</Text>
  </Pressable>;
}

export function Panel({ children }: PropsWithChildren) {
  return <View style={styles.panel}>{children}</View>;
}

export function AppHeader() {
  return <View style={styles.header}>
    <View style={styles.brand}><View style={styles.mark}><Text style={styles.markText}>M</Text></View><Text style={styles.brandText}>Ví Mầm</Text></View>
  </View>;
}

type Tab = { id: string; label: string; icon: string; onPress: () => void; disabled?: boolean };

export function BottomNavigation({ tabs, active }: { tabs: Tab[]; active: string }) {
  return <View style={styles.navBackground}>
    <View style={styles.nav}>
      {tabs.map(tab => <Pressable key={tab.id} accessibilityRole="button" accessibilityLabel={tab.label}
        accessibilityState={{ selected: tab.id === active, disabled: tab.disabled }} onPress={tab.onPress}
        disabled={tab.disabled} style={[styles.tab, tab.id === active && styles.tabActive, tab.disabled && styles.dim]}>
        <Text accessible={false} style={styles.tabIcon}>{tab.icon}</Text>
        <Text style={styles.tabLabel}>{tab.label}</Text>
      </Pressable>)}
    </View>
  </View>;
}

export function BalanceCard({ amount, account }: { amount?: number; account?: string }) {
  return <View style={styles.balance}>
    <Text style={styles.balanceLabel}>Số dư ví</Text>
    <Text accessibilityLabel={amount === undefined ? 'Đang tải số dư' : 'Số dư ' + money(amount)}
      adjustsFontSizeToFit numberOfLines={1} style={styles.balanceValue}>{amount === undefined ? '—' : money(amount)}</Text>
    <Text style={styles.balanceLabel}>{account ?? 'Tài khoản'}</Text>
  </View>;
}

export function SearchInput({ label, value, onChangeText }: { label: string; value: string; onChangeText: (s: string) => void }) {
  return <TextInput accessibilityLabel={label} placeholder={label} placeholderTextColor={color.muted}
    autoCorrect={false} value={value} onChangeText={onChangeText} style={styles.input} maxLength={120} />;
}

export function FilterBar<T extends string>({ items, selection, onSelect }: {
  items: { id: T; label: string }[]; selection: T; onSelect: (value: T) => void;
}) {
  return <View style={styles.filters}>
    {items.map(item => <Pressable key={item.id} accessibilityRole="button"
      accessibilityState={{ selected: selection === item.id }} onPress={() => onSelect(item.id)}
      style={[styles.filter, selection === item.id && styles.tabActive]}>
      <Text style={styles.tabLabel}>{item.label}</Text>
    </Pressable>)}
  </View>;
}

export function ListRow({ label, detail, value, onPress, selected, disabled }: {
  label: string; detail?: string; value?: string; onPress: () => void; selected?: boolean; disabled?: boolean;
}) {
  return <Pressable accessibilityRole="button" accessibilityState={{ selected, disabled }} disabled={disabled}
    onPress={onPress} style={[styles.row, selected && styles.tabActive]}>
    <View style={styles.rowText}><Text style={styles.rowLabel}>{label}</Text>
      {detail && <Text style={styles.muted}>{detail}</Text>}
    </View>
    {value && <Text style={styles.rowLabel}>{value}</Text>}
  </Pressable>;
}

export function LoadingState() {
  return <View style={styles.status}><ActivityIndicator accessibilityLabel="Đang xử lý" color={color.primary} />
    <Text style={styles.muted}>Đang xử lý…</Text></View>;
}

export function EmptyState({ text }: { text: string }) {
  return <Text style={styles.empty}>{text}</Text>;
}

export function ErrorState({ text }: { text: string }) {
  return <Text accessibilityRole="alert" style={styles.error}>{text}</Text>;
}

export const styles = StyleSheet.create({
  panel: { padding: space.lg, backgroundColor: color.white, borderWidth: 1, borderColor: color.border, borderRadius: radius.card, gap: space.md },
  button: { paddingHorizontal: space.lg, paddingVertical: space.md, minHeight: layout.touchTarget, justifyContent: 'center', borderRadius: radius.control, backgroundColor: color.primary },
  buttonText: { color: color.white, fontWeight: '700', textAlign: 'center', fontSize: type.body },
  secondary: { backgroundColor: color.surface, borderWidth: 1, borderColor: color.border },
  secondaryText: { color: color.ink },
  dim: { opacity: 0.55 },
  demo: { backgroundColor: color.accent, color: color.ink, fontSize: type.badge, fontWeight: '800', letterSpacing: 1.4, paddingVertical: 6, paddingHorizontal: 12, borderRadius: radius.badge },
  header: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', paddingVertical: space.sm },
  brand: { flexDirection: 'row', alignItems: 'center', gap: space.sm },
  mark: { width: 38, height: 38, borderRadius: 13, backgroundColor: color.primary, alignItems: 'center', justifyContent: 'center' },
  markText: { color: color.accent, fontSize: 19, fontWeight: '900' },
  brandText: { color: color.ink, fontSize: 22, fontWeight: '800', letterSpacing: -0.7 },
  navBackground: { borderTopWidth: 1, borderTopColor: color.border, backgroundColor: color.white, alignItems: 'center' },
  nav: { flexDirection: 'row', padding: space.sm, gap: space.sm, width: '100%', maxWidth: layout.maxWidth },
  tab: { flex: 1, alignItems: 'center', justifyContent: 'center', borderRadius: radius.control, minHeight: 52, gap: 2 },
  tabActive: { backgroundColor: color.selected },
  tabIcon: { color: color.primary, fontSize: 19, fontWeight: '800' },
  tabLabel: { color: color.ink, fontWeight: '700', fontSize: type.small },
  balance: { backgroundColor: color.primary, borderRadius: radius.hero, padding: space.xxl, gap: space.sm },
  balanceLabel: { color: '#D7E9F0', fontSize: type.body, fontWeight: '600' },
  balanceValue: { color: color.accent, fontWeight: '800', fontSize: type.balance, letterSpacing: -1.2 },
  input: { borderColor: color.border, borderWidth: 1, backgroundColor: color.surface, borderRadius: radius.control, padding: space.md, minHeight: layout.touchTarget, color: color.ink, fontSize: 16 },
  filters: { flexDirection: 'row', flexWrap: 'wrap', gap: space.sm },
  filter: { paddingHorizontal: space.md, minHeight: layout.touchTarget, justifyContent: 'center', borderRadius: radius.control, backgroundColor: color.surface },
  row: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', minHeight: 54, borderRadius: radius.control, paddingHorizontal: space.md, paddingVertical: space.sm, gap: space.sm, backgroundColor: color.surface },
  rowText: { flex: 1, gap: 2 },
  rowLabel: { color: color.ink, fontWeight: '700', fontSize: type.body },
  muted: { color: color.muted, fontSize: type.small, lineHeight: 19 },
  status: { flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: space.sm, paddingVertical: space.md },
  empty: { color: color.muted, paddingVertical: space.sm, lineHeight: 21 },
  error: { color: color.danger, backgroundColor: color.dangerSurface, padding: space.md, borderRadius: radius.control, lineHeight: 20 },
});
