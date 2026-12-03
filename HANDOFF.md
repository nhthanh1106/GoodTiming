# Bàn giao Claude và 9 tín hiệu — 03/12/2026

Đã thêm Claude text/vision có đồng ý gửi dữ liệu, 9 tín hiệu bốc đồng, học nhanh hơn và điểm trước/sau 0–100, lời dẫn Claude ghép với số liệu cố định từ bộ tính. 101 Node, 38 Playwright và hai lượt cuối 3 Claude UI + 3 capture đạt. Backend/web build cuối và typecheck exit 0; build dùng heap giới hạn do host thiếu RAM. Code/local tests PASSED. Claude thật BLOCKED vì chưa có ANTHROPIC_API_KEY / ANTHROPIC_MODEL; không được dùng mock làm bằng chứng hiểu ngôn ngữ thật. Xem reports/claude-upgrade/SETUP.md và verification.json.

---

# Dọn ảnh giao diện cũ — 03/12/2026

Đã gỡ 92 PNG giao diện/preview cũ khỏi snapshot Git, giữ 188 ảnh MoMo hiện tại và kiểm tra toàn bộ SHA-256 khớp manifest. Đã dựng lại 3 contact sheet từ ảnh mới và đổi gallery trước/sau thành gallery MoMo. ZIP ảnh cũ lưu ngoài repo tại output/archives/momo-old-ui-2026-12-03.zip. Đã chuẩn bị commit local; người dùng tự push bằng git push origin main. Không cần force.

---

# Bàn giao nhận diện Ví MoMo — 03/12/2026

Đổi tên hiển thị và metadata thành Ví MoMo; palette hồng, package demo riêng. Source và ảnh browser mới được đưa vào main theo yêu cầu. 91 Node, 35 Playwright và 18 ca nền sau dọn chữ cuối đều đạt; build/typecheck exit 0. Báo cáo `reports/momo-rebrand/REVIEW.md`; ảnh và hash trong `reports/momo-rebrand/verification.json`. Storage cũ giữ tương thích; dữ liệu vẫn local/mẫu. Các phần Ví Mầm dưới đây là lịch sử.

---

# Bàn giao nâng cấp hai tính năng — 03/12/2026

Source hiện tại: C:\Users\ADMIN\Documents\PRJ\Momo\output\releases\GoodTiming-main. Web http://127.0.0.1:48338/#cashflow; cửa hàng mẫu http://127.0.0.1:48338/merchant-demo/; gallery45 ảnh http://127.0.0.1:48338/cashflow-v2-review/.

Đã thêm OCR ảnh nợ cần duyệt, nhận diện định kỳ1–2 tháng, cuộc gọi ngày lương trong app, giữ riêng tiền cố định, đối chiếu lịch đầu kỳ, ma trận9 ô, hẹn10 phút tự hỏi lại, trọng số học theo tài khoản và hoàn tiền xác nhận một lần. Giữ backend/15 màn nền; không Android/REA.

Rà soát trước main phát hiện và sửa hai lỗi: mã yêu cầu mở khóa tiền sai định dạng; cửa hàng mẫu gọi cứng cổng API cũ. Kiểm chứng sau sửa: 91/91 Node, 35/35 Playwright gồm luồng ví nền và hai hồi quy mới, 10/10 probes, đặc tả, build và typecheck đều đạt. Có kiểm tra hỏi lại khi đến hạn không reload. Bằng chứng mới: `reports/main-review/verification.json`; báo cáo: `reports/main-review/REVIEW.md`.

Video không lồng tiếng/không nhạc: C:\Users\ADMIN\Documents\PRJ\Momo\output\releases\GoodTiming-main\videos\cashflow-demo\out\upgrade\Vi-Mam-Cashflow-V2.mp4; 151.97 giây,1920×1080/30fps, full decodePASS,0 audio. Đoạn10 phút được ghi rõ rút gọn; database quay độc lập. Kịch bản C:\Users\ADMIN\Documents\PRJ\Momo\output\releases\GoodTiming-main\videos\cashflow-demo\UPGRADE_SCENARIO.md.

Chạy từcheckout bằng pwsh -NoProfile -File scripts/run-cashflow.ps1. Xem reports/cashflow-v2/QUICKSTART.md. SQLite.data/cashflow.sqlite được giữ; đã migrate holdv1 sang10 phút và giữ lịch sử. Preview không có endpoint điều khiển đồng hồ kiểm thử.

Giới hạn: OCR/parser cần người dùng kiểm tra, model chưa được đánh giá độ chính xác, chưa nối MoMo/TikTok/ngân hàng/chat hoặc gửi tin ngoài app. Cuộc gọi là giao diện trong app, giọng đọc tùy chọn. Chỉ dùng dữ liệu mẫu local. Trạng thái kỹ thuật PASSED; không suy ra nghiệm thu giao diện từ test code. VideoDrive cũ giữ ở previousVideoDelivery, không ghi nhận video mới đã công khai.

---

# Bàn giao Trợ lý dòng tiền — bản dữ liệu mẫu

Đã triển khai Lịch dòng tiền và Phanh Tay trên app Ví Mầm web hiện tại. Trạng thái kỹ thuật PASSED, chờ người dùng nghiệm thu; không tự ghi APPROVED. Không chạy lại REA, không build Android, không viết lại backend nền.

Web: http://127.0.0.1:48338/#cashflow. Gallery: http://127.0.0.1:48338/cashflow-review/. Từ Trang chủ có nút Trợ lý dòng tiền. Chạy lại bằng `pwsh -NoProfile -File scripts/run-cashflow.ps1`. SQLite ở `.data/cashflow.sqlite` giữ dữ liệu sau restart.

Có dự báo theo thời điểm, ngân sách an toàn, CRUD và settlement, nợ từ chat cần duyệt, khoản định kỳ, trả góp/chia nhóm, preview mua hàng, AND gate, giữ 48 giờ, mua/bỏ đơn, feedback và nhắc nợ local. Giữ 15 màn cùng các luồng ví cũ. Các khoản thanh toán mới dùng journal trong cùng database và transaction, không dựng chuyển tiền P2P giả.

Kiểm chứng thực tế cuối: 50/50 Node (13 nền + 37 mới), 26/26 Playwright (18 nền + 8 mới), 10/10 probes; typecheck và build exit 0. Có 33 screenshot ở 360/390/412 px, không tràn ngang trong các ca đã chạy; hậu quả và ba lựa chọn Phanh Tay nằm trên bottom navigation. Xem `reports/cashflow/verification.json`, `TARGET_VS_ACTUAL.md`, các log và `preview-browser.json`.

Đã sửa CORS cho PUT/PATCH/DELETE, thiếu aria-checked của switch, ngân sách qua nhiều tháng và bố cục cảnh báo bị chìm dưới thông tin đơn. Giữ log lỗi ban đầu trong `reports/cashflow/playwright-first.*` và `playwright-second.*`; log cuối `playwright.*` đã PASS. Không giảm assertion hoặc sửa bộ test nền.

Nhận diện và chấm điểm dùng sample-rules, chưa nối model AI hoặc huấn luyện cá nhân hóa. Không có connector MoMo, checkout cửa hàng hoặc gửi nhắc nợ ra ngoài. Nhắc local tự kiểm tra mỗi 30 giây khi server chạy, giờ yên lặng 22:00–08:00; người dùng phải cấp quyền nhắc khoản nợ. Giữ 48 giờ không tự mua.

Theo yêu cầu ngày 03/12/2026, bản đã rà soát được đưa lên `main`. APK/REA và tài nguyên nghiên cứu vẫn nằm ngoài repository phát hành.

## Video hai tính năng — 02/12/2026

Đã có MP4 không âm thanh 1920×1080 / 30 fps, 115,67 giây, quay browser thật với database riêng. File: `C:\Users\ADMIN\Documents\PRJ\Momo\output\releases\GoodTiming-main\videos\cashflow-demo\out\Vi-Mam-Lich-Dong-Tien-Phanh-Tay.mp4`. Kịch bản: `C:\Users\ADMIN\Documents\PRJ\Momo\output\releases\GoodTiming-main\videos\cashflow-demo\SCENARIO.md`. QA full decode, 0 audio stream, 46 khung kiểm tra layout; xem `videos/cashflow-demo/out/delivery.json` trong checkout phát hành. Chờ người dùng xem và đánh giá; không tự ghi APPROVED.


## Phim ra mắt sản phẩm · 03/12/2026

Bản cuối 104 giây, 1920×1080, 30 fps, H.264/AAC với nhạc gốc. Quay thật bằng dữ liệu mẫu trên Ví Mầm, khoảng chờ 10 phút có thông báo rút gọn. MP4 tại C:/Users/ADMIN/Documents/PRJ/Momo/output/releases/GoodTiming-main/videos/cashflow-demo/launch-film/out/Vi-Mam-Truoc-Ky-Luong.mp4. Bộ chỉnh sửa tại C:/Users/ADMIN/Documents/PRJ/Momo/output/releases/GoodTiming-main/videos/cashflow-demo/launch-film/out/Vi-Mam-Bo-Dung.zip. Kiểm tra xuất tại C:/Users/ADMIN/Documents/PRJ/Momo/output/releases/GoodTiming-main/videos/cashflow-demo/launch-film/out/final-qa/verification.json. Chờ người dùng nghiệm thu.
