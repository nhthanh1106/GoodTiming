# Ví Mầm DEMO

Ví thử nghiệm cho phép chuyển số dư giả lập giữa hai tài khoản seed. Tất cả giao dịch do backend demo cục bộ xử lý. Nhận diện là Ví Mầm, package Android là vn.vimam.demo.

## MVP

- Chọn An Nguyễn hoặc Bình Trần và xem số dư mô phỏng.
- Chọn người nhận còn lại, nhập VND nguyên dương và lời nhắn tùy chọn, rồi xem lại và xác nhận.
- Xem kết quả, lịch sử theo tài khoản và chi tiết từ bản ghi giao dịch.
- Xác nhận đặt lại để xóa lịch sử và phục hồi số dư mẫu.

## Quy tắc chấp nhận

An có 1.000.000 VND, Bình có 200.000 VND. Chuyển 100.000 VND từ An sang Bình phải để lại 900.000/300.000 VND và đúng một bản ghi có mặt trong lịch sử hai bên. Giữ nguyên tổng 1.200.000 VND, kể cả khi giao dịch lỗi hoặc gửi lại. Lịch sử còn sau khi khởi động lại backend. Đặt lại phục hồi trạng thái ban đầu. DEMO luôn hiển thị trên màn hình giao dịch, kết quả, lịch sử và chi tiết.
