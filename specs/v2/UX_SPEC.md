# Đặc tả UX Ví Mầm V2

Nhận diện navy, trắng xanh và vàng ấm. Header cố định với nhãn DEMO, điều hướng đáy dành cho Tổng quan, Lịch sử và Hồ sơ. Luồng nhập liệu ẩn thanh tab để ưu tiên hoàn thành bước hiện tại. Danh sách tài khoản hiện trạng thái chọn. Cấp bậc gồm tiêu đề, số dư, hành động, rồi dữ liệu chi tiết. [Màn hình và trạng thái](SCREEN_INVENTORY.json) · [Luồng](NAVIGATION.mmd)

Tìm kiếm không dấu và phân biệt rõ rỗng dữ liệu với lọc không khớp. Bộ lọc lịch sử kết hợp hướng giao dịch và từ khóa. Loading khóa thao tác tạo giao dịch. Lỗi API không thay đổi số dư trên UI; retry giao dịch giữ khóa của payload. Màn hình chi tiết có thử lại cùng ID. Khi quay lại mức trên, các tab không giữ dữ liệu của một account cũ.

Chạm tối thiểu 48 logical pixels, có safe area, cung cấp nhãn truy cập cho trường tìm kiếm và tab. Kiểm tra bố cục ở 360, 390, 412 px và đối chiếu ảnh browser. Hành vi bàn phím/back Android cần bằng chứng Android riêng. Ảnh MoMo công khai chỉ hỗ trợ nghiên cứu cấp bậc và hành vi; build ảnh chưa xác nhận. [Tiêu chí](acceptance-criteria.json)
