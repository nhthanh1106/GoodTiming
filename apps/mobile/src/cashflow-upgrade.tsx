import { useEffect, useRef, useState } from 'react';
import { ClaudeNarration } from './claude-assistant';
import { Pressable, StyleSheet, Text, TextInput, View } from 'react-native';
import { randomUUID } from 'expo-crypto';
import type { AssistantState, Assessment, Purchase, SalaryCall } from './cashflow-api';
import { WebIcon, ServiceIcon } from './web-icon';
import { web as c } from './theme/web';
import { money } from './ui';

function Button({ label, onPress, secondary, disabled, testID }: { label: string; onPress: () => void; secondary?: boolean; disabled?: boolean; testID?: string }) {
  return <Pressable testID={testID} accessibilityRole="button" accessibilityLabel={label} accessibilityState={{ disabled }} disabled={disabled}
    onPress={onPress} style={({ pressed }) => [u.button, secondary && u.secondary, (pressed || disabled) && { opacity: .5 }]}>
    <Text style={[u.buttonLabel, secondary && { color: c.primary }]}>{label}</Text>
  </Pressable>;
}
const dateLabel = (value: string) => new Intl.DateTimeFormat('vi-VN', { dateStyle: 'short', timeStyle: 'short', timeZone: 'Asia/Ho_Chi_Minh' }).format(new Date(value));

export function DebtScreenshotInput({ busy, extract }: { busy: boolean; extract: (input: { dataUrl: string; filename: string; selfName?: string }) => void }) {
  const [image, setImage] = useState(''), [filename, setFilename] = useState('');
  const [selfName, setSelfName] = useState(''), [error, setError] = useState(''), [reading, setReading] = useState(false);
  const fileInput = useRef<HTMLInputElement>(null);
  async function readFile(file: File | Blob, name: string) {
    setError('');
    if (!['image/png', 'image/jpeg'].includes(file.type)) return setError('Chọn ảnh PNG hoặc JPEG.');
    if (file.size > 8 * 1024 * 1024) return setError('Ảnh tối đa 8 MB. Hãy thu nhỏ ảnh rồi tải lại.');
    setReading(true);
    try {
      const dataUrl = await new Promise<string>((resolve, reject) => { const reader = new FileReader(); reader.onload = () => resolve(String(reader.result)); reader.onerror = reject; reader.readAsDataURL(file); });
      setImage(dataUrl); setFilename(name);
    } catch { setError('Chưa đọc được tệp ảnh. Hãy chọn lại ảnh.'); }
    finally { setReading(false); }
  }
  async function sample() {
    setReading(true); setError('');
    try { const response = await fetch('/samples/debt-chat.png'); if (!response.ok) throw new Error(); await readFile(await response.blob(), 'debt-chat.png'); setSelfName('An'); }
    catch { setError('Chưa tải được ảnh mẫu. Bạn có thể chọn ảnh PNG hoặc JPEG trên máy.'); }
    finally { setReading(false); }
  }
  return <View style={u.upload}>
    <View style={u.row}><ServiceIcon name="bill" size={55} /><View style={u.flex}><Text style={u.title}>Từ ảnh chat, thành lời hẹn rõ ràng</Text><Text style={u.body}>Tải ảnh → đọc chữ → bạn kiểm tra → thêm vào lịch.</Text></View></View>
    <input ref={fileInput} data-testid="screenshot-input" aria-label="Tải ảnh đoạn chat" aria-hidden="true" tabIndex={-1} type="file" accept="image/png,image/jpeg" disabled={busy || reading}
      onChange={event => { const file = event.currentTarget.files?.[0]; if (file) { setSelfName(''); void readFile(file, file.name); } event.currentTarget.value = ''; }}
      style={{ display: 'none' }} />
    <Button label={image ? 'Chọn ảnh khác' : 'Tải ảnh đoạn chat'} onPress={() => fileInput.current?.click()} disabled={busy || reading} />
    <Button label="Dùng ảnh chat mẫu" secondary onPress={() => void sample()} disabled={busy || reading} />
    {image && <View style={u.imageFrame}><img data-testid="debt-image-preview" src={image} alt={'Ảnh đoạn chat đã chọn: ' + filename} style={{ display: 'block', width: '100%', maxHeight: 340, objectFit: 'contain', borderRadius: 12 }} />
      <Text style={u.fine}>{filename} · chỉ dùng để trích xuất khoản nợ</Text></View>}
    <View style={u.field}><Text style={u.label}>Tên của bạn trong đoạn chat</Text><TextInput accessibilityLabel="Tên của bạn trong đoạn chat" value={selfName} onChangeText={setSelfName} maxLength={80} style={u.input} placeholder="Ví dụ: An" placeholderTextColor={c.muted} /></View>
    <Text style={u.fine}>Tên này giúp xác định ai nợ ai và chiều tiền. Bỏ trống nếu ảnh dùng “tôi / bạn”; chiều không rõ sẽ cần bạn xác nhận.</Text>
    {!!error && <Text accessibilityRole="alert" style={u.error}>{error}</Text>}
    <Button label={reading ? 'Đang đọc tệp ảnh…' : busy ? 'Đang nhận diện…' : 'Trích xuất nợ từ ảnh'} onPress={() => extract({ dataUrl: image, filename, ...(selfName.trim() ? { selfName: selfName.trim() } : {}) })} disabled={busy || reading || !image} />
    <Text style={u.fine}>OCR Tesseract chạy trên máy này, sau đó phân tích quy tắc. Có thể đọc sai chữ, tiền hoặc ngày; ảnh không tự tạo giao dịch và không gửi tin nhắc ra ngoài.</Text>
  </View>;
}

export function SalaryCallPanel({ account, call, busy, action }: { account: string; call?: SalaryCall; busy: boolean; action: (id: string, action: 'answer' | 'dismiss' | 'done') => void }) {
  const [speaking, setSpeaking] = useState(false);
  useEffect(() => () => { if (typeof speechSynthesis !== 'undefined') speechSynthesis.cancel(); }, []);
  function speak() {
    if (!call || typeof speechSynthesis === 'undefined') return;
    speechSynthesis.cancel(); const text = new SpeechSynthesisUtterance(call.message); text.lang = 'vi-VN';
    text.onend = text.onerror = () => setSpeaking(false); speechSynthesis.speak(text); setSpeaking(true);
  }
  if (!call || !['ringing', 'answered'].includes(call.status)) return null;
  return <View testID="salary-call" accessibilityRole="alert" style={u.call}>
    <View style={u.callTop}><View style={u.phoneHalo}><WebIcon name="phone" size={31} color={c.lime} /></View><View style={u.flex}>
      <Text style={u.callEyebrow}>{call.status === 'ringing' ? 'CUỘC GỌI TRONG ỨNG DỤNG' : 'ĐANG TRÒ CHUYỆN'}</Text><Text style={u.callTitle}>Trợ lý Ví MoMo</Text><Text style={u.callMeta}>Đã nhận lương {money(call.salaryAmount)}</Text></View></View>
    {call.status === 'ringing' ? <><Text style={u.callBody}>Lương vừa về. Cùng giữ riêng các khoản cố định trước khi bắt đầu chi tiêu nhé?</Text><View style={u.row}>
      <View style={u.flex}><Button label="Để lúc khác" secondary disabled={busy} onPress={() => action(call.id, 'dismiss')} /></View>
      <View style={u.flex}><Button testID="salary-answer" label="Nghe cuộc gọi" disabled={busy} onPress={() => action(call.id, 'answer')} /></View>
    </View></> : <><Text style={u.callBody}>{call.message}</Text><Text style={u.callMeta}>Văn bản luôn sẵn có. Giọng đọc chỉ bật khi bạn chọn.</Text>
      <Button label={speaking ? 'Dừng giọng đọc' : 'Nghe lời nhắc bằng giọng nói'} secondary onPress={() => { if (speaking) { speechSynthesis.cancel(); setSpeaking(false); } else speak(); }} />
      <Text style={u.callBody}>Mở “Nguồn tiền được giữ riêng” bên dưới để chọn và giữ các khoản. Tiền vẫn thuộc tổng số dư, nhưng không dùng cho thanh toán tùy ý.</Text>
      <Button label="Kết thúc cuộc gọi" disabled={busy} onPress={() => { if (typeof speechSynthesis !== 'undefined') speechSynthesis.cancel(); setSpeaking(false); action(call.id, 'done'); }} />
      <ClaudeNarration account={account} kind="salary" id={call.id} />
    </>}
    <Text style={u.callMeta}>Chỉ hoạt động trong ứng dụng · không gọi tới số điện thoại.</Text>
  </View>;
}

export function ProtectedPockets({ data, busy, receive, lock, release }: { data: AssistantState; busy: boolean;
  receive: (amount: number, key: string) => void; lock: (eventIds: string[], key: string) => void; release: (eventId: string, key: string) => void }) {
  const [open, setOpen] = useState(false), [salaryOpen, setSalaryOpen] = useState(false), [salary, setSalary] = useState('10000000');
  const [selected, setSelected] = useState<string[]>([]), [error, setError] = useState('');
  const salaryKey = useRef(randomUUID());
  const allocated = new Set(data.pocketAllocations.map(item => item.eventId));
  const call = data.salaryCalls.find(item => ['ringing', 'answered'].includes(item.status));
  const fixed = data.events.filter(item => item.status === 'pending' && item.direction === 'out' && item.confirmed && item.date < data.plan.payday && !allocated.has(item.id)
    && (['bill', 'installment', 'recurring'].includes(item.source) || item.recurrence === 'monthly' || call?.eventIds.includes(item.id)));
  const total = fixed.filter(item => selected.includes(item.id)).reduce((sum, item) => sum + item.amount, 0);
  useEffect(() => { if (call?.status === 'answered') { setOpen(true); setSelected(call.eventIds.filter(id => !allocated.has(id))); } }, [call?.id, call?.status]);
  return <View testID="protected-pocket" style={u.pocket}>
    <View style={u.row}><View style={u.pocketIcon}><WebIcon name="shield" color={c.primary} size={25} /></View><View style={u.flex}><Text style={u.title}>Nguồn tiền được giữ riêng</Text><Text style={u.body}>Khóa khoản cố định, tránh tiêu nhầm.</Text></View></View>
    <View style={u.balances}><View style={u.flex}><Text style={u.fine}>CÓ THỂ THANH TOÁN</Text><Text style={u.available}>{money(data.availableBalance)}</Text></View><View style={u.balanceDivider} /><View style={u.flex}><Text style={u.fine}>ĐÃ GIỮ RIÊNG</Text><Text style={u.protected}>{money(data.protectedAmount)}</Text></View></View>
    <Text style={u.fine}>Tổng ví {money(data.balance)} = có thể thanh toán + đã giữ riêng. Các khoản giữ riêng vẫn nằm trong tổng tài sản; dự báo không trừ hai lần.</Text>
    <Button label={open ? 'Thu gọn nguồn tiền' : 'Quản lý nguồn tiền giữ riêng'} secondary onPress={() => setOpen(!open)} />
    {open && <View style={u.stack}>
      {data.pocketAllocations.map(item => <View key={item.eventId} style={u.allocation}><View style={u.flex}><Text style={u.label}>{item.title}</Text><Text style={u.body}>{money(item.amount)} · đến hạn {item.date}</Text></View><Button label={'Mở khóa ' + item.title} secondary disabled={busy} onPress={() => release(item.eventId, 'release-' + item.eventId + '-' + Date.parse(item.lockedAt))} /></View>)}
      {!!fixed.length && <><Text style={u.label}>Chọn các khoản cố định</Text>{fixed.map(item => <Pressable key={item.id} accessibilityRole="checkbox" accessibilityLabel={'Giữ riêng ' + item.title} accessibilityState={{ checked: selected.includes(item.id), disabled: busy }} aria-checked={selected.includes(item.id)} disabled={busy}
        onPress={() => setSelected(selected.includes(item.id) ? selected.filter(id => id !== item.id) : [...selected, item.id])} style={u.selectRow}>
        <View style={[u.check, selected.includes(item.id) && u.checkOn]}><Text style={u.checkText}>{selected.includes(item.id) ? '✓' : ''}</Text></View><View style={u.flex}><Text style={u.label}>{item.title}</Text><Text style={u.fine}>{item.date}</Text></View><Text style={u.label}>{money(item.amount)}</Text>
      </Pressable>)}<Text style={u.body}>Sẽ giữ riêng: {money(total)}</Text><Button label="Giữ riêng khoản đã chọn" disabled={busy || !total || total > data.availableBalance} onPress={() => lock(selected.filter(id => fixed.some(item => item.id === id)), 'lock-' + randomUUID())} />
        {total > data.availableBalance && <Text style={u.error}>Chưa đủ tiền có thể thanh toán để giữ riêng toàn bộ khoản đã chọn.</Text>}</>}
      {!fixed.length && !data.pocketAllocations.length && <Text style={u.body}>Chưa có khoản cố định đã xác nhận. Thêm hóa đơn, trả góp hoặc khoản lặp hàng tháng để giữ riêng.</Text>}
    </View>}
    <View style={u.salaryEntry}><Text style={u.label}>Ngày lương về</Text><Text style={u.fine}>Bản dùng thử nhận sự kiện lương bằng dữ liệu mẫu, chưa kết nối ngân hàng.</Text>
      <Button label={salaryOpen ? 'Đóng nhận lương mẫu' : 'Nhận lương mẫu'} secondary onPress={() => setSalaryOpen(!salaryOpen)} disabled={busy} />
      {salaryOpen && <><TextInput accessibilityLabel="Lương mẫu (VND)" value={salary} onChangeText={value => { setSalary(value); salaryKey.current = randomUUID(); }} inputMode="numeric" style={u.input} />
        {!!error && <Text accessibilityRole="alert" style={u.error}>{error}</Text>}<Button label="Xác nhận đã nhận lương mẫu" disabled={busy} onPress={() => { if (!/^\d+$/.test(salary) || !Number.isSafeInteger(Number(salary)) || Number(salary) <= 0) return setError('Nhập số tiền lương nguyên VND lớn hơn 0.'); setError(''); receive(Number(salary), salaryKey.current); }} /></>}
    </View>
  </View>;
}

export function DecisionMatrix({ assessment }: { assessment?: Assessment }) {
  const [open, setOpen] = useState(false);
  const rows = [{ id: 'low', label: 'Thấp', range: 'I < 40' }, { id: 'medium', label: 'Vừa', range: '40–69' }, { id: 'high', label: 'Cao', range: 'I ≥ 70' }];
  const columns = [{ id: 'safe', label: 'An toàn' }, { id: 'thin', label: 'Mỏng' }, { id: 'broken', label: 'Vỡ lịch' }];
  return <View style={u.matrix}>
    <Button label={open ? 'Thu gọn ma trận Phanh Tay' : 'Xem ma trận Phanh Tay'} secondary onPress={() => setOpen(!open)} />
    {open && <><Text style={u.title}>Bốc đồng × Tài chính</Text><Text style={u.body}>Chỉ phanh đỏ khi bốc đồng cao và tài chính mỏng hoặc vỡ lịch. Mua đã lên kế hoạch vẫn được báo rủi ro tài chính.</Text>
      <View style={u.matrixRow}><View style={u.matrixRowLabel} />{columns.map(column => <View key={column.id} style={u.matrixCell}><Text style={u.matrixHead}>{column.label}</Text></View>)}</View>
      {rows.map(row => <View key={row.id} style={u.matrixRow}><View style={u.matrixRowLabel}><Text style={u.matrixHead}>{row.label}</Text><Text style={u.matrixSmall}>{row.range}</Text></View>{columns.map(column => {
        const response = row.id === 'low' && column.id === 'safe' ? 'pass' : row.id === 'high' && column.id !== 'safe' ? 'red' : 'gentle';
        const selected = assessment?.impulseBand === row.id && assessment.financialBand === column.id;
        return <View key={column.id} style={[u.matrixCell, { backgroundColor: response === 'red' ? '#FCE6E7' : response === 'pass' ? '#E5F6EC' : '#FFF2D8' }, selected && u.selectedCell]}>
          <Text style={[u.matrixText, { color: response === 'red' ? c.danger : response === 'pass' ? '#14734A' : '#8C5C0A' }]}>{response === 'pass' ? 'Cho qua' : response === 'red' ? 'Phanh đỏ' : 'Nhắc nhẹ'}</Text>{selected && <Text style={u.matrixSmall}>Khoản này</Text>}
        </View>;
      })}</View>)}
      <Text style={u.fine}>I là chỉ số bốc đồng 0–100, không phải xác suất hối hận. “Mỏng” là chưa âm tiền nhưng đã chạm mức đệm; “Vỡ lịch” là có ngày không đủ chi bắt buộc.</Text>
    </>}
  </View>;
}

export function LearningProfile({ data, busy, reset }: { data: AssistantState; busy: boolean; reset: () => void }) {
  const [open, setOpen] = useState(false), [confirm, setConfirm] = useState(false);
  const model = data.learningModel;
  const labels: Record<string, string> = { lateNight: 'Giờ mua muộn (ngữ cảnh)', urgency: 'Livestream / Flash sale (ngữ cảnh)', fastDecision: 'Chốt đơn nhanh (ngữ cảnh)', recentOrders: 'Số đơn gần đây (tự khai)', planned: 'Đã cân nhắc (tự khai)', salaryRecency:'Vừa nhận lương (sổ ví)', amountBalanceRatio:'Giá đơn / số dư (sổ ví)', recentSpendRatio:'Chi 7 ngày / số dư (sổ ví)', installmentPressure:'Trả góp trong kỳ / số dư (lịch ví)' };
  return <View style={u.learning} testID="learning-profile"><View style={u.row}><ServiceIcon name="user" size={40} /><View style={u.flex}><Text style={u.title}>Phanh Tay đang học từ bạn</Text><Text style={u.body}>Mô hình v{model.version} · {model.updates} lần cập nhật trọng số</Text></View></View>
    {model.lastUpdate && <View style={u.learningNote}><Text style={u.label}>Đã cập nhật trọng số</Text><Text style={u.body}>{model.lastUpdate.reason}</Text><Text style={u.fine}>{dateLabel(model.lastUpdate.at)} · thay đổi {model.lastUpdate.weightDelta.toFixed(4)}</Text></View>}
    {model.lastUpdate?.scoreBefore !== undefined && model.lastUpdate.scoreAfter !== undefined && <Text testID="learning-score-change" style={u.title}>Điểm bốc đồng: {model.lastUpdate.scoreBefore}/100 → {model.lastUpdate.scoreAfter}/100</Text>}
    <Text style={u.fine}>9 tín hiệu: 5 ngữ cảnh/tự khai, 4 tính từ sổ ví. “Vẫn mua”, “Bỏ đơn” là tín hiệu yếu; phản hồi hữu ích/hối hận mạnh hơn. Trả vì sản phẩm lỗi không bị hiểu thành bốc đồng. Điểm không phải xác suất; thay đổi trước/sau dùng cùng ngữ cảnh đã lưu.</Text>
    <Button label={open ? 'Ẩn cách cá nhân hóa' : 'Xem cách cá nhân hóa'} secondary onPress={() => setOpen(!open)} />
    {open && <><Text style={u.body}>{model.limitation}</Text>{Object.entries(model.weights).map(([key, value]) => <View key={key} style={u.weightRow}><Text style={[u.body, u.flex]}>{labels[key] ?? key}</Text><Text style={u.label}>{value.toFixed(3)}</Text></View>)}
      <Text style={u.fine}>Mô hình logistic học trực tuyến với phản hồi cục bộ; chưa phải mô hình được huấn luyện và đánh giá trên người dùng thật.</Text>
      <Button label={confirm ? 'Xác nhận đặt lại mô hình cá nhân' : 'Đặt lại cách cá nhân hóa'} secondary disabled={busy} onPress={() => { if (confirm) { reset(); setConfirm(false); } else setConfirm(true); }} />{confirm && <Button label="Giữ mô hình hiện tại" secondary onPress={() => setConfirm(false)} />}
    </>}
  </View>;
}

export function HoldFollowup({ purchase, serverNow, revisit, refresh, busy }: { purchase: Purchase; serverNow: string; revisit: () => void; refresh: () => void; busy: boolean }) {
  const [elapsed, setElapsed] = useState(0);
  useEffect(() => { setElapsed(0); const started = Date.now(); const interval = window.setInterval(() => setElapsed(Date.now() - started), 1000); return () => window.clearInterval(interval); }, [serverNow]);
  const remaining = Math.max(0, Math.ceil((Date.parse(purchase.holdUntil ?? '') - Date.parse(serverNow) - elapsed) / 1000));
  const due = purchase.reviewDue === true;
  const lastRequested = useRef('');
  useEffect(() => { if (!remaining && !due && lastRequested.current !== serverNow) { lastRequested.current = serverNow; refresh(); } }, [remaining, due, serverNow]);
  return <View testID="hold-followup" style={[u.followup, due && u.followupDue]}><View style={u.row}><WebIcon name="history" color={c.primary} size={22} /><Text style={[u.label, u.flex]}>{due ? 'Đã đủ 10 phút. Bạn còn muốn mua không?' : remaining ? `Hỏi lại sau ${Math.floor(remaining / 60).toString().padStart(2, '0')}:${(remaining % 60).toString().padStart(2, '0')}` : 'Đang kiểm tra thời điểm hỏi lại…'}</Text></View>
    <Text style={u.fine}>Hẹn lại {purchase.holdUntil ? dateLabel(purchase.holdUntil) : ''}. Không tự thanh toán, không giữ giá hoặc tồn kho.</Text>
    {due && <Button label={'Hỏi lại ' + purchase.title} onPress={revisit} disabled={busy} />}
  </View>;
}

const u = StyleSheet.create({
  flex: { flex: 1, minWidth: 0 }, row: { flexDirection: 'row', alignItems: 'center', gap: 10 }, stack: { gap: 10 },
  title: { color: c.ink, fontSize: 17, fontWeight: '700', lineHeight: 24 }, body: { color: c.muted, fontSize: 13, lineHeight: 21 }, fine: { color: c.muted, fontSize: 11, lineHeight: 17 }, label: { color: c.ink, fontSize: 13, lineHeight: 20, fontWeight: '600' },
  button: { minHeight: 48, borderRadius: 13, backgroundColor: c.primary, paddingVertical: 13, paddingHorizontal: 13, justifyContent: 'center', alignItems: 'center' }, secondary: { backgroundColor: '#FCEAF3', borderWidth: 1, borderColor: '#F6D3E4' }, buttonLabel: { color: c.white, fontSize: 13, lineHeight: 20, fontWeight: '700', textAlign: 'center' },
  input: { minHeight: 49, borderWidth: 1, borderColor: '#E6D2DC', borderRadius: 12, backgroundColor: 'white', paddingHorizontal: 13, color: c.ink, fontSize: 15, outlineColor: c.primary }, field: { gap: 7 }, error: { color: c.danger, fontSize: 13, lineHeight: 20 },
  upload: { backgroundColor: '#FBEDF4', padding: 16, gap: 12, borderRadius: 20 }, imageFrame: { backgroundColor: 'white', borderRadius: 14, padding: 8, gap: 7 },
  call: { backgroundColor: '#4F2038', padding: 18, borderRadius: 24, gap: 15, borderWidth: 1, borderColor: '#8D466A' }, callTop: { flexDirection: 'row', alignItems: 'center', gap: 13 }, phoneHalo: { width: 58, height: 58, borderRadius: 29, backgroundColor: '#6C4056', justifyContent: 'center', alignItems: 'center' }, callEyebrow: { color: '#EBC1D6', fontSize: 10, lineHeight: 16, letterSpacing: 1 }, callTitle: { color: 'white', fontSize: 22, lineHeight: 31, fontWeight: '700' }, callMeta: { color: '#EBC1D6', fontSize: 11, lineHeight: 18 }, callBody: { color: '#FFF', fontSize: 15, lineHeight: 24 },
  pocket: { backgroundColor: 'white', padding: 16, borderRadius: 20, gap: 12, borderWidth: 1, borderColor: '#EFDDE6' }, pocketIcon: { width: 44, height: 44, borderRadius: 14, backgroundColor: '#FAE8F1', alignItems: 'center', justifyContent: 'center' }, balances: { flexDirection: 'row', alignItems: 'center', gap: 12, backgroundColor: '#FBF5F8', borderRadius: 14, padding: 13 }, available: { fontSize: 20, lineHeight: 28, color: c.primary, fontWeight: '700' }, protected: { fontSize: 18, lineHeight: 28, color: c.ink, fontWeight: '700' }, balanceDivider: { width: 1, height: 38, backgroundColor: '#EAD7E0' }, allocation: { borderTopWidth: 1, borderColor: c.border, paddingTop: 10, gap: 8 }, selectRow: { flexDirection: 'row', minHeight: 58, alignItems: 'center', gap: 9, paddingVertical: 8, borderBottomWidth: 1, borderColor: c.border }, check: { width: 22, height: 22, borderRadius: 6, borderWidth: 1, borderColor: '#C999B1' }, checkOn: { backgroundColor: c.primary, borderColor: c.primary }, checkText: { color: 'white', fontSize: 14, fontWeight: '700', textAlign: 'center' }, salaryEntry: { borderTopWidth: 1, borderColor: c.border, paddingTop: 12, gap: 9 },
  matrix: { gap: 10 }, matrixRow: { flexDirection: 'row', gap: 4 }, matrixRowLabel: { width: 47, justifyContent: 'center' }, matrixCell: { flex: 1, minWidth: 0, minHeight: 51, borderRadius: 8, padding: 5, justifyContent: 'center', alignItems: 'center', borderWidth: 2, borderColor: 'transparent' }, matrixHead: { fontSize: 11, lineHeight: 17, fontWeight: '700', color: c.ink, textAlign: 'center' }, matrixText: { fontSize: 11, lineHeight: 17, fontWeight: '700', textAlign: 'center' }, matrixSmall: { fontSize: 9, lineHeight: 14, color: c.muted, textAlign: 'center' }, selectedCell: { borderColor: c.primary },
  learning: { backgroundColor: '#F3F7FC', padding: 16, borderRadius: 20, gap: 11 }, learningNote: { backgroundColor: 'white', borderRadius: 12, padding: 12, gap: 4 }, weightRow: { flexDirection: 'row', gap: 10, minHeight: 30 }, followup: { backgroundColor: '#F8EAF1', borderRadius: 13, padding: 12, gap: 9 }, followupDue: { backgroundColor: '#FFE9F4', borderWidth: 1, borderColor: '#D99ABA' },
});
