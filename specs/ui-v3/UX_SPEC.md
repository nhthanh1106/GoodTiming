# Ví Mầm DEMO V3 · Đặc tả UI-CP02

Bản thiết kế Web First để duyệt trước khi triển khai. Chín wireframe thể hiện trạng thái mặc định và dữ liệu demo minh họa. Các biến thể tải, rỗng, lỗi, bàn phím và xác nhận được mô tả ở từng màn hình.

## Căn cứ bố cục

- **Quan sát công khai.** Đã xem trực tiếp bốn ảnh của nhà phát hành trong luồng hướng dẫn chuyển tiền, đối chiếu nội dung các bước và hai FAQ. Ảnh cho biết nhóm thành phần và thứ tự nhìn thấy ở thời điểm nguồn chụp. Build của cả bốn ảnh là UNKNOWN. FAQ chứng minh hành vi có mô tả, với phạm vi từng bài.
- **Bằng chứng trong APK.** Tên lớp ứng viên cho Trang chủ và Lịch sử có trong DEX. XML mẫu, theme khai báo và dấu vết Compose/RN của UI-CP01 chưa ánh xạ được đến chín cây nghiệp vụ. Bố cục trong build 51800 vẫn UNKNOWN cho cả chín màn.
- **Suy luận và thiết kế.** Sắp xếp thông tin chính trước hành động và nhóm phụ là suy luận thiết kế từ các mẫu công khai. Toàn bộ vị trí, kích cỡ, tên, biểu tượng, dữ liệu, bố cục V3 và cách đưa chúng vào demo là DEMO_DESIGN. Nhận diện riêng dùng nền sáng, mực đậm và xanh lá. Màu, hình họa và tên thương hiệu từ ảnh nguồn nằm ngoài bản thiết kế.

| ID | Vị trí và nội dung quan sát | Nguồn |
| --- | --- | --- |
| P01 | Màn hình minh họa có tìm kiếm và chuông ở đầu, khuyến mãi, lối tắt, vùng số dư, lưới tính năng và đề xuất. Thứ tự chỉ được quan sát trong ảnh công khai. | [Ảnh hướng dẫn của MoMo, bước 1](https://homepage.momocdn.net/img/momo-upload-api-231122134940-638362577802048608.png) |
| P02 | Ảnh đặt ô tìm kiếm ở đầu, tiếp theo là nhóm bộ lọc, người nhận đề xuất và danh sách. Dữ liệu danh bạ trong ảnh thuộc hệ thống nguồn. | [Ảnh hướng dẫn của MoMo, bước 3](https://homepage.momocdn.net/img/momo-upload-api-231122134959-638362577992610789.png) |
| P03 | Người nhận ở đầu, số tiền nổi bật, lời nhắn ở dưới và hành động chính ở đáy. | [Ảnh hướng dẫn của MoMo, bước 4](https://homepage.momocdn.net/img/momo-upload-api-231122135003-638362578037320251.png) |
| P04 | Ảnh có vùng nguồn tiền và vùng chi tiết giao dịch, trong đó có người nhận, số tiền và lời nhắn. CTA cuối không được dùng để kết luận vị trí từ ảnh này. | [Ảnh hướng dẫn của MoMo, bước 5](https://homepage.momocdn.net/img/momo-upload-api-231122135008-638362578082308044.png) |
| P05 | FAQ mô tả xác minh bằng thông báo, số dư hoặc lịch sử và nêu chuông ở vùng trên của Trang chủ. Cây màn hình kết quả chưa được quan sát. | [FAQ MoMo về kết quả](https://www.momo.vn/hoi-dap/lam-the-nao-de-biet-giao-dich-da-thanh-cong) |
| P06 | FAQ mô tả Trang chủ → Lịch sử → chọn giao dịch → Chi tiết. Bố cục tìm kiếm, bộ lọc và các trường chi tiết chưa được xác lập từ FAQ. | [FAQ MoMo về lịch sử và chi tiết](https://www.momo.vn/hoi-dap/khi-chuyen-tien-neu-gap-su-co-va-nguoi-nhan-khong-nhan-duoc-toi-phai-lam-sao) |
| P07 | Bước 1–5 xác nhận thứ tự chức năng từ Trang chủ, chọn người nhận, nhập tiền/lời nhắn, chọn nguồn và xác nhận. | [Hướng dẫn chính thức về luồng chuyển](https://www.momo.vn/chuyen-nhan-tien) |
| A01 | CP04-F04 ghi nhận HomeScreenKt và TransactionHistoryScreenKt ở classes5.dex của base. Giá trị chỉ ở mức tên ứng viên. | [Tên lớp ứng viên trong APK](../../reports/cp04/evidence.jsonl) |
| A02 | UI01-E04 là XML AppCompat mẫu và theme khai báo. UI01-E06 là một phương thức đổi chủ đề dùng Compose. UI01-E07/E08 giới hạn phần RN và cây runtime. Chưa có giao cắt widget cụ thể với chín màn nghiệp vụ. | [Giới hạn kiểm kê APK UI-CP01](../../reports/ui-cp01/ui-resource-analysis.md) |
| V2 | Các P0 và luồng đã có của bản demo. Ảnh V2 từng màn có trong screen-inventory.json. | [Traceability và UX của Ví Mầm V2](../v2/traceability-matrix.json) |
| D01 | Quyết định bố cục và hành vi cho ví mô phỏng, dùng dữ liệu demo và API V2. | [Đặc tả giao diện riêng của Ví Mầm](UX_SPEC.md) |

## Quy tắc dùng chung

Khung tham chiếu 390 px, thiết kế co theo 360, 390 và 412 px. Dành tối thiểu 48 px cho mục tương tác ở bản triển khai. Nội dung cuộn dọc, header rõ nhãn DEMO, footer chừa khoảng an toàn và không che lỗi hoặc trường khi bàn phím mở. Nút quay lại hiển thị trên màn con, giữ dữ liệu bản nháp hoặc bộ lọc theo quy tắc từng màn. Tab xuất hiện ở Trang chủ, Lịch sử, Hồ sơ, Kết quả và Chi tiết như phạm vi V2. Bản web dùng thứ tự tab và focus có thể thấy, thông báo live cho trạng thái tải/lỗi và nhãn truy cập cho các nút biểu tượng. Kiểm tra thật tại checkpoint triển khai.

Các panel tìm tính năng và thông báo ở Trang chủ là trạng thái trong màn, giữ phạm vi chín màn. Tìm tính năng nối đến các tác vụ demo đã có. Thông báo hiển thị kết quả giao dịch đã nhận trong phiên hiện tại và có trạng thái rỗng. Tấm ưu đãi minh họa chỉ hướng dẫn thực hành. Lưới bốn ô lần lượt đi tới chọn người nhận, lịch sử, hồ sơ, reset. Gợi ý dẫn tới lịch sử. Các đích này dùng hành vi và dữ liệu demo, lưu trong phía giao diện khi cần.

## 1. Trang chủ

Vào nhanh tác vụ, xem số dư và tìm tính năng demo. **P0** P0-01, P0-02, P0-03, P0-12.

- **Phân cấp.** AppBar, SearchTrigger và NoticeTrigger ở trên. BalanceSummary → QuickActionRow → PromoCard → ServiceGrid → RecommendationCard trong vùng cuộn. TabBar ở đáy.
- **Điều hướng.** Tổng quan ↔ Lịch sử/Hồ sơ. Chuyển tiền → Người nhận. Tìm tính năng và Thông báo mở panel trong Trang chủ, đóng bằng nút Đóng hoặc Back. Reset nằm trong Hồ sơ và lối quản lý dữ liệu ở Trang chủ.
- **Trạng thái và tương tác.** Cuộn dọc, không cuộn ngang. Tìm tính năng demo theo nhãn không dấu, có rỗng. Thông báo trong phiên có rỗng và mở kết quả đã ghi nhận trong phiên. Khi tải/lỗi số dư, khóa tác vụ cần tài khoản và có Thử lại. Nội dung khuyến mãi mẫu và đề xuất có đích thật trong demo.
- **Căn cứ.** [A01](../../reports/cp04/evidence.jsonl) · [A02](../../reports/ui-cp01/ui-resource-analysis.md) · [P01](https://homepage.momocdn.net/img/momo-upload-api-231122134940-638362577802048608.png) · [P05](https://www.momo.vn/hoi-dap/lam-the-nao-de-biet-giao-dich-da-thanh-cong) · [P07](https://www.momo.vn/chuyen-nhan-tien). Các vùng lấy gợi ý từ nguồn công khai được gắn theo từng component trong cây.
- **Khi duyệt.** Xem được số dư và hành động Chuyển tiền ngay ở đầu. Tại 360/390/412 px, lưới co đều và cuộn tới đề xuất. Kiểm tra từng lối tắt có đích thật.

[Wireframe](wireframes/01-home.png) · [Ảnh V2](../../screenshots/cp11/01-home.png)

## 2. Danh sách người nhận

Tìm và chọn tài khoản seed khác tài khoản đang gửi. **P0** P0-02, P0-04.

- **Phân cấp.** StepBar → SearchField → khu vực người nhận demo → RecipientRows trong vùng cuộn.
- **Điều hướng.** Trang chủ → Người nhận → Nhập số tiền. Back về Trang chủ. Chọn một dòng mới chuyển bước, giữ truy vấn nếu quay lại từ Nhập số tiền.
- **Trạng thái và tương tác.** Tìm không dấu theo tên hoặc mã, loại tài khoản đang gửi. Danh sách cuộn dọc khi dài. Hiện riêng không có người nhận và không khớp. Giữ hàng đủ cao khi bàn phím mở.
- **Căn cứ.** [A02](../../reports/ui-cp01/ui-resource-analysis.md) · [P02](https://homepage.momocdn.net/img/momo-upload-api-231122134959-638362577992610789.png) · [P07](https://www.momo.vn/chuyen-nhan-tien). Các vùng lấy gợi ý từ nguồn công khai được gắn theo từng component trong cây.
- **Khi duyệt.** Tìm `binh` thấy `Bình Trần`. Không hiển thị tài khoản gửi. Quay lại từ bước nhập tiền giữ truy vấn.

[Wireframe](wireframes/02-recipient.png) · [Ảnh V2](../../screenshots/cp11/03-recipient.png)

## 3. Nhập số tiền

Nhập số VND nguyên dương và lời nhắn tùy chọn. **P0** P0-02, P0-05.

- **Phân cấp.** StepBar → RecipientSummary → AmountField → NoteField, rồi ContinueButton ở vùng hành động.
- **Điều hướng.** Người nhận → Nhập số tiền → Xác nhận. Back về Người nhận. Từ Xác nhận quay lại để sửa, giữ bản nháp hiện tại.
- **Trạng thái và tương tác.** Cuộn phần form khi bàn phím mở, CTA vẫn tới được, không che lỗi. Tiền: số nguyên VND dương trong phạm vi an toàn. Lời nhắn tối đa 120 ký tự. Lỗi đặt cạnh trường và giữ giá trị đã nhập.
- **Căn cứ.** [A02](../../reports/ui-cp01/ui-resource-analysis.md) · [P03](https://homepage.momocdn.net/img/momo-upload-api-231122135003-638362578037320251.png) · [P07](https://www.momo.vn/chuyen-nhan-tien). Các vùng lấy gợi ý từ nguồn công khai được gắn theo từng component trong cây.
- **Khi duyệt.** Thử rỗng, 0, âm, chữ và số vượt phạm vi. Giá trị hợp lệ đi tiếp và giữ tiền/lời nhắn khi sửa.

[Wireframe](wireframes/03-amount.png) · [Ảnh V2](../../screenshots/cp11/04-amount.png)

## 4. Xác nhận giao dịch

Soát lại bản nháp trước khi gửi giao dịch giả. **P0** P0-02, P0-06.

- **Phân cấp.** StepBar → AmountSummary → TransferFacts gồm nguồn/người gửi, người nhận và lời nhắn → DemoNotice → ActionDock.
- **Điều hướng.** Nhập số tiền ↔ Xác nhận. Sửa thông tin về Nhập số tiền. Chỉ phản hồi gửi thành công mới sang Kết quả.
- **Trạng thái và tương tác.** Cuộn dọc khi lời nhắn dài. Khi gửi, khóa nút và điều hướng. Khi lỗi, hiển thị tại chỗ và cho thử lại với cùng khóa nếu payload không đổi. Đổi payload dùng khóa mới.
- **Căn cứ.** [A02](../../reports/ui-cp01/ui-resource-analysis.md) · [P04](https://homepage.momocdn.net/img/momo-upload-api-231122135008-638362578082308044.png) · [P07](https://www.momo.vn/chuyen-nhan-tien). Các vùng lấy gợi ý từ nguồn công khai được gắn theo từng component trong cây.
- **Khi duyệt.** Đọc được người gửi/nhận, tiền, lời nhắn. Thử nhấp liên tiếp và retry cùng payload, chỉ tạo một giao dịch.

[Wireframe](wireframes/04-confirm.png) · [Ảnh V2](../../screenshots/cp11/05-confirm.png)

## 5. Kết quả giao dịch demo

Cho biết giao dịch đã ghi nhận và cung cấp lối kiểm tra lịch sử. **P0** P0-02, P0-03, P0-07.

- **Phân cấp.** StatusHero → TransferFacts → ActionDock và tab của V2.
- **Điều hướng.** Sau xác nhận thành công → Kết quả. Xem lịch sử → Lịch sử và đặt lại truy vấn/lọc để thấy bản ghi mới. Về Tổng quan → Trang chủ.
- **Trạng thái và tương tác.** Cuộn dọc nếu nội dung dài. Kết quả chỉ xuất hiện sau khi API xác nhận. Lỗi làm mới số dư hiển thị riêng và không biến thành gửi thất bại. Tab và thao tác tuân theo khóa busy.
- **Căn cứ.** [A02](../../reports/ui-cp01/ui-resource-analysis.md) · [P05](https://www.momo.vn/hoi-dap/lam-the-nao-de-biet-giao-dich-da-thanh-cong). Các vùng lấy gợi ý từ nguồn công khai được gắn theo từng component trong cây.
- **Khi duyệt.** Thấy DEMO, số tiền và thời gian. Chọn Xem lịch sử thấy giao dịch vừa tạo. Lỗi refresh số dư không làm gửi lại.

[Wireframe](wireframes/05-result.png) · [Ảnh V2](../../screenshots/cp11/06-result.png)

## 6. Lịch sử giao dịch

Xem, tìm và lọc giao dịch theo tài khoản demo đang dùng. **P0** P0-02, P0-08, P0-09.

- **Phân cấp.** AppBar → AccountScope → HistorySearch → DirectionFilter → TransactionRows → TabBar.
- **Điều hướng.** Tổng quan/Tab/Kết quả → Lịch sử. Chạm giao dịch → Chi tiết. Back từ Chi tiết khôi phục truy vấn và bộ lọc của danh sách.
- **Trạng thái và tương tác.** Cuộn dọc danh sách. Từ khóa và chiều giao dịch kết hợp. Hai trạng thái rỗng cho dữ liệu trống và bộ lọc không khớp. Có loading, lỗi và Thử lại giữ điều kiện lọc.
- **Căn cứ.** [A01](../../reports/cp04/evidence.jsonl) · [A02](../../reports/ui-cp01/ui-resource-analysis.md) · [P05](https://www.momo.vn/hoi-dap/lam-the-nao-de-biet-giao-dich-da-thanh-cong) · [P06](https://www.momo.vn/hoi-dap/khi-chuyen-tien-neu-gap-su-co-va-nguoi-nhan-khong-nhan-duoc-toi-phai-lam-sao). Các vùng lấy gợi ý từ nguồn công khai được gắn theo từng component trong cây.
- **Khi duyệt.** Lọc Đã gửi/Đã nhận kết hợp tìm tên hoặc lời nhắn. Chi tiết quay lại giữ truy vấn. Thử lại giữ bộ lọc.

[Wireframe](wireframes/06-history.png) · [Ảnh V2](../../screenshots/cp11/07-history.png)

## 7. Chi tiết giao dịch

Xác nhận thông tin của một bản ghi đã chọn. **P0** P0-02, P0-10.

- **Phân cấp.** AppBar có Back → TransactionSummary → TransactionFacts → ReturnAction, giữ tab Lịch sử.
- **Điều hướng.** Lịch sử → Chi tiết. Back hoặc Về lịch sử quay về danh sách với từ khóa và bộ lọc cũ.
- **Trạng thái và tương tác.** Cuộn dọc và xuống dòng với lời nhắn dài. Có loading, lỗi/không xem được bản ghi và Thử lại cùng ID. Chỉ hiển thị dữ liệu trả về của bản ghi demo.
- **Căn cứ.** [A02](../../reports/ui-cp01/ui-resource-analysis.md) · [P06](https://www.momo.vn/hoi-dap/khi-chuyen-tien-neu-gap-su-co-va-nguoi-nhan-khong-nhan-duoc-toi-phai-lam-sao). Các vùng lấy gợi ý từ nguồn công khai được gắn theo từng component trong cây.
- **Khi duyệt.** Mở đúng bản ghi đang chọn. Thử lại truy vấn cùng ID và quay về đúng lịch sử trước đó.

[Wireframe](wireframes/07-detail.png) · [Ảnh V2](../../screenshots/cp11/08-detail.png)

## 8. Hồ sơ

Xem tài khoản đang dùng và đổi giữa tài khoản demo seed. **P0** P0-02, P0-03, P0-11, P0-12.

- **Phân cấp.** AppBar → ActiveProfile → AccountSelector → DataManagement → TabBar.
- **Điều hướng.** Tab Hồ sơ hoặc lối Đổi tài khoản ở Trang chủ → Hồ sơ. Đặt lại → Reset. Đổi tài khoản giữ màn Hồ sơ và cập nhật các tab theo tài khoản mới.
- **Trạng thái và tương tác.** Cuộn dọc. Hàng được chọn có chữ và trạng thái truy cập. Khóa thao tác khi đang tải. Tài khoản thiếu dữ liệu có trạng thái rỗng/lỗi dùng luồng thử lại tải tài khoản.
- **Căn cứ.** [A02](../../reports/ui-cp01/ui-resource-analysis.md). Bố cục màn này dựa trên chức năng V2 và DEMO_DESIGN.
- **Khi duyệt.** Đổi sang Bình và kiểm tra số dư, lịch sử theo Bình. Nhìn rõ tài khoản đang dùng và lối Reset.

[Wireframe](wireframes/08-profile.png) · [Ảnh V2](../../screenshots/cp11/02-profile.png)

## 9. Đặt lại dữ liệu demo

Xin xác nhận trước khi xóa giao dịch demo và khôi phục số dư seed. **P0** P0-02, P0-12.

- **Phân cấp.** AppBar có Back → ImpactSummary → ActionDock với Hủy trước và hành động phá hủy được phân biệt.
- **Điều hướng.** Từ Trang chủ hoặc Hồ sơ → Reset. Hủy/Back hoặc hoàn tất thành công quay về đúng nơi mở. Lúc đang gửi yêu cầu, khóa đóng và nhấp lặp.
- **Trạng thái và tương tác.** Cuộn dọc ở khung thấp. Có trạng thái xác nhận, đang đặt lại và lỗi có thể thử lại. Xóa lịch sử và phục hồi số dư chỉ sau khi API thành công.
- **Căn cứ.** [A02](../../reports/ui-cp01/ui-resource-analysis.md). Bố cục màn này dựa trên chức năng V2 và DEMO_DESIGN.
- **Khi duyệt.** Hủy giữ dữ liệu và quay đúng màn nguồn. Xác nhận xóa lịch sử demo, khôi phục số dư seed và quay đúng màn nguồn.

[Wireframe](wireframes/09-reset.png) · [Ảnh V2](../../screenshots/cp11/09-reset.png)

[Danh mục máy đọc](screen-inventory.json) · [Cây component](component-hierarchy.json) · [Điều hướng](navigation.mmd) · [So sánh V2 và đề xuất](gap-analysis.md)
