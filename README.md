# GoodTiming - Ví Mầm

Ứng dụng ví web với 15 màn hình, giao diện Ví Mầm và backend local. Bản này đã dọn nhãn thử nghiệm trên giao diện. Tài khoản, số dư và giao dịch sử dụng dữ liệu giả trong SQLite local.

## Chạy ứng dụng

Yêu cầu Node.js 24 trở lên và npm. Chạy trong PowerShell.

```powershell
git clone https://github.com/nhthanh1106/GoodTiming.git
cd GoodTiming
npm.cmd ci
pwsh -NoProfile -File scripts/run-visual-overhaul.ps1
```

Nếu dùng ZIP, giải nén rồi mở PowerShell tại thư mục có `package.json`, chạy hai lệnh cuối.

- Web tại http://127.0.0.1:48338/
- Gallery trước/sau tại http://127.0.0.1:48338/visual-review/
- API local tại http://127.0.0.1:43933/health

Giữ tiến trình PowerShell khi dùng. Preview tạo SQLite tạm cho mỗi phiên server.

## Phạm vi hiện tại

Trang chủ, khám phá dịch vụ, tìm tính năng, chọn người nhận, nhập tiền, xác nhận, kết quả, lịch sử, chi tiết, hồ sơ, thông báo, đặt lại dữ liệu, ưu đãi, mã cá nhân và hóa đơn. Mã hóa đơn hiển thị là `MAM0001`. Hóa đơn hoàn tất không thay đổi số dư. QR là định danh nội bộ, không có tích hợp mạng thanh toán.

## Kiểm chứng

Bản nguồn tương ứng đã chạy 13/13 Node, 18/18 Playwright và 10/10 probe. Có 45 ảnh browser tại 360/390/412 px. Log và kết quả nằm trong `reports/ui-copy-cleanup/`. Các test chỉ cập nhật locator/copy theo nhãn mới.

```powershell
npm.cmd run typecheck
npm.cmd test
npm.cmd run validate:spec
```

Khi preview đang chạy ở các cổng trên, có thể chạy UI regression từ terminal thứ hai.

```powershell
$env:WALLET_QA_API_PORT = '43933'
$env:WALLET_QA_WEB_PORT = '48338'
npx.cmd playwright install chromium
npx.cmd playwright test --config reports/ui-overhaul/playwright-preview.config.ts
node reports/ui-copy-cleanup/probes.mjs
```

## Cấu trúc

- `apps/mobile` chứa React Native / Expo web và presentation.
- `apps/backend` chứa Fastify / SQLite.
- `specs/database-schema.sql` là schema cần thiết khi backend chạy.
- `tests` chứa test nền và server preview.
- `screenshots/ui-copy-cleanup` chứa ảnh của bản hiện tại.
- `screenshots/ui-overhaul` chứa gallery ứng dụng trước/sau, không chứa ảnh tham chiếu bên ngoài.

Các font Display được giữ nguyên kèm SIL OFL tại `apps/mobile/public/fonts/OFL_LICENSE.txt`. Minh họa và icon trong app được dựng bằng SVG. APK, decompiled source, UI Kit đầu vào, ảnh tham chiếu tài khoản và PDF nghiên cứu thuộc kho nghiên cứu local, không nằm trong bản phát hành này.
