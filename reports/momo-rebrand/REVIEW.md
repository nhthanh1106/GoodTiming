# Ví MoMo — cập nhật nhận diện, 03/12/2026

Theo yêu cầu người dùng, thay tên hiển thị Ví Mầm thành Ví MoMo và chuyển giao diện từ tím sang hồng. Màu chủ đạo chọn cho bản này là `#A50064`; nền hồng nhạt, chữ trung tính, trạng thái thành công/cảnh báo giữ màu riêng. Đây là lựa chọn thiết kế lấy cảm hứng từ MoMo, không phải kết luận giao diện trùng khớp sản phẩm chính thức.

Đã đổi tên trong metadata Expo, các màn ví, trợ lý dòng tiền, cửa hàng mẫu, lỗi và gallery. Workspace package dùng `@momo-demo/*`, Android/iOS dùng `vn.momoproto.demo`. Các khóa browser storage cũ vẫn được giữ để tài khoản/checkout đang lưu không bị mất khi đổi tên. Mã hóa đơn mới là `MOMO0001`, backend giao diện vẫn nhận mã `MAM0001` cũ.

Màu mới áp dụng cho palette web và native, gradient, nút, tab, focus, biểu đồ, SVG và các thẻ của hai feature. Ảnh được tạo lại bằng Chromium từ app thật ở 360/390/412 px. Không chỉnh chữ/màu trực tiếp trên ảnh cũ. 92 ảnh UI/preview cũ đã được gỡ khỏi snapshot theo yêu cầu tiếp theo của người dùng; bản lưu local ngoài repo được giữ nguyên; bộ hiện tại được liệt kê bằng SHA-256 trong `verification.json`.

Kiểm chứng: 91 Node và 35 Playwright đều đạt. Sau lần dọn chữ cuối ở Trang chủ/Ưu đãi/Mã cá nhân/Hóa đơn, build/typecheck đạt và chạy lại 18 Playwright nền để tạo ảnh cuối. Locator thương hiệu/mã hóa đơn trong test thay theo tên mới; assertion về số dư và giao dịch không bị giảm.

Tên và màu không tạo kết nối MoMo: dữ liệu, tiền, merchant và cuộc gọi vẫn local/mẫu. Không kiểm chứng Android ở lượt này. Không đưa video, APK, SQLite hoặc source nghiên cứu vào commit nhận diện.

Tham khảo: [MoMo — quy định sử dụng thương hiệu](https://developers.momo.vn/v3/vi/docs/payment/branding/brand-usage-agreement/) mô tả màu nền hồng của logo. Không tuyên bố ứng dụng này được MoMo phê duyệt.
