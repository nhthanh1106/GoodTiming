import { useState } from 'react';
import { Pressable, StyleSheet, Text, TextInput, View } from 'react-native';
import type { Account } from './api';
import { money } from './ui';
import { web as c } from './theme/web';
import { WebIcon } from './web-icon';
import { DemoCode } from './web-demo-code';

export type ExtraPanel = 'perks' | 'code' | 'bill';

function Action({ label, onPress, disabled = false }: { label: string; onPress: () => void; disabled?: boolean }) {
  return <Pressable accessibilityRole="button" accessibilityLabel={label} disabled={disabled}
    accessibilityState={{ disabled }} onPress={onPress}
    style={({ pressed }) => [s.action, disabled && s.disabled, pressed && !disabled && s.pressed]}>
    <Text style={s.actionText}>{label}</Text>
  </Pressable>;
}

function Coin({ small = false, muted = false }: { small?: boolean; muted?: boolean }) {
  return <svg width={small ? 30 : 66} height={small ? 30 : 66} viewBox="0 0 68 68" aria-hidden="true">
    <circle cx="35" cy="37" r="27" fill={muted ? '#EFE3E9' : '#EFA438'} />
    <circle cx="33" cy="32" r="27" fill={muted ? '#F5ECF0' : '#FFE39A'} stroke={muted ? '#E8D6DF' : '#F7BD4C'} strokeWidth="3" />
    <circle cx="33" cy="32" r="20" fill={muted ? '#F2E1EA' : '#FFCD59'} stroke={muted ? '#E5CFDA' : '#FFF0B9'} strokeWidth="2" />
    <path d="M24 38V25h4l5 6 5-6h4v13h-5v-6l-4 5-4-5v6z" fill={muted ? '#B68BA0' : '#A66812'} />
    <path d="m14 12 3-6 3 6 6 3-6 3-3 6-3-6-6-3z" fill={muted ? '#FCF7FA' : '#FFF8D6'} />
  </svg>;
}

function VoucherArt({ travel }: { travel?: boolean }) {
  return <svg width="100%" height="108" viewBox="0 0 170 108" aria-hidden="true">
    <defs><linearGradient id={travel ? 'travel-perk' : 'coffee-perk'} x1="0" y1="0" x2="1" y2="1">
      <stop stopColor={travel ? '#E0EEFF' : '#FFE6D4'} /><stop offset="1" stopColor={travel ? '#C8D9FF' : '#FFD0BD'} />
    </linearGradient></defs>
    <rect width="170" height="108" rx="14" fill={travel ? 'url(#travel-perk)' : 'url(#coffee-perk)'} />
    <circle cx="145" cy="14" r="44" fill="#FFFFFF" fillOpacity=".28" />
    <circle cx="20" cy="105" r="37" fill="#FFFFFF" fillOpacity=".26" />
    {travel ? <>
      <path d="M11 80q24-40 51-13t44-9q23-36 51-23" fill="none" stroke="#FFF" strokeWidth="2" strokeDasharray="4 5" />
      <ellipse cx="89" cy="90" rx="40" ry="6" fill="#9FBAEF" />
      <g transform="rotate(-10 84 55)"><rect x="53" y="23" width="65" height="61" rx="9" fill="#526DD5" />
        <rect x="59" y="18" width="54" height="60" rx="8" fill="#FFFFFF" />
        <rect x="65" y="26" width="42" height="27" rx="4" fill="#C6E9FF" />
        <path d="m71 46 10-12 8 8 5-5 11 12" fill="#88B4DA" />
        <circle cx="98" cy="34" r="4" fill="#FFC85B" />
        <path d="M66 63h18m-18 6h29" stroke="#C9C8DD" strokeWidth="3" strokeLinecap="round" />
      </g><path d="m128 28-12 9 7 2 5 8 2-8 11-5z" fill="#FF8A90" />
    </> : <>
      <ellipse cx="87" cy="88" rx="44" ry="7" fill="#ECB29B" />
      <path d="M111 42h9a12 12 0 0 1 0 24h-10" fill="none" stroke="#FFFFFF" strokeWidth="9" />
      <path d="M53 37h60l-5 37q-2 11-24 11T60 74z" fill="#FFFFFF" />
      <ellipse cx="83" cy="38" rx="30" ry="7" fill="#FFF5E9" />
      <ellipse cx="83" cy="39" rx="25" ry="4" fill="#AC735A" />
      <path d="M72 24q-8-6 0-12m14 12q-8-6 0-12m14 12q-8-6 0-12" fill="none" stroke="#FFF" strokeWidth="3" strokeLinecap="round" />
      <path d="M77 58q6-9 12 0-1 7-6 10-6-5-6-10" fill="#EF967D" />
    </>}
    <path d="m28 21 2 5 5 2-5 2-2 5-2-5-5-2 5-2z" fill="#FFFFFF" />
  </svg>;
}

function BillArt() {
  return <svg width="82" height="83" viewBox="0 0 90 90" aria-hidden="true">
    <circle cx="51" cy="46" r="33" fill="#C8F2E8" />
    <g transform="rotate(8 45 45)"><rect x="21" y="14" width="48" height="63" rx="7" fill="#20AB97" />
      <rect x="17" y="10" width="48" height="63" rx="7" fill="#FFFFFF" />
      <rect x="17" y="10" width="48" height="17" rx="6" fill="#6FD3BE" />
      <path d="M28 7v9m26-9v9" stroke="#159783" strokeWidth="4" strokeLinecap="round" />
      <path d="m44 34-9 15h8l-3 14 14-19h-9l4-10z" fill="#FFB644" />
    </g><circle cx="70" cy="62" r="13" fill="#FF8F83" /><path d="m65 62 4 4 7-9" fill="none" stroke="#FFF" strokeWidth="3" strokeLinecap="round" />
  </svg>;
}

export function PerksPanel() {
  const [claimed, setClaimed] = useState(false);
  const [saved, setSaved] = useState<string[]>([]);
  const [query, setQuery] = useState('');
  const vouchers = [{ id: 'coffee', title: 'Một buổi cà phê', description: 'Giảm 15%', icon: 'gift' as const },
    { id: 'trip', title: 'Chuyến đi cuối tuần', description: 'Giảm 20%', icon: 'ticket' as const }];
  return <View style={s.perksLayout}>
    <View style={s.search}><WebIcon name="search" size={21} color="#937282" />
      <TextInput accessibilityLabel="Tìm ưu đãi" placeholder="Tìm ưu đãi" value={query}
        placeholderTextColor="#937282" onChangeText={setQuery} style={s.searchInput} /></View>
    <View style={s.points}>
      <View style={s.row}><Coin /><View style={s.flex}><Text style={s.kicker}>QUÀ NHỎ TỪ MoMo</Text>
        <Text style={s.large}>{claimed ? 150 : 100} điểm</Text></View></View>
      <View style={s.pointsFooter}><Text style={s.note}>Điểm tích lũy của bạn</Text>
        <Text style={s.savedLabel}>Phiếu đã lưu · {saved.length}</Text></View>
    </View>
    <View style={s.checkIn}>
      <View style={s.sectionHeading}><View style={s.headingIcon}><WebIcon name="gift" size={23} color="#E5843A" /></View>
        <View style={s.flex}><Text style={s.title}>Ghé MoMo mỗi ngày</Text><Text style={s.meta}>Một chút niềm vui hôm nay</Text></View></View>
      <View style={s.days}>{['Hôm nay', 'Ngày 2', 'Ngày 3', 'Ngày 4', 'Ngày 5'].map((day, i) =>
        <View key={day} style={s.day}>
          <View style={[s.dayIcon, i === 0 && s.today]}><Coin small muted={i > 0} /><Text style={[s.dayValue, i === 0 && s.dayValueActive]}>{i % 2 ? '?' : '+50'}</Text></View>
          <Text style={[s.dayText, i === 0 && s.dayTextActive]}>{day}</Text>
        </View>)}</View>
      <Action label={claimed ? 'Đã nhận 50 điểm' : 'Nhận 50 điểm'} disabled={claimed} onPress={() => setClaimed(true)} />
      <Text style={s.disclaimer}>Điểm và phiếu đã lưu được hiển thị tại đây.</Text>
    </View>
    <View style={s.sectionHeading}><Text style={s.sectionTitle}>Phiếu ưu đãi</Text><Text style={s.collectionLabel}>DÀNH CHO BẠN</Text></View>
    <View style={s.vouchers}>
      {vouchers.filter(v => v.title.toLocaleLowerCase('vi').includes(query.toLocaleLowerCase('vi'))).map(v =>
        <View key={v.id} style={s.voucher}>
          <VoucherArt travel={v.id === 'trip'} />
          <View style={s.voucherCopy}><Text style={s.voucherLabel}>{v.id === 'trip' ? 'ĐI & KHÁM PHÁ' : 'HẸN MỘT CHÚT VUI'}</Text>
            <Text style={s.voucherTitle}>{v.title}</Text><Text style={s.note}>{v.description}</Text>
            <View style={s.voucherDivider} />
            <Action label={saved.includes(v.id) ? 'Đã lưu phiếu' : 'Lưu ' + v.title}
              disabled={saved.includes(v.id)} onPress={() => setSaved(items => [...items, v.id])} /></View>
        </View>)}
    </View>
    {!vouchers.some(v => v.title.toLocaleLowerCase('vi').includes(query.toLocaleLowerCase('vi'))) &&
      <View style={s.empty}><WebIcon name="search" size={32} color="#D5A6BE" /><Text style={s.note}>Không tìm thấy ưu đãi.</Text></View>}
  </View>;
}

export function CodePanel({ account, profile }: { account?: Account; profile: () => void }) {
  const [mode, setMode] = useState('Mã cá nhân');
  return <View style={s.codeBackdrop}>
    <View pointerEvents="none" style={s.codeOrbit} /><View pointerEvents="none" style={s.codeOrbitSmall} />
    <View style={s.codeHero}><Text style={s.codeEyebrow}>KẾT NỐI THEO CÁCH CỦA BẠN</Text>
      <Text style={s.codeTitle}>Mã cá nhân Ví MoMo</Text>
      <Text style={s.codeDescription}>Thông tin định danh của tài khoản Ví MoMo đang chọn.</Text></View>
    <View style={s.codeTicket}>
      <View style={s.ticketHeading}><View style={s.miniWallet}><WebIcon name="wallet" size={21} color={c.primary} /></View>
        <Text style={s.ticketBrand}>Ví MoMo</Text></View>
      <View style={s.codeMark}><DemoCode account={account?.id ?? 'A'} /></View>
      <Text style={s.codeValue}>MoMo · {account?.id ?? 'A'}</Text>
      <Text style={s.codeHint}>Mã hiển thị thông tin định danh tài khoản trong Ví MoMo.</Text>
      <View style={s.ticketTear}><View style={s.ticketNotchLeft} /><View style={s.ticketDash} /><View style={s.ticketNotchRight} /></View>
      <View style={s.accountRow}><View style={s.accountAvatar}><Text style={s.accountInitial}>{account?.name?.split(' ').slice(-1)[0][0] ?? 'M'}</Text></View>
        <View style={s.flex}><Text style={s.meta}>Tài khoản đang dùng</Text><Text style={s.accountName}>{account?.name ?? 'Tài khoản Ví MoMo'}</Text></View>
        <WebIcon name="shield" size={22} color="#24A584" /></View>
      <View style={s.codeBalance}><Text style={s.note}>Số dư ví</Text><Text style={s.accountName}>{account ? money(account.balance) : '—'}</Text></View>
      <Action label="Chọn tài khoản cho mã cá nhân" onPress={profile} />
    </View>
    <View style={s.modeRow}>{['Mã cá nhân', 'Thông tin mã'].map(item =>
      <Pressable key={item} accessibilityRole="button" accessibilityState={{ selected: mode === item }}
        onPress={() => setMode(item)} style={[s.mode, mode === item && s.modeActive]}>
        <WebIcon name={item === 'Mã cá nhân' ? 'receive' : 'help'} size={20} color={mode === item ? '#FFFFFF' : '#F5C9DF'} />
        <Text style={[s.modeText, mode === item && s.modeTextActive]}>{item}</Text></Pressable>)}</View>
    {mode === 'Thông tin mã' && <Text style={s.codeDescription}>Chọn tài khoản để cập nhật thông tin định danh hiển thị.</Text>}
  </View>;
}

export function BillPanel() {
  const [customer, setCustomer] = useState('');
  const [stage, setStage] = useState<'entry' | 'found' | 'done'>('entry');
  const [error, setError] = useState('');
  function lookup() {
    if (!/^(?:MOMO|MAM|DEMO)\d{4}$/.test(customer)) {
      setError('Nhập mã MOMO0001 để tra cứu.');
      return;
    }
    setError('');
    setStage('found');
  }
  return <View style={s.billLayout}>
    <View style={s.stack}>
      <View style={s.billBanner}>
        <View style={s.flex}><Text style={s.billEyebrow}>NHẸ TÊNH MỖI THÁNG</Text><Text style={s.billBannerTitle}>Nhớ lịch hóa đơn</Text>
          <Text style={s.billBannerCopy}>Tra cứu và xem thông tin hóa đơn</Text></View><BillArt /></View>
      <View style={s.provider}><View style={s.providerIcon}><WebIcon name="home" size={28} color="#398AC8" /></View>
        <View style={s.flex}><Text style={s.accountName}>Nhà cung cấp MoMo</Text><Text style={s.note}>Dịch vụ điện</Text></View></View>
      <View style={s.customerSection}><Text style={s.sectionTitle}>Thông tin khách hàng</Text>
        <View style={s.customerField}><Text style={s.fieldLabel}>Mã khách hàng</Text>
          <View style={s.row}><TextInput accessibilityLabel="Mã khách hàng" value={customer} placeholder="MOMO0001"
            placeholderTextColor="#B69BA8" autoCapitalize="characters" maxLength={8}
            onChangeText={value => { setCustomer(value.toUpperCase()); setStage('entry'); setError(''); }} style={s.customerInput} />
            <WebIcon name="bill" size={25} color="#B58CA0" /></View></View>
        {!!error && <Text accessibilityRole="alert" style={s.error}>{error}</Text>}
      </View>
      {stage === 'entry' ? <View style={s.guide}>
        <Text style={s.title}>Cách tra cứu</Text><Text style={s.note}>Nhập mã MOMO0001, rồi tiếp tục để xem thông tin hóa đơn.</Text>
        <View style={s.guideRow}><View style={s.paper}>
          <View style={s.paperLogo}><WebIcon name="bill" size={22} color="#A0587C" /><Text style={s.paperBrand}>MoMo</Text></View>
          <Text style={s.paperTitle}>HÓA ĐƠN ĐIỆN</Text><Text style={s.paperCaption}>An Nguyễn</Text>
          <View style={s.paperLine} /><View style={[s.paperLine, s.paperLineShort]} />
          <View style={s.sampleCode}><Text style={s.sampleLabel}>MÃ KHÁCH HÀNG</Text><Text style={s.sampleValue}>MOMO0001</Text></View>
          <View style={s.paperLine} /><View style={[s.paperLine, s.paperLineShort]} />
          <View style={s.paperDots}>{Array.from({ length: 13 }, (_, i) => <View key={i} style={s.paperDot} />)}</View>
        </View><View style={s.guideCaption}><View style={s.guideStep}><Text style={s.guideStepText}>1</Text></View>
          <Text style={s.guideCaptionTitle}>Tìm mã tại đây</Text><Text style={s.note}>Mã nằm tại vùng thông tin khách hàng.</Text></View></View>
      </View> : <View style={s.billResult}>
        <View style={[s.resultIcon, stage === 'done' && s.resultDone]}><WebIcon name={stage === 'done' ? 'shield' : 'bill'} size={30} color={stage === 'done' ? '#18826E' : c.primary} /></View>
        <Text style={s.billResultTitle}>{stage === 'done' ? 'Đã hoàn tất' : 'Hóa đơn của An Nguyễn'}</Text>
        <Text style={s.billAmount}>250.000 ₫</Text>
        <Text style={s.resultNote}>{stage === 'done' ? 'Số dư ví giữ nguyên. Không phát sinh giao dịch thanh toán.' : 'Kỳ hóa đơn tháng 12'}</Text>
      </View>}
    </View>
    <View style={s.billDock}><Action label={stage === 'entry' ? 'Tiếp tục hóa đơn' : stage === 'found' ? 'Hoàn tất hóa đơn' : 'Tra cứu hóa đơn khác'}
      disabled={!customer} onPress={stage === 'entry' ? lookup : () => setStage(stage === 'found' ? 'done' : 'entry')} />
      <Text style={s.disclaimer}>Thao tác hoàn tất không làm thay đổi số dư ví.</Text></View>
  </View>;
}

const s = StyleSheet.create({
  stack: { gap: 18 }, flex: { flex: 1, minWidth: 0 }, row: { flexDirection: 'row', alignItems: 'center', gap: 12 },
  title: { color: c.ink, fontSize: 18, fontWeight: '700', lineHeight: 26 },
  sectionTitle: { color: c.ink, fontSize: 20, fontWeight: '700', lineHeight: 28 },
  note: { color: c.muted, fontSize: 14, lineHeight: 20 }, meta: { color: c.muted, fontSize: 12, lineHeight: 18 },
  kicker: { color: '#846C4A', fontSize: 11, fontWeight: '700', letterSpacing: 1.1, lineHeight: 16 },
  large: { color: c.ink, fontSize: 32, fontWeight: '800', lineHeight: 40, letterSpacing: -0.6 },
  pill: { color: c.primary, backgroundColor: c.selected, fontSize: 11, fontWeight: '700', letterSpacing: 0.8,
    paddingHorizontal: 9, paddingVertical: 4, borderRadius: 7, overflow: 'hidden', alignSelf: 'flex-start' },
  action: { minHeight: 50, backgroundColor: c.primary, paddingHorizontal: 12, paddingVertical: 12,
    borderRadius: 14, alignItems: 'center', justifyContent: 'center' },
  actionText: { color: c.white, fontSize: 16, lineHeight: 22, fontWeight: '700', textAlign: 'center' },
  disabled: { backgroundColor: '#EEDDE6' }, pressed: { opacity: 0.8 },
  perksLayout: { gap: 16, paddingBottom: 6 },
  search: { backgroundColor: c.white, paddingLeft: 15, paddingRight: 6, borderRadius: 28, flexDirection: 'row', alignItems: 'center', gap: 9,
    borderWidth: 1, borderColor: '#F1E3EA' },
  searchInput: { minHeight: 50, paddingHorizontal: 2, fontSize: 16, color: c.ink, flex: 1, minWidth: 0 },
  points: { backgroundColor: '#FFF9EB', borderRadius: 20, borderWidth: 1, borderColor: '#F2E5C8', padding: 17, gap: 15 },
  pointsFooter: { borderTopWidth: 1, borderColor: '#EDDFC4', paddingTop: 12, flexDirection: 'row', gap: 8, justifyContent: 'space-between', flexWrap: 'wrap' },
  savedLabel: { color: c.primary, fontSize: 14, lineHeight: 20, fontWeight: '600' },
  checkIn: { backgroundColor: c.white, borderRadius: 20, padding: 16, gap: 13 },
  sectionHeading: { flexDirection: 'row', alignItems: 'center', gap: 9, justifyContent: 'space-between' },
  headingIcon: { width: 38, height: 38, borderRadius: 13, backgroundColor: '#FFF0E3', alignItems: 'center', justifyContent: 'center' },
  days: { flexDirection: 'row', gap: 5 }, day: { flex: 1, minWidth: 0, alignItems: 'center', gap: 6 },
  dayIcon: { minWidth: 0, width: '100%', backgroundColor: '#FBF4F8', borderRadius: 14, paddingVertical: 8, alignItems: 'center', gap: 3 },
  today: { backgroundColor: '#FFECC2', borderWidth: 1, borderColor: '#FFD27C' },
  dayText: { color: '#9D818F', fontSize: 12, lineHeight: 18, textAlign: 'center' },
  dayTextActive: { color: c.ink, fontWeight: '700' }, dayValue: { color: '#B899A8', fontSize: 14, lineHeight: 20, fontWeight: '600' },
  dayValueActive: { color: '#A96B16' }, disclaimer: { color: '#8F7682', fontSize: 12, lineHeight: 18, textAlign: 'center' },
  collectionLabel: { color: '#AB8B9B', fontSize: 10, lineHeight: 16, fontWeight: '700', letterSpacing: 0.8 },
  vouchers: { flexDirection: 'row', gap: 12, alignItems: 'stretch' }, voucher: { flex: 1, minWidth: 0, borderRadius: 16,
    backgroundColor: c.white, overflow: 'hidden', borderWidth: 1, borderColor: '#F2E4EB' },
  voucherCopy: { padding: 12, gap: 7 }, voucherTitle: { color: c.ink, fontSize: 16, fontWeight: '700', lineHeight: 23, minHeight: 46 },
  voucherLabel: { color: '#A98496', fontSize: 9, lineHeight: 14, letterSpacing: 0.7, fontWeight: '700' },
  voucherDivider: { height: 1, borderTopWidth: 1, borderStyle: 'dashed', borderColor: '#F1DFE8', marginVertical: 3 },
  empty: { alignItems: 'center', padding: 24, gap: 12 },
  codeBackdrop: { position: 'relative', borderRadius: 24, backgroundColor: '#CF3984', padding: 16, gap: 16, overflow: 'hidden' },
  codeOrbit: { position: 'absolute', width: 300, height: 300, borderRadius: 150, backgroundColor: '#DE5097', right: -160, top: -80 },
  codeOrbitSmall: { position: 'absolute', width: 180, height: 180, borderRadius: 90, borderWidth: 30, borderColor: '#E765A6', left: -110, bottom: 30 },
  codeHero: { gap: 7, paddingHorizontal: 4, paddingTop: 4 }, codeEyebrow: { color: '#FFC7E3', fontSize: 10, lineHeight: 16, fontWeight: '700', letterSpacing: 1.2 },
  codeTitle: { color: c.white, fontSize: 24, fontWeight: '800', lineHeight: 32, maxWidth: 245, letterSpacing: -0.4 },
  codeDescription: { color: '#FCD0E6', fontSize: 14, lineHeight: 20 },
  codeTicket: { backgroundColor: c.white, borderRadius: 20, padding: 16, gap: 12, alignItems: 'stretch' },
  ticketHeading: { flexDirection: 'row', alignItems: 'center', gap: 8 }, miniWallet: { width: 32, height: 32, borderRadius: 10, backgroundColor: c.selected, alignItems: 'center', justifyContent: 'center' },
  ticketBrand: { flex: 1, color: c.primary, fontSize: 16, lineHeight: 24, fontWeight: '700' },
  codeMark: { width: 206, height: 206, alignSelf: 'center', alignItems: 'center', justifyContent: 'center', backgroundColor: c.white, marginVertical: 0 },
  codeValue: { fontSize: 17, lineHeight: 24, color: c.primary, fontWeight: '700', letterSpacing: 1, textAlign: 'center' },
  codeHint: { color: '#987C8A', fontSize: 12, lineHeight: 18, textAlign: 'center', paddingHorizontal: 4 },
  ticketTear: { height: 16, justifyContent: 'center', marginHorizontal: -16, overflow: 'hidden' },
  ticketDash: { borderTopWidth: 1, borderStyle: 'dashed', borderColor: '#EAD0DD', marginHorizontal: 18 },
  ticketNotchLeft: { position: 'absolute', width: 20, height: 20, borderRadius: 10, backgroundColor: '#CF3984', left: -10, top: -2 },
  ticketNotchRight: { position: 'absolute', width: 20, height: 20, borderRadius: 10, backgroundColor: '#CF3984', right: -10, top: -2 },
  accountRow: { flexDirection: 'row', alignItems: 'center', gap: 10 }, accountAvatar: { width: 40, height: 40, borderRadius: 20, backgroundColor: '#FDE8F2', alignItems: 'center', justifyContent: 'center' },
  accountInitial: { fontSize: 18, lineHeight: 26, color: c.primary, fontWeight: '700' }, accountName: { color: c.ink, fontSize: 16, lineHeight: 24, fontWeight: '600' },
  codeBalance: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 6 },
  modeRow: { flexDirection: 'row', gap: 8 }, mode: { minHeight: 48, flex: 1, padding: 10, gap: 6,
    borderRadius: 12, backgroundColor: '#BC3076', flexDirection: 'row', alignItems: 'center', justifyContent: 'center' },
  modeActive: { backgroundColor: '#E05D9F' }, modeText: { color: '#F8C8E0', fontSize: 14, lineHeight: 20, fontWeight: '600' }, modeTextActive: { color: c.white },
  billLayout: { gap: 24, flexGrow: 1 }, billDock: { gap: 9, paddingTop: 6, marginTop: 'auto' },
  billBanner: { paddingHorizontal: 16, paddingVertical: 8, backgroundColor: '#DDF8ED', borderRadius: 16, flexDirection: 'row', alignItems: 'center', gap: 4, overflow: 'hidden' },
  billEyebrow: { fontSize: 9, lineHeight: 14, color: '#24957C', letterSpacing: 0.9, fontWeight: '700' },
  billBannerTitle: { color: '#1B6556', fontSize: 20, lineHeight: 28, fontWeight: '700', letterSpacing: -0.3 },
  billBannerCopy: { color: '#468675', fontSize: 12, lineHeight: 18 },
  provider: { padding: 14, backgroundColor: '#ECF3FF', borderRadius: 12, flexDirection: 'row', alignItems: 'center', gap: 11 },
  providerIcon: { backgroundColor: c.white, width: 48, height: 48, borderRadius: 12, alignItems: 'center', justifyContent: 'center' },
  providerDemo: { color: '#6487B0', fontSize: 10, lineHeight: 14, fontWeight: '700' },
  customerSection: { gap: 12 }, customerField: { backgroundColor: c.white, borderRadius: 14, borderWidth: 1, borderColor: '#E9D4DE', paddingLeft: 14, paddingRight: 13, paddingTop: 8 },
  fieldLabel: { color: '#9E8190', fontSize: 12, lineHeight: 18 },
  customerInput: { minHeight: 48, flex: 1, minWidth: 0, fontSize: 18, lineHeight: 26, fontWeight: '600', color: c.ink, paddingHorizontal: 0 },
  guide: { gap: 10, paddingTop: 0 }, guideRow: { flexDirection: 'row', gap: 18, alignItems: 'center', paddingTop: 5 },
  paper: { backgroundColor: c.white, borderWidth: 1, borderColor: '#EFE2E8', borderBottomWidth: 0, borderRadius: 6,
    paddingHorizontal: 13, paddingTop: 14, paddingBottom: 14, gap: 10, width: '57%', position: 'relative' },
  paperLogo: { flexDirection: 'row', gap: 4, alignItems: 'center' }, paperBrand: { color: '#8D667A', fontSize: 14, fontWeight: '700', letterSpacing: 2 },
  paperTitle: { color: '#7F5B6D', fontSize: 9, lineHeight: 14, fontWeight: '700', letterSpacing: 0.5 }, paperCaption: { color: '#AF98A3', fontSize: 9, lineHeight: 14 },
  paperLine: { backgroundColor: '#F1E7EC', height: 3, width: '95%', borderRadius: 2 }, paperLineShort: { width: '68%' },
  sampleCode: { backgroundColor: '#FDEBF4', borderRadius: 5, borderWidth: 1, borderColor: '#F4C4DC', padding: 7, gap: 2, marginVertical: 3 },
  sampleLabel: { fontSize: 8, color: '#B37A96', lineHeight: 12, letterSpacing: 0.4, fontWeight: '700' }, sampleValue: { color: c.primary, fontSize: 15, fontWeight: '700', lineHeight: 22 },
  paperDots: { position: 'absolute', left: 0, right: 0, bottom: -4, flexDirection: 'row', justifyContent: 'space-between' }, paperDot: { width: 7, height: 7, backgroundColor: c.page, transform: [{ rotate: '45deg' }] },
  guideCaption: { flex: 1, minWidth: 0, gap: 7 }, guideStep: { width: 27, height: 27, borderRadius: 14, backgroundColor: '#FFE4DC', alignItems: 'center', justifyContent: 'center' },
  guideStepText: { color: '#C67556', fontSize: 14, fontWeight: '700' }, guideCaptionTitle: { color: '#7D566A', fontSize: 14, lineHeight: 20, fontWeight: '600' },
  error: { color: c.danger, backgroundColor: c.dangerBg, padding: 12, borderRadius: 12, fontSize: 14, lineHeight: 20 },
  billResult: { backgroundColor: c.white, padding: 24, borderRadius: 20, alignItems: 'center', gap: 13 },
  resultIcon: { width: 60, height: 60, borderRadius: 22, backgroundColor: c.selected, alignItems: 'center', justifyContent: 'center' }, resultDone: { backgroundColor: '#E3F5EF' },
  billResultTitle: { color: c.ink, fontSize: 20, lineHeight: 28, fontWeight: '700', textAlign: 'center' },
  billAmount: { color: c.ink, fontSize: 32, lineHeight: 40, fontWeight: '800', letterSpacing: -0.7 },
  resultNote: { color: c.muted, fontSize: 14, lineHeight: 21, textAlign: 'center' },
});



