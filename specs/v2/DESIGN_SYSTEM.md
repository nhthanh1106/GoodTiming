# Design system Ví Mầm V2

| Token | Giá trị và vai trò |
| --- | --- |
| Màu | Navy #173A50 cho hành động và thẻ số dư. Vàng #FFE49B cho DEMO/số dư. Nền xanh xám #EDF3F5, văn bản #162E3C, viền #D5E1E5. |
| Chữ | Hệ thống, theo vai trò: badge 11, phụ 13, thân 15, section 18, heading 28, số dư tới 40. |
| Khoảng cách | Thang 4, 8, 12, 16, 20, 24, 28 px. |
| Bo góc | 9, 13, 22, 26 px. |
| Chiều sâu | Mặt phẳng màu và viền thay cho bóng để dễ đọc. |
| Biểu tượng | Ký hiệu nhà, lịch sử và hồ sơ đi kèm nhãn truy cập. |
| Bố cục | Tối đa 580 px, dành safe area cho header và tab, nội dung cuộn. |
| Chạm | Tối thiểu 48 px ở button, input, tab và bộ lọc. |

Các component dùng chung cung cấp input, hàng danh sách, filter, thẻ số dư, badge DEMO, button, header/tab, loading, empty và error. Presentation nhận dữ liệu qua props. Tìm/lọc nằm trong hàm miền view và các quy tắc số dư tiếp tục ở ledger. Showcase có tại /showcase.
