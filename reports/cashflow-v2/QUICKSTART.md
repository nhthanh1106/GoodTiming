# Chạy và thử hai tính năng

Mở PowerShell tại máy đang chứa checkout hiện tại:

```powershell
cd 'C:\Users\ADMIN\Documents\PRJ\Momo\output\releases\GoodTiming-main'
pwsh -NoProfile -File .\scripts\run-cashflow.ps1
```

Giữ cửa sổ này mở. Script build frontend/backend rồi chạy hai server local; dùng `Ctrl+C` để dừng. Nếu bản preview đã chạy trên cùng cổng, dùng ngay các link dưới đây thay vì chạy thêm một bản.

- Ứng dụng: http://127.0.0.1:48338/#cashflow
- Cửa hàng mẫu: http://127.0.0.1:48338/merchant-demo/
- Gallery 45 ảnh ở 360/390/412 px: http://127.0.0.1:48338/cashflow-v2-review/
- API health: http://127.0.0.1:43933/health

## Lịch dòng tiền

1. Xem ngân sách an toàn, ngày sắp thiếu và các khoản thu/chi đến kỳ lương. Số tiền phụ thuộc dữ liệu đang lưu và ngày hiện tại; không cố định ở ví dụ trong video.
2. Mở phần nhập nợ từ ảnh, chọn PNG/JPEG tối đa 8 MB và nhập đúng **tên của bạn trong đoạn chat**. Hoặc chọn **Dùng ảnh chat mẫu**; tên mẫu là **An**.
3. Bấm **Trích xuất nợ từ ảnh**. Kiểm tra người nợ/người nhận, số tiền, chiều thu/chi, ngày hẹn và câu nguồn; sửa ô chưa rõ rồi mới xác nhận từng đề xuất.
4. Ảnh mẫu có Minh nợ An 200.000đ và An nợ Lan 150.000đ. Chỉ sau xác nhận khoản nợ mới vào lịch; OCR không tự tạo giao dịch.
5. Thử nhận lương mẫu, bấm **Nghe cuộc gọi**, xem lời nhắc và chọn giữ riêng các khoản cố định. Kiểm tra nguồn tiền được bảo vệ và số dư còn có thể chi; có thể mở khóa theo từng khoản.

## Phanh Tay

1. Mở cửa hàng mẫu, chọn đơn và bấm thanh toán bằng Ví Mầm để đi về app kiểm tra trước khi trừ tiền. Đây là luồng merchant local, không kết nối TikTok Shop.
2. Xem hậu quả đối với lịch tài chính và bảng 9 ô: bốc đồng thấp/vừa/cao × tài chính an toàn/mỏng/vỡ lịch.
3. Thấp + an toàn: cho qua. Thấp + mỏng/vỡ lịch: nhắc tài chính. Mức vừa: nhắc nhẹ. Cao + an toàn: nhắc nhẹ; cao + mỏng/vỡ lịch: phanh đỏ.
4. Tại cảnh báo, thử **Để dành 10 phút rồi hỏi lại**, **Vẫn mua** hoặc **Bỏ đơn**. Đơn để dành không tự thanh toán; sau đủ 10 phút cần đánh giá và quyết định lại.
5. Xem danh sách đơn để dành và hồ sơ học. Thử phản hồi sau mua hoặc hoàn tiền, xem lịch sử/trọng số thay đổi; hoàn tiền chỉ áp dụng giao dịch mẫu hợp lệ.

## Dữ liệu và giới hạn

- Dữ liệu preview lưu ở `.data/cashflow.sqlite` và được giữ sau khi khởi động lại. Thao tác thử có thể đổi ngân sách, lịch và lịch sử của lần mở tiếp theo.
- Video dùng bộ dữ liệu tách riêng để minh họa; số dư/ngày trong video có thể khác preview đang dùng.
- OCR chạy local bằng Tesseract tiếng Việt/Anh; chỉ tải model khi cache thiếu/hỏng. Ảnh tải lên không ghi ra đĩa; câu nguồn và hash nằm trong đề xuất của tài khoản.
- Nhận chữ và parser có thể sai; chưa xác minh danh tính người gửi hay tính xác thực của khoản nợ. Model học từ phản hồi còn ít; chưa chứng minh độ chính xác dự báo bốc đồng.
- Cuộc gọi, nhắc nợ và thanh toán đều trong bản local với dữ liệu mẫu; không gửi tin hay gọi cho người thật. Chưa có connector MoMo/ngân hàng/chat và chưa có xác thực production.
- Backend chỉ nghe loopback trên máy này. Chưa public Internet; không nhập thông tin xác thực hoặc dữ liệu tài chính thật.
