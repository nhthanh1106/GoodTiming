import { useEffect, useRef, useState, type ReactNode } from 'react';
import { ClaudeUnderstanding, ClaudeNarration } from './claude-assistant';
import { ActivityIndicator, Pressable, StyleSheet, Text, TextInput, View } from 'react-native';
import { randomUUID } from 'expo-crypto';
import { assistantApi, AssistantError, type AssistantState, type CashEvent, type CashEventInput,
  type Feedback, type ForecastDay, type Proposal, type Purchase, type PurchaseContext, type PurchaseInput } from './cashflow-api';
import { web as c } from './theme/web';
import { ServiceIcon, WebIcon, type IconName } from './web-icon';
import { money } from './ui';
import { DebtScreenshotInput, SalaryCallPanel, ProtectedPockets, DecisionMatrix, LearningProfile, HoldFollowup } from './cashflow-upgrade';

type Mode = 'calendar' | 'plan' | 'event' | 'chat' | 'checkout' | 'saved' | 'reminders';
const prettyDate = (date: string) => new Intl.DateTimeFormat('vi-VN', { day: '2-digit', month: '2-digit', timeZone: 'Asia/Ho_Chi_Minh' }).format(new Date(date + 'T12:00:00+07:00'));
const prettyTimestamp = (value: string) => new Intl.DateTimeFormat('vi-VN', { day: '2-digit', month: '2-digit', timeZone: 'Asia/Ho_Chi_Minh' }).format(new Date(value));
const fullDate = (date: string) => new Intl.DateTimeFormat('vi-VN', { weekday: 'short', day: 'numeric', month: 'numeric', timeZone: 'Asia/Ho_Chi_Minh' }).format(new Date(date + 'T12:00:00+07:00'));
const addDays = (date: string, count: number) => { const value = new Date(date + 'T12:00:00Z'); value.setUTCDate(value.getUTCDate() + count); return value.toISOString().slice(0, 10); };
const signed = (value: number) => (value > 0 ? '+' : '') + money(value);
const statusLabels = { preview: 'Chờ quyết định', held: 'Đang để dành', bought: 'Đã mua', cancelled: 'Đã bỏ đơn' };
const sources = { manual: 'Nhập tay', bill: 'Hóa đơn', installment: 'Trả góp', group: 'Chia nhóm', chat: 'Từ đoạn chat', screenshot: 'Từ ảnh chat', recurring: 'Định kỳ', planned: 'Mua có kế hoạch' };
const feedbackKinds: { id: Feedback['kind']; title: string }[] = [
  { id: 'useful', title: 'Dùng tốt, đúng nhu cầu' }, { id: 'regret', title: 'Tôi thấy hối hận' },
  { id: 'unused', title: 'Mua nhưng không dùng' }, { id: 'returned-fault', title: 'Trả vì sản phẩm lỗi' },
  { id: 'returned-change-mind', title: 'Trả vì đổi ý' },
];
function storedPurchase(account: string) { try { return sessionStorage.getItem('mam:checkout:' + account) ?? ''; } catch { return ''; } }
function rememberPurchase(account: string, id: string) { try { id ? sessionStorage.setItem('mam:checkout:' + account, id) : sessionStorage.removeItem('mam:checkout:' + account); } catch { /* Browser storage is optional. */ } }

export function CashflowAssistant({ accountId, onClose, onBalanceChange, merchantIntentId }: {
  accountId: string; onClose: () => void; onBalanceChange: () => void; merchantIntentId?: string;
}) {
  const [data, setData] = useState<AssistantState>();
  const [mode, setMode] = useState<Mode>('calendar');
  const [event, setEvent] = useState<CashEvent>();
  const [proposal, setProposal] = useState<Proposal>();
  const [purchase, setPurchase] = useState<Purchase>();
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [notice, setNotice] = useState('');
  const [chat, setChat] = useState('');
  const [deleteConfirm, setDeleteConfirm] = useState(false);
  const lock = useRef(false);
  const activeAccount = useRef(accountId);
  const observedBalance = useRef<number | undefined>(undefined);

  function update(next: AssistantState) {
    if (activeAccount.current !== next.accountId) return;
    const changed = observedBalance.current !== undefined && next.balance !== observedBalance.current;
    observedBalance.current = next.balance;
    setData(next);
    if (changed) onBalanceChange();
  }
  async function load() {
    setError(''); setBusy(true);
    try { const next = await assistantApi.state(accountId); if (activeAccount.current === accountId) update(next); }
    catch (err) { setError(err instanceof Error ? err.message : 'Chưa tải được kế hoạch.'); }
    finally { setBusy(false); }
  }
  useEffect(() => {
    activeAccount.current = accountId;
    observedBalance.current = undefined;
    setData(undefined); setPurchase(undefined); setMode('calendar'); setError(''); setNotice('');
    let active = true;
    setBusy(true);
    assistantApi.state(accountId).then(async next => {
      if (!active) return;
      observedBalance.current = next.balance;
      setData(next);
      if (merchantIntentId) {
        const intent = await assistantApi.merchantIntent(accountId, merchantIntentId);
        if (['pending', 'held'].includes(intent.status)) {
          const value = await assistantApi.openMerchantIntent(accountId, merchantIntentId);
          if (active) { setPurchase(value); rememberPurchase(accountId, value.id); setMode('checkout'); update(await assistantApi.state(accountId)); }
        } else if (active) setMode('saved');
      } else {
        const saved = next.purchases.find(row => row.id === storedPurchase(accountId) && row.status === 'preview');
        if (saved) { setPurchase(saved); setMode('checkout'); }
      }
    }).catch(err => { if (active) setError(err.message); }).finally(() => { if (active) setBusy(false); });
    return () => { active = false; };
  }, [accountId, merchantIntentId]);
  useEffect(() => {
    window.dispatchEvent(new CustomEvent('vi-mam:assistant-view'));
  }, [mode, event?.id, proposal?.id, purchase?.assessment.id]);
  useEffect(() => {
    if (!['calendar', 'reminders', 'saved'].includes(mode)) return;
    let stopped = false, pending = false;
    async function refreshQuietly() {
      if (stopped || pending || lock.current || document.visibilityState === 'hidden') return;
      pending = true;
      try {
        const next = await assistantApi.state(accountId);
        if (!stopped && !lock.current) update(next);
      } catch { /* Explicit retry owns user-facing errors; background refresh is quiet. */ }
      finally { pending = false; }
    }
    const interval = window.setInterval(() => void refreshQuietly(), 30_000);
    const resume = () => void refreshQuietly();
    window.addEventListener('focus', resume);
    document.addEventListener('visibilitychange', resume);
    return () => { stopped = true; window.clearInterval(interval); window.removeEventListener('focus', resume); document.removeEventListener('visibilitychange', resume); };
  }, [accountId, mode]);

  async function perform(operation: () => Promise<AssistantState>, success = '', next?: Mode) {
    if (lock.current) return;
    lock.current = true; setBusy(true); setError(''); setNotice('');
    try {
      update(await operation()); setNotice(success);
      if (next) go(next, false);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Chưa thực hiện được. Hãy thử lại.');
      if (err instanceof AssistantError && err.status === 409) {
        try { update(await assistantApi.state(accountId)); } catch { /* Preserve the original error. */ }
      }
    } finally { lock.current = false; setBusy(false); }
  }
  function go(next: Mode, clear = true) {
    if (clear) { setError(''); setNotice(''); }
    setDeleteConfirm(false); setProposal(undefined); setEvent(undefined);
    if (next !== 'checkout') { rememberPurchase(accountId, ''); setPurchase(undefined); }
    setMode(next);
  }
  function editEvent(value?: CashEvent) { go('event'); setEvent(value); }
  function reviewProposal(value: Proposal) { go('event'); setProposal(value); }
  async function preview(input: PurchaseInput) {
    if (lock.current) return;
    lock.current = true; setBusy(true); setError(''); setNotice('');
    try {
      const value = await assistantApi.preview(accountId, input);
      setPurchase(value); rememberPurchase(accountId, value.id);
      update(await assistantApi.state(accountId));
    } catch (err) { setError(err instanceof Error ? err.message : 'Chưa phân tích được khoản mua.'); }
    finally { lock.current = false; setBusy(false); }
  }
  function decide(choice: 'hold' | 'buy' | 'cancel') {
    if (!purchase) return;
    const key = `checkout-${purchase.id}-${purchase.assessment.id}-${choice}`;
    void perform(() => assistantApi.decide(accountId, purchase.id, choice, purchase.assessment.id, key),
      choice === 'hold' ? 'Đã hẹn hỏi lại sau 10 phút. Khoản mua không tự thanh toán.'
        : choice === 'buy' ? 'Đã ghi nhận khoản mua vào số dư ví và kế hoạch.' : 'Đã bỏ đơn. Số dư ví không thay đổi.', 'saved');
  }
  function revisit(value: Purchase) {
    go('checkout'); setPurchase(value); rememberPurchase(accountId, value.id);
    void preview({ title: value.title, amount: value.amount, context: value.context,
      plannedEventId: value.plannedEventId, purchaseId: value.id });
  }
  const titles: Record<Mode, string> = { calendar: 'Lịch dòng tiền', plan: 'Kế hoạch của bạn', event: proposal ? 'Duyệt khoản được nhận diện' : event ? 'Chi tiết khoản thu chi' : 'Thêm khoản thu chi',
    chat: 'Khoản nợ trong đoạn chat', checkout: 'Phanh Tay', saved: 'Khoản đã lưu', reminders: 'Nhắc nợ nhẹ nhàng' };
  const mainModes: Mode[] = ['calendar', 'checkout', 'reminders', 'saved'];
  return <View style={s.root} testID="cashflow-assistant">
    <View style={s.topbar}>
      <Pressable accessibilityRole="button" accessibilityLabel="Về tổng quan" onPress={onClose} style={s.back}>
        <Text style={s.backArrow}>‹</Text><Text style={s.backLabel}>Ví MoMo</Text>
      </Pressable>
      <View style={s.topBrand}><View style={s.onlineDot} /><Text style={s.topCaption}>TRỢ LÝ DÒNG TIỀN</Text></View>
    </View>
    <View style={s.titleRow}><View style={s.flex}>
      <Text accessibilityRole="header" style={s.title}>{titles[mode]}</Text>
      <Text style={s.subtitle}>{mode === 'checkout' ? 'Một nhịp dừng, để ngày mai vẫn đủ.' : 'Nhìn trước một chút. An tâm hơn mỗi ngày.'}</Text>
    </View>{mode === 'calendar' && <Pressable accessibilityRole="button" accessibilityLabel="Thiết lập kế hoạch" onPress={() => go('plan')} style={s.iconButton}><WebIcon name="chart" /></Pressable>}</View>
    {mainModes.includes(mode) && <View style={s.tabs}>
      {([{ id: 'calendar', label: 'Lịch dòng tiền', display: 'Dòng tiền', icon: 'chart' },
        { id: 'checkout', label: 'Phanh Tay', display: 'Phanh Tay', icon: 'shield' },
        { id: 'reminders', label: 'Nhắc nợ', display: 'Nhắc nợ', icon: 'bell' },
        { id: 'saved', label: 'Khoản đã lưu', display: 'Đã lưu', icon: 'history' }] as const).map(tab =>
        <Pressable key={tab.id} accessibilityRole="button" accessibilityLabel={tab.label}
          accessibilityState={{ selected: mode === tab.id }} style={[s.tab, mode === tab.id && s.tabActive]}
          onPress={() => go(tab.id)}><WebIcon name={tab.icon} size={19} color={mode === tab.id ? c.primary : c.muted} />
          <Text style={[s.tabLabel, mode === tab.id && s.tabActiveLabel]}>{tab.display}</Text></Pressable>)}
    </View>}
    {!mainModes.includes(mode) && <Action label="Quay lại lịch dòng tiền" icon="history" quiet onPress={() => go('calendar')} />}
    {busy && <View style={s.loading} accessibilityRole="progressbar"><ActivityIndicator color={c.primary} /><Text style={s.caption}>Đang cập nhật…</Text></View>}
    {!!error && <View accessibilityRole="alert" testID="cashflow-error" style={s.error}><Text style={s.errorTitle}>Chưa hoàn tất</Text><Text style={s.errorText}>{error}</Text>
      <Action label={purchase ? 'Tính lại khoản mua' : 'Tải lại dữ liệu'} secondary onPress={() => purchase
        ? void preview({ title: purchase.title, amount: purchase.amount, context: purchase.context, plannedEventId: purchase.plannedEventId, purchaseId: purchase.id }) : void load()} disabled={busy} /></View>}
    {!!notice && <View accessibilityRole="status" style={s.success}><WebIcon name="shield" color={c.green} size={21} /><Text style={s.successText}>{notice}</Text></View>}
    {data && <>
      <SalaryCallPanel account={accountId} call={data.salaryCalls.find(value => ['ringing', 'answered'].includes(value.status))} busy={busy}
        action={(id, action) => { if (action === 'answer') go('calendar'); void perform(() => assistantApi.salaryAction(accountId, id, action), action === 'answer' ? 'Đã nghe cuộc gọi. Chọn các khoản cố định để giữ riêng bên dưới.' : 'Đã lưu lựa chọn cuộc gọi.'); }} />
      {merchantIntentId && (() => { const intent = data.merchantIntents.find(value => value.id === merchantIntentId); return intent && <View style={s.info} testID="merchant-checkout">
        <Text style={s.infoTitle}>Thanh toán từ cửa hàng mẫu</Text><Text style={s.caption}>{intent.title} · {money(intent.amount)} · {intent.status === 'paid' ? 'Đã thanh toán' : intent.status === 'held' ? 'Đã để dành' : intent.status === 'cancelled' ? 'Đã bỏ đơn' : intent.status === 'refunded' ? 'Đã hoàn tiền' : 'Chờ quyết định trong Ví MoMo'}</Text>
        {intent.status !== 'pending' && <Action label="Quay lại cửa hàng mẫu" secondary onPress={() => { const url = new URL(intent.resultUrl ?? intent.returnUrl, window.location.href); if (url.origin === window.location.origin && url.pathname.startsWith('/merchant-demo')) window.location.assign(url.href); }} />}
      </View>; })()}
      {mode !== 'saved' && data.purchases.filter(value => value.status === 'held' && (mode === 'checkout' ? value.id === purchase?.id : value.reviewDue)).slice(0, 1).map(value => <HoldFollowup key={value.id} purchase={value} serverNow={data.serverNow} revisit={() => revisit(value)} refresh={() => void load()} busy={busy} />)}
      {mode === 'calendar' && <>
        <View style={s.budgetHero} testID="cashflow-budget">
          <View style={s.row}><View style={s.flex}><Text style={s.heroEyebrow}>HÔM NAY, BẠN CÓ THỂ CHI</Text>
            <Text style={s.budgetValue}>{money(data.forecast.dailyBudget)}</Text></View><View style={s.heroOrb}><WebIcon name="wallet" color={c.lime} size={34} /></View></View>
          <Text style={s.heroBody}>Mức chi đều mỗi ngày, đã tính khoản đến hạn trước lương.</Text>
          <View style={s.heroDivider} />
          <View style={s.row}><View style={s.flex}><Text style={s.heroSmall}>Số dư hiện tại</Text><Text style={s.heroMetric}>{money(data.balance)}</Text></View>
            <View style={s.heroPayday}><Text style={s.paydayNumber}>{data.forecast.daysUntilPayday}</Text><Text style={s.heroSmall}>ngày đến lương · {prettyDate(data.plan.payday)}</Text></View></View>
        </View>
        {data.forecast.shortage ? <View style={s.warning}><WebIcon name="bell" color={c.danger} size={24} /><View style={s.flex}>
          <Text style={s.warningTitle}>Cần chuẩn bị thêm {money(data.forecast.shortage.amount)}</Text>
          <Text style={s.warningBody}>Ngày {prettyDate(data.forecast.shortage.date)} · {data.forecast.shortage.eventTitle}. Ngân sách hiện tại chưa đủ cho lịch này.</Text></View></View>
          : <View style={s.calm}><WebIcon name="shield" size={22} color={c.green} /><Text style={s.calmText}>Các khoản đã xác nhận đang nằm trong khả năng chi trả.</Text></View>}
        {data.plan.reserve > 0 && data.forecast.reserveGap > 0 && <Text style={s.reserveNote}>Có thời điểm thấp hơn dự phòng {money(data.forecast.reserveGap)}.{data.forecast.shortage ? ' Mức này đã bao gồm phần thiếu tiền, không phải khoản chi bổ sung.' : ' Chưa có khoản bắt buộc nào bị thiếu tiền trả.'}</Text>}
        <View style={s.toolGrid}>
          <Tool label="Thêm khoản thu chi" display="Thêm thu chi" icon="receive" onPress={() => editEvent()} />
          <Tool label="Đọc khoản nợ từ chat" display="Ảnh nợ & chat" icon="bill" onPress={() => go('chat')} />
          <Tool label="Tìm khoản định kỳ" display="Tìm định kỳ" icon="refresh" onPress={() => void perform(() => assistantApi.recurring(accountId), 'Đã rà lịch sử mẫu. Hãy duyệt đề xuất bên dưới.')} disabled={busy} />
        </View>
        <Text style={s.fine}>Nhận diện định kỳ từ lịch sử mẫu của 1–2 tháng gần nhất. Các đề xuất cần bạn duyệt trước khi vào lịch.</Text>
        <ProtectedPockets data={data} busy={busy}
          receive={(amount, key) => void perform(() => assistantApi.receiveSalary(accountId, amount, key), 'Đã ghi nhận lương mẫu. Trợ lý đang gọi trong ứng dụng.')}
          lock={(eventIds, key) => void perform(() => assistantApi.lockPockets(accountId, eventIds, key), 'Đã giữ riêng tiền cho các khoản đã chọn. Tổng tài sản không đổi.')}
          release={(eventId, key) => void perform(() => assistantApi.releasePocket(accountId, eventId, key), 'Đã mở khóa khoản tiền. Tổng tài sản không đổi.')} />
        <View style={s.section}><View style={s.sectionHeading}><Text style={s.sectionTitle}>Từ hôm nay đến kỳ lương</Text><Text style={s.chip}>VND</Text></View>
          <BalanceChart days={data.forecast.days} reserve={data.plan.reserve} />
          <View style={s.chartLegend}><View style={s.legendDot} /><Text style={s.caption}>Số dư cuối ngày</Text><View style={s.legendDash} /><Text style={s.caption}>Dự phòng</Text></View>
          <Text style={s.fine}>Mức chi được giới hạn bởi thời điểm có ít tiền nhất, kể cả giữa ngày.</Text>
        </View>
        <ProposalList data={data} busy={busy} review={reviewProposal} dismiss={value => void perform(() => assistantApi.dismiss(accountId, value.id), 'Đã bỏ qua đề xuất.')} />
        <View style={s.section} testID="cashflow-calendar"><View style={s.sectionHeading}><Text style={s.sectionTitle}>Lịch thu · chi</Text><Text style={s.smallTag}>{prettyDate(data.plan.today)} → {prettyDate(data.plan.payday)}</Text></View>
          <Text style={s.caption}>Chạm một khoản để sửa hoặc xác nhận đã thu, đã trả.</Text>
          {data.forecast.days.map(day => <DayAgenda key={day.date} day={day} today={data.plan.today}
            events={data.events.filter(row => row.date === day.date)} edit={editEvent} />)}
          {!data.forecast.days.length && <Text style={s.empty}>Cập nhật ngày nhận lương để xem dự báo.</Text>}
        </View>
        {data.events.some(row => row.date < data.plan.today || row.date >= data.plan.payday) && <View style={s.section} testID="cashflow-outside-period">
          <Text style={s.sectionTitle}>Ngoài kỳ đang xem</Text><Text style={s.caption}>Các khoản quá hạn và các kỳ tiếp theo vẫn được giữ trong kế hoạch.</Text>
          {data.events.filter(row => row.date < data.plan.today || row.date >= data.plan.payday).map(row => <Pressable key={row.id}
            accessibilityRole="button" accessibilityLabel={'Chi tiết ' + row.title} style={s.outsideRow} onPress={() => editEvent(row)}>
            <View style={s.flex}><Text style={s.eventTitle}>{row.title}</Text><Text style={s.eventMeta}>{prettyDate(row.date)} · {row.status === 'settled' ? 'Đã ghi nhận' : row.date < data.plan.today ? 'Quá hạn' : sources[row.source]}</Text></View>
            <Text style={[s.eventAmount, row.direction === 'in' && s.income]}>{row.direction === 'in' ? '+' : '−'}{money(row.amount)}</Text></Pressable>)}
        </View>}
        {data.events.some(row => !row.confirmed && row.status === 'pending') && <View style={s.info}>
          <Text style={s.infoTitle}>Khoản hứa trả chưa phải tiền chắc chắn</Text><Text style={s.caption}>Nếu tất cả khoản dự kiến về đúng hẹn, mức chi tham khảo là {money(data.forecast.optimisticDailyBudget)}/ngày. Ngân sách chính không cộng các khoản này.</Text></View>}
        <SampleScenarios busy={busy} apply={name => void perform(() => assistantApi.scenario(accountId, name), 'Đã đổi bộ kế hoạch mẫu và mốc so sánh ban đầu. Số dư ví được giữ nguyên.')} />
      </>}
      {mode === 'plan' && <PlanForm key={data.plan.revision} data={data} busy={busy} save={input => void perform(() => assistantApi.plan(accountId, input), 'Đã cập nhật kế hoạch và tính lại ngân sách.', 'calendar')} />}
      {mode === 'event' && <>
        <EventForm key={event?.id ?? proposal?.id ?? 'new'} data={data} event={event} proposal={proposal} busy={busy}
          save={input => void perform(() => proposal ? assistantApi.confirm(accountId, proposal.id, input)
            : event ? assistantApi.edit(accountId, event.id, input) : assistantApi.add(accountId, input), 'Đã lưu khoản thu chi. Dự báo đã được cập nhật.', proposal ? 'chat' : 'calendar')}
          batch={input => void perform(() => assistantApi.batch(accountId, input), 'Đã tạo các khoản với tổng tiền được giữ chính xác.', 'calendar')} />
        {event && event.status === 'pending' && <View style={s.eventActions}>
          <Action label={event.direction === 'in' ? 'Xác nhận đã thu' : 'Xác nhận đã trả'} icon="shield" disabled={busy}
            onPress={() => void perform(() => assistantApi.settle(accountId, event.id, 'settle-' + event.id), 'Đã cập nhật số dư ví. Khoản này không còn bị tính thêm trong lịch.', 'calendar')} />
          <Text style={s.fine}>Thao tác này ghi nhận tiền vào hoặc ra khỏi số dư ví hiện tại.</Text>
          {!deleteConfirm ? <Action label="Xóa khoản này" danger secondary onPress={() => setDeleteConfirm(true)} disabled={busy} />
            : <View style={s.error}><Text style={s.errorText}>{event.recurrence === 'monthly' ? 'Xóa kỳ này và các kỳ chưa trả về sau?' : 'Xóa khoản này khỏi kế hoạch?'} Số dư hiện tại không thay đổi.</Text>
              <Action label="Xác nhận xóa khoản" danger onPress={() => void perform(() => assistantApi.remove(accountId, event.id), 'Đã xóa khoản khỏi kế hoạch.', 'calendar')} disabled={busy} />
              <Action label="Giữ khoản này" secondary onPress={() => setDeleteConfirm(false)} /></View>}
        </View>}
      </>}
      {mode === 'chat' && <>
        <ClaudeUnderstanding account={accountId} busy={busy} perform={(op,message)=>void perform(op,message)} />
        <DebtScreenshotInput key={accountId} busy={busy} extract={input => void perform(() => assistantApi.extractImage(accountId, input), 'Đã đọc ảnh. Kiểm tra ai nợ ai, số tiền, chiều và ngày trước khi lưu.')} />
        <View style={s.section}><Text style={s.fieldLabel}>Nội dung đoạn chat</Text>
          <TextInput accessibilityLabel="Nội dung đoạn chat" style={[s.input, s.textarea]} multiline value={chat} onChangeText={setChat} maxLength={6000}
            placeholder="Ví dụ: Minh nợ tôi 200k, trả ngày 05/12/2026" placeholderTextColor={c.muted} />
          <Action label="Điền đoạn chat mẫu" secondary onPress={() => { const d1 = addDays(data.plan.today, 2), d2 = addDays(data.plan.today, 4);
            setChat(`Minh nợ tôi 200k, trả ngày ${prettyDate(d1)}/${d1.slice(0, 4)}.\nTôi nợ Lan 150k, trả ngày ${prettyDate(d2)}/${d2.slice(0, 4)}.`); }} disabled={busy} />
          <Action label="Nhận diện khoản nợ" icon="search" disabled={busy || !chat.trim()} onPress={() => void perform(() => assistantApi.extract(accountId, chat), 'Đã đọc nội dung. Kiểm tra thông tin từng đề xuất trước khi lưu.')} />
          <Text style={s.fine}>Nhận diện theo quy tắc; chưa nối mô hình AI. Nội dung chat không thực hiện chuyển tiền hoặc gửi tin.</Text></View>
        <ProposalList data={data} busy={busy} review={reviewProposal} dismiss={value => void perform(() => assistantApi.dismiss(accountId, value.id), 'Đã bỏ qua đề xuất.')} showEmpty />
      </>}
      {mode === 'checkout' && <Checkout data={data} purchase={purchase} busy={busy} preview={preview} decide={decide} change={() => { setPurchase(undefined); rememberPurchase(accountId, ''); }} />}
      {mode === 'saved' && <SavedPurchases data={data} busy={busy} revisit={revisit}
        refresh={() => void load()}
        cancel={value => void perform(() => assistantApi.decide(accountId, value.id, 'cancel', value.assessment.id, 'cancel-' + value.id), 'Đã bỏ đơn. Số dư không thay đổi.')}
        feedback={(id, kind, reason) => void perform(() => assistantApi.feedback(accountId, id, kind, reason), 'Đã lưu phản hồi và cập nhật mô hình cá nhân. Phản hồi không tự hoàn tiền.')}
        refund={(id, reason) => void perform(() => assistantApi.refund(accountId, id, 'refund-' + id, reason), 'Đã ghi nhận hoàn tiền mẫu và cập nhật hồ sơ học.')} />}
      {['saved', 'checkout'].includes(mode) && <LearningProfile data={data} busy={busy} reset={() => void perform(() => assistantApi.resetLearning(accountId), 'Đã đặt lại trọng số cá nhân. Lịch sử giao dịch vẫn được giữ.')} />}
      {mode === 'reminders' && <Reminders data={data} busy={busy}
        authorize={value => void perform(() => assistantApi.plan(accountId, { payday: data.plan.payday, reserve: data.plan.reserve, autoRemind: value }), value ? 'Đã bật quy tắc nhắc trong ứng dụng.' : 'Đã tắt tự nhắc.')}
        toggle={value => void perform(() => assistantApi.edit(accountId, value.id, { autoRemind: !value.autoRemind }), 'Đã cập nhật quyền nhắc cho khoản này.')}
        run={() => void perform(() => assistantApi.reminders(accountId), 'Đã xử lý các khoản đến hạn qua kênh local. Không gửi tin ra bên ngoài.')} />}
      <View style={s.footer}><View style={s.footerDot} /><Text style={s.footerText}>Dữ liệu mẫu · xử lý trên máy này</Text></View>
      <Text style={s.footerDetail}>Bản mẫu này chưa kết nối dữ liệu MoMo, cửa hàng hay tài khoản chat bên ngoài.</Text>
    </>}
  </View>;
}

function Action({ label, display, onPress, secondary, quiet, danger, disabled, icon }: { label: string; display?: string; onPress: () => void;
  secondary?: boolean; quiet?: boolean; danger?: boolean; disabled?: boolean; icon?: IconName }) {
  return <Pressable accessibilityRole="button" accessibilityLabel={label} accessibilityState={{ disabled }} disabled={disabled}
    onPress={onPress} style={({ pressed }) => [s.action, secondary && s.actionSecondary, quiet && s.actionQuiet,
      danger && !secondary && !quiet && s.actionDanger, (disabled || pressed) && s.dim]}>
    {icon && <WebIcon name={icon} size={21} color={secondary || quiet ? danger ? c.danger : c.primary : c.white} />}
    <Text style={[s.actionLabel, (secondary || quiet) && s.actionSecondaryLabel, danger && (secondary || quiet) && s.dangerText]}>{display ?? label}</Text>
  </Pressable>;
}
function Tool({ label, display, icon, onPress, disabled }: { label: string; display: string; icon: IconName; onPress: () => void; disabled?: boolean }) {
  return <Pressable accessibilityRole="button" accessibilityLabel={label} accessibilityState={{ disabled }} disabled={disabled}
    onPress={onPress} style={[s.tool, disabled && s.dim]}><ServiceIcon name={icon} size={45} /><Text style={s.toolLabel}>{display}</Text></Pressable>;
}
function Field({ label, value, set, placeholder, numeric, multiline, maxLength = 120 }: { label: string; value: string;
  set: (value: string) => void; placeholder?: string; numeric?: boolean; multiline?: boolean; maxLength?: number }) {
  return <View style={s.field}><Text style={s.fieldLabel}>{label}</Text><TextInput accessibilityLabel={label}
    value={value} onChangeText={set} placeholder={placeholder} placeholderTextColor={c.muted} style={[s.input, multiline && s.textarea]}
    keyboardType={numeric ? 'number-pad' : 'default'} inputMode={numeric ? 'numeric' : undefined} multiline={multiline} maxLength={maxLength} /></View>;
}
function Toggle({ label, description, value, set, disabled }: { label: string; description?: string; value: boolean; set: (value: boolean) => void; disabled?: boolean }) {
  return <View style={s.toggleRow}><View style={s.flex}><Text style={s.toggleLabel}>{label}</Text>{description && <Text style={s.caption}>{description}</Text>}</View>
    <Pressable accessibilityRole="switch" accessibilityLabel={label} accessibilityState={{ checked: value, disabled }} aria-checked={value}
      onPress={() => set(!value)} disabled={disabled} style={[s.switchHit, disabled && s.dim]}>
      <View style={[s.switchTrack, value && s.switchTrackOn]}><View style={[s.switchThumb, value && s.switchThumbOn]} /></View>
    </Pressable>
  </View>;
}
function Choice<T extends string>({ value, set, options }: { value: T; set: (value: T) => void; options: { id: T; title: string }[] }) {
  return <View style={s.choices}>{options.map(option => <Pressable key={option.id} accessibilityRole="button" accessibilityLabel={option.title}
    accessibilityState={{ selected: value === option.id }} onPress={() => set(option.id)} style={[s.choice, value === option.id && s.choiceActive]}>
    <Text style={[s.choiceLabel, value === option.id && s.choiceActiveLabel]}>{option.title}</Text></Pressable>)}</View>;
}
function BalanceChart({ days, reserve }: { days: ForecastDay[]; reserve: number }) {
  if (!days.length) return null;
  const values = days.map(day => day.closing);
  const min = Math.min(0, ...values), max = Math.max(reserve, ...values, 1);
  const x = (index: number) => 8 + index * 304 / Math.max(1, values.length - 1);
  const y = (value: number) => 81 - (value - min) / Math.max(1, max - min) * 66;
  const points = values.map((value, index) => `${x(index)},${y(value)}`).join(' ');
  return <View style={s.chart} accessibilityLabel="Biểu đồ số dư dự báo"><svg width="100%" height="106" viewBox="0 0 320 106" aria-hidden="true">
    <defs><linearGradient id="mamCashArea" x1="0" y1="0" x2="0" y2="1"><stop offset="0%" stopColor="#ED95C1" stopOpacity=".32" /><stop offset="100%" stopColor="#FFF3F9" stopOpacity=".1" /></linearGradient></defs>
    <line x1="8" x2="312" y1={y(reserve)} y2={y(reserve)} stroke="#E1C7D4" strokeDasharray="4 4" />
    <polygon points={`8,84 ${points} 312,84`} fill="url(#mamCashArea)" />
    <polyline points={points} fill="none" stroke="#D45494" strokeWidth="2.5" strokeLinejoin="round" />
    {values.map((value, index) => <circle key={index} cx={x(index)} cy={y(value)} r="3" fill={value < 0 ? c.danger : c.primary} />)}
    <text x="8" y="103" fill={c.muted} fontSize="11">{prettyDate(days[0].date)}</text><text x="312" y="103" fill={c.muted} fontSize="11" textAnchor="end">{prettyDate(days[days.length - 1].date)}</text>
  </svg></View>;
}
function DayAgenda({ day, today, events, edit }: { day: ForecastDay; today: string; events: CashEvent[]; edit: (value: CashEvent) => void }) {
  return <View style={s.agendaDay}>
    <View style={s.dayHeading}><View style={s.dayDot} /><Text style={s.dayLabel}>{day.date === today ? 'Hôm nay' : fullDate(day.date)}</Text>
      <Text style={[s.dayBalance, day.minimum < 0 && s.dangerText]}>{money(day.closing)}</Text></View>
    {!!events.length ? events.map(event => <Pressable key={event.id} accessibilityRole="button" accessibilityLabel={'Chi tiết ' + event.title}
      style={s.eventRow} onPress={() => edit(event)}><View style={[s.eventIcon, { backgroundColor: event.direction === 'in' ? '#E5F7EF' : '#FFF1E3' }]}>
        <WebIcon name={event.direction === 'in' ? 'receive' : event.source === 'bill' ? 'bill' : 'wallet'} size={21} color={event.direction === 'in' ? c.green : '#DB902E'} /></View>
      <View style={s.flex}><Text style={s.eventTitle}>{event.title}</Text><Text style={s.eventMeta}>{event.status === 'settled' ? 'Đã ghi nhận' : !event.confirmed ? 'Dự kiến · chưa tính ngân sách' : sources[event.source]}{event.party ? ' · ' + event.party : ''}</Text></View>
      <Text style={[s.eventAmount, event.direction === 'in' && s.income, event.status === 'settled' && s.settled]}>{event.direction === 'in' ? '+' : '−'}{money(event.amount)}</Text>
    </Pressable>) : <Text style={s.noEvent}>Không có khoản đến hạn</Text>}
    {day.minimum < 0 && <Text style={s.dayDeficit}>Thiếu tối đa {money(-day.minimum)} trong ngày</Text>}
  </View>;
}
function ProposalList({ data, busy, review, dismiss, showEmpty }: { data: AssistantState; busy: boolean; review: (value: Proposal) => void; dismiss: (value: Proposal) => void; showEmpty?: boolean }) {
  const pending = data.proposals.filter(value => value.status === 'pending');
  if (!pending.length && !showEmpty) return null;
  return <View style={s.section} testID="cashflow-proposals"><View style={s.sectionHeading}><Text style={s.sectionTitle}>Đề xuất chờ bạn duyệt</Text><Text style={s.chip}>{pending.length}</Text></View>
    {!pending.length && <Text style={s.empty}>Chưa có đề xuất cần duyệt. Khoản thu chi chỉ được thêm sau khi bạn xác nhận.</Text>}
    {pending.map(value => <View key={value.id} style={s.proposal}>
      <View style={s.row}><View style={s.flex}><Text style={s.eventTitle}>{value.title}</Text><Text style={s.caption}>{value.amount === null ? 'Chưa rõ số tiền' : money(value.amount)} · {value.date ? prettyDate(value.date) : 'Chưa rõ ngày'}</Text></View>
        <Text style={s.smallTag}>{value.source === 'chat' ? 'CHAT' : value.source === 'screenshot' ? 'ẢNH CHAT' : 'ĐỊNH KỲ'}</Text></View>
      {value.source === 'screenshot' && <View style={s.info}><Text style={s.infoTitle}>{value.debtor ?? 'Chưa rõ người nợ'} → {value.creditor ?? 'Chưa rõ người nhận'}</Text>
        <Text style={s.caption}>{value.direction === 'in' ? 'Bạn sẽ nhận tiền · phải thu' : value.direction === 'out' ? 'Bạn cần trả tiền · phải trả' : 'Chưa xác định chiều tiền'}</Text>
        <Text style={s.fine}>{value.extractionProvider === 'claude' ? '' : 'OCR '}{value.ocrEngine ?? 'local'}{value.ocrConfidence !== undefined ? ` · độ tin cậy chữ ${Math.round(value.ocrConfidence)}%` : ''}. Kết quả nhận diện không xác nhận thông tin nợ là đúng.</Text>
        {value.ocrWarnings?.map((warning, index) => <Text key={index} style={s.reserveNote}>{warning}</Text>)}</View>}
      <View style={s.quote}><Text style={s.quoteText}>“{value.sourceSpan}”</Text></View>
      {value.extractionProvider === 'claude' && <Text style={s.fine}>Claude {value.extractionModel} · AI đề xuất, cần bạn kiểm tra rồi mới duyệt.</Text>}
      {!!value.missingFields.length && <Text style={s.reserveNote}>Cần bổ sung: {value.missingFields.join(', ')}</Text>}
      <View style={s.row}><View style={s.flex}><Action label={'Duyệt ' + value.title} display="Duyệt và sửa" secondary onPress={() => review(value)} disabled={busy} /></View>
        <Action label={'Bỏ qua ' + value.title} display="Bỏ qua" quiet onPress={() => dismiss(value)} disabled={busy} /></View>
    </View>)}
  </View>;
}

function PlanForm({ data, busy, save }: { data: AssistantState; busy: boolean; save: (input: { payday: string; reserve: number; autoRemind: boolean }) => void }) {
  const [payday, setPayday] = useState(data.plan.payday);
  const [reserve, setReserve] = useState(String(data.plan.reserve));
  const [autoRemind, setAutoRemind] = useState(data.plan.autoRemind);
  const [error, setError] = useState('');
  function submit() {
    if (!/^\d{4}-\d{2}-\d{2}$/.test(payday) || payday <= data.plan.today) return setError('Nhập ngày nhận lương sau hôm nay theo YYYY-MM-DD.');
    if (!/^\d+$/.test(reserve) || !Number.isSafeInteger(Number(reserve))) return setError('Dự phòng phải là số nguyên VND từ 0 trở lên.');
    setError(''); save({ payday, reserve: Number(reserve), autoRemind });
  }
  return <View style={s.section} testID="cashflow-plan"><View style={s.formIntro}><ServiceIcon name="wallet" size={58} /><Text style={s.formIntroTitle}>Giữ một khoảng an tâm</Text></View>
    <Text style={s.caption}>Lịch thu chi được tính từ hôm nay {prettyDate(data.plan.today)} đến trước ngày nhận lương.</Text>
    <Field label="Ngày nhận lương (YYYY-MM-DD)" value={payday} set={setPayday} placeholder="2026-12-12" />
    <Text style={s.fine}>Đây là ngày nhận lương tiếp theo. Khi đã qua, lịch tự chuyển sang tháng kế; không tự cộng lương vào số dư. Nếu thu nhập không theo tháng, cập nhật lại ngày này.</Text>
    <Field label="Dự phòng tối thiểu (VND)" value={reserve} set={setReserve} numeric />
    <Text style={s.fine}>Dự phòng được giữ ngoài ngân sách chi tùy ý. Không phải khoản chi đã mất.</Text>
    <Toggle label="Cho phép nhắc nợ trong ứng dụng" description="Chỉ các khoản bạn bật quyền nhắc riêng mới được xử lý." value={autoRemind} set={setAutoRemind} disabled={busy} />
    {!!error && <Text accessibilityRole="alert" style={s.formError}>{error}</Text>}
    <Action label="Lưu kế hoạch" disabled={busy} onPress={submit} />
  </View>;
}
function EventForm({ data, event, proposal, busy, save, batch }: { data: AssistantState; event?: CashEvent; proposal?: Proposal; busy: boolean;
  save: (input: CashEventInput) => void; batch: (input: { kind: 'installments' | 'group'; title: string; total: number; date: string; count: number; parties?: string[]; direction?: 'in' | 'out' }) => void }) {
  const [title, setTitle] = useState(event?.title ?? proposal?.title ?? '');
  const [amount, setAmount] = useState(String(event?.amount ?? proposal?.amount ?? ''));
  const [date, setDate] = useState(event?.date ?? (proposal ? proposal.date ?? '' : addDays(data.plan.today, 1)));
  const [direction, setDirection] = useState<'in' | 'out' | ''>(event?.direction ?? proposal?.direction ?? (proposal ? '' : 'out'));
  const [party, setParty] = useState(event?.party ?? proposal?.party ?? '');
  const [confirmed, setConfirmed] = useState(event?.confirmed ?? (proposal?.source === 'chat' || proposal?.source === 'screenshot' ? proposal.direction === 'out' : true));
  const [autoRemind, setAutoRemind] = useState(event?.autoRemind ?? false);
  const [monthly, setMonthly] = useState(event?.recurrence === 'monthly' || proposal?.source === 'recurring');
  const [formKind, setFormKind] = useState<'single' | 'installments' | 'group'>('single');
  const [source, setSource] = useState<CashEventInput['source']>(event?.source ?? proposal?.source ?? 'manual');
  const [count, setCount] = useState('3');
  const [parties, setParties] = useState('Minh, Lan, An');
  const [error, setError] = useState('');
  function submit() {
    if (!title.trim()) return setError('Nhập tên khoản thu chi.');
    if (!/^\d+$/.test(amount) || !Number.isSafeInteger(Number(amount)) || Number(amount) <= 0) return setError('Số tiền phải là số nguyên VND lớn hơn 0.');
    if (!/^\d{4}-\d{2}-\d{2}$/.test(date)) return setError('Nhập ngày theo YYYY-MM-DD.');
    if (!direction) return setError('Chọn khoản phải thu hoặc phải trả.');
    if (autoRemind && !party.trim()) return setError('Nhập người liên quan trước khi bật nhắc nợ.');
    if (formKind !== 'single') {
      const n = Number(count), names = parties.split(',').map(value => value.trim()).filter(Boolean);
      if (!Number.isInteger(n) || n < 2 || n > 24) return setError('Nhập số kỳ hoặc số người từ 2 đến 24.');
      if (formKind === 'group' && names.length !== n) return setError('Số tên, phân cách bằng dấu phẩy, phải bằng số người.');
      setError(''); batch({ kind: formKind, title: title.trim(), total: Number(amount), date, count: n, direction,
        ...(formKind === 'group' ? { parties: names } : {}) });
    } else {
      setError(''); save({ title: title.trim(), amount: Number(amount), direction, date, confirmed, source,
        party: party.trim(), recurrence: monthly ? 'monthly' : 'none', autoRemind });
    }
  }
  if (event?.status === 'settled') return <View style={s.section}>
    <View style={s.formIntro}><ServiceIcon name="shield" size={58} /><Text style={s.formIntroTitle}>Đã ghi nhận</Text></View>
    <Text style={s.sectionTitle}>{event.title}</Text><Text style={s.largeAmount}>{money(event.amount)}</Text>
    <Text style={s.caption}>{fullDate(event.date)} · {sources[event.source]}{event.party ? ' · ' + event.party : ''}</Text>
    <Text style={s.fine}>Khoản đã ghi nhận không thể sửa hoặc xóa để giữ số dư và lịch sử nhất quán.</Text>
  </View>;
  return <View style={s.section} testID="cashflow-event-form">
    {proposal && <View style={s.info}><Text style={s.infoTitle}>Căn cứ nhận diện</Text><Text style={s.quoteText}>“{proposal.sourceSpan}”</Text>
      <Text style={s.fine}>Kiểm tra người, chiều nợ, tiền và ngày. Chưa có khoản nào được tự ghi vào số dư.</Text></View>}
    {!event && !proposal && <Choice value={formKind} set={setFormKind} options={[{ id: 'single', title: 'Một khoản' }, { id: 'installments', title: 'Trả góp' }, { id: 'group', title: 'Chia nhóm' }]} />}
    <Field label="Tên khoản thu chi" value={title} set={setTitle} placeholder="Tiền phòng, lương, tiền ăn chung…" maxLength={100} />
    <Text style={s.fieldLabel}>Chiều khoản tiền</Text><Choice value={direction} set={setDirection} options={[{ id: 'in', title: 'Phải thu' }, { id: 'out', title: 'Phải trả' }]} />
    <Field label="Số tiền (VND)" value={amount} set={setAmount} numeric />
    {formKind !== 'single' && <Text style={s.fine}>Đây là tổng tiền, được chia đều. Phần dư VND được phân bổ để tổng không đổi.</Text>}
    <Field label="Ngày đến hạn (YYYY-MM-DD)" value={date} set={setDate} />
    {formKind === 'single' ? <>
      <Field label="Người liên quan" value={party} set={setParty} placeholder="Không bắt buộc nếu không nhắc nợ" maxLength={80} />
      {!event && !proposal && <><Text style={s.fieldLabel}>Loại khoản</Text><Choice value={source ?? 'manual'} set={setSource} options={[
        { id: 'manual', title: 'Thông thường' }, { id: 'bill', title: 'Hóa đơn' }, { id: 'planned', title: 'Mua có kế hoạch' }]} /></>}
      <Toggle label="Tính vào ngân sách cơ sở" description="Tắt nếu đây mới là lời hứa hoặc khoản chưa chắc về đúng hẹn." value={confirmed} set={setConfirmed} disabled={busy} />
      <Toggle label="Lặp lại hàng tháng" description="Thay đổi áp dụng từ kỳ này; giữ nguyên các kỳ đã ghi nhận." value={monthly} set={setMonthly} disabled={busy} />
      {direction === 'in' && <Toggle label="Cho phép nhắc khoản này" description="Cần bật thêm quyền nhắc chung. Chỉ hoạt động trong ứng dụng." value={autoRemind} set={setAutoRemind} disabled={busy} />}
    </> : <>
      <Field label={formKind === 'group' ? 'Số người' : 'Số kỳ trả góp'} value={count} set={setCount} numeric maxLength={2} />
      {formKind === 'group' ? <Field label="Tên từng người, cách nhau dấu phẩy" value={parties} set={setParties} maxLength={1000} />
        : <Text style={s.caption}>Mỗi kỳ cách nhau một tháng, bắt đầu từ ngày đến hạn ở trên.</Text>}
    </>}
    {!!error && <Text accessibilityRole="alert" style={s.formError}>{error}</Text>}
    <Action label={proposal ? 'Xác nhận thêm vào lịch' : event ? 'Lưu thay đổi khoản' : 'Lưu khoản thu chi'} disabled={busy} onPress={submit} />
  </View>;
}
function Checkout({ data, purchase, busy, preview, decide, change }: { data: AssistantState; purchase?: Purchase; busy: boolean;
  preview: (input: PurchaseInput) => Promise<void>; decide: (choice: 'hold' | 'buy' | 'cancel') => void; change: () => void }) {
  const [title, setTitle] = useState('Tai nghe đang flash sale');
  const [amount, setAmount] = useState('450000');
  const [source, setSource] = useState<PurchaseContext['source']>('flash-sale');
  const [seconds, setSeconds] = useState('10');
  const [recent, setRecent] = useState('4');
  const [plannedId, setPlannedId] = useState('');
  const [error, setError] = useState('');
  const planned = data.events.filter(event => event.status === 'pending' && event.source === 'planned' && event.direction === 'out');
  function submit() {
    if (!title.trim()) return setError('Nhập tên món bạn định mua.');
    if (!/^\d+$/.test(amount) || !Number.isSafeInteger(Number(amount)) || Number(amount) <= 0) return setError('Nhập số nguyên VND lớn hơn 0.');
    if (source !== 'unknown' && (!/^\d+$/.test(seconds) || !/^\d+$/.test(recent) || Number(seconds) > 86400 || Number(recent) > 100)) return setError('Nhập thời gian từ 0–86400 giây và số đơn từ 0–100.');
    setError('');
    void preview({ title: title.trim(), amount: Number(amount), ...(plannedId ? { plannedEventId: plannedId } : {}),
      context: source === 'unknown' ? { source } : { source, decisionSeconds: Number(seconds), recentOrders: Number(recent), hour: new Date().getHours() } });
  }
  if (purchase) {
    const a = purchase.assessment;
    return <View testID="purchase-checkout" style={s.checkoutWrap}>
      <View style={s.receiptCompact}>
        <View style={s.flex}><Text style={s.receiptEyebrow}>KHOẢN MUA ĐANG CÂN NHẮC</Text><Text style={s.purchaseTitleCompact}>{purchase.title}</Text></View>
        <Text style={s.purchaseAmountCompact}>{money(purchase.amount)}</Text>
      </View>
      {a.intervention === 'red' ? <View testID="handbrake-warning" style={s.brake} accessibilityRole="alert">
        <View style={s.brakeBadge}><WebIcon name="shield" color={c.danger} size={25} /><Text style={s.brakeLabel}>PHANH ĐỎ · KHOAN MỘT NHỊP</Text></View>
        <Text style={s.consequence}>{a.consequence}</Text>
        <Text style={s.brakeNote}>Bốc đồng cao, tài chính {a.financialBand === 'broken' ? 'vỡ lịch' : 'mỏng'}. Bạn vẫn là người quyết định.</Text>
      </View> : <View style={a.intervention === 'gentle' ? s.info : s.calmPanel} testID={a.intervention === 'gentle' ? 'handbrake-nudge' : 'handbrake-clear'} accessibilityRole={a.intervention === 'gentle' ? 'status' : undefined}>
        <Text style={s.infoTitle}>{a.impulseScore === null ? 'Chưa đủ tín hiệu để đánh giá bốc đồng' : a.intervention === 'gentle' ? 'Nhắc nhẹ, để bạn cân nhắc' : 'Khoản mua này được cho qua'}</Text>
        <Text style={s.caption}>{a.consequence}</Text><Text style={s.fine}>{a.financialBand !== 'safe' && a.impulseBand === 'low' ? 'Bốc đồng thấp. Đây là lưu ý tài chính, không phải phanh đỏ.' : 'Ma trận kết hợp mức bốc đồng và lịch tài chính, không chặn quyền lựa chọn.'}</Text>
      </View>}
      <View style={s.decisionActions} testID="handbrake-decisions">
        <Action label="Để dành 10 phút rồi hỏi lại" icon="history" disabled={busy} onPress={() => decide('hold')} />
        <View style={s.row}><View style={s.flex}><Action label="Vẫn mua" secondary disabled={busy} onPress={() => decide('buy')} /></View>
          <View style={s.flex}><Action label="Bỏ đơn" danger secondary disabled={busy} onPress={() => decide('cancel')} /></View></View>
        <Text style={s.fine}>Sau 10 phút, hỏi lại trong ứng dụng. Không tự thanh toán, giữ giá hoặc tồn kho.</Text>
      </View>
      <View style={s.scores}><Score label="Vỡ kế hoạch" value={a.planScore} color={c.coral} /><Score label="Bốc đồng" value={a.impulseScore} color={c.primary} /></View>
      <ClaudeNarration key={a.id} account={data.accountId} kind="brake" id={purchase.id} />
      <Text style={s.caption}>Tài chính: {a.financialBand === 'safe' ? 'An toàn' : a.financialBand === 'thin' ? 'Mỏng' : 'Vỡ lịch'} · Bốc đồng: {a.impulseBand === 'low' ? 'Thấp' : a.impulseBand === 'medium' ? 'Vừa' : a.impulseBand === 'high' ? 'Cao' : 'Chưa rõ'}</Text>
      <DecisionMatrix assessment={a} />
      <View style={s.section}><Text style={s.sectionTitle}>Sau lần mua này</Text>
        <View style={s.comparisonRow}><Text style={s.caption}>Ngân sách mỗi ngày</Text><Text style={s.compareBefore}>{money(a.before.dailyBudget)}</Text><Text style={s.caption}>→</Text><Text style={s.compareAfter}>{money(a.after.dailyBudget)}</Text></View>
        <View style={s.comparisonRow}><Text style={s.caption}>Số dư còn lại</Text><Text style={s.compareAfter}>{money(a.balance - purchase.amount)}</Text></View>
        {a.reasons.map((reason, index) => <Text key={index} style={s.reason}>· {reason}</Text>)}
        <Text style={s.fine}>Vỡ kế hoạch được tính từ dự báo và lịch đầu kỳ phiên bản {a.monthPlanRevision}. Bốc đồng dùng mô hình logistic cá nhân v{a.modelVersion}, học từ lựa chọn và phản hồi; không phải xác suất hối hận đã được kiểm định.</Text>
        <Text style={s.fine}>Khoản mua được ghi nhận bằng số dư Ví MoMo, không đặt hàng tại cửa hàng thật.</Text>
      </View>
      <Action label="Sửa khoản mua" quiet disabled={busy} onPress={change} />
    </View>;
  }
  return <View testID="purchase-checkout" style={s.checkoutWrap}>
    <View style={s.shopIntro}><View style={s.flex}><Text style={s.shopEyebrow}>TRƯỚC KHI BẤM MUA</Text><Text style={s.shopTitle}>Mua vui hôm nay.{ '\n' }Vẫn đủ cho ngày mai.</Text></View><ServiceIcon name="shield" size={78} /></View>
    <View style={s.section}><Text style={s.sectionTitle}>Bạn đang cân nhắc món gì?</Text>
      <Field label="Tên khoản mua" value={title} set={setTitle} maxLength={100} />
      <Field label="Giá khoản mua (VND)" value={amount} set={setAmount} numeric />
      <Text style={s.fieldLabel}>Ngữ cảnh mua do bạn cung cấp</Text><Choice value={source} set={value => { setSource(value); if (value === 'planned') { setSeconds('600'); setRecent('0'); } }} options={[
        { id: 'flash-sale', title: 'Flash sale' }, { id: 'livestream', title: 'Livestream' }, { id: 'normal', title: 'Thông thường' },
        { id: 'planned', title: 'Đã cân nhắc' }, { id: 'unknown', title: 'Không rõ ngữ cảnh' }]} />
      {source !== 'unknown' && <View style={s.splitFields}><View style={s.flex}><Field label="Thời gian chốt (giây)" value={seconds} set={setSeconds} numeric maxLength={5} /></View>
        <View style={s.flex}><Field label="Số đơn gần đây" value={recent} set={setRecent} numeric maxLength={3} /></View></View>}
      {!!planned.length && <><Text style={s.fieldLabel}>Liên kết khoản đã lên kế hoạch</Text><Choice value={plannedId} set={setPlannedId}
        options={[{ id: '', title: 'Không liên kết' }, ...planned.map(event => ({ id: event.id, title: event.title }))]} />
        <Text style={s.fine}>Khoản mua thay thế khoản dự kiến, tránh tính chi hai lần. Mua sớm vẫn có thể ảnh hưởng lịch trả tiền.</Text></>}
      <Text style={s.fine}>Không theo dõi hành vi từ ứng dụng khác. Tình huống mặc định dùng giá 450.000đ và ngữ cảnh mẫu.</Text>
      {!!error && <Text accessibilityRole="alert" style={s.formError}>{error}</Text>}
      <Action label="Kiểm tra khoản mua" icon="shield" onPress={submit} disabled={busy} />
      <Action label="Mở cửa hàng mẫu để thanh toán" quiet onPress={() => { window.location.assign('/merchant-demo/?account=' + encodeURIComponent(data.accountId)); }} disabled={busy} />
    </View>
    <DecisionMatrix />
  </View>;
}
function Score({ label, value, color }: { label: string; value: number | null; color: string }) {
  return <View style={s.score}><View style={s.row}><Text style={s.scoreLabel}>{label}</Text><Text style={[s.scoreValue, { color }]}>{value === null ? '—' : value}<Text style={s.scoreDenominator}>{value === null ? '' : '/100'}</Text></Text></View>
    <View style={s.scoreTrack}><View style={[s.scoreFill, { width: `${value ?? 0}%`, backgroundColor: color }]} /></View></View>;
}

function SavedPurchases({ data, busy, revisit, cancel, feedback, refund, refresh }: { data: AssistantState; busy: boolean;
  revisit: (value: Purchase) => void; cancel: (value: Purchase) => void; feedback: (id: string, kind: Feedback['kind'], reason: string) => void;
  refund: (id: string, reason: 'changed-mind' | 'fault' | 'other') => void; refresh: () => void }) {
  const [active, setActive] = useState('');
  const [kind, setKind] = useState<Feedback['kind']>('useful');
  const [reason, setReason] = useState('');
  const [error, setError] = useState('');
  const [refundId, setRefundId] = useState('');
  const [refundReason, setRefundReason] = useState<'changed-mind' | 'fault' | 'other'>('changed-mind');
  return <View testID="saved-purchases">
    <View style={s.savedIntro}><ServiceIcon name="history" size={60} /><View style={s.flex}><Text style={s.sectionTitle}>Cho mình thêm thời gian</Text>
      <Text style={s.caption}>Hỏi lại sau 10 phút, để bạn có thêm một nhịp suy nghĩ. Không giữ giá, tồn kho hoặc tự thanh toán.</Text></View></View>
    {!data.purchases.length && <View style={s.section}><Text style={s.empty}>Chưa có khoản mua nào được lưu. Kiểm tra một khoản trong Phanh Tay để bắt đầu.</Text></View>}
    {[...data.purchases].sort((a, b) => Date.parse(b.createdAt) - Date.parse(a.createdAt)).map(value => <View key={value.id} style={s.savedItem}>
      <View style={s.row}><View style={[s.statusDot, { backgroundColor: value.status === 'bought' ? c.green : value.status === 'cancelled' ? c.muted : c.primary }]} />
        <Text style={s.savedStatus}>{statusLabels[value.status]}</Text><Text style={s.smallTag}>{prettyTimestamp(value.createdAt)}</Text></View>
      <View style={s.savedTitleRow}><Text style={[s.sectionTitle, s.flex]}>{value.title}</Text><Text style={s.savedAmount}>{money(value.amount)}</Text></View>
      {value.status === 'held' && value.holdUntil && <HoldFollowup purchase={value} serverNow={data.serverNow} revisit={() => revisit(value)} refresh={refresh} busy={busy} />}
      {value.status === 'bought' && value.balanceAfter !== undefined && <Text style={s.caption}>Số dư sau khi mua: {money(value.balanceAfter)}</Text>}
      {(value.status === 'held' || value.status === 'preview') && <View style={s.row}>
        <View style={s.flex}><Action label={(value.status === 'held' ? 'Xem lại ' : 'Tiếp tục ') + value.title} display={value.status === 'held' ? 'Xem lại khoản này' : 'Tiếp tục'} secondary onPress={() => revisit(value)} disabled={busy} /></View>
        <Action label={'Bỏ khoản đã lưu ' + value.title} display="Bỏ đơn" quiet danger onPress={() => cancel(value)} disabled={busy} />
      </View>}
      {(value.status === 'bought' || value.status === 'cancelled') && <Action label={'Phản hồi ' + value.title} display="Thêm phản hồi" quiet onPress={() => { setActive(active === value.id ? '' : value.id); setReason(''); setError(''); }} disabled={busy} />}
      {value.status === 'bought' && !value.refundedAt && <Action label={'Hoàn tiền ' + value.title} display="Ghi nhận hoàn tiền mẫu" secondary disabled={busy} onPress={() => setRefundId(refundId === value.id ? '' : value.id)} />}
      {refundId === value.id && !value.refundedAt && <View style={s.feedbackForm}><Text style={s.fieldLabel}>Lý do hoàn tiền</Text><Choice value={refundReason} set={setRefundReason} options={[{ id: 'changed-mind', title: 'Đổi ý sau khi mua' }, { id: 'fault', title: 'Sản phẩm lỗi' }, { id: 'other', title: 'Lý do khác' }]} />
        <Text style={s.caption}>Xác nhận hoàn {money(value.amount)} vào ví mẫu. Sản phẩm lỗi không bị gắn nhãn bốc đồng; mỗi đơn chỉ hoàn một lần.</Text>
        <Action label={'Xác nhận hoàn tiền ' + value.title} display="Xác nhận hoàn tiền mẫu" disabled={busy} onPress={() => { refund(value.id, refundReason); setRefundId(''); }} />
        <Action label="Chưa hoàn tiền" secondary onPress={() => setRefundId('')} /></View>}
      {value.refundedAt && <View style={s.success}><Text style={s.successText}>Đã hoàn {money(value.refundedAmount ?? value.amount)} · {prettyTimestamp(value.refundedAt)}</Text></View>}
      {active === value.id && <View style={s.feedbackForm}>
        <Text style={s.fieldLabel}>Sau quyết định này, bạn thấy thế nào?</Text><Choice value={kind} set={setKind} options={feedbackKinds} />
        <Field label="Lý do phản hồi" value={reason} set={setReason} placeholder="Điều gì khiến bạn đánh giá như vậy?" multiline maxLength={500} />
        {!!error && <Text accessibilityRole="alert" style={s.formError}>{error}</Text>}
        <Action label="Lưu phản hồi" disabled={busy} onPress={() => { if (!reason.trim()) return setError('Thêm lý do để phản hồi có ý nghĩa.'); setError(''); feedback(value.id, kind, reason.trim()); }} />
        <Text style={s.fine}>Phản hồi cập nhật trọng số mô hình cá nhân. Chọn lý do chính xác; phản hồi không tự cộng tiền hoàn. Trả vì sản phẩm lỗi không được dùng như tín hiệu bốc đồng.</Text>
      </View>}
      {data.feedback.filter(item => item.purchaseId === value.id).map(item => <View style={s.feedbackRecord} key={item.id}><WebIcon name="user" size={17} />
        <Text style={s.feedbackRecordText}>{feedbackKinds.find(option => option.id === item.kind)?.title}: {item.reason}</Text></View>)}
    </View>)}
  </View>;
}
function Reminders({ data, busy, authorize, toggle, run }: { data: AssistantState; busy: boolean; authorize: (value: boolean) => void;
  toggle: (value: CashEvent) => void; run: () => void }) {
  const debts = data.events.filter(value => value.direction === 'in' && value.status === 'pending' && value.party);
  return <View testID="cashflow-reminders"><View style={s.reminderIntro}><ServiceIcon name="bell" size={65} /><View style={s.flex}>
    <Text style={s.sectionTitle}>Nhắc đúng khoản,{ '\n' }nhẹ lời hơn.</Text><Text style={s.caption}>Bạn chọn khoản nào được phép nhắc.</Text></View></View>
    <View style={s.section}><Toggle label="Cho phép nhắc nợ trong ứng dụng" description="Bật quyền chung rồi bật từng khoản bên dưới." value={data.plan.autoRemind} set={authorize} disabled={busy} />
      <View style={s.localNote}><WebIcon name="shield" size={19} color={c.cyan} /><Text style={s.localNoteText}>Chỉ lưu và chuyển thông báo trong máy này. Không gửi tới người thật hoặc ứng dụng chat.</Text></View>
      <Text style={s.fine}>Tự kiểm tra khi server đang chạy, có giờ yên lặng 22:00–08:00. Nút kiểm tra ngay bên dưới xử lý thủ công các khoản đến hạn.</Text>
    </View>
    <View style={s.section}><Text style={s.sectionTitle}>Các khoản phải thu</Text>
      {!debts.length && <Text style={s.empty}>Chưa có khoản phải thu kèm người liên quan. Thêm một khoản hoặc đọc từ chat.</Text>}
      {debts.map(value => <View key={value.id} style={s.debtItem}><View style={s.row}><View style={s.flex}>
        <Text style={s.eventTitle}>{value.party}</Text><Text style={s.caption}>{value.title} · {prettyDate(value.date)}</Text></View><Text style={s.savedAmount}>{money(value.amount)}</Text></View>
        <Toggle label={'Nhắc ' + value.title} value={!!value.autoRemind} set={() => toggle(value)} disabled={busy} />
        <View style={s.quote}><Text style={s.quoteText}>{value.party} ơi, mình nhắc khoản {money(value.amount)} đến hạn ngày {prettyDate(value.date)} nhé. Nếu đã chuyển rồi, cho mình biết với.</Text></View>
      </View>)}
      <Action label="Kiểm tra nhắc nợ ngay" icon="bell" disabled={busy || !data.plan.autoRemind} onPress={run} />
    </View>
    <View style={s.section}><View style={s.sectionHeading}><Text style={s.sectionTitle}>Lịch sử nhắc trong ứng dụng</Text><Text style={s.chip}>{data.reminders.length}</Text></View>
      {!data.reminders.length && <Text style={s.empty}>Chưa có thông báo đến hạn. Khoản đã thu sẽ không được nhắc thêm.</Text>}
      {data.reminders.map(value => <View key={value.id} style={s.reminderRecord}><View style={s.row}><Text style={s.eventTitle}>{value.party}</Text>
        <Text style={s.smallTag}>{value.status === 'delivered-local' ? 'ĐÃ CHUYỂN LOCAL' : value.status === 'cancelled' ? 'ĐÃ DỪNG' : 'CHỜ XỬ LÝ'}</Text></View>
        <Text style={s.caption}>{value.text}</Text>{value.sentAt && <Text style={s.fine}>{new Intl.DateTimeFormat('vi-VN', { dateStyle: 'short', timeStyle: 'short', timeZone: 'Asia/Ho_Chi_Minh' }).format(new Date(value.sentAt))}</Text>}
      </View>)}
    </View>
  </View>;
}
function SampleScenarios({ busy, apply }: { busy: boolean; apply: (name: 'rent-risk' | 'comfortable' | 'already-short') => void }) {
  const [open, setOpen] = useState(false);
  return <View style={s.scenario}><Action label={open ? 'Đóng tình huống mẫu' : 'Đổi tình huống dữ liệu mẫu'} quiet onPress={() => setOpen(!open)} />
    {open && <><Text style={s.caption}>Đổi bộ kế hoạch mẫu và mốc so sánh ban đầu. Thay các khoản chưa ghi nhận; giữ nguyên số dư và giao dịch đã có.</Text>
      <Action label="Tình huống tiền phòng" secondary disabled={busy} onPress={() => apply('rent-risk')} />
      <Action label="Tình huống dư dả" secondary disabled={busy} onPress={() => apply('comfortable')} />
      <Action label="Tình huống đã thiếu" secondary disabled={busy} onPress={() => apply('already-short')} /></>}
  </View>;
}

const s = StyleSheet.create({
  root: { gap: 14, paddingHorizontal: 0, paddingBottom: 30, paddingTop: 8, minWidth: 0 },
  flex: { flex: 1, minWidth: 0 }, row: { flexDirection: 'row', alignItems: 'center', gap: 8, minWidth: 0 },
  topbar: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 8 },
  back: { minHeight: 48, flexDirection: 'row', alignItems: 'center', gap: 6, paddingRight: 12 },
  backArrow: { fontSize: 35, lineHeight: 38, color: c.primary, marginTop: -3 }, backLabel: { fontSize: 14, fontWeight: '700', color: c.primary },
  topBrand: { flexDirection: 'row', alignItems: 'center', gap: 5 }, onlineDot: { width: 6, height: 6, borderRadius: 3, backgroundColor: c.green },
  topCaption: { fontSize: 10, fontWeight: '700', letterSpacing: .8, color: c.muted },
  titleRow: { flexDirection: 'row', alignItems: 'center', gap: 10 }, title: { fontSize: 27, fontWeight: '700', letterSpacing: -.7, lineHeight: 33, color: c.ink },
  subtitle: { fontSize: 13, lineHeight: 19, color: c.muted, marginTop: 4 },
  iconButton: { minWidth: 48, minHeight: 48, alignItems: 'center', justifyContent: 'center', backgroundColor: c.white, borderRadius: 15, borderWidth: 1, borderColor: c.border },
  tabs: { flexDirection: 'row', padding: 4, backgroundColor: '#F4E8EE', borderRadius: 17, gap: 2 },
  tab: { flex: 1, minWidth: 0, minHeight: 60, alignItems: 'center', justifyContent: 'center', gap: 5, paddingVertical: 6, borderRadius: 13 },
  tabActive: { backgroundColor: c.white, boxShadow: '0 2px 6px #742C5010' }, tabLabel: { fontSize: 11, fontWeight: '600', color: c.muted }, tabActiveLabel: { color: c.primary },
  loading: { minHeight: 30, flexDirection: 'row', gap: 8, alignItems: 'center', justifyContent: 'center' },
  caption: { fontSize: 13, lineHeight: 20, color: c.muted, flexShrink: 1 }, fine: { fontSize: 11, lineHeight: 17, color: c.muted },
  error: { padding: 14, gap: 9, backgroundColor: c.dangerBg, borderRadius: 16, borderWidth: 1, borderColor: '#F2C5CD' },
  errorTitle: { fontSize: 15, fontWeight: '700', color: c.danger }, errorText: { fontSize: 13, lineHeight: 20, color: '#953748' },
  success: { backgroundColor: '#E8F7EF', borderRadius: 14, padding: 13, flexDirection: 'row', alignItems: 'center', gap: 9 },
  successText: { fontSize: 13, lineHeight: 20, color: '#226F51', flex: 1 },
  budgetHero: { backgroundColor: '#BC3177', padding: 20, borderRadius: 23, gap: 8, overflow: 'hidden' },
  heroEyebrow: { fontSize: 10, letterSpacing: 1.2, fontWeight: '600', color: '#FAD7E8' }, budgetValue: { fontSize: 39, lineHeight: 49, letterSpacing: -1.2, color: c.white, fontWeight: '700' },
  heroOrb: { width: 60, height: 60, borderRadius: 22, backgroundColor: '#C6558E', alignItems: 'center', justifyContent: 'center', transform: [{ rotate: '-8deg' }] },
  heroBody: { fontSize: 12, lineHeight: 19, color: '#F4D1E2', maxWidth: 270 }, heroDivider: { height: 1, backgroundColor: '#D984AF55', marginVertical: 7 },
  heroSmall: { fontSize: 11, lineHeight: 17, color: '#F6D8E7' }, heroMetric: { fontSize: 18, fontWeight: '600', color: c.white, marginTop: 2 },
  heroPayday: { alignItems: 'flex-end', flexShrink: 1 }, paydayNumber: { fontSize: 24, color: c.lime, fontWeight: '700' },
  warning: { flexDirection: 'row', gap: 11, padding: 14, borderRadius: 16, backgroundColor: '#FFF0E9', borderWidth: 1, borderColor: '#F6D7C8' },
  warningTitle: { fontSize: 15, lineHeight: 22, fontWeight: '700', color: '#AB5035' }, warningBody: { fontSize: 12, lineHeight: 19, color: '#98614F', marginTop: 3 },
  calm: { flexDirection: 'row', gap: 9, paddingHorizontal: 4, alignItems: 'center' }, calmText: { flex: 1, fontSize: 12, lineHeight: 19, color: '#4A806D' },
  reserveNote: { fontSize: 12, lineHeight: 19, color: '#A86E25' }, toolGrid: { flexDirection: 'row', backgroundColor: c.white, borderRadius: 18, padding: 8 },
  tool: { minWidth: 0, minHeight: 86, flex: 1, alignItems: 'center', justifyContent: 'center', padding: 5, gap: 5 }, toolLabel: { fontSize: 11, lineHeight: 16, color: c.ink, textAlign: 'center', fontWeight: '600' },
  section: { backgroundColor: c.white, borderRadius: 19, padding: 16, gap: 12, minWidth: 0 },
  sectionHeading: { flexDirection: 'row', gap: 8, alignItems: 'center', justifyContent: 'space-between' }, sectionTitle: { fontSize: 17, lineHeight: 24, fontWeight: '700', color: c.ink, flexShrink: 1 },
  chip: { fontSize: 11, color: c.primary, backgroundColor: c.selected, borderRadius: 8, paddingVertical: 4, paddingHorizontal: 8, overflow: 'hidden' },
  chart: { width: '100%', minWidth: 0, marginTop: 2 }, chartLegend: { flexDirection: 'row', alignItems: 'center', gap: 5 }, legendDot: { width: 7, height: 7, borderRadius: 4, backgroundColor: c.primary },
  legendDash: { width: 15, height: 2, backgroundColor: '#E1C7D4', marginLeft: 12 }, smallTag: { fontSize: 10, lineHeight: 16, color: c.muted, flexShrink: 1 },
  agendaDay: { paddingTop: 8, paddingBottom: 5, gap: 4, borderTopWidth: 1, borderTopColor: '#F5EDF1' },
  dayHeading: { flexDirection: 'row', alignItems: 'center', gap: 6, minHeight: 31 }, dayDot: { width: 6, height: 6, borderRadius: 3, backgroundColor: '#DFACC6' },
  dayLabel: { fontSize: 12, color: c.muted, flex: 1 }, dayBalance: { fontSize: 12, fontWeight: '600', color: c.ink },
  eventRow: { minHeight: 65, paddingVertical: 9, flexDirection: 'row', alignItems: 'center', gap: 9 }, eventIcon: { width: 36, height: 38, borderRadius: 12, alignItems: 'center', justifyContent: 'center' },
  eventTitle: { fontSize: 14, fontWeight: '600', lineHeight: 20, color: c.ink, flexShrink: 1 }, eventMeta: { fontSize: 10, lineHeight: 16, color: c.muted, marginTop: 2 },
  eventAmount: { fontSize: 12, fontWeight: '600', color: c.ink, flexShrink: 0 }, income: { color: c.green }, settled: { opacity: .55 },
  noEvent: { fontSize: 11, color: '#A6969E', paddingLeft: 12, paddingBottom: 5 }, dayDeficit: { fontSize: 11, color: c.danger, paddingLeft: 12, paddingBottom: 5 },
  outsideRow: { flexDirection: 'row', gap: 8, alignItems: 'center', minHeight: 64, paddingVertical: 9, borderTopWidth: 1, borderTopColor: c.border },
  empty: { fontSize: 13, lineHeight: 21, color: c.muted, paddingVertical: 10 }, info: { borderRadius: 15, padding: 14, backgroundColor: c.blue, gap: 6 },
  infoTitle: { fontSize: 14, fontWeight: '600', lineHeight: 21, color: '#3D5B86' },
  proposal: { gap: 8, paddingTop: 12, borderTopWidth: 1, borderTopColor: c.border }, quote: { backgroundColor: '#FAF5F8', borderRadius: 11, borderLeftWidth: 3, borderLeftColor: '#E8A6C7', padding: 11 },
  quoteText: { fontSize: 12, lineHeight: 19, color: '#775566' },
  action: { minHeight: 48, borderRadius: 13, paddingHorizontal: 14, paddingVertical: 11, flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 8, backgroundColor: c.primary, minWidth: 0 },
  actionSecondary: { backgroundColor: c.white, borderWidth: 1, borderColor: '#EFC6DB' }, actionQuiet: { backgroundColor: 'transparent', paddingHorizontal: 10 }, actionDanger: { backgroundColor: c.danger },
  actionLabel: { color: c.white, fontSize: 14, fontWeight: '600', lineHeight: 21, textAlign: 'center', flexShrink: 1 }, actionSecondaryLabel: { color: c.primary }, dim: { opacity: .5 }, dangerText: { color: c.danger },
  field: { gap: 6 }, fieldLabel: { fontSize: 12, lineHeight: 18, fontWeight: '600', color: '#5E4853' }, input: { minHeight: 51, borderWidth: 1, borderColor: '#E9D9E1', borderRadius: 12, paddingHorizontal: 13, paddingVertical: 12, fontSize: 15, lineHeight: 22, color: c.ink, backgroundColor: '#FFFCFE', minWidth: 0 },
  textarea: { minHeight: 130, textAlignVertical: 'top' }, toggleRow: { minHeight: 58, flexDirection: 'row', alignItems: 'center', gap: 13, paddingVertical: 5 }, toggleLabel: { fontSize: 13, fontWeight: '600', lineHeight: 20, color: c.ink },
  switchHit: { width: 48, minHeight: 48, alignItems: 'center', justifyContent: 'center' },
  switchTrack: { width: 40, height: 24, borderRadius: 12, backgroundColor: '#E1D2DA', padding: 3, justifyContent: 'center' }, switchTrackOn: { backgroundColor: c.primary },
  switchThumb: { width: 18, height: 18, borderRadius: 9, backgroundColor: c.white, boxShadow: '0 1px 3px #51243B25' }, switchThumbOn: { transform: [{ translateX: 16 }] },
  choices: { flexDirection: 'row', flexWrap: 'wrap', gap: 7 }, choice: { minHeight: 48, borderRadius: 12, paddingHorizontal: 13, paddingVertical: 11, justifyContent: 'center', alignItems: 'center', borderWidth: 1, borderColor: c.border, backgroundColor: c.white, flexGrow: 1 },
  choiceActive: { borderColor: '#DF86B2', backgroundColor: c.selected }, choiceLabel: { fontSize: 12, lineHeight: 18, color: c.muted, textAlign: 'center' }, choiceActiveLabel: { color: c.primary, fontWeight: '600' },
  formIntro: { flexDirection: 'row', alignItems: 'center', gap: 10 }, formIntroTitle: { fontSize: 21, lineHeight: 27, fontWeight: '700', color: c.ink, flex: 1 }, formError: { fontSize: 12, lineHeight: 19, color: c.danger },
  largeAmount: { fontSize: 32, lineHeight: 42, fontWeight: '700', color: c.primary }, eventActions: { gap: 10 }, chatIntro: { flexDirection: 'row', alignItems: 'center', gap: 12, paddingHorizontal: 6, paddingVertical: 8 },
  splitFields: { flexDirection: 'row', gap: 12 }, checkoutWrap: { gap: 14 }, shopIntro: { backgroundColor: '#FCE6F1', borderRadius: 20, padding: 19, flexDirection: 'row', alignItems: 'center', gap: 6 },
  shopEyebrow: { fontSize: 9, letterSpacing: .9, fontWeight: '700', color: '#BC6591' }, shopTitle: { fontSize: 22, lineHeight: 29, fontWeight: '700', letterSpacing: -.4, color: '#7B2D54', marginTop: 6 },
  receiptCompact: { backgroundColor: c.white, flexDirection: 'row', alignItems: 'center', borderRadius: 16, padding: 15, gap: 12 },
  receiptEyebrow: { fontSize: 8, lineHeight: 13, color: '#AA8798', fontWeight: '600', letterSpacing: .5 },
  purchaseTitleCompact: { fontSize: 14, fontWeight: '600', color: c.ink, lineHeight: 20, marginTop: 4 },
  purchaseAmountCompact: { fontSize: 22, lineHeight: 30, fontWeight: '700', letterSpacing: -.6, color: c.ink },
  scores: { flexDirection: 'row', gap: 10 }, score: { backgroundColor: c.white, flex: 1, minWidth: 0, padding: 13, borderRadius: 15, gap: 10 },
  scoreLabel: { fontSize: 11, fontWeight: '600', color: c.muted, flex: 1 }, scoreValue: { fontSize: 24, lineHeight: 31, fontWeight: '700' }, scoreDenominator: { fontSize: 10, fontWeight: '400', color: c.muted },
  scoreTrack: { height: 5, borderRadius: 3, backgroundColor: '#F6EBF0', overflow: 'hidden' }, scoreFill: { height: 5, borderRadius: 3 },
  brake: { backgroundColor: '#FFF0F2', borderRadius: 20, padding: 16, gap: 10, borderWidth: 1, borderColor: '#ECC0C8' }, brakeBadge: { flexDirection: 'row', gap: 8, alignItems: 'center' },
  brakeLabel: { fontSize: 10, color: c.danger, fontWeight: '700', letterSpacing: .8 },
  consequence: { color: '#983648', fontSize: 18, lineHeight: 27, fontWeight: '600' }, brakeNote: { color: '#9C6D78', fontSize: 11, lineHeight: 18 }, calmPanel: { backgroundColor: '#E8F7EF', borderRadius: 16, padding: 16, gap: 8 },
  comparisonRow: { flexDirection: 'row', gap: 7, alignItems: 'center', flexWrap: 'wrap', justifyContent: 'space-between', paddingVertical: 3 }, compareBefore: { fontSize: 13, color: '#A8949E', textDecorationLine: 'line-through' }, compareAfter: { fontSize: 14, fontWeight: '600', color: c.ink },
  reason: { fontSize: 12, lineHeight: 19, color: c.muted }, decisionActions: { gap: 9 }, savedIntro: { flexDirection: 'row', alignItems: 'center', gap: 12, paddingHorizontal: 5, paddingVertical: 9 },
  savedItem: { backgroundColor: c.white, padding: 16, borderRadius: 19, gap: 11, marginBottom: 12 }, savedTitleRow: { flexDirection: 'row', gap: 9, alignItems: 'center' },
  statusDot: { width: 6, height: 6, borderRadius: 3 }, savedStatus: { color: c.muted, fontSize: 11, flex: 1 }, savedAmount: { color: c.ink, fontSize: 14, fontWeight: '700' },
  holdNote: { flexDirection: 'row', alignItems: 'center', gap: 8, borderRadius: 10, padding: 10, backgroundColor: '#FDEDF5' }, holdText: { flex: 1, fontSize: 12, lineHeight: 19, color: '#9C5076' },
  feedbackForm: { gap: 10, borderTopWidth: 1, borderTopColor: c.border, paddingTop: 14 }, feedbackRecord: { flexDirection: 'row', gap: 7, borderRadius: 10, backgroundColor: '#FBF2F6', padding: 10 },
  feedbackRecordText: { fontSize: 11, lineHeight: 18, color: '#876074', flex: 1 }, reminderIntro: { flexDirection: 'row', gap: 13, alignItems: 'center', padding: 8 },
  localNote: { flexDirection: 'row', gap: 7, padding: 11, backgroundColor: c.blue, borderRadius: 11 }, localNoteText: { fontSize: 11, lineHeight: 18, color: '#527EA3', flex: 1 },
  debtItem: { borderTopWidth: 1, borderTopColor: c.border, paddingTop: 13, paddingBottom: 5, gap: 5 }, reminderRecord: { paddingTop: 12, borderTopWidth: 1, borderTopColor: c.border, gap: 6 },
  scenario: { padding: 12, borderWidth: 1, borderColor: '#EAD5E0', borderRadius: 17, gap: 10 },
  footer: { flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 6, marginTop: 8 }, footerDot: { width: 5, height: 5, borderRadius: 3, backgroundColor: '#B491A2' },
  footerText: { color: '#A48A97', fontSize: 10, lineHeight: 16 }, footerDetail: { fontSize: 10, color: '#AE9AA4', lineHeight: 16, textAlign: 'center', marginTop: -8 },
});
