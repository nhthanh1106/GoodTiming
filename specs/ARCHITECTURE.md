# Kiến trúc Ví Mầm DEMO

Expo Router mở màn hình ví React Native. Màn hình điều hướng giữa các bước trong một phiên, gọi REST qua biến EXPO_PUBLIC_API_BASE_URL và dùng dữ liệu trả về để hiển thị số dư, lịch sử và chi tiết. Package Android và bundle identifier iOS là vn.vimam.demo.

Fastify phục vụ REST. SQLite trên đĩa là nguồn dữ liệu duy nhất. Ledger kiểm tra người nhận và số dư trong BEGIN IMMEDIATE, ghi nợ, ghi có và ghi giao dịch trước COMMIT. Lỗi ghi phục hồi toàn bộ giao dịch. SQLite chờ khóa tối đa 5 giây và dùng WAL với foreign key.

Idempotency key duy nhất theo sender. Payload trùng trả giao dịch đã lưu với HTTP 200. Cùng key và payload khác trả 409. Yêu cầu mới đã ghi trả 201. Reset xóa lịch sử và seed lại trong một transaction. Backend mặc định bind loopback và không dùng dịch vụ thanh toán bên ngoài.

Nguồn quyết định thiết kế được ghi trong [traceability matrix](traceability-matrix.json). [Contract](openapi.yaml) mô tả API. [Schema](database-schema.sql) là đầu vào mà ledger thực thi.
