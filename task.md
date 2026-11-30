# TASK — Member 2: Technical QA & Product Analysis

## Mục tiêu
Phụ trách khảo sát chức năng, chuẩn bị dữ liệu thử nghiệm và kiểm thử ứng dụng ví demo độc lập. Làm song song với nhánh REA của team lead; không cần reverse engineering hoặc lập trình phức tạp.

## Quy định
- Chỉ dùng tài liệu tham chiếu công khai hoặc được phép sử dụng; che thông tin cá nhân.
- Chỉ test API/backend demo của team, không test giao dịch thật hoặc API nội bộ MoMo.
- Mỗi task phải có file đầu ra và bằng chứng kiểm chứng. Không báo DONE nếu chưa đạt tiêu chí nghiệm thu.
- Trạng thái: TODO / IN_PROGRESS / BLOCKED / REVIEW / DONE.

## Checklist tổng

| ID | Task | Ưu tiên | Ước tính | Trạng thái |
|---|---|---|---|---|
| M2-01 | UI & Feature Inventory | P0 | 3–5h | TODO |
| M2-02 | User Flow Mapping | P0 | 2–4h | TODO |
| M2-03 | Test Cases & Mock Data | P0 | 4–6h | TODO |
| M2-04 | API Testing | P1 | 4–6h | TODO |
| M2-05 | Manual QA & Regression | P0 | 4–6h | TODO |

## M2-01 — UI & Feature Inventory
- [ ] Kiểm kê các màn hình: trang chủ, số dư, điều hướng, người nhận, nhập tiền, xác nhận, kết quả demo, lịch sử và chi tiết.
- [ ] Ghi chức năng, thành phần UI, nguồn tham chiếu, mức ưu tiên MVP và phần chưa xác định.
- [ ] Lưu ảnh tham chiếu đã che dữ liệu cá nhân; không sao chép nhận diện thương hiệu vào bản demo.

**Đầu ra:** `qa/screen-inventory.xlsx`, `qa/references/`.

**Nghiệm thu:** Mỗi màn hình trong phạm vi có ID, mô tả, nguồn hoặc nhãn UNKNOWN. Lead có thể mở lại nguồn của 3 mục bất kỳ.

## M2-02 — User Flow Mapping
- [ ] Học Draw.io cơ bản.
- [ ] Vẽ luồng chọn tài khoản demo, chuyển tiền mô phỏng, xem lịch sử và chi tiết.
- [ ] Thêm nhánh lỗi: thiếu số dư, nhập sai, mất kết nối, quay lại và thử lại.
- [ ] Phân biệt hành vi quan sát được với thiết kế đề xuất cho demo.

**Đầu ra:** `qa/user-flow.drawio`, `qa/user-flow.png`.

**Nghiệm thu:** Sơ đồ mở được, có điểm bắt đầu/kết thúc, nhánh thành công/thất bại và ID màn hình liên kết M2-01.

## M2-03 — Test Cases & Mock Data
- [ ] Viết 30–50 test case dựa trên đặc tả đã duyệt; trước khi có đặc tả, đánh dấu DRAFT.
- [ ] Bao phủ luồng chính, số tiền bằng 0/âm, thiếu số dư, người nhận sai, bấm lặp, lịch sử và restart.
- [ ] Chuẩn bị dữ liệu tài khoản và giao dịch hoàn toàn giả; phối hợp với lead để thống nhất schema.

**Đầu ra:** `qa/test-cases.xlsx`, `qa/mock-data.json`.

**Format test case:** ID | Feature | Preconditions | Steps | Input | Expected | Actual | Status | Evidence.

**Nghiệm thu:** Tối thiểu 30 case không trùng lặp, có expected result cụ thể; JSON parse được và phù hợp schema demo đã duyệt.

## M2-04 — API Testing
**Phụ thuộc:** Backend demo và OpenAPI contract đã sẵn sàng. Có thể học Postman trước.
- [ ] Học HTTP methods, status codes, JSON và Postman variables.
- [ ] Import OpenAPI hoặc tạo collection từ contract đã duyệt.
- [ ] Test các endpoint demo: tài khoản, số dư, người nhận, chuyển tiền, lịch sử.
- [ ] Thêm assertions cho status code, response và tính nhất quán dữ liệu; test lỗi và retry.
- [ ] Xuất collection, environment mẫu và kết quả chạy.

**Đầu ra:** `qa/postman/collection.json`, `qa/postman/environment.example.json`, `qa/api-test-report.md`.

**Nghiệm thu:** Lead import và chạy lại collection trên backend demo; kết quả PASS/FAIL rõ ràng, không chứa bí mật hoặc dữ liệu thật.

## M2-05 — Manual QA & Regression
**Phụ thuộc:** App demo chạy được.
- [ ] Chạy test case và ghi actual result.
- [ ] Chụp ảnh hoặc quay video lỗi; ghi môi trường, phiên bản build và bước tái hiện.
- [ ] Tạo GitHub Issues cho lỗi phát hiện, phân loại Critical/High/Medium/Low.
- [ ] Retest sau khi dev sửa và chạy regression các chức năng liên quan.

**Đầu ra:** `qa/test-cases.xlsx` đã cập nhật, `qa/bug-report.md`, `qa/evidence/`, `qa/final-qa-report.md`.

**Format bug:** ID | Title | Build/Environment | Steps | Expected | Actual | Severity | Evidence | Status.

**Nghiệm thu:** Tất cả test case bắt buộc đã chạy hoặc ghi rõ blocker; lỗi có bước tái hiện; báo cáo có số PASS/FAIL/BLOCKED thực tế. Không tự đóng lỗi khi chưa retest.

## Công cụ cần học
Git cơ bản, GitHub Issues, Draw.io, Excel/Google Sheets, JSON, Postman và Swagger UI. Không cần học REA, JADX hay Ghidra cho nhánh này.

## Thứ tự thực hiện
1. Bắt đầu ngay M2-01 và M2-02 trong lúc lead setup REA.
2. Chuẩn bị M2-03 và học Postman trong lúc lead phân tích và viết đặc tả.
3. Chốt test case/schema khi đặc tả được duyệt.
4. Chạy M2-04 và M2-05 khi backend/app demo sẵn sàng.

Tổng effort dự kiến: 17–27 giờ làm việc, chưa tính thời gian chờ backend hoặc sửa lỗi.

## Báo cáo cuối mỗi buổi
- Task đang làm và trạng thái.
- Việc đã hoàn thành, link/path đầu ra.
- Kết quả kiểm chứng thực tế.
- Blocker cần lead hỗ trợ.
- Việc tiếp theo.
