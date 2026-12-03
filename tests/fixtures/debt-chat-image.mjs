import sharp from 'sharp';

const xml = (value) => String(value).replace(/[&<>"']/g, (char) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&apos;' }[char]));

// Original synthetic chat artwork. No real conversation or third-party UI asset is used.
export async function makeDebtChat({ incomingName = 'Minh', incomingAmount = '200.000', outgoingName = 'Lan', outgoingAmount = '150.000', incomingText, outgoingText, format = 'png' } = {}) {
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="1020" height="1060" viewBox="0 0 1020 1060">
    <rect width="1020" height="1060" fill="#f0f3fa"/>
    <rect width="1020" height="170" fill="#ffffff"/>
    <text x="48" y="60" font-family="Arial, sans-serif" font-size="30" fill="#111827" font-weight="700">09:41</text>
    <circle cx="78" cy="119" r="29" fill="#dee9fb"/>
    <text x="65" y="131" font-family="Arial, sans-serif" font-size="33" fill="#395bb3">‹</text>
    <text x="132" y="121" font-family="Arial, sans-serif" font-size="35" fill="#182537" font-weight="700">Nhóm bạn</text>
    <text x="132" y="153" font-family="Arial, sans-serif" font-size="24" fill="#607084">Minh, An và Lan · Dữ liệu mẫu</text>
    <text x="375" y="224" font-family="Arial, sans-serif" font-size="25" fill="#738196">03/12/2026</text>
    <text x="51" y="287" font-family="Arial, sans-serif" font-size="25" fill="#65758b">${xml(incomingName)}</text>
    <rect x="36" y="308" width="948" height="164" rx="25" fill="#ffffff"/>
    <text x="66" y="365" font-family="Arial, sans-serif" font-size="34" fill="#182537">${xml(incomingText ?? `${incomingName} nợ An ${incomingAmount}đ, ngày 05/12/2026.`)}</text>
    <text x="66" y="421" font-family="Arial, sans-serif" font-size="31" fill="#182537">Mình chuyển lại tiền ăn tối nhé.</text>
    <text x="906" y="455" font-family="Arial, sans-serif" font-size="21" fill="#8390a0">09:36</text>
    <text x="52" y="546" font-family="Arial, sans-serif" font-size="25" fill="#65758b">An · Bạn</text>
    <rect x="36" y="568" width="948" height="164" rx="25" fill="#dceaff"/>
    <text x="66" y="625" font-family="Arial, sans-serif" font-size="34" fill="#182537">${xml(outgoingText ?? `An nợ ${outgoingName} ${outgoingAmount}đ, ngày 07/12/2026.`)}</text>
    <text x="66" y="681" font-family="Arial, sans-serif" font-size="31" fill="#182537">Phần vé xem phim hôm trước của mình.</text>
    <text x="906" y="716" font-family="Arial, sans-serif" font-size="21" fill="#738196">09:38</text>
    <rect x="36" y="805" width="948" height="102" rx="24" fill="#ffffff"/>
    <text x="66" y="851" font-family="Arial, sans-serif" font-size="29" fill="#52647c">Chỉ thêm vào lịch sau khi kiểm tra đúng</text>
    <text x="66" y="888" font-family="Arial, sans-serif" font-size="29" fill="#52647c">tên, số tiền, ngày hẹn và chiều dòng tiền.</text>
    <rect x="36" y="966" width="948" height="66" rx="33" fill="#ffffff"/>
    <text x="69" y="1009" font-family="Arial, sans-serif" font-size="28" fill="#8b98a9">Nhắn tin...</text>
  </svg>`;
  const rendered = sharp(Buffer.from(svg));
  return format === 'jpeg' ? rendered.jpeg({ quality: 94 }).toBuffer() : rendered.png().toBuffer();
}
