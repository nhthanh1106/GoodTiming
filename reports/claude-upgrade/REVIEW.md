# Đối chiếu bốn mục yêu cầu — 03/12/2026

| Mục | Trước thay đổi | Code hiện tại |
| --- | --- | --- |
| Claude hiểu câu/ảnh | Tesseract + regex, chưa có LLM | Messages API có JSON schema; Claude Vision nhận PNG chuẩn hóa; đoạn chat gửi nguyên văn theo đồng ý của người dùng. Dùng ANTHROPIC_API_KEY và ANTHROPIC_MODEL ở backend. |
| Mô hình 9 tín hiệu | 5 tín hiệu ngữ cảnh | Thêm 4 tín hiệu tính ở server từ journal/chuyển tiền/lịch ví. Không cho client tự truyền các tín hiệu nội bộ. |
| Học đủ nhanh, thống nhất điểm | Rate 0.08 cho quyết định; UI chỉ hiển thị độ đổi trọng số | Quyết định yếu 0.24; phản hồi trực tiếp/hoàn do đổi ý 0.8. Hiển thị điểm trước/sau cùng ngữ cảnh theo thang 0–100. Không gán sẵn 0.89 → 0.31; điểm không phải xác suất hối hận. |
| Claude viết lời gọi/câu phanh | Template cố định | Nút tạo lời dẫn Claude cho cuộc gọi lương và preview mua. Claude chỉ viết mở/kết; số liệu, ngày và hậu quả ghép nguyên văn từ bộ tính. Có đọc giọng trình duyệt tùy chọn. |

## Nguồn của chín tín hiệu

Năm tín hiệu ngữ cảnh: nguồn livestream/flash sale, thời gian quyết định, số đơn tự khai, giờ mua, mua có kế hoạch. Chúng không được mô tả là dữ liệu đo từ TikTok/merchant thật.

Bốn tín hiệu nội bộ, chuẩn hóa 0–1:

- `salaryRecency`: giảm tuyến tính từ 1 xuống 0 trong 3 ngày sau bản ghi nhận lương local gần nhất.
- `amountBalanceRatio`: giá đơn / tổng số dư hiện tại, chặn tại 1.
- `recentSpendRatio`: tổng khoản chi journal và chuyển đi trong 7 ngày / số dư, chặn tại 1. Bản ghi có timestamp tương lai không tham gia.
- `installmentPressure`: khoản trả góp đã xác nhận, chưa thanh toán, đến trước ngày lương / số dư, chặn tại 1. Khoản quá hạn vẫn là nghĩa vụ cần trả.

Đây là giả định sản phẩm cho bản dữ liệu mẫu, chưa có đánh giá độ chính xác dự báo. Model được migrate từ 5 sang 9 trọng số mà giữ lịch sử và số dư; version tăng khi thêm tín hiệu để preview cũ không thể thanh toán theo model đã hết hiệu lực. Lựa chọn mua/bỏ vẫn là tín hiệu yếu hơn phản hồi trực tiếp. Lỗi sản phẩm không được học như bốc đồng. Học có giới hạn trọng số và kiểm tra nguồn trùng theo cơ chế hiện có.

## Kiểm tra và giới hạn

`verification.json` ghi kết quả cuối, hash source và các finding. `node.log` kiểm tra code/API hợp đồng bằng fetch giả lập; `playwright.json` kiểm tra browser. Ca browser gửi Claude dùng mock để kiểm tra giao diện, ghi rõ model `MOCK-UI-TEST`; đây không phải kết quả model thật. Phần ví nền và OCR local vẫn chạy backend thật với database test độc lập.

101 Node đạt khi chạy tuần tự (`node --test --test-concurrency=1 tests/*.test.mjs`); một lượt lặp song song bị kẹt ở OCR và đã dừng, log giữ tại `node-interrupted.log`. 38 Playwright đạt toàn bộ; sau cập nhật nhãn nguồn cuối, chạy lại 3 ca Claude UI và 3 ca chụp/kiểm tra OCR-call-pocket tại ba chiều rộng. Các test ví nền không bị sửa.

Máy thiếu bộ nhớ trong lần `npm run build` cuối (backend TypeScript báo Zone Allocation failed; log giữ trong `build.log`). Đã build lại backend và mobile thành công với giới hạn heap và một worker; lệnh đã chạy:

```powershell
node --max-old-space-size=512 --max-semi-space-size=8 C:\Users\ADMIN\Documents\PRJ\Momo\node_modules\typescript\bin\tsc -p apps\backend\tsconfig.json
# Chạy dòng dưới từ apps/mobile:
node --max-old-space-size=768 --max-semi-space-size=8 C:\Users\ADMIN\Documents\PRJ\Momo\node_modules\expo\bin\cli export --platform web --max-workers 1
```

Exit code của hai build cuối và typecheck đều bằng 0; log là `backend-build-final.log`, `mobile-build-final.log` và `typecheck.log`. Các đường dẫn thư viện trên thuộc môi trường local đã cài đặt; môi trường khác dùng dependency của checkout tương ứng.

**Chưa có API key/model trong môi trường lúc kiểm tra. Live Claude: PENDING_CONFIGURATION; không được dùng kết quả mock để nói đã chứng minh Claude hiểu đúng tiếng Việt/ảnh.** Có thể chạy `scripts/verify/claude-live.mjs` sau khi cấu hình theo SETUP.md. Script thiếu key thoát mã 2 và không tạo bằng chứng PASSED.

Cloud extraction là lựa chọn riêng có checkbox đồng ý; không gửi ngầm ảnh local trước đây. API có timeout, giới hạn số yêu cầu đang chạy, kiểm tra schema, ngày, tiền nguyên VND an toàn, câu nguồn của đoạn text, chuẩn ảnh và kích thước. Lỗi/refusal/kết quả thiếu không ghi đề xuất; không lén fallback sang regex dưới nhãn Claude. API key không gửi cho frontend, không lưu vào repo hoặc log. Lời dẫn không gửi dữ liệu tài chính vào model; không cho LLM quyền tính/chuyển tiền. Nếu checkout đã thay đổi trong thời gian chờ lời dẫn, kết quả bị từ chối.

Các cổng API và dữ liệu vẫn loopback, synthetic. Không thêm kết nối MoMo, TikTok, ngân hàng, chat hoặc cuộc gọi bên ngoài. Backend chưa có xác thực cho môi trường công khai. Không ghi nhận cải thiện độ chính xác chỉ từ việc trọng số/điểm đã thay đổi.
