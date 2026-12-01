from pathlib import Path

root = Path.cwd()
replacements = {
    'Chuyển tiền mô phỏng thành công': 'Chuyển tiền thành công',
    'Hồ sơ thử nghiệm': 'Hồ sơ tài khoản',
    'Ưu đãi thử nghiệm': 'Ưu đãi của bạn',
    'Hóa đơn điện demo': 'Hóa đơn điện',
    'Quản lý dữ liệu, Đặt lại dữ liệu demo': 'Quản lý dữ liệu, Đặt lại dữ liệu',
    'Đặt lại dữ liệu demo': 'Đặt lại dữ liệu',
    'Tổng quan giao dịch demo': 'Tổng quan giao dịch',
    'Khám phá điểm thưởng demo': 'Khám phá điểm thưởng',
    'Ưu đãi demo': 'Khám phá ưu đãi',
    'Thông báo demo': 'Thông báo giao dịch',
    'Nhận bằng mã demo': 'Mở mã cá nhân',
    'Mã nhận demo': 'Mã nhận của tôi',
    'Mã demo': 'Mã cá nhân',
    'Điểm thử nghiệm': 'Điểm thưởng',
    'Thử gửi khoản đầu tiên': 'Gửi khoản đầu tiên',
    'Bắt đầu thử chuyển': 'Bắt đầu chuyển tiền',
    'Tìm trong công cụ demo': 'Tìm trong tiện ích',
    'Không tìm thấy tính năng demo.': 'Không tìm thấy tính năng.',
    'Công cụ demo': 'Dịch vụ',
    'Không tìm thấy người nhận demo.': 'Không tìm thấy người nhận.',
    'Chưa có giao dịch demo.': 'Chưa có giao dịch.',
    'Giao dịch demo ': 'Giao dịch ',
    'Số dư mô phỏng': 'Số dư ví',
    'Xác nhận mô phỏng': 'Xác nhận chuyển tiền',
    'Tài khoản thử nghiệm': 'Tài khoản',
    'Mã thử nghiệm': 'Mã tài khoản',
    'Tài khoản demo': 'Tài khoản',
    'Ví Mầm DEMO chưa hỗ trợ': 'Ví Mầm chưa hỗ trợ',
    'Hoạt động của tài khoản demo trong phiên này.': 'Cập nhật hoạt động tài khoản của bạn.',
    'Công cụ mô phỏng có thể sử dụng ngay.': 'Các tiện ích trong Ví Mầm.',
    'Chỉ dùng tài khoản mô phỏng.': 'Mã cá nhân của tài khoản đang chọn.',
    'Thông tin hóa đơn mẫu.': 'Tra cứu thông tin hóa đơn điện.',
    'Khám phá trong thế giới demo': 'Khám phá tiện ích mỗi ngày',
    'Khám phá với tài khoản thử nghiệm': 'Khám phá tiện ích dành cho bạn',
    'Thử với mã DEMO0001': 'Tra cứu với mã MAM0001',
    'TRẢI NGHIỆM DEMO': 'KẾT NỐI MỖI NGÀY',
    'Thêm lời nhắn khi chuyển mô phỏng.': 'Thêm lời nhắn khi chuyển tiền.',
    'Thông tin trong phiên thử nghiệm': 'Thông tin và hoạt động của bạn',
    'Dữ liệu giả': 'Thông tin ví',
    'Tập thao tác với ví mô phỏng': 'Quản lý tài khoản trong Ví Mầm',
    'Thử hóa đơn mẫu': 'Xem hóa đơn',
    'Hóa đơn mẫu': 'Hóa đơn điện',
    'Ví demo gặp lỗi.': 'Ví Mầm gặp lỗi.',
    'máy chủ demo': 'máy chủ',
    'Giao dịch sử dụng số dư mô phỏng.': 'Giao dịch sử dụng số dư ví.',
    'Thao tác này xóa lịch sử demo và khôi phục số dư ban đầu cho hai tài khoản thử nghiệm.':
        'Thao tác này xóa lịch sử giao dịch và khôi phục số dư ban đầu cho hai tài khoản.',
    'Dữ liệu giả lập': 'Thông tin tài khoản',
    'Tài khoản mẫu': 'Tài khoản',
}
for relative in ['apps/mobile/src/web-home.tsx', 'apps/mobile/app/index.tsx',
                 'apps/mobile/src/ui.tsx', 'apps/mobile/src/api.ts', 'apps/mobile/app/showcase.tsx']:
    path = root / relative
    content = path.read_text(encoding='utf-8-sig')
    original = content
    for old, new in sorted(replacements.items(), key=lambda pair: -len(pair[0])):
        content = content.replace(old, new)
    path.write_text(content, encoding='utf-8')
    print(relative, 'updated' if content != original else 'unchanged')
