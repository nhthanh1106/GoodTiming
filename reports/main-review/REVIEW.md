# Rà soát hai feature trước khi đưa lên main — 03/12/2026

Phạm vi: Lịch dòng tiền và Phanh Tay trên Ví Mầm web, backend loopback và dữ liệu mẫu. Đối chiếu `specs/cashflow-assistant/UPGRADE_BRIEF.md`, mã nguồn và kiểm thử hiện có. Người dùng yêu cầu kiểm tra, sửa lỗi và push main nếu các kiểm tra đạt; không suy ra nghiệm thu thị giác hoặc quyền triển khai tài chính thực tế.

## Lịch dòng tiền

Rà soát dự báo theo ngày, khoản định kỳ, lịch đầu kỳ, CRUD, duyệt nợ từ OCR/chat, nhận lương, giữ riêng tiền và ghi nhận thanh toán. Các thao tác số dư dùng SQLite transaction; giữ riêng tiền không trừ lần hai trong dự báo. OCR tạo đề xuất cần duyệt, không tự chuyển tiền.

## Phanh Tay

Rà soát ma trận 9 ô, dữ liệu ngữ cảnh chưa biết, preview hết hiệu lực, thanh toán lặp, giữ 600 giây, hỏi lại khi đến hạn, hủy đơn, phản hồi theo tài khoản và hoàn tiền một lần. Có kiểm thử restart/migration và đồng hồ kiểm thử cô lập; không khẳng định đã quan sát liên tục 10 phút thực.

## Lỗi đã sửa

- MAIN-001 — mã yêu cầu mở khóa chứa timestamp ISO có dấu `:` và `.`, bị `rememberKey` từ chối. Dùng epoch milliseconds để giữ mã ổn định cho retry và hợp lệ với backend. Kiểm thử browser bấm nút thật, kiểm tra khoản giữ riêng về 0, tổng tiền không đổi và reload vẫn đúng.
- MAIN-002 — cửa hàng mẫu gọi cố định API cổng 43933, khác cấu hình mặc định 3781. Server web cung cấp `/wallet-config.json` theo cổng API đang chạy; cửa hàng đọc cấu hình trước khi gọi. Kiểm thử browser không dùng forwarding, xác nhận request đến API thật và trạng thái hủy trả về cửa hàng.

Finding có nhãn, vị trí và SHA-256 nguồn trong `verification.json`. Hai ca hồi quy nằm tại `tests/cashflow-release.spec.ts`.

## Kiểm chứng

Kết quả cuối nằm trong `verification.json`, `node.log`, `browser.log`, `build.log`, `typecheck.log`, `spec.log` và `probes.json`. Bộ 13 Node/18 browser nền không sửa. Chạy build hoàn tất trước khi chạy browser; không thay thư mục dist khi browser đang sử dụng.

Lượt browser đầu được giữ trong `browser-initial.log`: 31 đạt, 2 lỗi trong khoảng build đang được cập nhật. Không dùng lượt đó làm bằng chứng đạt; lượt cuối chạy trên build cố định và gồm hai ca hồi quy mới.

## Giới hạn

Đây là bản local với dữ liệu mẫu. Chưa tích hợp MoMo, TikTok, ngân hàng hoặc chat thật; nhắc nợ và cuộc gọi chỉ trong ứng dụng. OCR cần người dùng xác nhận; độ chính xác mô hình cá nhân chưa được đánh giá trên người dùng thật. Backend chưa có xác thực cho triển khai công khai. Không kết luận không còn lỗi ở mọi tình huống, không kiểm chứng Android trong lượt này.
