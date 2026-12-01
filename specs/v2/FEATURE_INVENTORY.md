# Danh mục chức năng Ví Mầm V2

| ID | Mức | Chức năng | Tiêu chí |
| --- | --- | --- | --- |
| P0-01 | P0 | Home dashboard | Hiện số dư, hành động chuyển tiền, mở hoạt động và tài khoản; thao tác bị khóa khi tải. |
| P0-02 | P0 | Điều hướng mobile | Tab Tổng quan/Lịch sử/Hồ sơ và quay lại theo luồng; luồng nhập tiền dùng nút quay lại; native system back cần chạy thiết bị. |
| P0-03 | P0 | Số dư mô phỏng | Chuyển 100.000 từ A sang B, số dư 900.000 và 300.000, tổng 1.200.000. |
| P0-04 | P0 | Chọn và tìm người nhận | Loại tài khoản gửi; tìm không dấu theo tên hoặc mã; hiển thị trạng thái không tìm thấy. |
| P0-05 | P0 | Nhập số tiền và lời nhắn | Số VND nguyên dương, note tùy chọn tối đa 120; dữ liệu không hợp lệ báo lỗi, không gửi. |
| P0-06 | P0 | Xác nhận mô phỏng | Hiện người gửi, người nhận, tiền, lời nhắn; thử lại cùng payload giữ idempotency key. |
| P0-07 | P0 | Kết quả DEMO | Hiện kết quả từ API và nhãn DEMO, có đường vào lịch sử. |
| P0-08 | P0 | Lịch sử giao dịch | Một bản ghi xuất hiện nhất quán ở lịch sử hai bên; trạng thái rỗng và lỗi có thể thử lại. |
| P0-09 | P0 | Tìm và lọc lịch sử | Tìm đối tác, mã, lời nhắn hoặc số tiền theo chuỗi ký tự; lọc tất cả/đã gửi/đã nhận kết hợp từ khóa. |
| P0-10 | P0 | Chi tiết giao dịch | Mở đúng giao dịch từ lịch sử, hiển thị số tiền và lời nhắn giống API. |
| P0-11 | P0 | Hồ sơ tài khoản demo | Hiện tên, mã demo, số dư. Đổi tài khoản cập nhật thông tin. |
| P0-12 | P0 | Reset dữ liệu thử nghiệm | Xác nhận trước khi xóa lịch sử; khôi phục seed và trở lại điểm bắt đầu reset. |

P1 trong backlog gồm nhóm dịch vụ, yêu thích, trung tâm thông báo giả, tổng hợp chi tiêu và nguồn tiền giả. P2 chỉ xác định khi có yêu cầu. Không có nút P1 giả trên màn hình P0. [Traceability](traceability-matrix.json)
