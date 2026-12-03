# Checkpoints của bản phát hành

| Mục | Trạng thái | Bằng chứng |
| --- | --- | --- |
| Chức năng web/API | Người dùng đã chấp nhận | 13 Node, 18 Playwright, 10 probe |
| Dọn nhãn giao diện | PASSED | reports/ui-copy-cleanup/checkpoint-result.json |
| 15 màn / 45 ảnh | PASSED | screenshots/ui-copy-cleanup |
| Đóng gói cho main | PASSED về kiểm chứng | reports/release/verification.json |

Cho phép xuất bản dựa trên yêu cầu trực tiếp của người dùng. Không tự chấm điểm tương đồng MoMo hoặc nghiệm thu thêm các tiêu chí nghiên cứu ngoài phạm vi.

## Rà soát CASHFLOW-UPGRADE-V2 trước main — 03/12/2026

| Mục | Trạng thái | Bằng chứng |
| --- | --- | --- |
| Lịch dòng tiền + Phanh Tay | PASSED kỹ thuật; push main theo yêu cầu trực tiếp | reports/main-review/verification.json |
| Node / browser / probes | 91/91; 35/35; 10/10 | reports/main-review/node.log; browser.json; probes.json |
| Build / typecheck / đặc tả | PASSED | reports/main-review/build.log; typecheck.log; spec.log |
| Mã yêu cầu mở khóa tiền | MAIN-001 sửa và hồi quy PASSED | tests/cashflow-release.spec.ts |
| Cấu hình cổng API cửa hàng mẫu | MAIN-002 sửa và hồi quy PASSED | tests/cashflow-release.spec.ts |

Các kiểm thử nền 13 Node và 18 browser không bị sửa. Đã lưu lượt browser đầu trong browser-initial.log (31 đạt, 2 lỗi khi build thay file); lượt kiểm tra cuối chạy trên build cố định và đạt đủ 35 ca. Giới hạn tích hợp và độ chính xác model xem reports/main-review/REVIEW.md. Không đánh dấu nghiệm thu trải nghiệm giao diện thay người dùng.

## Trợ lý dòng tiền — dữ liệu mẫu, 02/12/2026

| Mục | Trạng thái | Bằng chứng |
| --- | --- | --- |
| Lịch dòng tiền / Phanh Tay local | PASSED về kỹ thuật, PENDING_USER_REVIEW | reports/cashflow/verification.json |
| Node baseline + feature | PASSED 50/50 (13 + 37) | reports/cashflow/node-tests.log |
| Browser baseline + feature | PASSED 26/26 (18 + 8) | reports/cashflow/playwright.json |
| Probes | PASSED 10/10 | reports/cashflow/probes.json |
| 33 ảnh / 3 chiều rộng | PASSED | screenshots/cashflow/index.html |
| Preview lưu bền vững | PASSED | reports/cashflow/preview-health.json; preview-browser.json |
| AI thật, cá nhân hóa học máy, tích hợp MoMo và nhắc nợ ngoài app | PENDING, ngoài bản dữ liệu mẫu | specs/cashflow-assistant/API.md |

Người dùng đã cho phép triển khai hai feature với dữ liệu mẫu. Chưa có quyết định nghiệm thu bản mới và không tự ghi USER_APPROVED.

| VIDEO-CASHFLOW-SILENT | PASSED về kiểm chứng, PENDING_USER_REVIEW | `C:\Users\ADMIN\Documents\PRJ\Momo\output\releases\GoodTiming-main\videos\cashflow-demo\out\delivery.json` |


## CASHFLOW-UPGRADE-V2 — 03/12/2026

| Metric | Target | Actual | Status | Evidence |
|---|---|---|---|---|
| Node nền + mở rộng |13 nền; đủ ca mới|91/91|PASSED|reports/cashflow-v2/node-tests.log|
| Playwright |18 nền; đủ luồng mới|33 ca riêng biệt; full32 + cuối15|PASSED|playwright-full.json; playwright-final-assistant.log|
| Supplementary probes |10|10|PASSED|reports/cashflow-v2/probes.json|
| Ảnh browser360/390/412 |45|45|PASSED|screenshots/cashflow-v2/index.html|
| Build/typecheck |exit0|exit0|PASSED|mobile-build-final.log; typecheck.log|
| Video không âm thanh |MP4 thao tác thật|151.97s;0 audio; full decode|PASSED|videos/cashflow-demo/out/upgrade/delivery.json|

Kiểm chứng kỹ thuật đã đạt; chờ người dùng nghiệm thu (PENDING_USER_REVIEW). Không tự USER_APPROVED. Không resolve bình luận, không bắt đầu checkpoint Android/REA.


## PRODUCT-LAUNCH-FILM · 03/12/2026

Kiểm chứng kỹ thuật PASSED theo final-qa/verification.json. Bản phim READY_FOR_REVIEW, nghiệm thu PENDING_USER_REVIEW. 104 giây, Full HD, 30 fps, nhạc AAC stereo. Timeline và media trong Vi-Mam-Bo-Dung.zip đã đối chiếu SHA-256 sau giải nén.


## MOMO-REBRAND — 03/12/2026

PASSED kỹ thuật: 91 Node, 35 Playwright, lượt cuối 18 baseline, build/typecheck exit 0. Source hiển thị không còn tên Mầm; ảnh mới có hash tại reports/momo-rebrand/verification.json. Người dùng yêu cầu push main; nghiệm thu giao diện PENDING_USER_REVIEW.


## OLD-UI-IMAGES-CLEANUP — 03/12/2026

PASSED: gỡ 92 PNG cũ, kiểm tra hash 188 ảnh hiện tại, dựng lại 3 contact sheet và cập nhật gallery. PENDING_USER_PUSH theo yêu cầu.


## CLAUDE-NINE-SIGNALS — 03/12/2026

Code/local tests PASSED: 101 Node tuần tự, 38 browser, final 3 Claude UI + 3 capture, backend/mobile build cuối và typecheck exit 0. Claude live BLOCKED do thiếu key/model; chất lượng model và độ chính xác dự báo UNKNOWN. reports/claude-upgrade/verification.json ghi rõ phạm vi; SETUP.md có lệnh kiểm chứng live. Push code được người dùng yêu cầu; chưa suy ra nghiệm thu API thật.
