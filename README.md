# GoodTiming - Ví MoMo

## Claude và học cá nhân 9 tín hiệu

Đã có luồng **Claude hiểu tiếng Việt** cho câu tự nhiên/ảnh, lời gọi/lời Phanh Tay bằng Claude và hiển thị điểm học trước/sau theo thang 0–100. Cần cấu hình `ANTHROPIC_API_KEY` và `ANTHROPIC_MODEL` trong `.env` backend, rồi khởi động lại preview. Xem [cách cấu hình và kiểm tra API thật](reports/claude-upgrade/SETUP.md) và [đối chiếu bốn mục](reports/claude-upgrade/REVIEW.md). Khi chưa cấu hình, app báo rõ; OCR/quy tắc local vẫn là một lựa chọn riêng. Các kiểm thử Claude tự động dùng API giả lập, không thay cho kiểm chứng model thật.

Mô hình có 5 tín hiệu ngữ cảnh/tự khai và 4 tín hiệu tính từ sổ ví local. Điểm thay đổi thực theo trọng số; không gán sẵn số trên slide và chưa có đánh giá độ chính xác dự đoán.

Ứng dụng ví web với 15 màn hình, giao diện Ví MoMo và backend local. Bản này đã dọn nhãn thử nghiệm trên giao diện. Tài khoản, số dư và giao dịch sử dụng dữ liệu giả trong SQLite local.

## Trợ lý dòng tiền và Phanh Tay

Hai feature dùng chung số dư của ví, lưu lịch/đơn/phản hồi trong SQLite. Bản nâng cấp có OCR ảnh chat bằng Tesseract local, parser khoản nợ cần duyệt và model logistic thực sự cập nhật trọng số theo tài khoản. Có cuộc gọi ngày lương trong app, giữ riêng tiền cố định và cửa hàng mẫu chuyển hướng thanh toán về ví. Chỉ dùng dữ liệu mẫu; chưa kết nối MoMo, TikTok Shop, ngân hàng hoặc tài khoản chat bên ngoài. Model chưa được kiểm định độ chính xác; nhắc nợ chỉ chạy local.

Chạy bản mới trong PowerShell:

```powershell
cd C:\Users\ADMIN\Documents\PRJ\Momo\output\releases\GoodTiming-main
pwsh -NoProfile -File scripts/run-cashflow.ps1
```

Web: http://127.0.0.1:48338/#cashflow. Từ Trang chủ cũng có nút **Trợ lý dòng tiền**. Dữ liệu bản này được lưu ở `.data/cashflow.sqlite` và giữ qua restart server. **Đặt lại dữ liệu** xóa cả dữ liệu ví và hai feature mới.

Luồng tự kiểm tra:

1. **Lịch dòng tiền**: xem mức chi mỗi ngày, biểu đồ và các khoản đến hạn. Thêm, sửa, xóa hoặc xác nhận đã thu/đã trả để cập nhật số dư và dự báo.
2. **Ảnh nợ & chat**: tải PNG/JPEG, nhập tên của bạn hoặc dùng ảnh mẫu, trích xuất rồi kiểm tra ai nợ ai, số tiền, chiều tiền và ngày trước khi lưu. **Tìm khoản định kỳ** rà lịch sử mẫu một đến hai tháng.
3. **Ngày lương về**: nhận lương mẫu, nghe cuộc gọi trong app, chọn các khoản cố định và xác nhận giữ riêng. Tổng số dư bằng tiền khả dụng cộng tiền được giữ riêng; không trừ hai lần trong dự báo.
4. **Phanh Tay**: ma trận 9 ô, chỉ phanh đỏ khi bốc đồng từ 70 và tài chính Mỏng/Vỡ lịch. Mua có kế hoạch nhưng thiếu tiền nhận nhắc tài chính. Thử cửa hàng local tại http://127.0.0.1:48338/merchant-demo/.
5. **Khoản đã lưu**: hẹn 10 phút rồi tự hỏi lại, không tự mua hoặc giữ giá. Lựa chọn và phản hồi cập nhật trọng số có nguồn; hoàn tiền mẫu được ghi nhận đúng một lần, lỗi sản phẩm không được hiểu là bốc đồng.
6. **Nhắc nợ**: cho phép nhắc từng khoản và bật quy tắc. Kênh local không gửi tin đến người thật.

Hướng dẫn ngắn: `reports/cashflow-v2/QUICKSTART.md`. Brief nâng cấp: `specs/cashflow-assistant/UPGRADE_BRIEF.md`; API và OCR có tài liệu cùng thư mục. Gallery 45 ảnh: http://127.0.0.1:48338/cashflow-v2-review/. Số tiền/ngày trong preview tùy dữ liệu đã lưu; video dùng database riêng.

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
- Gallery MoMo hiện tại tại http://127.0.0.1:48338/visual-review/
- API local tại http://127.0.0.1:43933/health

Giữ tiến trình PowerShell khi dùng. Preview tạo SQLite tạm cho mỗi phiên server.

## Phạm vi hiện tại

Trang chủ, khám phá dịch vụ, tìm tính năng, chọn người nhận, nhập tiền, xác nhận, kết quả, lịch sử, chi tiết, hồ sơ, thông báo, đặt lại dữ liệu, ưu đãi, mã cá nhân và hóa đơn. Mã hóa đơn hiển thị là `MOMO0001`. Hóa đơn hoàn tất không thay đổi số dư. QR là định danh nội bộ, không có tích hợp mạng thanh toán.

## Kiểm chứng

Rà soát trước main ngày 03/12/2026: xem `reports/main-review/REVIEW.md` và kết quả máy đọc `reports/main-review/verification.json`. Đã sửa nút mở khóa tiền giữ riêng và cấu hình cổng API của cửa hàng mẫu. Khi chạy mặc định, hoàn tất `npm run build` trước `npm run test:e2e`; không build lại trong lúc browser test đang chạy. Cửa hàng mẫu đọc API từ `/wallet-config.json` của server preview.

Bản nâng cấp đã chạy 91/91 Node, 33 ca Playwright riêng biệt (full 32 + lượt cuối 15), 10/10 probes. Build/typecheck exit 0. Có 45 ảnh browser ở 360/390/412 px, kiểm tra không tràn ngang và đủ ma trận 9 ô. Log, Target vs Actual và hash nguồn: `reports/cashflow-v2/`. 13 Node và 18 Playwright nền được giữ nguyên; bằng chứng các bản trước được giữ riêng.

```powershell
npm.cmd run typecheck
npm.cmd test
npm.cmd run validate:spec
```

Để chạy UI regression, dừng preview ở các cổng trên trước. Bộ test khởi động backend với database tạm riêng và đặt lại dữ liệu giữa các ca.

```powershell
$env:WALLET_QA_API_PORT = '43933'
$env:WALLET_QA_WEB_PORT = '48338'
npx.cmd playwright install chromium
npx.cmd playwright test --config reports/cashflow-v2/playwright.config.ts
$env:WALLET_PROBE_REPORT = 'reports/cashflow-v2/probes.json'
node reports/cashflow/probes.mjs
```

## Cấu trúc

- `apps/mobile` chứa React Native / Expo web và presentation.
- `apps/backend` chứa Fastify / SQLite.
- `specs/database-schema.sql` là schema cần thiết khi backend chạy.
- `tests` chứa test nền và server preview.
- `screenshots/ui-copy-cleanup` chứa ảnh của bản hiện tại.
- `screenshots/ui-overhaul/index.html` hiển thị gallery MoMo hiện tại; ảnh trước/sau cũ đã gỡ khỏi phiên bản hiện tại.

Các font Display được giữ nguyên kèm SIL OFL tại `apps/mobile/public/fonts/OFL_LICENSE.txt`. Minh họa và icon trong app được dựng bằng SVG. APK, decompiled source, UI Kit đầu vào, ảnh tham chiếu tài khoản và PDF nghiên cứu thuộc kho nghiên cứu local, không nằm trong bản phát hành này.
