# Giao diện Ví Mầm DEMO

Ví Mầm dùng nền sáng, xanh lá đậm và thẻ số dư nổi bật. Nhãn DEMO xuất hiện ở đầu mọi màn hình. Tài khoản và số dư là dữ liệu mô phỏng. Kết quả hiển thị nội dung giao dịch trong ứng dụng, với tiêu đề chuyển tiền mô phỏng.

| Màn hình | Nội dung và hành động |
| --- | --- |
| Tổng quan | Tài khoản đang dùng, số dư, đổi tài khoản, chuyển tiền, đặt lại dữ liệu |
| Người nhận | Danh sách các tài khoản giả hợp lệ trừ tài khoản đang dùng |
| Số tiền | Số nguyên VND dương, lời nhắn tối đa 120 ký tự, báo lỗi tại trang |
| Xác nhận | Người gửi, nhận, số tiền, lời nhắn, xác nhận mô phỏng hoặc sửa |
| Kết quả | Thông tin do API trả về và lối vào lịch sử |
| Lịch sử | Chiều giao dịch, đối tác, thời gian, số tiền, thông báo khi trống |
| Chi tiết | Đọc bản ghi từ API khi chọn một dòng lịch sử |
| Đặt lại | Mô tả hậu quả, xác nhận hoặc hủy |

Chặn thao tác lặp khi gửi và hiển thị chỉ báo xử lý. Lỗi kết nối có thông báo. Thử lại một lần gửi đang chờ dùng cùng idempotency key. Màn hình hỗ trợ chiều rộng di động và bản web mở rộng đến 560 px.
