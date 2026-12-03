import { useEffect, useRef, useState, type ComponentRef } from 'react';
import { randomUUID } from 'expo-crypto';
import { AppState, BackHandler, KeyboardAvoidingView, Platform, ScrollView, StyleSheet, Text, TextInput, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { api, type Account, type Transfer, type TransferInput } from '../src/api';
import {
  AppHeader, BalanceCard, BottomNavigation, Button, dateLabel, EmptyState, ErrorState, FilterBar,
  ListRow, LoadingState, money, Panel, SearchInput, styles,
} from '../src/ui';
import { colors, layout, space, type } from '../src/theme/tokens';
import { historyRows, recipients, type Direction } from '../src/wallet-view';
import { dismissHomePanel, homeBackground, HomeHeader, HomeTabs, leaveHomePanel, openHomePanel, readHomePanel, WebHome } from '../src/web-home';
import type { ExtraPanel } from '../src/web-extras';
import { ActivityScreen, AmountScreen, ConfirmScreen, ProfileScreen, RecipientScreen, RecordScreen,
  ResetScreen, ScreenHeader } from '../src/web-screens';
import { web as webTokens } from '../src/theme/web';
import { WebPresentation } from '../src/web-presentation';
import { CashflowAssistant } from '../src/cashflow-assistant';
import { AssistantEntry } from '../src/assistant-entry';

type Page = 'home' | 'recipient' | 'amount' | 'confirm' | 'result' | 'history' | 'detail' | 'profile' | 'reset' | 'assistant';
const titles: Record<Page, string> = {
  home: 'Tổng quan', recipient: 'Chọn người nhận', amount: 'Nhập số tiền', confirm: 'Xác nhận chuyển tiền',
  result: 'Chuyển tiền thành công', history: 'Lịch sử giao dịch', detail: 'Chi tiết giao dịch',
  profile: 'Hồ sơ tài khoản', reset: 'Đặt lại dữ liệu', assistant: 'Trợ lý dòng tiền',
};
const filters: { id: Direction; label: string }[] = [
  { id: 'all', label: 'Tất cả' }, { id: 'sent', label: 'Đã gửi' }, { id: 'received', label: 'Đã nhận' },
];
const errorText = (error: unknown) => error instanceof Error ? error.message : 'Ví Mầm gặp lỗi.';

export default function Wallet() {
  const [merchantIntentId] = useState(() => typeof window === 'undefined' ? undefined : new URLSearchParams(window.location.search).get('merchant') || undefined);
  const [page, setPage] = useState<Page>(() => typeof window !== 'undefined' && (window.location.hash === '#cashflow' || new URLSearchParams(window.location.search).has('merchant')) ? 'assistant' : 'home');
  const [accounts, setAccounts] = useState<Account[]>([]);
  const [selected, setSelected] = useState(() => {
    if (typeof window !== 'undefined' && new URLSearchParams(window.location.search).has('merchant')) {
      return new URLSearchParams(window.location.search).get('account') === 'B' ? 'B' : 'A';
    }
    if (typeof window === 'undefined' || window.location.hash !== '#cashflow') return 'A';
    try { return window.sessionStorage.getItem('viMamAssistantAccount') === 'B' ? 'B' : 'A'; } catch { return 'A'; }
  });
  const [recipient, setRecipient] = useState('');
  const [recipientQuery, setRecipientQuery] = useState('');
  const [amount, setAmount] = useState('');
  const [note, setNote] = useState('');
  const [draft, setDraft] = useState<{ input: TransferInput; key: string }>();
  const [record, setRecord] = useState<Transfer>();
  const [notices, setNotices] = useState<Transfer[]>([]);
  const [homePanel, setHomePanel] = useState(readHomePanel);
  const [history, setHistory] = useState<Transfer[]>([]);
  const [historyQuery, setHistoryQuery] = useState('');
  const [direction, setDirection] = useState<Direction>('all');
  const [detailId, setDetailId] = useState('');
  const [resetOrigin, setResetOrigin] = useState<'home' | 'profile'>('home');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const locked = useRef(false);
  const scrollRef = useRef<ComponentRef<typeof ScrollView>>(null);

  const account = accounts.find(row => row.id === selected);
  const web = Platform.OS === 'web';
  const webHome = web && page === 'home';
  const names = new Map(accounts.map(row => [row.id, row.name]));
  const name = (id: string) => names.get(id) ?? id;
  const visibleHistory = historyRows(history, selected, names, historyQuery, direction);
  const visibleRecipients = recipients(accounts, selected, recipientQuery);

  async function run(operation: () => Promise<void>) {
    if (locked.current) return;
    locked.current = true;
    setBusy(true);
    setError('');
    try { await operation(); } catch (err) { setError(errorText(err)); }
    finally { locked.current = false; setBusy(false); }
  }

  async function refreshAccounts() { setAccounts(await api.accounts()); }
  useEffect(() => { void run(refreshAccounts); }, []);
  useEffect(() => {
    if (!web) return;
    function restoreAssistant() {
      if (window.location.hash === '#cashflow') {
        const restored = window.history.state?.viMamAssistantAccount;
        if (restored === 'A' || restored === 'B') setSelected(restored);
        setPage('assistant');
      } else {
        setHomePanel(readHomePanel());
        setPage(current => current === 'assistant' ? 'home' : current);
      }
    }
    const scrollTop = () => scrollRef.current?.scrollTo({ y: 0, animated: false });
    window.addEventListener('popstate', restoreAssistant);
    window.addEventListener('vi-mam:assistant-view', scrollTop);
    return () => {
      window.removeEventListener('popstate', restoreAssistant);
      window.removeEventListener('vi-mam:assistant-view', scrollTop);
    };
  }, [web]);
  useEffect(() => {
    const subscription = AppState.addEventListener('change', state => {
      if (state === 'active' && page === 'home') void run(refreshAccounts);
    });
    return () => subscription.remove();
  }, [page]);

  function navigate(next: Page) {
    if (locked.current) return;
    if (web && next === 'assistant' && page !== 'assistant') {
      try { window.sessionStorage.setItem('viMamAssistantAccount', selected); } catch { /* Storage can be unavailable. */ }
      window.history.pushState({ ...window.history.state, viMamAssistant: true, viMamAssistantAccount: selected }, '', '#cashflow');
    } else if (web && page === 'assistant' && next !== 'assistant') {
      window.history.replaceState({ ...window.history.state, viMamAssistant: false }, '', window.location.pathname + window.location.search);
    }
    if (webHome && next !== 'home') {
      leaveHomePanel();
      setHomePanel(null);
    }
    setError('');
    setPage(next);
  }

  function home() {
    if (webHome && dismissHomePanel()) return;
    navigate('home');
    void run(refreshAccounts);
  }

  function openExtra(panel: ExtraPanel) {
    if (locked.current) return;
    navigate('home');
    openHomePanel(panel);
    setHomePanel(panel);
  }

  function openHistory(clearFilters = false) {
    if (locked.current) return;
    if (clearFilters) { setDirection('all'); setHistoryQuery(''); }
    navigate('history');
    setHistory([]);
    void run(async () => setHistory(await api.history(selected)));
  }

  function openDetail(id: string) {
    if (locked.current) return;
    navigate('detail');
    setDetailId(id);
    setRecord(undefined);
    void run(async () => setRecord(await api.detail(id)));
  }

  function back() {
    if (locked.current) return true;
    switch (page) {
      case 'home': return false;
      case 'recipient': navigate('home'); break;
      case 'amount': navigate('recipient'); break;
      case 'confirm': navigate('amount'); break;
      case 'detail': openHistory(); break;
      case 'reset': navigate(resetOrigin); break;
      case 'assistant': home(); break;
      default: home();
    }
    return true;
  }

  useEffect(() => {
    const subscription = BackHandler.addEventListener('hardwareBackPress', back);
    return () => subscription.remove();
  }, [page, selected, resetOrigin]);

  function beginTransfer() {
    setRecipient('');
    setRecipientQuery('');
    setAmount('');
    setNote('');
    setDraft(undefined);
    navigate('recipient');
  }

  function review() {
    const value = Number(amount);
    if (!/^[0-9]+$/.test(amount) || !Number.isSafeInteger(value) || value <= 0) {
      setError('Nhập số nguyên VND lớn hơn 0.');
      return;
    }
    const input = { sender: selected, recipient, amount: value, note: note.trim() };
    const unchanged = draft && draft.input.sender === input.sender && draft.input.recipient === input.recipient
      && draft.input.amount === input.amount && draft.input.note === input.note;
    setDraft({ input, key: unchanged ? draft.key : randomUUID() });
    navigate('confirm');
  }

  function submit() {
    if (!draft) return;
    void run(async () => {
      const confirmed = await api.send(draft.input, draft.key);
      setRecord(confirmed);
      if (Platform.OS === 'web') {
        setNotices(items => items.some(item => item.id === confirmed.id) ? items : [confirmed, ...items]);
      }
      setPage('result');
      await refreshAccounts();
    });
  }

  function startReset(from: 'home' | 'profile') {
    setResetOrigin(from);
    navigate('reset');
  }

  function resetData() {
    void run(async () => {
      setAccounts(await api.reset());
      setHistory([]);
      setRecord(undefined);
      setDraft(undefined);
      setNotices([]);
      setPage(resetOrigin);
    });
  }

  function selectRecipient(id: string) {
    setRecipient(id);
    navigate('amount');
  }

  function facts(transfer: TransferInput) {
    return <>
      <Fact label="Từ" value={name(transfer.sender)} />
      <Fact label="Đến" value={name(transfer.recipient)} />
      <Fact label="Số tiền" value={money(transfer.amount)} />
      <Fact label="Lời nhắn" value={transfer.note || '—'} />
    </>;
  }

  function accountChoices() {
    return accounts.map(row => <ListRow key={row.id} label={row.name} selected={row.id === selected}
      detail={row.id === selected ? 'Đang dùng' : 'Chọn tài khoản'} onPress={() => setSelected(row.id)} disabled={busy} />);
  }

  const navActive = page === 'history' || page === 'detail' ? 'history' : page === 'profile' ? 'profile' : 'home';
  const showNav = page !== 'amount' && page !== 'confirm' && page !== 'recipient' && page !== 'reset';
  const tabs = [
    { id: 'home', label: 'Tổng quan', icon: '⌂', disabled: busy, onPress: home },
    { id: 'history', label: 'Lịch sử', icon: '↺', disabled: busy || !account || (webHome && !!error), onPress: () => openHistory(true) },
    { id: 'profile', label: 'Hồ sơ', icon: '◎', disabled: busy || !account || (webHome && !!error), onPress: () => navigate('profile') },
  ];
  const feedback = <>{busy && <LoadingState />}{!!error && <ErrorState text={error} />}</>;
  const docked = page === 'recipient' || page === 'amount' || page === 'confirm' || page === 'reset';
  return <SafeAreaView testID={web ? 'wallet-shell' : undefined} style={[s.safe, web && s.webHome]}>
    {web && <WebPresentation />}
    <KeyboardAvoidingView behavior={Platform.OS === 'ios' ? 'padding' : undefined} style={[s.safe, web && s.webHome]}>
      {web && page === 'assistant' ? null : webHome ? <HomeHeader panel={homePanel} /> : web ? <ScreenHeader title={titles[page]}
        back={page === 'confirm' || page === 'detail' || page === 'reset' ? back : undefined} />
        : <View style={s.headerWrap}><AppHeader /></View>}
      <ScrollView ref={scrollRef} key={webHome ? page + ':' + (homePanel ?? 'overview') : page} testID={webHome ? 'home-scroll' : web ? 'screen-scroll' : undefined}
        keyboardShouldPersistTaps="handled" keyboardDismissMode="on-drag"
        contentContainerStyle={[s.scroll, web && s.homeScroll]}>
        <View style={[s.frame, web && s.homeFrame, web && docked && s.docked]}>
          {!web && <Text accessibilityRole="header" style={s.title}>{titles[page]}</Text>}
          {webHome && <WebHome account={account} accounts={accounts} panel={homePanel} setPanel={setHomePanel}
            notices={notices.filter(item => item.sender === selected || item.recipient === selected)}
            busy={busy} error={error} transfer={beginTransfer} history={() => openHistory(true)}
            profile={() => navigate('profile')} reset={() => startReset('home')}
            retry={() => void run(refreshAccounts)} select={setSelected}
            assistant={() => navigate('assistant')}
            assistantEntry={<AssistantEntry accountId={selected} balance={account?.balance}
              disabled={busy || !account || !!error} open={() => navigate('assistant')} />}
            openNotice={notice => { setRecord(notice); navigate('result'); }} />}
          {web && page === 'assistant' && <CashflowAssistant key={selected} accountId={selected} merchantIntentId={merchantIntentId}
            onClose={home} onBalanceChange={() => void run(refreshAccounts)} />}
          {web && page === 'recipient' && <RecipientScreen query={recipientQuery} update={setRecipientQuery}
            choices={visibleRecipients} pick={selectRecipient} back={back} />}
          {web && page === 'amount' && <AmountScreen recipient={name(recipient)} amount={amount} note={note}
            setAmount={setAmount} setNote={setNote} review={review} back={back} feedback={feedback} />}
          {web && page === 'confirm' && draft && <ConfirmScreen transfer={draft.input} name={name}
            busy={busy} submit={submit} edit={back} feedback={feedback} />}
          {web && page === 'history' && <ActivityScreen account={account} query={historyQuery}
            update={setHistoryQuery} selection={direction} filter={setDirection} rows={visibleHistory}
            total={history.length} busy={busy} error={error} pick={openDetail} name={name} retry={() => openHistory()} />}
          {web && (page === 'result' || page === 'detail') && <RecordScreen record={record} name={name}
            detail={page === 'detail'} busy={busy} retry={() => openDetail(detailId)}
            history={() => openHistory(page === 'result')} home={home} error={error} />}
          {web && page === 'profile' && <ProfileScreen account={account} accounts={accounts} select={setSelected}
            reset={() => startReset('profile')} busy={busy} />}
          {web && page === 'reset' && <ResetScreen cancel={back} confirm={resetData} busy={busy} feedback={feedback} />}

          {!web && <>
          {page === 'home' && <>
            <BalanceCard amount={account?.balance} account={account?.name} />
            <View style={s.actions}>
              <View style={s.action}><Button label="Chuyển tiền" disabled={busy || accounts.length < 2} onPress={beginTransfer} /></View>
              <View style={s.action}><Button label="Xem hoạt động" secondary disabled={busy || !account} onPress={() => openHistory(true)} /></View>
            </View>
            <Panel>
              <Text style={s.label}>Tài khoản</Text>
              {accountChoices()}
            </Panel>
            <Button label="Đặt lại dữ liệu" secondary disabled={busy || !account} onPress={() => startReset('home')} />
          </>}

          {page === 'recipient' && <Panel>
            <SearchInput label="Tìm người nhận" value={recipientQuery} onChangeText={setRecipientQuery} />
            {visibleRecipients.map(row =>
              <ListRow key={row.id} label={row.name} onPress={() => selectRecipient(row.id)} />)}
            {!visibleRecipients.length && <EmptyState text="Không tìm thấy người nhận." />}
            <Button label="Quay lại" secondary onPress={back} />
          </Panel>}

          {page === 'amount' && <Panel>
            <Fact label="Người nhận" value={name(recipient)} />
            <Text style={s.label}>Số tiền (VND)</Text>
            <TextInput accessibilityLabel="Số tiền (VND)" keyboardType="number-pad" maxLength={16} placeholder="0"
              placeholderTextColor={colors.muted} value={amount} onChangeText={setAmount} style={styles.input} />
            <Text style={s.label}>Lời nhắn</Text>
            <TextInput accessibilityLabel="Lời nhắn" maxLength={120} placeholder="Tùy chọn"
              placeholderTextColor={colors.muted} value={note} onChangeText={setNote} style={styles.input} />
            <Button label="Tiếp tục" onPress={review} />
            <Button label="Quay lại" secondary onPress={back} />
          </Panel>}

          {page === 'confirm' && draft && <Panel>
            {facts(draft.input)}
            <Text style={styles.muted}>Giao dịch sử dụng số dư ví.</Text>
            <Button label="Xác nhận chuyển tiền" disabled={busy} onPress={submit} />
            <Button label="Sửa thông tin" secondary disabled={busy} onPress={() => navigate('amount')} />
          </Panel>}

          {page === 'history' && <>
            <Panel>
              <Text style={s.label}>{account?.name}</Text>
              <SearchInput label="Tìm trong lịch sử" value={historyQuery} onChangeText={setHistoryQuery} />
              <FilterBar items={filters} selection={direction} onSelect={setDirection} />
            </Panel>
            <Panel>
              {!busy && !error && !history.length && <EmptyState text="Chưa có giao dịch." />}
              {!busy && !error && !!history.length && !visibleHistory.length && <EmptyState text="Không có giao dịch phù hợp." />}
              {visibleHistory.map(item => {
                const outgoing = item.sender === selected;
                return <ListRow key={item.id} disabled={busy}
                  label={outgoing ? 'Đến ' + name(item.recipient) : 'Từ ' + name(item.sender)}
                  detail={dateLabel(item.createdAt)} value={(outgoing ? '−' : '+') + money(item.amount)} onPress={() => openDetail(item.id)} />;
              })}
              {!!error && <Button label="Thử lại lịch sử" secondary disabled={busy} onPress={() => openHistory()} />}
            </Panel>
          </>}

          {(page === 'result' || page === 'detail') && record && <Panel>
            {facts(record)}
            <Fact label="Thời gian" value={dateLabel(record.createdAt)} />
            <Button label="Xem lịch sử" secondary disabled={busy} onPress={() => openHistory()} />
          </Panel>}
          {page === 'detail' && !!error && <Button label="Thử lại chi tiết" secondary disabled={busy} onPress={() => openDetail(detailId)} />}

          {page === 'profile' && <Panel>
            <Text style={s.label}>Tài khoản đang dùng</Text>
            <Fact label="Tên" value={account?.name ?? '—'} />
            <Fact label="Mã tài khoản" value={account?.id ?? '—'} />
            <Fact label="Số dư ví" value={account ? money(account.balance) : '—'} />
            <Text style={s.label}>Đổi tài khoản</Text>
            {accountChoices()}
            <Button label="Đặt lại dữ liệu" secondary disabled={busy || !account} onPress={() => startReset('profile')} />
          </Panel>}

          {page === 'reset' && <Panel>
            <Text style={styles.muted}>Thao tác này xóa lịch sử giao dịch và khôi phục số dư ban đầu cho hai tài khoản.</Text>
            <Button label="Xác nhận đặt lại" disabled={busy} onPress={resetData} />
            <Button label="Hủy" secondary disabled={busy} onPress={back} />
          </Panel>}
          </>}

          {!webHome && !(web && docked) && feedback}
          {!web && !!error && page === 'home' && <Button label="Thử lại" secondary disabled={busy} onPress={() => void run(refreshAccounts)} />}
        </View>
      </ScrollView>
      {web && showNav ? <HomeTabs active={tabs.findIndex(tab => tab.id === navActive)} extra={openExtra}
        panel={page === 'home' ? homePanel : null}
        tabs={tabs.map(tab => ({ ...tab, run: tab.onPress }))} /> :
        showNav && <BottomNavigation active={navActive} tabs={tabs} />}
    </KeyboardAvoidingView>
  </SafeAreaView>;
}

function Fact({ label, value }: { label: string; value: string }) {
  return <View style={s.fact}><Text style={styles.muted}>{label}</Text><Text style={s.factValue}>{value}</Text></View>;
}

const s = StyleSheet.create({
  safe: { flex: 1, backgroundColor: colors.page },
  webHome: { backgroundColor: homeBackground },
  homeScroll: { paddingHorizontal: webTokens.gutter, paddingTop: 12, paddingBottom: 24 },
  homeFrame: { maxWidth: webTokens.width - webTokens.gutter * 2 },
  docked: { flexGrow: 1 },
  headerWrap: { alignSelf: 'center', width: '100%', maxWidth: layout.maxWidth, paddingHorizontal: space.lg },
  scroll: { flexGrow: 1, alignItems: 'center', paddingHorizontal: space.lg, paddingTop: space.md, paddingBottom: space.xxl },
  frame: { width: '100%', maxWidth: layout.maxWidth - space.lg * 2, gap: space.md },
  title: { fontSize: type.heading, fontWeight: '800', letterSpacing: -0.7, color: colors.ink, marginBottom: space.xs },
  label: { color: colors.ink, fontWeight: '700', fontSize: type.body },
  actions: { flexDirection: 'row', gap: space.sm },
  action: { flex: 1 },
  fact: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'flex-start', gap: space.lg },
  factValue: { color: colors.ink, fontWeight: '700', fontSize: type.body, flexShrink: 1, textAlign: 'right' },
});
