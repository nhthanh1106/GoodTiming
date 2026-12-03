import { createHash } from 'node:crypto';
import { readFileSync, writeFileSync } from 'node:fs';

const screens = [
  ['00-home-entry', 'Điểm vào từ Trang chủ'], ['01-cashflow-calendar', 'Ngân sách và lịch dòng tiền'],
  ['02-plan-settings', 'Kỳ lương và dự phòng'], ['03-event-details', 'Sửa khoản thu chi'],
  ['04-chat-proposals', 'Nhận diện khoản nợ'], ['05-proposal-review', 'Duyệt và sửa đề xuất'],
  ['06-purchase-checkout', 'Khoản mua và ngữ cảnh'], ['07-handbrake-warning', 'Hậu quả và ba lựa chọn'],
  ['08-held-purchase', 'Để dành 48 giờ'], ['09-reminder-permission', 'Quyền nhắc nợ local'],
  ['10-purchase-feedback', 'Khoản đã mua và phản hồi'],
];
const manifest = [];
for (const width of [360, 390, 412]) for (const [slug, title] of screens) {
  const path = `screenshots/cashflow/${width}/${slug}.png`;
  const bytes = readFileSync(path);
  manifest.push({ width, slug, title, path, sha256: createHash('sha256').update(bytes).digest('hex') });
}
writeFileSync('reports/cashflow/screenshots.json', JSON.stringify(manifest, null, 2) + '\n');
const cards = screens.map(([slug, title], index) => `<article><header><span>${String(index + 1).padStart(2, '0')}</span><h2>${title}</h2></header><a data-link href="390/${slug}.png"><img loading="lazy" width="390" data-slug="${slug}" src="390/${slug}.png" alt="${title} — ảnh browser ở 390 px"></a></article>`).join('\n');
writeFileSync('screenshots/cashflow/index.html', `<!doctype html><html lang="vi"><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>Ví MoMo · Trợ lý dòng tiền</title><style>
*{box-sizing:border-box}body{margin:0;background:#f3f1f8;color:#282337;font:15px/1.6 system-ui,sans-serif}main{max-width:1300px;margin:auto;padding:24px}h1{font-size:clamp(24px,4vw,36px);line-height:1.2;margin:8px 0}p{max-width:850px;color:#716b7e}nav{display:flex;flex-wrap:wrap;gap:8px;align-items:center;margin:20px 0}button,.app{font:inherit;min-height:48px;padding:10px 18px;border:1px solid #dcd3ec;border-radius:14px;color:#a50064;background:#fff;cursor:pointer;text-decoration:none}button[aria-pressed=true],.app{background:#a50064;color:#fff}a:focus-visible,button:focus-visible{outline:3px solid #a08bdc;outline-offset:3px}.grid{display:grid;grid-template-columns:repeat(auto-fit,minmax(280px,1fr));gap:22px}article{min-width:0;border:1px solid #e4deee;border-radius:20px;overflow:hidden;background:#fff;align-self:start}article header{padding:16px;display:flex;align-items:center;gap:12px}article span{font-size:12px;color:#a50064;background:#fce7f3;padding:3px 8px;border-radius:9px}h2{font-size:15px;line-height:1.4;margin:0}img{display:block;width:100%;height:auto;border-top:1px solid #eee}small{color:#716b7e}@media(max-width:500px){main{padding:16px}.grid{grid-template-columns:1fr}}
</style><main><small>VÍ MOMO · BẢN DỮ LIỆU MẪU</small><h1>Lịch dòng tiền &amp; Phanh Tay</h1><p>33 ảnh chụp browser thật: 11 trạng thái ở ba chiều rộng. Đây là bằng chứng giao diện và luồng local; nhận diện và chấm điểm dùng quy tắc, chưa kết nối model AI hoặc hệ thống MoMo. Bấm ảnh để xem bản gốc.</p><nav><a class="app" href="/#cashflow">Mở ứng dụng ↗</a><button data-width="360" aria-pressed="false">360 px</button><button data-width="390" aria-pressed="true">390 px</button><button data-width="412" aria-pressed="false">412 px</button></nav><div class="grid">${cards}</div></main><script>document.querySelectorAll('[data-width]').forEach(button=>button.addEventListener('click',()=>{const width=button.dataset.width;document.querySelectorAll('[data-width]').forEach(b=>b.setAttribute('aria-pressed',String(b===button)));document.querySelectorAll('[data-slug]').forEach(img=>{img.src=width+'/'+img.dataset.slug+'.png';img.alt=img.alt.replace(/\\d+ px/,width+' px');img.closest('a').href=img.src;});}));</script></html>`);
console.log('Created gallery: 33 screenshots / 11 states / 3 widths.');
