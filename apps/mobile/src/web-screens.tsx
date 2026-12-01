import type { ReactNode } from 'react';
import { Pressable, StyleSheet, Text, TextInput, View } from 'react-native';
import type { Account, Transfer, TransferInput } from './api';
import { dateLabel, EmptyState, money } from './ui';
import { web as c } from './theme/web';
import { WebIcon, type IconName } from './web-icon';
import type { Direction } from './wallet-view';

type Names = (id: string) => string;
type Action = () => void;
const directions: { id: Direction; label: string }[] = [
  { id: 'all', label: 'Tất cả' }, { id: 'sent', label: 'Đã gửi' }, { id: 'received', label: 'Đã nhận' },
];

export function ScreenHeader({ title, back }: { title: string; back?: Action }) {
  const history = title.includes('Lịch sử') || title.includes('Chi tiết');
  const profile = title.includes('Hồ sơ');
  const reset = title.includes('Đặt lại');
  const success = title.includes('thành công');
  const tone = history ? '#E8F2FF' : profile ? '#F2E9FF' : reset ? '#FFF0E6' : success ? '#E6F7F0' : '#EEE8FF';
  const icon: IconName = history ? 'history' : profile ? 'user' : reset ? 'refresh' : success ? 'shield' : 'send';
  return <View style={[s.header, { backgroundColor: tone }]} testID="wallet-screen-header"><View style={s.headerInner}>
    <View style={s.headerOrb} aria-hidden />
    <View style={s.headerRow}>
      {back ? <Pressable accessibilityRole="button" accessibilityLabel="Quay lại" onPress={back} style={s.backIcon}>
        <Text aria-hidden style={s.backGlyph}>‹</Text></Pressable> : <Text style={s.brand}>ví mầm<Text style={s.brandDot}>●</Text></Text>}
    </View>
    <View style={s.headerTitleRow}>
      <View style={s.headerCopy}>
        <Text style={s.headerKicker}>{history ? 'NHỊP CHI TIÊU CỦA BẠN' : profile ? 'GÓC CÁ NHÂN' : reset ? 'QUẢN LÝ DỮ LIỆU' : success ? 'MỘT LỜI NHẮN ĐÃ ĐẾN' : 'KẾT NỐI NHỮNG ĐIỀU NHỎ'}</Text>
        <Text accessibilityRole="header" style={[s.title, success && s.successTitle]}>{title}</Text>
      </View>
      <View aria-hidden style={s.headerSymbol}><WebIcon name={icon} size={29} color={history ? '#247AC1' : reset ? '#C97534' : success ? '#19956C' : c.primary} /></View>
    </View>
  </View></View>;
}

function ActionButton({ label, onPress, mode = 'primary', disabled }: {
  label: string; onPress: Action; mode?: 'primary' | 'secondary' | 'clear' | 'danger'; disabled?: boolean;
}) {
  return <Pressable accessibilityRole="button" accessibilityLabel={label} disabled={disabled}
    accessibilityState={{ disabled }} onPress={onPress}
    style={({ pressed }) => [s.button, s[mode], (disabled || pressed) && s.dim]}>
    <Text style={[s.buttonText, (mode === 'primary' || mode === 'danger') && s.white]}>{label}</Text>
  </Pressable>;
}

function Input({ label, value, onChange, placeholder, numeric, max = 120 }: {
  label: string; value: string; onChange: (text: string) => void; placeholder: string; numeric?: boolean; max?: number;
}) {
  return <TextInput style={[s.input, numeric && s.numeric]} value={value} accessibilityLabel={label}
    placeholder={placeholder} placeholderTextColor={c.muted} keyboardType={numeric ? 'number-pad' : 'default'}
    onChangeText={onChange} maxLength={max} autoCorrect={false} />;
}

function Item({ name, hint, onPress, label, amount, selected, disabled }: {
  name: string; hint?: string; onPress: Action; label?: string; amount?: string; selected?: boolean; disabled?: boolean;
}) {
  const initials = name.trim().split(/\s+/).slice(-2).map(word => word[0]).join('');
  return <Pressable accessibilityRole="button" accessibilityLabel={label ?? name}
    accessibilityState={{ disabled, selected }} disabled={disabled} onPress={onPress}
    style={({ pressed }) => [s.item, selected && s.selected, (pressed || disabled) && s.dim]}>
    <View aria-hidden style={s.avatar}><Text style={s.avatarLabel}>{initials}</Text></View>
    <View style={s.itemCopy}><Text style={s.bold}>{name}</Text>
      {hint && <Text style={s.muted}>{hint}</Text>}
    </View>
    {amount ? <Text style={s.bold}>{amount}</Text> : <Text aria-hidden style={s.chevron}>›</Text>}
  </Pressable>;
}

function Label({ children }: { children: string }) {
  return <Text style={s.label}>{children}</Text>;
}

function Step({ index, before, children, dock }: { index: string; before?: ReactNode; children: ReactNode; dock?: ReactNode }) {
  const current = Number(index.match(/\d/)?.[0] ?? 1);
  return <View style={s.stretch}>
    <View style={s.stack}>{before}<View style={s.progressRow}>
      <Text style={s.step} testID="transfer-progress">{index}</Text>
      <View style={s.progressTrack}>{[1, 2, 3].map(number => <View key={number} style={[s.progressSegment, number <= current && s.progressActive]} />)}</View>
    </View>{children}</View>
    {dock && <View style={s.dock} testID="transfer-dock">{dock}</View>}
  </View>;
}

export function RecipientScreen({ query, update, choices, pick, back }: {
  query: string; update: (text: string) => void; choices: Account[]; pick: (id: string) => void; back: Action;
}) {
  const suggested = query.trim() ? undefined : choices[0];
  return <Step index="BƯỚC 1 / 3"
    before={<View testID="recipient-search"><Input label="Tìm người nhận" placeholder="Tên hoặc mã tài khoản"
      value={query} onChange={update} /></View>}
    dock={<ActionButton label="Quay lại" onPress={back} mode="secondary" />}>
    {suggested && <View style={s.suggestionGroup} testID="recipient-suggestion">
      <Label>Gợi ý người nhận</Label>
      <Pressable accessibilityLabel={'Chọn nhanh ' + suggested.name} accessibilityRole="button"
        onPress={() => pick(suggested.id)} style={s.recipientShortcut}>
        <View style={s.shortcutAvatar}><Text style={s.avatarLabel}>{suggested.name.trim().split(/\s+/).slice(-2).map(word => word[0]).join('')}</Text></View>
        <Text style={s.bold}>{suggested.name}</Text><View style={s.shortcutBadge}><WebIcon name="send" size={18} color={c.primary} /></View>
      </Pressable>
    </View>}
    <View style={s.directory} testID="recipient-directory">
      <Label>Danh sách người nhận</Label>
      {choices.map(item => <Item key={item.id} name={item.name} hint={'Mã tài khoản ' + item.id}
        onPress={() => pick(item.id)} />)}
      {!choices.length && <View style={s.pad}><EmptyState text="Không tìm thấy người nhận." /></View>}
    </View>
    <View style={s.recipientNote}><View style={s.noteIcon}><WebIcon name="shield" size={25} color="#3F8EC6" /></View>
      <View style={s.itemCopy}><Text style={s.noteTitle}>Gửi một điều nhỏ, nhận một niềm vui</Text>
        <Text style={s.muted}>Chọn người nhận để bắt đầu chuyển tiền.</Text></View></View>
  </Step>;
}

export function AmountScreen({ recipient, amount, note, setAmount, setNote, review, back, feedback }: {
  recipient: string; amount: string; note: string; setAmount: (text: string) => void;
  setNote: (text: string) => void; review: Action; back: Action; feedback?: ReactNode;
}) {
  return <Step index="BƯỚC 2 / 3" dock={<>
    <ActionButton label="Tiếp tục" onPress={review} />
    <ActionButton label="Quay lại" onPress={back} mode="secondary" />
  </>}>
    <View testID="amount-recipient" style={s.recipient}>
      <View aria-hidden style={s.avatar}><WebIcon name="user" size={26} color={c.primary} /></View>
      <View style={s.itemCopy}><Text style={s.muted}>Người nhận</Text><Text style={s.bold}>{recipient}</Text></View>
    </View>
    <View style={s.composer}>
      <View style={s.amountEntry} testID="amount-value"><Label>Số tiền (VND)</Label>
        <Input label="Số tiền (VND)" value={amount} onChange={setAmount} placeholder="0" numeric max={16} />
        <Text style={s.amountHint}>Sử dụng số dư ví</Text>
        {feedback}
      </View>
      <View style={s.stackSmall} testID="amount-note"><Label>Lời nhắn</Label>
        <Input label="Lời nhắn" value={note} onChange={setNote} placeholder="Tùy chọn" />
        <Text style={s.counter}>{note.length}/120</Text>
      </View>
      <View style={s.chips} testID="amount-suggestions">
        {['Cà phê', 'Cảm ơn', 'Gửi bạn'].map(value => <Pressable key={value} accessibilityRole="button"
          accessibilityLabel={'Dùng mẫu ' + value} onPress={() => setNote(value)} style={s.chip}>
          <Text style={s.chipText}>{value}</Text>
        </Pressable>)}
      </View>
    </View>
  </Step>;
}

function Fact({ label, value }: { label: string; value: string }) {
  return <View style={s.fact}><Text style={s.muted}>{label}</Text><Text style={s.factValue}>{value}</Text></View>;
}

function TransferFacts({ transfer, name, showAmount, createdAt }: {
  transfer: TransferInput; name: Names; showAmount?: boolean; createdAt?: string;
}) {
  return <View style={s.table} testID="transfer-facts">
    <Fact label="Từ" value={name(transfer.sender)} />
    <Fact label="Đến" value={name(transfer.recipient)} />
    {showAmount && <Fact label="Số tiền" value={money(transfer.amount)} />}
    <Fact label="Lời nhắn" value={transfer.note || '—'} />
    {createdAt && <Fact label="Thời gian" value={dateLabel(createdAt)} />}
  </View>;
}

export function ConfirmScreen({ transfer, name, submit, edit, busy, feedback }: {
  transfer: TransferInput; name: Names; submit: Action; edit: Action; busy: boolean; feedback?: ReactNode;
}) {
  return <Step index="BƯỚC 3 / 3" dock={<>
    <ActionButton label="Xác nhận chuyển tiền" onPress={submit} disabled={busy} />
    <ActionButton label="Sửa thông tin" onPress={edit} disabled={busy} mode="secondary" />
  </>}>
    <View style={s.sourceBand} testID="confirm-source">
      <View aria-hidden style={s.sourceWallet}><WebIcon name="wallet" size={28} color={c.primary} /></View>
      <View style={s.itemCopy}><Text style={s.muted}>Nguồn tiền</Text>
        <Text style={s.bold}>Số dư ví</Text></View><View style={s.sourceCheck}><Text style={s.sourceCheckText}>✓</Text></View>
    </View>
    <Label>Thông tin giao dịch</Label>
    <TransferFacts transfer={transfer} name={name} showAmount />
    <View style={s.confirmNote}><WebIcon name="shield" size={18} color="#2A9776" /><Text style={s.confirmNoteText}>Kiểm tra lại thông tin trước khi chuyển tiền</Text></View>
    {feedback}
  </Step>;
}

export function ActivityScreen({ account, query, update, selection, filter, rows, total, busy, error, pick, name, retry }: {
  account?: Account; query: string; update: (text: string) => void; selection: Direction; filter: (value: Direction) => void;
  rows: Transfer[]; total: number; busy: boolean; error: string; pick: (id: string) => void; name: Names; retry: Action;
}) {
  const sentAmount = rows.reduce((sum, transfer) => sum + (transfer.sender === account?.id ? transfer.amount : 0), 0);
  const receivedAmount = rows.reduce((sum, transfer) => sum + (transfer.recipient === account?.id ? transfer.amount : 0), 0);
  const monthGroups = new Map<string, Transfer[]>();
  for (const transfer of rows) {
    const month = new Intl.DateTimeFormat('vi-VN', { month: '2-digit', year: 'numeric', timeZone: 'Asia/Ho_Chi_Minh' })
      .format(new Date(transfer.createdAt));
    const group = monthGroups.get(month) ?? [];
    group.push(transfer);
    monthGroups.set(month, group);
  }
  return <>
    <View style={s.filterPanel}>
      <Input label="Tìm trong lịch sử" placeholder="Tên, lời nhắn hoặc số tiền" value={query} onChange={update} />
      <View style={s.filterTabs}>{directions.map(dir => <Pressable key={dir.id} accessibilityRole="button"
      accessibilityState={{ selected: selection === dir.id }} onPress={() => filter(dir.id)}
      style={[s.filterTab, selection === dir.id && s.selected]}>
      <Text style={s.bold}>{dir.label}</Text>
      </Pressable>)}</View>
    </View>
    <View style={s.historyOverview} testID="history-overview">
      <View style={s.historyOverviewHeading}>
        <Text style={s.historyOverviewTitle}>Tổng quan danh sách</Text>
        <Text style={s.historyAccount}>{account?.name ?? 'Tài khoản'}</Text>
      </View>
      <View style={s.historyMetrics}>
        <View style={s.historyMetric}>
          <View style={s.metricLabel}><WebIcon name="send" size={18} color="#DC8050" /><Text style={s.muted}>Đã gửi trong kết quả</Text></View>
          <Text style={s.historyMetricValue}>{busy || error ? 'Đang cập nhật' : money(sentAmount)}</Text>
        </View>
        <View style={[s.historyMetric, s.historyMetricReceived]}>
          <View style={s.metricLabel}><WebIcon name="receive" size={18} color="#229D83" /><Text style={s.muted}>Đã nhận trong kết quả</Text></View>
          <Text style={[s.historyMetricValue, s.historyIncoming]}>{busy || error ? 'Đang cập nhật' : money(receivedAmount)}</Text>
        </View>
      </View>
      <View style={s.historyScope}>
        <WebIcon name="chart" size={18} color={c.primary} />
        <Text style={s.historyScopeText}>Tổng hợp theo bộ lọc đang chọn</Text>
        <Text style={s.historyCount}>{busy || error ? '—' : rows.length + ' lượt'}</Text>
      </View>
    </View>
    <View style={s.activityLabel}><Label>Giao dịch gần đây</Label>
      <Text style={s.muted}>Hoạt động gần đây</Text></View>
    <View style={s.historyList}>
      {!busy && !error && !rows.length && <View style={s.pad}>
        <EmptyState text={total ? 'Không có giao dịch phù hợp.' : 'Chưa có giao dịch.'} />
      </View>}
      {[...monthGroups].map(([month, transfers]) => <View key={month}>
        <View style={s.historyMonth}><Text style={s.historyMonthLabel}>Tháng {month.replace(/^tháng\s*/i, '')}</Text></View>
        {transfers.map(item => {
          const sent = item.sender === account?.id;
          const text = sent ? 'Đến ' + name(item.recipient) : 'Từ ' + name(item.sender);
          return <Pressable key={item.id} accessibilityRole="button" accessibilityLabel={text}
            accessibilityState={{ disabled: busy }} disabled={busy} onPress={() => pick(item.id)}
            style={({ pressed }) => [s.historyRow, (pressed || busy) && s.dim]}>
            <View aria-hidden style={[s.historyDirection, !sent && s.historyDirectionIncoming]}>
              <WebIcon name={sent ? 'send' : 'receive'} size={23} color={sent ? '#D88343' : '#209F82'} />
            </View>
            <View style={s.historyRowCopy}>
              <Text style={s.historyRowName}>{text}</Text>
              <Text style={s.muted}>{dateLabel(item.createdAt)}</Text>
            </View>
            <View style={s.historyRowValue}>
              <Text style={[s.historyAmount, !sent && s.historyIncoming]}>{(sent ? '−' : '+') + money(item.amount)}</Text>
              <Text style={s.historyDemoCaption}>Đã ghi nhận</Text>
            </View>
          </Pressable>;
        })}
      </View>)}
      {!!error && <ActionButton label="Thử lại lịch sử" onPress={retry} disabled={busy} mode="secondary" />}
    </View>
  </>;
}

export function RecordScreen({ record, name, detail, busy, retry, history, home, error }: {
  record?: Transfer; name: Names; detail: boolean; busy: boolean; retry: Action; history: Action; home: Action; error: string;
}) {
  return <>
    {record && <>
      <View style={[s.summary, !detail && s.success]}>
        {!detail ? <SuccessArt /> : <View style={s.recordMark}><WebIcon name="bill" size={30} color={c.primary} /></View>}
        <Text style={s.muted}>{detail ? 'Số tiền giao dịch' : 'Đã ghi nhận trong ví'}</Text>
        <Text style={s.big}>{money(record.amount)}</Text>
        <Text style={s.recordStatus}>●  Giao dịch đã ghi nhận</Text>
      </View>
      <Label>{detail ? 'Thông tin bản ghi' : 'Biên nhận giao dịch'}</Label>
      <View style={s.receipt}><TransferFacts transfer={record} name={name} createdAt={record.createdAt} /><View style={s.receiptEdge} /></View>
      <ActionButton label="Xem lịch sử" disabled={busy} onPress={history} />
      {!detail && <ActionButton label="Về trang chủ" disabled={busy} onPress={home} mode="secondary" />}
    </>}
    {detail && !!error && <ActionButton label="Thử lại chi tiết" disabled={busy} onPress={retry} mode="secondary" />}
  </>;
}

export function ProfileScreen({ account, accounts, select, reset, busy }: {
  account?: Account; accounts: Account[]; select: (id: string) => void; reset: Action; busy: boolean;
}) {
  return <>
    <View style={s.profileIdentity} testID="profile-identity">
      <View style={s.profileIdentityTop}>
        <View aria-hidden style={s.profileAvatar}><Text style={s.profileAvatarLetter}>
          {(account?.name ?? 'Ví Mầm').split(/\s+/).map(word => word[0]).slice(-2).join('')}
        </Text></View>
        <View style={s.profileIdentityCopy}>
          <Text style={s.profileIdentityKicker}>TÀI KHOẢN ĐANG DÙNG</Text>
          <Text style={s.profileIdentityName}>{account?.name ?? 'Tài khoản'}</Text>
          <View style={s.profileIdentityCode}>
            <Text style={s.muted}>Mã tài khoản</Text>
            <Text style={s.profileCodeValue}>{account?.id ?? '—'}</Text>
          </View>
        </View>
      </View>
      <View style={s.profileBalanceStrip}>
        <Text style={s.muted}>Số dư ví</Text>
        <Text style={s.profileBalanceValue}>{account ? money(account.balance) : '—'}</Text>
      </View>
    </View>
    <View style={s.profileInfoStrip} testID="profile-demo-info">
      <View aria-hidden style={s.profileInfoIcon}><WebIcon name="shield" size={30} color="#308FCA" /></View>
      <View style={s.itemCopy}>
        <Text style={s.profileInfoTitle}>Thông tin tài khoản</Text>
        <Text style={s.profileInfoText}>Quản lý tài khoản và giao dịch của Ví Mầm</Text>
      </View>
    </View>
    <View style={s.profileUtilityGroup}>
      <Text style={s.profileGroupHeading}>Tiện ích tài khoản</Text>
      <View style={s.profileUtilityRow}>
        <View style={s.profileUtility}><View style={[s.profileUtilityIcon, { backgroundColor: '#EFE7FD' }]}><WebIcon name="user" size={28} color={c.primary} /></View>
          <Text style={s.profileUtilityLabel}>Thông tin{'\n'}tài khoản</Text></View>
        <View style={s.profileUtility}><View style={[s.profileUtilityIcon, { backgroundColor: '#FFF0DF' }]}><WebIcon name="wallet" size={28} color="#D78237" /></View>
          <Text style={s.profileUtilityLabel}>Số dư{'\n'}ví</Text></View>
        <View style={s.profileUtility}><View style={[s.profileUtilityIcon, { backgroundColor: '#E4F5F0' }]}><WebIcon name="send" size={28} color="#1C9A80" /></View>
          <Text style={s.profileUtilityLabel}>Giao dịch{'\n'}trong ví</Text></View>
      </View>
    </View>
    <View style={s.profileAccountGroup}>
      <Label>Đổi tài khoản</Label>
      {accounts.map(item => {
        const active = account?.id === item.id;
        const hint = active ? 'Đang dùng' : 'Chọn tài khoản';
        return <Item key={item.id} name={item.name} label={item.name + ' ' + hint} hint={hint}
          onPress={() => select(item.id)} selected={active} disabled={busy} />;
      })}
    </View>
    <View style={s.profileAccountGroup}>
      <Label>Quản lý dữ liệu</Label>
      <Item name="Đặt lại dữ liệu" hint="Khôi phục số dư và xóa giao dịch"
        disabled={busy || !account} onPress={reset} />
    </View>
  </>;
}

export function ResetScreen({ cancel, confirm, busy, feedback }: {
  cancel: Action; confirm: Action; busy: boolean; feedback?: ReactNode;
}) {
  return <View style={s.stretch}>
    <View style={s.warning}>
      <ResetArt />
      <Label>Dữ liệu sẽ thay đổi</Label>
      <View style={s.warningList}>
        <View style={s.warningRow}><View style={s.warningRowIcon}><WebIcon name="history" color="#D37943" size={25} /></View><View style={s.itemCopy}><Text style={s.bold}>Xóa lịch sử giao dịch</Text>
          <Text style={s.muted}>Các giao dịch sẽ được xóa.</Text></View></View>
        <View style={s.warningRow}><View style={[s.warningRowIcon, { backgroundColor: '#EFE7FD' }]}><WebIcon name="wallet" size={25} color={c.primary} /></View>
          <Text style={[s.muted, s.itemCopy]}>Khôi phục số dư ban đầu cho hai tài khoản.</Text></View>
      </View>
      {feedback}
    </View>
    <View style={s.dock}>
      <ActionButton label="Hủy" onPress={cancel} mode="secondary" disabled={busy} />
      <ActionButton label="Xác nhận đặt lại" onPress={confirm} mode="danger" disabled={busy} />
    </View>
  </View>;
}

function SuccessArt() {
  return <View aria-hidden style={s.successArt}><svg viewBox="0 0 148 92" width="148" height="92" fill="none">
    <circle cx="74" cy="46" r="38" fill="#D5F4E6" /><circle cx="74" cy="46" r="28" fill="#29AD85" />
    <path d="m61 46 9 9 18-20" stroke="white" strokeWidth="5" strokeLinecap="round" strokeLinejoin="round" />
    <path d="m25 21 4 6m89 40 5 5M28 71l6-2m76-52 4-5" stroke="#F8BB56" strokeWidth="5" strokeLinecap="round" />
    <circle cx="21" cy="47" r="4" fill="#A88AE0" /><circle cx="124" cy="34" r="4" fill="#FF9799" />
    <path d="m42 8 2 5m57 67 2 5" stroke="#29AD85" strokeWidth="3" strokeLinecap="round" />
  </svg></View>;
}

function ResetArt() {
  return <View aria-hidden style={s.resetArt}><svg viewBox="0 0 180 126" width="180" height="126" fill="none">
    <ellipse cx="90" cy="110" rx="65" ry="9" fill="#F3DECB" /><circle cx="91" cy="58" r="52" fill="#FFE7CC" />
    <rect x="56" y="18" width="65" height="88" rx="11" fill="white" stroke="#EBD2BB" strokeWidth="2" />
    <rect x="69" y="35" width="39" height="7" rx="3" fill="#D6C4EF" /><path d="M70 55h35M70 66h26" stroke="#E5DAEE" strokeWidth="5" strokeLinecap="round" />
    <circle cx="121" cy="87" r="25" fill="#8D5BDD" /><path d="M109 87a12 12 0 1 0 5-10m-1-5v8h-8" stroke="white" strokeWidth="3" strokeLinecap="round" strokeLinejoin="round" />
    <circle cx="35" cy="54" r="4" fill="#FFB262" /><path d="m139 28 5 5m0-5-5 5" stroke="#D79BDB" strokeWidth="3" strokeLinecap="round" />
  </svg></View>;
}

const s = StyleSheet.create({
  header: { alignItems: 'center', overflow: 'hidden' },
  headerInner: { width: '100%', maxWidth: c.width, paddingHorizontal: c.gutter, paddingBottom: 14, overflow: 'hidden' },
  headerOrb: { position: 'absolute', right: -48, top: -75, width: 210, height: 210, borderRadius: 110,
    borderWidth: 22, borderColor: '#FFFFFF45' },
  headerRow: { minHeight: 50, flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
  headerTitleRow: { flexDirection: 'row', gap: 12, alignItems: 'center', paddingTop: 5 },
  headerCopy: { flex: 1, minWidth: 0, gap: 4 },
  headerKicker: { color: '#78698C', fontSize: 10, lineHeight: 15, fontWeight: '700', letterSpacing: 1.1 },
  headerSymbol: { width: 48, height: 48, borderRadius: 17, backgroundColor: '#FFFFFFBF',
    alignItems: 'center', justifyContent: 'center', transform: [{ rotate: '-7deg' }] },
  backIcon: { width: 48, height: 48, borderRadius: 24, alignItems: 'center', justifyContent: 'center', backgroundColor: '#FFFFFFB8' },
  backGlyph: { color: c.ink, fontSize: 33, lineHeight: 35, fontWeight: '400' },
  brand: { color: c.dark, fontSize: 21, lineHeight: 29, fontWeight: '800', letterSpacing: -1 },
  brandDot: { color: '#FC8E75', fontSize: 10 },
  badge: { fontSize: 11, lineHeight: 16, fontWeight: '800', letterSpacing: 1, color: c.dark, backgroundColor: '#FFFFFFD9',
    borderRadius: 8, paddingHorizontal: 10, paddingVertical: 5 },
  title: { fontSize: 24, lineHeight: 32, fontWeight: '700', color: c.ink, letterSpacing: -0.6 },
  successTitle: { fontSize: 23, lineHeight: 30 },
  stack: { gap: 19 }, stackSmall: { gap: 8 },
  stretch: { flexGrow: 1, gap: 26, justifyContent: 'flex-start' },
  dock: { gap: 9, marginTop: 2, paddingBottom: 8 },
  progressRow: { flexDirection: 'row', alignItems: 'center', gap: 15, paddingVertical: 2 },
  progressTrack: { flex: 1, flexDirection: 'row', gap: 5 },
  progressSegment: { flex: 1, height: 4, borderRadius: 4, backgroundColor: '#E7DFF3' },
  progressActive: { backgroundColor: c.primary },
  step: { fontSize: 11, lineHeight: 16, fontWeight: '700', letterSpacing: 1, color: c.primary },
  button: { minHeight: 52, borderRadius: 26, borderWidth: 1, paddingHorizontal: 16, paddingVertical: 10,
    justifyContent: 'center', alignItems: 'center' },
  primary: { backgroundColor: c.primary, borderColor: c.primary, boxShadow: '0 5px 14px #7139CF24' },
  secondary: { backgroundColor: c.white, borderColor: '#DED4EE' },
  clear: { backgroundColor: 'transparent', borderColor: 'transparent', paddingHorizontal: 0 },
  danger: { backgroundColor: c.danger, borderColor: c.danger },
  buttonText: { color: c.primary, fontWeight: '700', fontSize: 16, lineHeight: 22, textAlign: 'center' },
  white: { color: c.white }, dim: { opacity: 0.5 },
  input: { minHeight: 52, paddingHorizontal: 16, paddingVertical: 12, borderRadius: 15, backgroundColor: c.white,
    borderWidth: 1, borderColor: '#E5DDF0', color: c.ink, fontSize: 16, lineHeight: 24, width: '100%', minWidth: 0 },
  numeric: { fontSize: 42, lineHeight: 55, fontWeight: '700', textAlign: 'center', color: c.primary,
    minHeight: 72, borderWidth: 0, borderRadius: 0, backgroundColor: 'transparent', paddingVertical: 4, paddingHorizontal: 4 },
  avatar: { width: 46, height: 46, borderRadius: 23, backgroundColor: '#EDE3FB', alignItems: 'center', justifyContent: 'center' },
  avatarLabel: { fontWeight: '700', fontSize: 16, color: c.primary },
  item: { minHeight: 76, paddingHorizontal: 10, paddingVertical: 12, gap: 12, flexDirection: 'row', alignItems: 'center',
    borderBottomWidth: 1, borderColor: '#F0EBF5', backgroundColor: c.white, borderRadius: 12 },
  itemCopy: { flex: 1, minWidth: 0, gap: 4 },
  bold: { color: c.ink, fontSize: 16, lineHeight: 23, fontWeight: '600', flexShrink: 1 },
  label: { color: c.ink, fontSize: 17, lineHeight: 24, fontWeight: '700' },
  muted: { color: c.muted, fontSize: 13, lineHeight: 19, flexShrink: 1 },
  chevron: { color: c.primary, fontSize: 23, fontWeight: '500' },
  table: { borderRadius: 16, backgroundColor: c.white, overflow: 'hidden' },
  pad: { padding: 18 }, selected: { backgroundColor: c.selected },
  recipient: { flexDirection: 'row', alignItems: 'center', gap: 12, paddingHorizontal: 4, paddingVertical: 3 },
  composer: { backgroundColor: c.white, borderRadius: 22, padding: 18, gap: 18 },
  amountEntry: { alignItems: 'center', gap: 7, paddingTop: 14, paddingBottom: 20, borderBottomWidth: 1, borderColor: '#F0EBF6' },
  amountHint: { color: '#91849E', fontSize: 12, lineHeight: 18 },
  suggestionGroup: { gap: 13, backgroundColor: '#F1EAFE', padding: 16, borderRadius: 20 },
  directory: { gap: 7, backgroundColor: c.white, padding: 16, borderRadius: 20 },
  recipientShortcut: { minHeight: 82, flexDirection: 'row', gap: 12, alignItems: 'center', borderRadius: 16,
    paddingHorizontal: 14, backgroundColor: c.white, boxShadow: '0 3px 12px #7139CF0C' },
  shortcutAvatar: { width: 48, height: 48, borderRadius: 24, alignItems: 'center', justifyContent: 'center', backgroundColor: '#FDE7DA' },
  shortcutBadge: { marginLeft: 'auto', width: 32, height: 32, borderRadius: 16, backgroundColor: c.selected, alignItems: 'center', justifyContent: 'center' },
  recipientNote: { flexDirection: 'row', alignItems: 'center', gap: 13, padding: 15, borderRadius: 18, backgroundColor: '#EAF4FF' },
  noteIcon: { width: 43, height: 43, borderRadius: 15, backgroundColor: c.white, alignItems: 'center', justifyContent: 'center' },
  noteTitle: { color: '#327CA8', fontSize: 14, lineHeight: 21, fontWeight: '600' },
  sourceBand: { flexDirection: 'row', alignItems: 'center', gap: 12, backgroundColor: c.white, padding: 17, borderRadius: 18,
    borderWidth: 1.5, borderColor: '#BEA4E9' },
  sourceWallet: { width: 50, height: 50, borderRadius: 17, backgroundColor: c.selected, alignItems: 'center', justifyContent: 'center' },
  sourceCheck: { width: 23, height: 23, borderRadius: 12, backgroundColor: c.primary, alignItems: 'center', justifyContent: 'center' },
  sourceCheckText: { color: c.white, fontSize: 14, fontWeight: '700' },
  counter: { alignSelf: 'flex-end', color: '#91849E', fontSize: 12, lineHeight: 16, marginTop: -3 },
  summary: { padding: 23, backgroundColor: '#EDE6FB', borderRadius: 22, gap: 8, alignItems: 'center' },
  big: { fontSize: 36, lineHeight: 46, fontWeight: '700', color: c.ink, letterSpacing: -0.7 },
  fact: { flexDirection: 'row', justifyContent: 'space-between', gap: 16, paddingHorizontal: 17,
    paddingVertical: 15, borderBottomWidth: 1, borderColor: '#F0ECF5', alignItems: 'flex-start' },
  factValue: { color: c.ink, fontSize: 14, lineHeight: 20, fontWeight: '600', textAlign: 'right', flexShrink: 1, maxWidth: '65%' },
  confirmNote: { flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 8 },
  confirmNoteText: { color: '#608679', fontSize: 12, lineHeight: 18, flexShrink: 1 },
  filterPanel: { gap: 12 },
  filterTabs: { flexDirection: 'row', gap: 6, backgroundColor: '#EBE7F3', borderRadius: 26, padding: 4 },
  filterTab: { flex: 1, minHeight: c.touch, alignItems: 'center', justifyContent: 'center', borderRadius: 23 },
  activityLabel: { gap: 6, flexWrap: 'wrap', flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', paddingTop: 6 },
  chips: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  chip: { minHeight: c.touch, justifyContent: 'center', borderRadius: 24, paddingHorizontal: 15, backgroundColor: '#F3EDFC' },
  chipText: { color: c.primary, fontSize: 14, lineHeight: 20, fontWeight: '600' },
  success: { backgroundColor: '#EBF8F2', alignItems: 'center', paddingTop: 10, paddingBottom: 24, gap: 7 },
  successArt: { alignSelf: 'center', marginBottom: 2 },
  recordMark: { backgroundColor: '#FFFFFFCC', width: 56, height: 56, borderRadius: 18, alignItems: 'center', justifyContent: 'center', marginBottom: 5 },
  recordStatus: { color: '#279979', fontSize: 12, lineHeight: 18, marginTop: 4 },
  receipt: { backgroundColor: c.white, borderRadius: 16, overflow: 'hidden', paddingBottom: 7 },
  receiptEdge: { height: 4, borderBottomWidth: 3, borderStyle: 'dotted', borderColor: '#E6DDF2', marginTop: 8, marginHorizontal: 8 },
  warning: { gap: 17, backgroundColor: c.white, borderRadius: 24, padding: 20 },
  warningList: { gap: 17, paddingTop: 4 },
  warningRow: { flexDirection: 'row', alignItems: 'center', gap: 12 },
  warningRowIcon: { width: 44, height: 44, borderRadius: 14, backgroundColor: '#FFF0DF', alignItems: 'center', justifyContent: 'center' },
  resetArt: { alignSelf: 'center', paddingVertical: 6 },
  historyOverview: { backgroundColor: c.white, borderRadius: 22, padding: 15, gap: 14 },
  historyOverviewHeading: { flexDirection: 'row', flexWrap: 'wrap', justifyContent: 'space-between', gap: 7, alignItems: 'center' },
  historyOverviewTitle: { fontWeight: '700', fontSize: 18, lineHeight: 26, color: c.ink },
  historyAccount: { fontWeight: '600', fontSize: 12, lineHeight: 18, color: c.primary, maxWidth: '100%' },
  historyMetrics: { flexDirection: 'row', gap: 9 },
  historyMetric: { flex: 1, minWidth: 0, backgroundColor: '#FFF3E9', padding: 11, borderRadius: 15, gap: 11 },
  historyMetricReceived: { backgroundColor: '#E8F6F1' },
  metricLabel: { flexDirection: 'row', alignItems: 'center', gap: 6 },
  historyMetricValue: { color: c.ink, fontSize: 16, fontWeight: '700', lineHeight: 23, flexShrink: 1 },
  historyIncoming: { color: '#1B9C79' },
  historyScope: { flexDirection: 'row', alignItems: 'center', gap: 7, paddingTop: 2 },
  historyScopeText: { flex: 1, fontSize: 12, lineHeight: 18, color: c.muted },
  historyCount: { fontSize: 12, lineHeight: 18, fontWeight: '600', color: c.primary, backgroundColor: '#F1EAFE', paddingHorizontal: 8, paddingVertical: 3, borderRadius: 8 },
  historyList: { backgroundColor: c.white, borderRadius: 18, overflow: 'hidden' },
  historyMonth: { backgroundColor: '#ECF2FC', paddingVertical: 11, paddingHorizontal: 15 },
  historyMonthLabel: { fontSize: 14, lineHeight: 20, fontWeight: '600', color: '#6282A5' },
  historyRow: { minHeight: 94, flexDirection: 'row', alignItems: 'center', paddingHorizontal: 13, paddingVertical: 17, gap: 10,
    borderBottomWidth: 1, borderColor: '#F0EBF5' },
  historyDirection: { width: 40, height: 40, borderRadius: 15, backgroundColor: '#FFF0DF', alignItems: 'center', justifyContent: 'center' },
  historyDirectionIncoming: { backgroundColor: '#E4F6EF' },
  historyRowCopy: { flex: 1, minWidth: 0, gap: 5 },
  historyRowName: { color: c.ink, fontSize: 15, lineHeight: 22, fontWeight: '600' },
  historyRowValue: { maxWidth: '42%', minWidth: 0, alignItems: 'flex-end', gap: 5 },
  historyAmount: { color: c.ink, fontSize: 15, lineHeight: 22, fontWeight: '700' },
  historyDemoCaption: { color: '#8F839D', fontSize: 11, lineHeight: 16 },
  profileIdentity: { backgroundColor: c.white, borderRadius: 23, overflow: 'hidden' },
  profileIdentityTop: { flexDirection: 'row', padding: 19, alignItems: 'center', gap: 15 },
  profileAvatar: { width: 64, height: 64, borderRadius: 25, backgroundColor: '#E5D5FA', alignItems: 'center', justifyContent: 'center', borderWidth: 4, borderColor: '#F4ECFF' },
  profileAvatarLetter: { fontSize: 23, lineHeight: 31, fontWeight: '700', color: c.primary },
  profileIdentityCopy: { flex: 1, minWidth: 0, gap: 5 },
  profileIdentityKicker: { fontSize: 10, lineHeight: 14, fontWeight: '700', letterSpacing: 0.8, color: '#9888AB' },
  profileIdentityName: { fontSize: 23, fontWeight: '700', color: c.ink, lineHeight: 31, letterSpacing: -0.5 },
  profileIdentityCode: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  profileCodeValue: { color: c.primary, fontWeight: '700', fontSize: 13, lineHeight: 18, paddingHorizontal: 8, borderRadius: 5, backgroundColor: '#F2EBFB' },
  profileBalanceStrip: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', flexWrap: 'wrap',
    gap: 7, backgroundColor: '#EEE5FC', paddingHorizontal: 19, paddingVertical: 14 },
  profileBalanceValue: { color: c.primary, fontSize: 20, lineHeight: 27, fontWeight: '700' },
  profileInfoStrip: { flexDirection: 'row', gap: 12, alignItems: 'center', padding: 16, borderRadius: 19, backgroundColor: '#E6F3FE' },
  profileInfoIcon: { width: 44, height: 46, borderRadius: 15, backgroundColor: '#FFFFFFBA', justifyContent: 'center', alignItems: 'center' },
  profileInfoTitle: { color: '#2F79B0', fontWeight: '700', fontSize: 16, lineHeight: 23 },
  profileInfoText: { color: '#64869C', fontSize: 12, lineHeight: 18, marginTop: 3 },
  profileUtilityGroup: { padding: 17, borderRadius: 20, backgroundColor: c.white, gap: 17 },
  profileGroupHeading: { fontSize: 18, lineHeight: 25, fontWeight: '700', color: c.ink },
  profileUtilityRow: { flexDirection: 'row', gap: 8 },
  profileUtility: { flex: 1, minWidth: 0, alignItems: 'center', gap: 9, paddingVertical: 2 },
  profileUtilityIcon: { width: 53, height: 53, borderRadius: 18, alignItems: 'center', justifyContent: 'center' },
  profileUtilityLabel: { color: c.ink, textAlign: 'center', fontSize: 13, lineHeight: 19 },
  profileAccountGroup: { backgroundColor: c.white, borderRadius: 20, padding: 16, gap: 8 },
});
