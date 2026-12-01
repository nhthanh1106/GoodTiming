# Đối chiếu Ví Mầm V2 và đề xuất UI-CP02

Đối chiếu chín ảnh web CP11 với đặc tả và wireframe. Hành vi V2 dùng danh mục, traceability và source màn chính làm căn cứ.

| Màn hình | V2 quan sát | Đề xuất V3 để duyệt | Đối chiếu |
| --- | --- | --- | --- |
| Trang chủ | V2 đặt số dư, hai nút, danh sách tài khoản và reset trong một cột. | Số dư đứng đầu nội dung sau vùng tìm kiếm. Thêm khối ưu đãi, lưới DEMO và đề xuất. Giữ lối đổi tài khoản qua Hồ sơ, giữ lối reset Trang chủ. | [V2](../../screenshots/cp11/01-home.png) · [V3](wireframes/01-home.png) |
| Danh sách người nhận | V2 để ô tìm, danh sách và nút Quay lại chung một panel. | Tách tìm kiếm và kết quả thành hai vùng. Hàng người nhận hiển thị tên và mã demo. Dùng một danh sách seed. | [V2](../../screenshots/cp11/03-recipient.png) · [V3](wireframes/02-recipient.png) |
| Nhập số tiền | V2 dùng hai input cùng các nút trong một panel. | Nâng số tiền thành vùng nổi bật, tách hàng người nhận và vùng lời nhắn, đưa Tiếp tục xuống vùng thao tác. | [V2](../../screenshots/cp11/04-amount.png) · [V3](wireframes/03-amount.png) |
| Xác nhận giao dịch | V2 hiển thị bốn dòng dữ liệu với nút Xác nhận và Sửa trong panel. | Đưa số tiền lên trước. Nhóm nguồn tiền demo và dữ liệu kiểm tra, ghim hai thao tác ở cuối. | [V2](../../screenshots/cp11/05-confirm.png) · [V3](wireframes/04-confirm.png) |
| Kết quả giao dịch demo | V2 dùng tiêu đề thành công, panel dữ liệu và nút Xem lịch sử. | Đặt trạng thái và số tiền ở vùng đầu, giữ thông tin biên nhận và bổ sung nút Về Tổng quan. | [V2](../../screenshots/cp11/06-result.png) · [V3](wireframes/05-result.png) |
| Lịch sử giao dịch | V2 đặt tìm kiếm, bộ lọc trong panel và kết quả trong panel kế tiếp. | Hiện rõ phạm vi tài khoản, tách vùng lọc khỏi danh sách để quét nhanh. Giữ bộ lọc, số tiền có dấu và thời gian trên từng hàng. | [V2](../../screenshots/cp11/07-history.png) · [V3](wireframes/06-history.png) |
| Chi tiết giao dịch | V2 dùng panel năm dòng dữ liệu và nút Xem lịch sử. | Thêm số tiền và trạng thái demo ở đầu, tách thông tin bản ghi thành nhóm để đọc rõ hơn. | [V2](../../screenshots/cp11/08-detail.png) · [V3](wireframes/07-detail.png) |
| Hồ sơ | V2 gom hồ sơ, lựa chọn tài khoản và reset trong một panel. | Tách thông tin tài khoản, vùng đổi tài khoản và vùng quản lý dữ liệu thành ba nhóm. | [V2](../../screenshots/cp11/02-profile.png) · [V3](wireframes/08-profile.png) |
| Đặt lại dữ liệu demo | V2 đặt lời cảnh báo và hai nút trong một panel. | Tách từng hệ quả để đọc trước. Hủy là lựa chọn đầu tiên và được ưu tiên khi nhận focus. | [V2](../../screenshots/cp11/09-reset.png) · [V3](wireframes/09-reset.png) |

12 P0 được đối chiếu theo danh mục màn hình. Bản thiết kế đưa thêm cách nhóm, điểm vào và trạng thái giao diện cho các tác vụ đã có. Hành vi chỉ có trong đề xuất gồm tìm tính năng, panel thông báo trong phiên và lựa chọn trình bày các khối Trang chủ. Kiểm thử hồi quy được dành cho giai đoạn triển khai. [Traceability V2](../v2/traceability-matrix.json) · [Danh mục V3](screen-inventory.json)
