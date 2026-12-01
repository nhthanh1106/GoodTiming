import { useState } from 'react';
import { ScrollView, StyleSheet, Text, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { AppHeader, BalanceCard, BottomNavigation, Button, EmptyState, ErrorState, FilterBar, ListRow, LoadingState, Panel, SearchInput } from '../src/ui';
import { colors, layout, space, type } from '../src/theme/tokens';

export default function Showcase() {
  const [query, setQuery] = useState('');
  const [tab, setTab] = useState('home');
  const [filter, setFilter] = useState<'all' | 'sent'>('all');
  const [status, setStatus] = useState('Sẵn sàng');
  return <SafeAreaView style={s.safe}>
    <ScrollView contentContainerStyle={s.scroll}>
      <View style={s.frame}>
        <AppHeader />
        <Text accessibilityRole="header" style={s.title}>Thư viện giao diện</Text>
        <BalanceCard amount={1_000_000} account="Tài khoản" />
        <Panel>
          <SearchInput label="Tìm mẫu" value={query} onChangeText={setQuery} />
          <FilterBar items={[{ id: 'all', label: 'Tất cả' }, { id: 'sent', label: 'Đã gửi' }]} selection={filter} onSelect={setFilter} />
          <ListRow label="Tài khoản" detail="Thông tin tài khoản" selected onPress={() => setStatus('Đã chọn tài khoản')} />
          <Button label="Thử thao tác" onPress={() => setStatus('Đã bấm nút')} />
          <Button label="Nút đang khóa" secondary disabled onPress={() => {}} />
          <Text>{status}</Text>
          <LoadingState />
          <EmptyState text="Chưa có kết quả phù hợp." />
          <ErrorState text="Ví Mầm gặp lỗi. Hãy thử lại." />
        </Panel>
      </View>
    </ScrollView>
    <BottomNavigation active={tab} tabs={[
      { id: 'home', label: 'Tổng quan', icon: '⌂', onPress: () => setTab('home') },
      { id: 'history', label: 'Lịch sử', icon: '↺', onPress: () => setTab('history') },
      { id: 'profile', label: 'Hồ sơ', icon: '◎', onPress: () => setTab('profile') },
    ]} />
  </SafeAreaView>;
}

const s = StyleSheet.create({
  safe: { flex: 1, backgroundColor: colors.page },
  scroll: { alignItems: 'center', padding: space.lg },
  frame: { width: '100%', maxWidth: layout.maxWidth, gap: space.md },
  title: { color: colors.ink, fontSize: type.heading, fontWeight: '800' },
});
