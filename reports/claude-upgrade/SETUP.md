# Claude — cấu hình backend

Chưa có API key trong môi trường lúc triển khai. Không ghi nhận đã gọi Claude thật. Các ca API tự động dùng fetch giả lập theo hợp đồng Messages API; kiểm thử này không chứng minh chất lượng hiểu tiếng Việt của model thật.

1. Sao chép `.env.example` thành `.env` nếu chưa có. Giữ các cấu hình đang dùng nếu `.env` đã tồn tại.
2. Điền `ANTHROPIC_API_KEY` và `ANTHROPIC_MODEL` bằng API key/model Claude có quyền sử dụng trong tài khoản Anthropic. Model cần hỗ trợ vision và structured outputs. Không dùng biến `EXPO_PUBLIC_` cho key. `.env` được Git ignore.
3. Chạy lại backend/preview để nạp biến môi trường:

```powershell
cd 'C:\Users\ADMIN\Documents\PRJ\Momo\output\releases\GoodTiming-main'
pwsh -NoProfile -File scripts/run-cashflow.ps1
```

4. Trong **Lịch dòng tiền → Đọc khoản nợ từ chat**, mở **Claude hiểu tiếng Việt**, dán câu tự nhiên hoặc chọn ảnh, nhập tên chủ khoản nếu biết, chọn ô đồng ý gửi tới Anthropic và bấm đọc. Phần OCR local vẫn dùng được riêng. Kết quả Claude chỉ là đề xuất cần duyệt; API lỗi được báo rõ, không tự chuyển sang regex.
5. Trong cuộc gọi lương đã nhận hoặc trang kết quả preview mua hàng, bấm viết lời bằng Claude. Claude chỉ viết mở/kết lời; phần số tiền và hậu quả ghép nguyên văn từ mô hình. Không gửi sổ ví hoặc số tiền cho model khi viết lời.

Kiểm tra API thật với dữ liệu giả, database in-memory độc lập:

```powershell
npm run build -w @momo-demo/backend
node --env-file=.env scripts/verify/claude-live.mjs
```

Lượt kiểm tra này gọi API có tính phí. Không chạy nếu chưa cấu hình key/model. Kết quả thành công được lưu trong `live-verification.json`; không tạo file PASSED khi thiếu key.

Tài liệu API chính thức đã đối chiếu: [Structured outputs](https://platform.claude.com/docs/en/build-with-claude/structured-outputs), [Vision](https://platform.claude.com/docs/en/build-with-claude/vision). Request dùng `output_config.format` JSON schema, image base64 chuẩn hóa PNG, API version `2023-06-01`. Backend kiểm tra lại dữ liệu trước khi tạo đề xuất; không dùng tool calling hoặc cho model quyền ghi ledger.
