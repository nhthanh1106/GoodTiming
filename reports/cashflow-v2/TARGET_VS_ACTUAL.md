# Nâng cấp hai tính năng — kiểm chứng thực tế

Chờ người dùng nghiệm thu. Không tự chấm điểm AI hoặc chất lượng thị giác.

| Metric | Target | Actual | Status | Evidence |
|---|---|---|---|---|
| Node baseline | 13 | 13 | PASS | tests/backend.test.mjs (unchanged); node-tests.log |
| Node total | >=91 | 91 | PASS | node-tests.log |
| Playwright baseline | 18 | 18 | PASS | tests/wallet*.spec.ts (unchanged); playwright.json |
| Playwright unique cases across full/focused runs | 33 | 33 | PASS | playwright-full.json (32) + final focused15 inclnew expiry regression |
| Assistant rerun after final presentation/timer fixes | 15 | 15 | PASS | playwright-final-assistant.log |
| Supplementary probes | 10 | 10 | PASS | probes.json |
| Impulse × finances policy cells | 9 | 9 | PASS | cashflow-upgrade.test.mjs UP-01 |
| Actual responsive new screenshots | 45 | 45 | PASS | screenshots-360/390/412.json |
| Horizontal overflow in inspected flows | 0 | 0 | PASS | cashflow-upgrade.spec.ts inspect() assertions |
| Build/typecheck exit | 0 | 0 | PASS | build.log; typecheck.log |

Giới hạn: No live MoMo/TikTok/bank/chat connector or real transaction; Reminders and salary call operate locally inside the app; OCR + rule parser can misread; ownership/debt truth not verified; Online model trained from sparse self-report; prediction accuracy not validated; No production authentication; backend bound to loopback; 600-second browser expiry accelerated using isolated test clock; boundary additionally verified with Node mock clock.

## Video bàn giao

| Metric | Target | Actual | Status | Evidence |
|---|---|---|---|---|
| MP4 thao tác thật | Có video giới thiệu | 151.97 giây; 1920×1080;30fps | PASS | videos/cashflow-demo/out/upgrade/delivery.json |
| Âm thanh | Không lồng tiếng/nhạc | 0 audio stream | PASS | media-qa.json |
| File giải mã đầy đủ | 0 lỗi | Full decode PASS | PASS | videos/cashflow-demo/out/upgrade/media-qa.json |

Đã xem contact sheet và ba khung encoded ở kích thước đầy đủ; không nhận là đã xem playback liên tục toàn bộ. Đoạn chờ10 phút ghi rõ rút gọn bằng đồng hồ kiểm thử.
