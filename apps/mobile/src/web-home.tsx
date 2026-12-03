import { useEffect, useState, type PropsWithChildren, type ReactNode } from 'react';
import { Modal, Pressable, ScrollView, StyleSheet, Text, TextInput, View } from 'react-native';
import type { Account, Transfer } from './api';
import { dateLabel, EmptyState, ErrorState, LoadingState, money } from './ui';
import { fold } from './wallet-view';
import { web as palette } from './theme/web';
import { WebIcon, ServiceIcon, type IconName } from './web-icon';
import { LetterArt, WalletBloom } from './web-art';
import { BillPanel, CodePanel, PerksPanel, type ExtraPanel } from './web-extras';

export type HomePanel = 'search' | 'notices' | 'services' | ExtraPanel;
const panelKey = 'viMamHomePanel';
const panelTitles = { search: 'Tìm tính năng', notices: 'Thông báo', services: 'Khám phá dịch vụ',
  perks: 'Ưu đãi của bạn', code: 'Mã cá nhân', bill: 'Hóa đơn điện' };
const panelHints = {
  search: 'Nhập tên công cụ bạn muốn mở.',
  notices: 'Cập nhật hoạt động tài khoản của bạn.',
  services: 'Các tiện ích trong Ví Mầm.',
  perks: 'Khám phá quà nhỏ trong trải nghiệm Ví Mầm.',
  code: 'Mã cá nhân của tài khoản đang chọn.',
  bill: 'Tra cứu thông tin hóa đơn điện.',
};
const futureServices = [
  { name: 'Thanh toán hóa đơn', detail: 'Ví Mầm chưa hỗ trợ thanh toán hóa đơn.' },
  { name: 'Nạp điện thoại', detail: 'Ví Mầm chưa hỗ trợ nạp tiền điện thoại.' },
];

type Action = { label: string; run: () => void; disabled?: boolean };
type HomeProps = {
  account?: Account;
  accounts: Account[];
  notices: Transfer[];
  busy: boolean;
  error: string;
  transfer: () => void;
  history: () => void;
  profile: () => void;
  reset: () => void;
  retry: () => void;
  select: (id: string) => void;
  openNotice: (transfer: Transfer) => void;
  assistant: () => void;
  assistantEntry?: ReactNode;
  panel: HomePanel | null;
  setPanel: (value: HomePanel | null) => void;
};

export function HomeHeader({ panel }: { panel: HomePanel | null }) {
  return <View style={s.header} testID="home-header"><View style={s.headerInner}>
    <View style={s.brandRow}>
      <View style={s.logoRow}><View style={s.brandMark}><Text style={s.brandLeaf}>m</Text></View>
        <Text style={s.brand}>Ví Mầm</Text></View>
    </View>
    <Text accessibilityRole="header" style={s.title}>{panel ? panelTitles[panel] : 'Tổng quan'}</Text>
  </View></View>;
}

export function HomeTabs({ tabs, active = 0, extra, panel }: {
  tabs: Action[]; active?: number; extra?: (panel: ExtraPanel) => void; panel?: HomePanel | null;
}) {
  const items = extra ? [tabs[0], { label: 'Ưu đãi', run: () => extra('perks'), disabled: tabs[0].disabled },
    { label: 'Mã cá nhân', run: () => extra('code'), disabled: tabs[0].disabled }, tabs[1], tabs[2]] : tabs;
  const icons: IconName[] = extra ? ['home', 'gift', 'scan', 'history', 'user'] : ['home', 'history', 'user'];
  const selection = panel === 'perks' ? 1 : panel === 'code' ? 2 : extra ? [0, 3, 4][active] : active;
  return <View style={s.footer} testID="home-tabs"><View style={s.footerInner}>
    {items.map((tab, i) => <Pressable key={tab.label} accessibilityRole="button" accessibilityLabel={tab.label}
      accessibilityState={{ selected: i === selection, disabled: tab.disabled }} disabled={tab.disabled}
      onPress={tab.run} style={[s.navItem, i === selection && s.navSelected, extra && i === 2 && s.navCenter]}>
      <View style={extra && i === 2 ? s.navOrb : undefined}><WebIcon name={icons[i]} size={extra && i === 2 ? 29 : 25}
        color={extra && i === 2 ? palette.white : i === selection ? palette.primary : palette.muted} />
      </View><Text style={[s.navLabel, i === selection && s.navActiveLabel]}>{tab.label}</Text>
    </Pressable>)}
  </View></View>;
}

export function readHomePanel(): HomePanel | null {
  if (typeof window === 'undefined') return null;
  const value = window.history.state?.[panelKey];
  return value && value in panelTitles ? value as HomePanel : null;
}

export function openHomePanel(value: HomePanel) {
  window.history.pushState({ ...window.history.state, [panelKey]: value }, '');
}
export function leaveHomePanel() {
  if (!readHomePanel()) return;
  const state = { ...window.history.state };
  delete state[panelKey];
  window.history.replaceState(state, '');
}

export function dismissHomePanel() {
  if (!readHomePanel()) return false;
  window.history.back();
  return true;
}

export function WebHome({ account, accounts, notices, busy, error, transfer, history,
  profile, reset, retry, select, openNotice, panel, setPanel, assistant, assistantEntry }: HomeProps) {
  const [query, setQuery] = useState('');
  const [serviceInfo, setServiceInfo] = useState<(typeof futureServices)[number]>();
  const unavailable = busy || !!error || !account;
  const transferUnavailable = unavailable || accounts.length < 2;
  const actions: Action[] = [
    { label: 'Chuyển tiền', run: transfer, disabled: transferUnavailable },
    { label: 'Lịch sử giao dịch', run: history, disabled: unavailable },
    { label: 'Hồ sơ tài khoản', run: profile, disabled: unavailable },
    { label: 'Đặt lại dữ liệu', run: reset, disabled: unavailable },
    { label: 'Trợ lý dòng tiền', run: assistant, disabled: unavailable },
  ];
  const term = fold(query);
  const results = actions.filter(action => fold(action.label).includes(term));

  useEffect(() => {
    function restorePanel() {
      setServiceInfo(undefined);
      setPanel(readHomePanel());
    }
    function closeWithEscape(event: KeyboardEvent) {
      if (event.key === 'Escape' && serviceInfo) {
        setServiceInfo(undefined);
        event.preventDefault();
      } else if (event.key === 'Escape' && dismissHomePanel()) {
        event.preventDefault();
      }
    }
    window.addEventListener('popstate', restorePanel);
    window.addEventListener('keydown', closeWithEscape);
    return () => {
      window.removeEventListener('popstate', restorePanel);
      window.removeEventListener('keydown', closeWithEscape);
    };
  }, [serviceInfo, setPanel]);

  function showPanel(next: HomePanel) {
    if (next === 'search') setQuery('');
    openHomePanel(next);
    setPanel(next);
  }

  if (panel) return <View style={s.panel} testID={'home-panel-' + panel}>
    <View style={s.panelHeading}>
      <Text style={s.panelHint}>{panelHints[panel]}</Text>
      <Control label="Đóng" onPress={dismissHomePanel} />
    </View>
    {panel === 'perks' ? <PerksPanel /> : panel === 'code' ? <CodePanel account={account} profile={profile} />
      : panel === 'bill' ? <BillPanel /> : panel === 'search' ? <>
      <View style={s.searchIntro}><Text style={s.searchIntroTitle}>Bạn đang tìm gì?</Text>
        <Text style={s.caption}>Tìm một tiện ích trong ví của bạn</Text></View>
      <TextInput accessibilityLabel="Tìm trong tiện ích" placeholder="Nhập tên tính năng"
        value={query} onChangeText={setQuery} maxLength={120} autoFocus autoCorrect={false}
        placeholderTextColor={palette.muted} style={s.input} />
      {!!results.length && <Section id="search-results" title={term ? 'Kết quả tìm kiếm' : 'Công cụ có sẵn'}>
        <View style={s.listRail}>
          {results.map(action => <Control key={action.label} label={action.label} disabled={action.disabled}
            onPress={action.run} arrow bare />)}
        </View>
      </Section>}
      {!results.length && <EmptyState text="Không tìm thấy tính năng." />}
    </> : panel === 'notices' ? <>
      <View style={s.noticeIntro}><View style={s.flex}><Text style={s.featureTitle}>Những điều mới trong ví</Text>
        <Text style={s.caption}>Mọi giao dịch thử đều có một lời nhắc.</Text></View><LetterArt size={88} /></View>
      {!notices.length && <View style={s.inset}><EmptyState text="Chưa có thông báo giao dịch trong phiên này." /></View>}
      {!!notices.length && <Section id="session-notices" title="Trong phiên này">
        <View style={s.noticeRail}>
          {notices.map(notice => <Control key={notice.id} label={'Giao dịch ' + money(notice.amount)}
            detail={dateLabel(notice.createdAt)} disabled={unavailable} icon="◷"
            onPress={() => openNotice(notice)} arrow bare />)}
        </View>
      </Section>}
    </> : <>
      <View style={s.discoveryIntro}><View style={s.flex}><Text style={s.discoveryTitle}>Mỗi ngày, nhiều{ '\n' }tiện ích hơn</Text>
        <Text style={s.caption}>Khám phá tiện ích mỗi ngày</Text></View><WalletBloom size={126} /></View>
      <Section id="available-services" title="Có thể dùng ngay">
        <View style={s.discoveryGrid}>
          {actions.map((action, i) => <View style={s.discoveryCell} key={action.label}>
            <Control label={action.label} onPress={action.run} disabled={action.disabled}
              icon={['↗', '◷', '◎', '↺', '▥'][i]} tile bare />
          </View>)}
        </View>
      </Section>
      <Section id="future-services" title="Dịch vụ chưa hỗ trợ">
        {futureServices.map(service => <Control key={service.name}
          label={service.name + ', Chưa hỗ trợ'} displayLabel={service.name} detail="Chưa hỗ trợ"
          onPress={() => setServiceInfo(service)} arrow />)}
      </Section>
      <Modal visible={!!serviceInfo} animationType="fade" transparent
        onRequestClose={() => setServiceInfo(undefined)}>
        <View style={s.overlay}><View style={s.sheet} accessibilityViewIsModal accessibilityRole="summary">
          <Text accessibilityRole="header" style={s.featureTitle}>{serviceInfo?.name}</Text>
          <Text style={s.caption}>{serviceInfo?.detail}</Text>
          <Control label="Đóng thông tin" onPress={() => setServiceInfo(undefined)} primary />
        </View></View>
      </Modal>
    </>}
  </View>;

  const serviceItems: { label: string; display?: string; icon: IconName; run: () => void; disabled?: boolean }[] = [
    { label: 'Người nhận', icon: 'send', run: transfer, disabled: transferUnavailable },
    { label: 'Lịch sử giao dịch', display: 'Lịch sử', icon: 'history', run: history, disabled: unavailable },
    { label: 'Hóa đơn điện', display: 'Hóa đơn điện', icon: 'bill', run: () => showPanel('bill') },
    { label: 'Khám phá ưu đãi', display: 'Ưu đãi', icon: 'gift', run: () => showPanel('perks') },
    { label: 'Tài khoản', icon: 'user', run: profile, disabled: unavailable },
    { label: 'Quản lý dữ liệu, Đặt lại dữ liệu', display: 'Đặt lại dữ liệu', icon: 'refresh', run: reset, disabled: unavailable },
    { label: 'Thông báo giao dịch', display: 'Thông báo', icon: 'bell', run: () => showPanel('notices') },
    { label: 'Tìm công cụ', display: 'Tìm công cụ', icon: 'search', run: () => showPanel('search') },
    { label: 'Mở mã cá nhân', display: 'Mã nhận của tôi', icon: 'receive', run: () => showPanel('code') },
    { label: 'Điểm thưởng', display: 'Điểm mỗi ngày', icon: 'ticket', run: () => showPanel('perks') },
    { label: 'Xem thông tin tài khoản', display: 'Quản lý ví', icon: 'wallet', run: profile, disabled: unavailable },
    { label: 'Tất cả dịch vụ', display: 'Tất cả dịch vụ', icon: 'grid', run: () => showPanel('services') },
  ];
  return <>
    <View style={s.row} testID="home-entry">
      <Pressable accessibilityRole="button" accessibilityLabel="Tìm tính năng" onPress={() => showPanel('search')} style={s.searchEntry}>
        <WebIcon name="search" size={21} /><Text style={s.searchText}>Bạn muốn làm gì hôm nay?</Text>
      </Pressable>
      <Pressable accessibilityRole="button" accessibilityLabel="Thông báo" onPress={() => showPanel('notices')} style={s.bellEntry}>
        <WebIcon name="bell" size={24} />
        {!!notices.length && <View style={s.unread}><Text style={s.unreadText}>{notices.length}</Text></View>}
      </Pressable>
    </View>
    <View style={s.miniBanner} testID="home-promo">
      <View style={s.bannerCopy}><Text style={s.bannerEyebrow}>MỘT CHẠM, MỘT NIỀM VUI</Text>
        <Text style={s.miniBannerText}>Gửi khoản đầu tiên</Text>
        <Control label="Bắt đầu chuyển tiền" displayLabel="Chuyển ngay" onPress={transfer} disabled={transferUnavailable} quiet /></View>
      <View style={s.bannerArt}><WalletBloom size={112} /></View>
    </View>
    <Section title="Hành động nhanh" id="home-quick-actions">
      <View style={s.quickFour} testID="home-quick-tray">
        {([
          ['Chuyển tiền', 'Chuyển tiền', 'send', transfer, transferUnavailable],
          ['Xem hoạt động', 'Hoạt động', 'history', history, unavailable],
          ['Xem mã của tôi', 'Mã của tôi', 'scan', () => showPanel('code'), unavailable],
          ['Khám phá', 'Khám phá', 'grid', () => showPanel('services'), false],
        ] as const).map(([label, display, icon, run, disabled]) =>
          <ServiceTile key={label} label={label} display={display} icon={icon} run={run} disabled={disabled} quick />)}
      </View>
    </Section>
    <View style={s.accountPanel} testID="home-balance">
      <View style={s.balanceColumns}>
        <View style={s.balanceReadout}>
          <View style={s.balanceCaptionRow}><Text style={s.caption}>Số dư ví</Text>
            <Text style={s.balanceName}>{account?.name ?? 'Tài khoản'}</Text></View>
          <Text accessibilityLabel={account ? 'Số dư ' + money(account.balance) : 'Chưa có số dư'}
            adjustsFontSizeToFit numberOfLines={1} style={s.balanceValue}>{account ? money(account.balance) : '—'}</Text>
        </View>
        <View style={s.balanceSeparator} />
        <Pressable accessibilityRole="button" accessibilityLabel="Đổi tài khoản" disabled={unavailable} onPress={profile} style={s.accountShortcut}>
          <WebIcon name="wallet" size={24} /><Text style={s.serviceLabel}>Đổi tài khoản</Text>
        </Pressable>
      </View>
      <Pressable accessibilityRole="button" accessibilityLabel="Tổng quan giao dịch" disabled={unavailable} onPress={history}
        style={s.balanceLink}><WebIcon name="chart" size={20} /><Text style={s.balanceLinkText}>Theo dõi khoản gửi trong ví</Text><Text style={s.link}>›</Text></Pressable>
    </View>
    {assistantEntry}
    {busy && <LoadingState />}
    {!!error && <><ErrorState text={error} /><Control label="Thử lại" onPress={retry} disabled={busy} /></>}
    <Section title="Dịch vụ" id="home-service-grid">
      <View style={s.serviceGrid}>{serviceItems.map((item, i) =>
        <ServiceTile key={item.label} label={item.label} display={item.display} icon={item.icon} run={item.run}
          disabled={item.disabled} tone={[palette.blue, palette.selected, palette.peach, palette.lilac][i % 4]} />)}
      </View>
    </Section>
    <Section title="Gợi ý cho bạn" id="home-recommendation">
      <View style={s.recomIcons}>
        <ServiceTile label="Mở lịch sử" display="Giao dịch gần nhất" icon="chart" run={history} disabled={unavailable} tone={palette.blue} />
        <ServiceTile label="Khám phá điểm thưởng" display="Điểm mỗi ngày" icon="gift" run={() => showPanel('perks')} tone={palette.peach} />
        <ServiceTile label="Xem hóa đơn" display="Hóa đơn điện" icon="bill" run={() => showPanel('bill')} tone={palette.lilac} />
      </View>
    </Section>
    <FeedSection title="Một góc ví, nhiều tiện ích" subtitle="Khám phá tiện ích dành cho bạn" icon="wallet">
      <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={s.rail}>
        <FeedCard title="Theo dõi từng khoản gửi" copy="Xem nhanh hoạt động của bạn" icon="chart" tone={palette.blue} />
        <FeedCard title="Quà nhỏ cho ngày mới" copy="Phiếu và điểm trải nghiệm" icon="gift" tone={palette.peach} />
        <FeedCard title="Nhớ lịch hóa đơn" copy="Tra cứu với mã MAM0001" icon="bill" tone={palette.lilac} />
      </ScrollView>
      <Control label="Khám phá tiện ích" onPress={() => showPanel('services')} arrow bare />
    </FeedSection>
    <FeedSection title="Mầm gợi ý hôm nay" subtitle="Bắt đầu từ những thao tác nhỏ" icon="gift">
      <View style={s.story}>
        <View style={s.storyCopy}><Text style={s.storyTag}>KẾT NỐI MỖI NGÀY</Text>
          <Text style={s.storyTitle}>Gửi một lời cảm ơn</Text><Text style={s.caption}>Thêm lời nhắn khi chuyển tiền.</Text></View>
        <View style={s.storyArt}><LetterArt size={95} /></View>
      </View>
      <Control label="Gửi lời nhắn cùng giao dịch" onPress={transfer} disabled={transferUnavailable} primary />
    </FeedSection>
    <FeedSection title="Góc quản lý cá nhân" subtitle="Thông tin và hoạt động của bạn" icon="user">
      <View style={s.row}>
        <View style={[s.metricTile, { backgroundColor: palette.selected }]}><WebIcon name="user" /><Text style={s.featureTitle}>2 tài khoản</Text><Text style={s.caption}>Đổi vai người gửi và người nhận</Text></View>
        <View style={[s.metricTile, { backgroundColor: palette.blue }]}><WebIcon name="shield" /><Text style={s.featureTitle}>Thông tin ví</Text><Text style={s.caption}>Quản lý tài khoản trong Ví Mầm</Text></View>
      </View>
      <Control label="Mở quản lý tài khoản" onPress={profile} disabled={unavailable} arrow bare />
    </FeedSection>
    {accounts.length > 1 && <Section title="Chọn nhanh tài khoản" id="home-account-shortcuts">
      <View style={s.row}>{accounts.map(item => {
        const active = account?.id === item.id;
        return <Control key={item.id} label={item.name + (active ? ' Đang dùng' : ' Chọn tài khoản')}
          displayLabel={item.name} detail={active ? 'Đang dùng' : 'Chọn tài khoản'}
          disabled={unavailable} selected={active} onPress={() => select(item.id)} flex />;
      })}</View>
    </Section>}
  </>;

}

function ServiceTile({ label, display, icon, run, disabled, tone = palette.selected, quick }: {
  label: string; display?: string; icon: IconName; run: () => void; disabled?: boolean; tone?: string; quick?: boolean;
}) {
  return <Pressable accessibilityRole="button" accessibilityLabel={label} onPress={run} disabled={disabled}
    accessibilityState={{ disabled }} style={({ pressed }) => [s.serviceTile, quick && s.quickTile, (disabled || pressed) && s.dim]}>
    <View style={[s.serviceIcon, { backgroundColor: quick ? palette.white : 'transparent' }]}>
        {quick ? <WebIcon name={icon} size={29} color={palette.primary} /> : <ServiceIcon name={icon} size={44} />}
    </View>
    <Text style={s.serviceLabel}>{display ?? label}</Text>
  </Pressable>;
}

function FeedSection({ title, subtitle, icon, children }: PropsWithChildren<{ title: string; subtitle: string; icon: IconName }>) {
  return <View style={s.feedSection}>
    <View style={s.feedHeading}><ServiceIcon name={icon} size={39} /><View style={s.flex}>
      <Text style={s.feedTitle}>{title}</Text><Text style={s.caption}>{subtitle}</Text>
    </View></View>{children}
  </View>;
}

function FeedCard({ title, copy, icon, tone }: { title: string; copy: string; icon: IconName; tone: string }) {
  return <View style={[s.feedCard, { backgroundColor: tone }]}>
    <Text style={s.caption}>{copy}</Text><Text style={s.feedCardTitle}>{title}</Text>
    <View style={s.feedCardArt}><ServiceIcon name={icon} size={74} /></View>
  </View>;
}

function Section({ title, id, children }: PropsWithChildren<{ title: string; id: string }>) {
  return <View testID={id} style={s.section}>
    <Text accessibilityRole="header" style={[s.sectionTitle, id === 'home-quick-actions' && s.quickSectionTitle]}>{title}</Text>
    {children}
  </View>;
}

function Control({ label, displayLabel, detail, onPress, disabled, selected, primary, flex,
  arrow, quiet, icon, tone, tile, promo, bare, grid }: {
  label: string; displayLabel?: string; detail?: string; onPress: () => void;
  disabled?: boolean; selected?: boolean; primary?: boolean; flex?: boolean; arrow?: boolean; quiet?: boolean;
  icon?: string; tone?: string; tile?: boolean; promo?: boolean; bare?: boolean; grid?: boolean;
}) {
  const content: ReactNode = <View style={s.controlCopy}>
    <Text style={[s.controlLabel, primary && s.primaryLabel, quiet && s.link, tile && s.tileLabel]}>
      {displayLabel ?? label}
    </Text>
    {detail && <Text style={s.caption}>{detail}</Text>}
  </View>;
  return <Pressable accessibilityRole="button" accessibilityLabel={label}
    accessibilityState={{ disabled, selected }} disabled={disabled} onPress={onPress}
    style={({ pressed }) => [s.control, flex && s.flex, !arrow && !detail && s.center, tile && s.tile,
      grid && s.gridTile, bare && s.bare, selected && s.selected, primary && s.primary, quiet && s.quiet, promo && s.promoButton,
      (pressed || disabled) && s.dim]}>
    {icon && <View aria-hidden style={[s.icon, tone ? { backgroundColor: tone } : null]}><Text style={s.iconLabel}>{icon}</Text></View>}
    {content}
    {arrow && <Text accessible={false} style={s.link}>›</Text>}
  </Pressable>;
}

export const homeBackground = palette.page;
const s = StyleSheet.create({
  header: { alignItems: 'center', backgroundColor: '#F0E7FC' },
  headerInner: { width: '100%', maxWidth: palette.width, paddingHorizontal: 18, paddingTop: 8, paddingBottom: 8, gap: 3 },
  brandRow: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' },
  logoRow: { flexDirection: 'row', alignItems: 'center', gap: 7 },
  brandMark: { width: 29, height: 29, borderRadius: 10, backgroundColor: palette.primary, alignItems: 'center', justifyContent: 'center', transform: [{ rotate: '-7deg' }] },
  brandLeaf: { color: '#FFFFFF', fontWeight: '800', fontSize: 24, lineHeight: 28 },
  brand: { fontSize: 23, fontWeight: '800', color: palette.dark, letterSpacing: -.7 },
  badge: { borderRadius: 20, backgroundColor: '#FFFFFFE8', paddingVertical: 5, paddingHorizontal: 11, color: palette.primary, fontWeight: '800', fontSize: 12, letterSpacing: .7 },
  title: { fontSize: 16, lineHeight: 21, fontWeight: '700', color: palette.ink, letterSpacing: -.3 },
  footer: { alignItems: 'center', borderTopWidth: 1, borderColor: '#EBE7F0', backgroundColor: palette.white },
  footerInner: { width: '100%', maxWidth: palette.width, flexDirection: 'row', paddingVertical: 5, paddingHorizontal: 5, alignItems: 'flex-end' },
  navItem: { flex: 1, minWidth: 0, minHeight: 62, justifyContent: 'center', alignItems: 'center', gap: 5, borderTopWidth: 3, borderColor: 'transparent' },
  navSelected: { borderTopColor: palette.primary },
  navLabel: { fontSize: 11, lineHeight: 15, color: palette.muted, fontWeight: '500' },
  navActiveLabel: { color: palette.primary, fontWeight: '700' },
  navCenter: { marginTop: -23, minHeight: 82, borderTopWidth: 0 },
  navOrb: { width: 56, height: 56, backgroundColor: palette.primary, borderRadius: 28, alignItems: 'center', justifyContent: 'center', borderWidth: 5, borderColor: '#F8F4FF', boxShadow: '0 3px 10px #7139CF30' },
  navCenterLabel: { color: palette.primary },
  searchEntry: { flex: 1, minWidth: 0, minHeight: 48, flexDirection: 'row', alignItems: 'center', gap: 9, paddingHorizontal: 15, backgroundColor: palette.white, borderWidth: 1, borderColor: '#E8E2F0', borderRadius: 26 },
  searchText: { fontSize: 14, lineHeight: 20, color: palette.muted, flexShrink: 1 },
  bellEntry: { width: 48, minHeight: 48, alignItems: 'center', justifyContent: 'center', borderRadius: 24, backgroundColor: palette.white, borderWidth: 1, borderColor: '#E8E2F0' },
  unread: { backgroundColor: palette.coral, borderRadius: 9, position: 'absolute', top: 0, right: 0, paddingHorizontal: 4 },
  unreadText: { fontSize: 10, color: palette.white },
  miniBanner: { flexDirection: 'row', alignItems: 'center', backgroundColor: palette.selected, borderRadius: 18, paddingLeft: 15, minHeight: 94, overflow: 'hidden' },
  bannerCopy: { flex: 1, minWidth: 0, paddingVertical: 2 },
  bannerEyebrow: { color: '#8256A8', fontSize: 9, fontWeight: '700', letterSpacing: .7, lineHeight: 14 },
  miniBannerText: { color: palette.dark, fontSize: 18, fontWeight: '700', lineHeight: 24, letterSpacing: -.4 },
  bannerArt: { width: 97, alignItems: 'center', justifyContent: 'center', marginRight: -3 },
  quickFour: { flexDirection: 'row', gap: 0, paddingVertical: 2 },
  serviceTile: { width: '25%', minHeight: 100, paddingHorizontal: 2, paddingVertical: 9, alignItems: 'center', gap: 5 },
  quickTile: { minHeight: 78, paddingVertical: 2 },
  serviceIcon: { width: 47, height: 47, borderRadius: 16, justifyContent: 'center', alignItems: 'center' },
  serviceLabel: { textAlign: 'center', fontSize: 13, lineHeight: 18, color: palette.ink, fontWeight: '500' },
  serviceGrid: { flexDirection: 'row', flexWrap: 'wrap', backgroundColor: palette.white, borderRadius: 18, paddingHorizontal: 0, paddingVertical: 2 },
  accountPanel: { backgroundColor: palette.white, borderRadius: 18, padding: 10, borderWidth: 1, borderColor: '#EEE8F6' },
  balanceColumns: { flexDirection: 'row', gap: 10, paddingHorizontal: 7, paddingVertical: 4, alignItems: 'center' },
  balanceSeparator: { width: 1, alignSelf: 'stretch', backgroundColor: palette.border, marginVertical: 5 },
  accountShortcut: { width: '30%', minHeight: 62, alignItems: 'center', justifyContent: 'center', gap: 4 },
  balanceLink: { minHeight: 48, paddingHorizontal: 10, borderRadius: 10, backgroundColor: '#F2ECFC', flexDirection: 'row', gap: 8, alignItems: 'center' },
  balanceLinkText: { flex: 1, color: palette.primary, fontSize: 13, lineHeight: 19, fontWeight: '600' },
  recomIcons: { flexDirection: 'row', justifyContent: 'space-around', backgroundColor: palette.white, borderRadius: 18 },
  feedSection: { backgroundColor: palette.white, borderRadius: 20, padding: 16, gap: 14, marginTop: 4 },
  feedHeading: { flexDirection: 'row', gap: 7, alignItems: 'center' },
  feedTitle: { color: palette.ink, fontSize: 19, lineHeight: 26, fontWeight: '700', letterSpacing: -.3 },
  rail: { gap: 12 },
  feedCard: { width: 200, minHeight: 190, borderRadius: 16, padding: 15, gap: 7 },
  feedCardTitle: { color: palette.ink, fontSize: 22, fontWeight: '700', lineHeight: 28 },
  feedCardArt: { alignSelf: 'flex-end', marginTop: 2 },
  story: { backgroundColor: '#FFF0EA', borderRadius: 16, padding: 15, flexDirection: 'row', alignItems: 'center', gap: 8 },
  storyCopy: { flex: 1, minWidth: 0, gap: 6 },
  storyTag: { fontSize: 10, color: '#B35D51', fontWeight: '700', letterSpacing: .8 },
  storyTitle: { color: '#8F465B', fontSize: 25, fontWeight: '700', lineHeight: 32, fontFamily: 'MamDisplay', letterSpacing: -.5 },
  storyArt: { width: 77, height: 95, alignItems: 'center', justifyContent: 'center' },
  metricTile: { flex: 1, padding: 14, borderRadius: 14, gap: 8 },
  row: { flexDirection: 'row', gap: 8, alignItems: 'stretch' },
  section: { gap: 7 },
  sectionTitle: { fontWeight: '700', fontSize: 17, lineHeight: 24, color: palette.ink, letterSpacing: -.2 },
  quickSectionTitle: { fontSize: 14, lineHeight: 20, color: palette.muted, fontWeight: '600' },
  panelHeading: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', gap: 8 },
  panelHint: { flex: 1, color: palette.muted, fontSize: 13, lineHeight: 19 },
  balanceReadout: { flex: 1, minWidth: 0, gap: 1 },
  balanceCaptionRow: { flexDirection: 'row', alignItems: 'center', gap: 6, flexWrap: 'wrap' },
  balanceName: { fontSize: 11, lineHeight: 16, color: palette.muted },
  balanceValue: { fontSize: 27, fontWeight: '800', lineHeight: 35, color: palette.ink, letterSpacing: -.6 },
  caption: { fontSize: 13, color: palette.muted, lineHeight: 19 },
  featureTitle: { color: palette.ink, fontSize: 16, fontWeight: '700', lineHeight: 23 },
  promoButton: { backgroundColor: palette.lime, borderColor: palette.lime },
  gridTile: { justifyContent: 'flex-start', minHeight: 76 },
  listRail: { backgroundColor: palette.white, borderRadius: 16, paddingHorizontal: 4 },
  noticeRail: { backgroundColor: palette.white, borderRadius: 16, padding: 5 },
  discoveryGrid: { flexDirection: 'row', flexWrap: 'wrap', padding: 10, backgroundColor: palette.white, borderRadius: 18 },
  discoveryCell: { width: '50%', paddingVertical: 8 },
  discoveryIntro: { flexDirection: 'row', alignItems: 'center', padding: 16, backgroundColor: '#EBE6FF', borderRadius: 20, overflow: 'hidden' },
  discoveryTitle: { color: palette.dark, fontSize: 24, lineHeight: 31, fontWeight: '700', letterSpacing: -.5 },
  searchIntro: { paddingTop: 12, paddingBottom: 12, gap: 5 },
  searchIntroTitle: { color: palette.ink, fontSize: 26, lineHeight: 34, fontWeight: '700', letterSpacing: -.5 },
  noticeIntro: { flexDirection: 'row', alignItems: 'center', borderRadius: 20, backgroundColor: '#FFF0EA', padding: 16, gap: 8 },
  inset: { padding: 20, borderRadius: 16, backgroundColor: palette.white, gap: 4 },
  control: { minHeight: 48, minWidth: 0, borderRadius: 14, paddingHorizontal: 13, paddingVertical: 10, borderWidth: 1, borderColor: palette.border, backgroundColor: palette.white, gap: 8, flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
  controlCopy: { minWidth: 0, flexShrink: 1 },
  controlLabel: { color: palette.ink, fontSize: 14, lineHeight: 21, fontWeight: '600' },
  primary: { backgroundColor: palette.primary, borderColor: palette.primary },
  primaryLabel: { color: palette.white },
  selected: { backgroundColor: palette.selected }, flex: { flex: 1 }, center: { justifyContent: 'center' },
  quiet: { alignSelf: 'flex-start', backgroundColor: 'transparent', borderColor: 'transparent', paddingHorizontal: 0 },
  link: { color: palette.primary, fontWeight: '700' },
  bare: { backgroundColor: 'transparent', borderColor: 'transparent' },
  tile: { flexDirection: 'column', alignItems: 'center', justifyContent: 'center', paddingHorizontal: 5, gap: 8 },
  tileLabel: { textAlign: 'center', fontSize: 14 },
  icon: { minWidth: 40, height: 40, borderRadius: 14, paddingHorizontal: 4, alignItems: 'center', justifyContent: 'center', backgroundColor: palette.selected },
  iconLabel: { fontSize: 24, lineHeight: 28, fontWeight: '700', color: palette.primary },
  panel: { gap: 14 },
  overlay: { flex: 1, backgroundColor: '#28233780', justifyContent: 'flex-end', alignItems: 'center' },
  sheet: { width: '100%', maxWidth: palette.width, backgroundColor: palette.white, borderTopLeftRadius: 24, borderTopRightRadius: 24, padding: 24, gap: 16 },
  dim: { opacity: .5 },
  input: { minHeight: 52, borderRadius: 16, paddingHorizontal: 15, borderWidth: 1, borderColor: palette.border, backgroundColor: palette.white, color: palette.ink, fontSize: 16, lineHeight: 24 },
});
