# Kế hoạch ship Lịch dòng tiền và Phanh Tay

Ngày lập 02/12/2026. Baseline là `main` tại `9781e7fd56cd547ad6acff8e02ffd7dad5c3fa47`. Người dùng đã cho phép triển khai cả hai feature vào app hiện tại với dữ liệu mẫu trước. Trạng thái triển khai và kết quả chạy thực tế được ghi tại `reports/cashflow/verification.json`; kế hoạch này giữ cả các mốc tích hợp dài hạn chưa nằm trong bản local.

Ship theo thứ tự dữ liệu dòng tiền, dự báo và lịch, AI nhập liệu, Phanh Tay, rồi nhắc nợ và vòng phản hồi. Bản đầu lấy app Ví Mầm web hiện tại làm nền, giữ nhận diện, bố cục và các luồng đang hoạt động. Việc đọc dữ liệu MoMo, quan sát đơn hàng từ ứng dụng khác và gửi nhắc nợ thực tế cần các tích hợp được cấp quyền.

## Phạm vi và nền hiện có

App hiện có Expo React Native web, Fastify và SQLite, với bảng `accounts`, `transfers` và sáu route API. Luồng xác nhận gọi `api.send`, backend xử lý chuyển tiền trong transaction và có idempotency. Chưa có nguồn dữ liệu hóa đơn, khoản nợ, lịch lương, checkout mua hàng, hành vi livestream hoặc model AI.

Kết quả baseline đã lưu gồm 13 Node, 18 Playwright và 10 probe. Đây là bằng chứng của bản đã bàn giao, không phải kết quả cho hai feature mới.

| Nội dung brief | Bản web đầu tiên | Điều kiện để hoàn thiện tích hợp thực tế |
| --- | --- | --- |
| Giao dịch | Adapter đọc ledger hiện có và dữ liệu giả có nguồn rõ ràng | Quyền đọc lịch sử giao dịch từ hệ thống cung cấp dữ liệu |
| Hóa đơn và trả góp | Nhập lịch, chu kỳ, ngày đến hạn và các kỳ trả còn lại | Nguồn hóa đơn và trạng thái thanh toán được cấp quyền |
| Chia tiền nhóm | Nhập phần mỗi người phải trả, liên kết vào khoản nợ | Nguồn chia nhóm và định danh đối tác được cấp quyền |
| Nợ trong chat | Dán đoạn chat, AI tạo đề xuất, người dùng xác nhận | Connector chat và sự đồng ý phù hợp với kênh đó |
| Nhận diện định kỳ | Đề xuất từ lịch sử đủ dài, cho sửa hoặc từ chối | Lịch sử có người nhận hoặc merchant, ngày và số tiền đáng tin cậy |
| Lịch và ngân sách | Dự báo theo ngày đến trước kỳ lương | Dữ liệu cập nhật, phân biệt đã xác nhận và dự kiến |
| Tự nhắc người nợ | Hàng đợi nhắc trong app, soạn nháp, adapter gửi giả lập | Kênh gửi, người nhận xác minh và quy tắc tự động đã được người dùng cho phép |
| Phanh tại thanh toán | Điểm kiểm tra trước checkout mua hàng trong app, với adapter thanh toán local | Điểm nối hợp lệ trước khi giao dịch được cam kết trong checkout thật |
| Livestream và flash sale | Context nhập hoặc fixture có provenance; đo hành vi trong checkout do app sở hữu | Sự kiện từ merchant hoặc host app, không suy ra từ thao tác không quan sát được |
| Học từ phản hồi | Lưu bỏ món, trả hàng, không dùng và lý do; đưa phản hồi rõ ràng vào hồ sơ sở thích | Dữ liệu dọc thời gian và đánh giá model trước khi tuyên bố cá nhân hóa tốt hơn |

Không coi việc tích hợp API thanh toán merchant là quyền truy cập toàn bộ lịch sử ví cá nhân. Kết nối MoMo là một đầu việc sản phẩm và tích hợp riêng, không lấy từ việc phân tích APK.

## Quy tắc tiền và thời gian

### Ngân sách phải chịu được các ngày đến hạn

Công thức bình quân trong brief là thông tin tham khảo. Nó có thể bỏ qua thời điểm thu tiền. Ví dụ số dư 1 triệu, hóa đơn 1,5 triệu đến ngày 5 và khoản thu 2 triệu ngày 10 vẫn thiếu tiền ngày 5, dù tổng đến cuối kỳ dương.

Đề xuất tính một mức chi tùy ý đều mỗi ngày, bị giới hạn bởi ngày chặt nhất trong kỳ.

```text
N = số ngày từ hôm nay đến ngày trước kỳ lương
B(j) = số dư khả dụng hiện tại
       + thu đã xác nhận đến bước thời gian j
       − các khoản phải trả đã xác nhận đến bước j
A(k) = min_j [B(j) − dự phòng(j)] trong ngày k
       kể cả bước đầu ngày, cuối ngày và từng lần thu hoặc chi

ngân sách mỗi ngày = max(0, min_k floor(A(k) / k)), k = 1..N
```

Tiền dùng số nguyên VND, kiểm tra giới hạn số nguyên an toàn trước cộng dồn. Dự báo theo múi giờ Việt Nam. Sắp sự kiện theo thời điểm được xác nhận; khi chỉ biết ngày, đặt chi bắt buộc trước thu và giả sử chi tùy ý diễn ra đầu ngày. Vì vậy phải kiểm tra từng bước trong ngày, không chỉ số dư cuối ngày. Ngày lương hôm nay hoặc đã qua cần cập nhật kỳ kế tiếp trước khi chia.

Khoản nợ được hứa trả và các khoản AI mới đoán nằm trong kịch bản dự kiến. Chúng chưa làm tăng ngân sách cơ sở. Khoản thu người dùng đưa vào kịch bản cơ sở vẫn được ghi rõ nguồn và ngày dự kiến, không phải cam kết của hệ thống.

Nếu kế hoạch đã thiếu tiền, hiển thị ngân sách 0 và ngày thiếu. Phân biệt thiếu tiền thực trả với việc xuống dưới mức dự phòng.

### Một khoản tiền có một danh tính kế toán

- Khoản thanh toán thực tế liên kết với kỳ hóa đơn hoặc khoản nợ tương ứng, tránh vừa trừ số dư vừa trừ lịch phải trả thêm lần nữa.
- Khoản thu nợ đánh dấu khoản phải thu đã nhận, không tạo hai nguồn thu.
- Mẫu định kỳ và từng kỳ phát sinh có ID riêng. Sửa lịch không nhân đôi các kỳ cũ.
- Tổng các phần chia nhóm đúng tổng tiền bằng số nguyên VND, có quy tắc phân bổ phần dư.
- Chuyển giữa tài khoản cùng chủ cần phân biệt với chi tiêu. Model dữ liệu có chủ tài khoản rõ ràng trước khi hỗ trợ trường hợp này.
- Đơn đã nằm trong kế hoạch được thay thế hoặc liên kết khi thanh toán, thay vì cộng thêm một khoản chi giống nhau.
- Yêu cầu hoàn hàng là phản hồi hoặc khoản thu dự kiến. Chỉ hoàn tiền đã ghi nhận mới tăng số dư thực tế.

## Thiết kế trải nghiệm

Giữ năm tab đáy và 15 màn hiện có. Thêm điểm vào Trợ lý dòng tiền trên Trang chủ, gồm số tiền còn có thể chi hôm nay, số ngày đến lương và sự kiện gần nhất. Không thiết kế lại toàn bộ app trong đợt này.

| Vùng giao diện mới | Nội dung và thao tác |
| --- | --- |
| Thiết lập kế hoạch | Kỳ lương, mức dự phòng, khoản thu và chi bắt buộc |
| Lịch dòng tiền | Lịch hoặc agenda, số dư cuối ngày, phải thu, phải trả và ngày thiếu |
| Chi tiết khoản | Nguồn, trạng thái, ngày, chu kỳ, sửa, xác nhận đã thu hoặc đã trả |
| Duyệt đề xuất AI | Trích đoạn làm căn cứ, thông tin đã hiểu, trường chưa rõ, sửa và xác nhận |
| Kiểm tra khoản mua | Giá, kế hoạch liên quan, nguồn context và hậu quả lên dòng tiền |
| Sheet Phanh Tay | Hậu quả cụ thể cùng ba chọn lựa Để dành 48 giờ, Vẫn mua, Bỏ đơn |
| Khoản đã để dành | Mốc 48 giờ, giá đã ghi nhận, xem lại và bỏ món |
| Nhắc nợ và phản hồi | Nhắc đến hạn, nội dung nháp, lịch sử gửi và phản hồi sau mua |

Ở 360 px, ưu tiên agenda nếu lưới tháng không giữ được vùng bấm 48 px. Giữ 0 tràn ngang ở cấp trang, thao tác Back rõ ràng và hành vi bàn phím phù hợp. Copy tiếp tục dùng nhận diện Ví Mầm và không đưa các nhãn prototype đã bỏ trở lại giao diện.

Để dành 48 giờ lưu ý định và tạo lịch nhắc xem lại. Chức năng này không tự mua sau 48 giờ, không hứa giữ giá hoặc tồn kho. Đóng sheet quay về checkout và không tự quyết định thay người dùng.

## Kiến trúc bổ sung

Mở rộng backend bằng các module `cashflow`, `extraction`, `handbrake` và `reminders`. Tách component và state của hai feature khỏi file điều phối app hiện tại. Giữ ledger và API chuyển tiền đang hoạt động làm nguồn số dư, không tạo một bản số dư song song.

```mermaid
flowchart LR
  A[Nguồn dữ liệu và chat] --> B[Đề xuất có nguồn]
  B --> C[Người dùng xác nhận]
  C --> D[Lịch thu chi chuẩn hóa]
  D --> E[Engine dự báo theo ngày]
  E --> F[Lịch và ngân sách]
  E --> G[So trước và sau khoản mua]
  H[Context và phản hồi mua] --> I[Điểm bốc đồng]
  G --> J[Quy tắc hai điểm cùng cao]
  I --> J
  J --> K[Quyết định của người dùng]
  K --> H
```

| Nhóm dữ liệu | Trường và trách nhiệm chính |
| --- | --- |
| Kế hoạch | Account hoặc owner, payday, reserve, timezone và revision |
| Nghĩa vụ tiền | Thu hoặc chi, số tiền, ngày, trạng thái, độ chắc chắn, source ID, liên kết settlement |
| Định kỳ và nợ | Chu kỳ, kỳ phát sinh, người liên quan, khoản gốc, phần chia và lịch trả |
| Đề xuất AI | Kết quả có kiểu dữ liệu, source span, trường chưa rõ và trạng thái người dùng xác nhận |
| Khoản mua | Merchant hoặc đối tác, giá, checkout ID, planned-item ID và context có provenance |
| Đánh giá | Plan revision, snapshot số dư, hai điểm, lý do, model hoặc policy version, chênh lệch dự báo |
| Quyết định và phản hồi | Để dành, tiếp tục hoặc bỏ, thời hạn, phản hồi có lý do và thời gian |
| Nhắc nợ | Quy tắc được cho phép, người nhận, kênh, outbox, dedupe key, trạng thái gửi |

Migration SQLite bổ sung phải chạy lại an toàn và giữ được dữ liệu cũ. Reset khôi phục cả dữ liệu của feature mới. Các kiểm tra schema cần bao phủ migration mới bên cạnh schema ledger nền.

Nhóm API đề xuất gồm cài đặt kế hoạch, CRUD lịch thu chi, duyệt đề xuất, lấy forecast, trích xuất chat, preview khoản mua, lưu quyết định, feedback và quản lý nhắc nợ. Chốt JSON Schema ở mốc đầu, có account scope và idempotency cho các thao tác ghi.

Khi Vẫn mua, một SQLite transaction phải kiểm tra trạng thái checkout, số dư và revision của kế hoạch, ghi ledger, liên kết settlement rồi lưu quyết định cùng kết quả idempotency. Mỗi `checkoutId` chỉ được commit một lần, kể cả hai request dùng hai idempotency key khác nhau. Cùng key nhưng payload khác bị từ chối. Checkout ID được server cấp, gắn với tài khoản và giữ qua retry hoặc reload.

Preview cũ trả trạng thái cần tính lại. Không gọi model AI trong transaction SQLite. Với provider thanh toán ngoài hệ thống, dùng payment intent, outbox, idempotency và đối soát trạng thái để xử lý bất định; không hứa atomicity xuyên SQLite và provider. P2P thông thường không mặc định bị coi là mua bốc đồng.

## Phân công cho AI và engine tính toán

AI đề xuất thông tin nợ, người liên quan, ngày, số tiền và tín hiệu định kỳ. Kết quả phải có schema, nguồn và phần chưa chắc chắn. Thiếu người trả hoặc ngày hẹn thì hỏi lại, không tự điền. Người dùng xác nhận trước khi đề xuất trở thành khoản thu chi.

Engine xác định số dư theo ngày, ngân sách, ngày thiếu và chênh lệch sau mua. Các con số trên cảnh báo phải lấy trực tiếp từ engine. Model chỉ có thể diễn đạt lại các trường đã tính.

Nhà cung cấp model nằm sau adapter phía server. Structured output hỗ trợ ràng buộc định dạng, nhưng vẫn cần kiểm tra nghiệp vụ, xử lý từ chối, kết quả thiếu và lỗi API. Đây là cách dùng được mô tả trong [tài liệu Structured Outputs](https://developers.openai.com/api/docs/guides/structured-outputs). Chưa chọn nhà cung cấp hoặc model cụ thể.

Chốt provider, ngân sách và cấu hình key an toàn ở P0. Phần AI của P3 và P4 chỉ được nghiệm thu khi đã chạy model thật qua adapter. Fixture và rule baseline dùng để kiểm thử, không thay thế bằng chứng đã tích hợp AI. Khi chưa cấu hình model, nhập tay vẫn dùng được và trạng thái AI được ghi đúng là chưa sẵn sàng.

Chat là dữ liệu đầu vào không đáng tin cậy. Nội dung chat không được trở thành lệnh chuyển tiền, thay đổi chính sách hay gửi tin. Chỉ gửi phần dữ liệu cần thiết sang provider đã chọn, quản lý key ở server, có cơ chế xóa dữ liệu nguồn. Với dữ liệu thật cần chốt consent, thời hạn lưu và chính sách provider trước pilot.

## Quy tắc Phanh Tay và học phản hồi

Điểm vỡ kế hoạch là quy tắc giải thích được từ chênh lệch forecast. Điểm bốc đồng 0 đến 100 là chỉ số đánh giá, không mặc định là xác suất hối hận. Chỉ dùng các tín hiệu thực sự quan sát được hoặc được khai báo, phân biệt context thiếu với context có giá trị 0.

```text
show_brake = high(plan_disruption) AND high(impulse)
```

Ngưỡng là cấu hình có version, cần hiệu chỉnh trên tập đánh giá trước thử nghiệm người dùng. Với khoản đã lên kế hoạch, thay sự kiện dự kiến bằng khoản mua ở ngày và giá thực tế rồi tính lại forecast. Khớp đúng giá và thời điểm sẽ tránh ghi chi hai lần. Mua sớm vẫn có thể làm thiếu tiền dù giá không đổi, nên không được miễn đánh giá chỉ vì có planned-item ID. Chỉ bật Phanh Tay khi kết quả vẫn thỏa điều kiện AND.

Thiếu context hoặc AI timeout trả trạng thái không đủ dữ liệu, không tự tạo điểm cao. Cảnh báo thiếu tiền của Lịch dòng tiền vẫn hoạt động độc lập. Người dùng giữ lựa chọn tiếp tục theo quy tắc thanh toán hiện có.

Lưu riêng hành động bỏ đơn, yêu cầu trả hàng, hoàn tiền đã nhận, không dùng và lý do hối hận. Trả hàng do lỗi sản phẩm không tự trở thành nhãn mua bốc đồng. Việc hủy sau khi thấy cảnh báo chịu ảnh hưởng của chính cảnh báo, nên không tự coi đó là ground truth.

Bản đầu cá nhân hóa bằng phản hồi người dùng đã xác nhận và lịch sử quyết định có nguồn. Model học từ dữ liệu và tự điều chỉnh ngưỡng là mốc sau, cần tập đánh giá theo thời gian, người dùng không bị rò giữa train và test, kiểm tra độ hiệu chỉnh và khả năng rollback. Không hứa tháng sau tốt hơn khi chưa đo.

Nhắc nợ tự động chỉ bật theo quy tắc người dùng cho phép, với đúng khoản, người nhận xác minh và kênh gửi. Kiểm tra lại tình trạng đã trả ngay trước khi gửi, giới hạn tần suất, giờ yên lặng và nút tắt. Bản local kiểm chứng qua outbox và adapter giả lập; gửi đến người thật cần tích hợp riêng. Server local dừng thì lịch chạy nền cũng dừng.

## Các mốc triển khai

Ước lượng dưới đây là ngày công cho một fullstack developer có QA hỗ trợ bán thời gian, chưa tính chờ quyền dữ liệu hoặc tích hợp đối tác. Tổng khoảng 20 đến 30 ngày công cho bản web đầu tiên, khoảng 4 đến 6 tuần làm việc. Cần điều chỉnh sau khi chốt deadline, team và provider AI.

| Mốc | Công việc | Điều kiện chuyển mốc | Ngày công |
| --- | --- | --- | --- |
| P0 | Chốt phạm vi V1, contract dữ liệu, fixture tiền, UX và định nghĩa hai điểm cao | Mọi input có nguồn hoặc trạng thái thiếu; thống nhất preview khác thanh toán thật | 1–2 |
| P1 | Migration, lịch lương, dự phòng, khoản thu chi, trả góp và chia nợ | Migration, reset, settlement và chống đếm trùng đúng | 3–4 |
| P2 | Engine forecast, ngân sách và UI lịch | Các fixture số tiền và ngày thiếu đúng, sửa lịch cập nhật ngay | 4–6 |
| P3 | AI trích xuất chat và đề xuất định kỳ, màn duyệt đề xuất | Có source span, sửa được, không ghi tự động khi còn mơ hồ | 3–5 |
| P4 | Checkout adapter, context, so trước sau, hai điểm và sheet Phanh Tay | Đúng bảng AND, planned purchase, stale preview và Vẫn mua không ghi lặp | 4–6 |
| P5 | Để dành 48 giờ, outbox nhắc nợ và feedback cá nhân | Reload và restart giữ trạng thái, đã trả thì ngừng nhắc, feedback có provenance | 3–4 |
| P6 | QA toàn luồng, đánh giá AI, hiệu năng, gallery và release | Hồi quy nền, các contract mới và điều kiện ship đều đạt | 2–3 |

P2 tạo lát cắt đầu có thể dùng để đánh giá giá trị Lịch dòng tiền. P4 tạo lát cắt đủ hai feature để trình diễn từ dữ liệu vào đến quyết định mua. Tự gửi qua kênh thật và model học cá nhân hóa được nghiệm thu riêng khi có tích hợp và dữ liệu phù hợp, không tính giả lập là đã hoàn thành production.

| Mốc sau bản web đầu | Công việc để đủ phạm vi dài hạn | Điều kiện ship |
| --- | --- | --- |
| P7 Cá nhân hóa được đánh giá | Tập phản hồi có lý do, chia dữ liệu theo thời gian, baseline model chung, điều chỉnh theo người dùng và model registry | Đánh giá cảnh báo đúng hoặc phiền ở cùng mức phát hiện rủi ro, có ngưỡng chấp nhận chốt trước và rollback. Chỉ tuyên bố cải thiện khi đo được |
| P8 Kết nối production | Dữ liệu MoMo được cấp quyền, nguồn hóa đơn hoặc chia nhóm, sự kiện checkout và kênh nhắc nợ thực, auth và phân tách người dùng | Contract và quyền tích hợp được xác nhận, consent và lưu dữ liệu phù hợp, end-to-end trên sandbox hợp lệ trước pilot |

P7 cần dữ liệu phản hồi đủ tin cậy, P8 phụ thuộc đối tác và hạ tầng. Chưa có căn cứ để đưa thời hạn cam kết cho hai mốc này vào 20 đến 30 ngày công của bản web đầu.

## Tiêu chí kiểm chứng và điều kiện ship

| Ca bắt buộc | Kết quả cần đạt |
| --- | --- |
| Ngày 2 số dư 1 triệu, ngày 5 trả 1,5 triệu, ngày 10 thu 2 triệu, lương ngày 12 | Báo thiếu ít nhất 500 nghìn ngày 5 dù tổng cuối kỳ dương |
| Số dư 1 triệu, cùng ngày chi 1,5 triệu trước rồi thu 2 triệu | Phát hiện thiếu 500 nghìn giữa ngày dù số dư cuối ngày dương |
| Ngày 2 số dư 1 triệu, ngày 5 tiền phòng 900 nghìn, không khoản khác hoặc dự phòng, lương ngày 12 | Ngân sách đều là 10 nghìn/ngày cho 10 ngày trước lương |
| Thêm đơn 450 nghìn vào fixture tiền phòng trên | Sau mua thiếu đúng 350 nghìn ngày 5, gắn cảnh báo với khoản phòng |
| Kế hoạch vốn đã thiếu trước mua | Nêu phần thiếu cũ và mức tăng do đơn mới, không quy toàn bộ cho đơn mới |
| Số dư 500 nghìn, chi bắt buộc 300 nghìn, dự phòng 100 nghìn, mua thêm 150 nghìn | Số dư còn 50 nghìn, thiếu dự phòng 50 nghìn; không gọi là thiếu tiền trả khoản chi bắt buộc |
| Số dư 1,2 triệu, phòng 900 nghìn ngày 5, thu 1 triệu ngày 8, đơn 600 nghìn đã định mua ngày 10 nhưng mua ngày 2 | Phát hiện thiếu 300 nghìn ngày 5 dù đơn đúng giá, Phanh Tay vẫn theo bảng AND |
| Nợ hứa trả chưa xác nhận | Chỉ đổi kịch bản dự kiến |
| Thu nợ, thanh toán hóa đơn, sửa định kỳ, retry và hai yêu cầu đồng thời | Không cộng hoặc trừ trùng, không làm sai tổng ledger |
| Trả góp và chia nhóm có phần dư | Đúng tổng từng kỳ và từng người, có quy tắc làm tròn rõ ràng |
| Hai điểm thấp/thấp, thấp/cao, cao/thấp, cao/cao | Chỉ trường hợp cao/cao bật Phanh Tay |
| Đơn đã lên kế hoạch, context thiếu, AI lỗi | Không suy diễn bốc đồng hoặc tạo cảnh báo sai căn cứ |
| Số dư hoặc kế hoạch thay đổi sau preview | Tính lại trước khi ghi nhận lựa chọn thanh toán |
| Hai lệnh commit cho cùng checkout, dùng cùng hoặc khác idempotency key | Chỉ ghi một giao dịch và một settlement, payload xung đột bị từ chối |
| Để dành, reload, restart, hết 48 giờ | Giữ quyết định và lịch xem lại, không tự mua |
| Khoản nợ đã trả, job retry hoặc restart | Không nhắc đã trả hoặc gửi trùng |
| Chat mơ hồ hoặc chứa lệnh chèn | Trả đề xuất cần xác nhận, không thực hiện lệnh trong chat |
| Hủy, hoàn hàng do lỗi và phản hồi không dùng | Phân loại đúng feedback, chỉ cập nhật tiền khi settlement thực sự xảy ra |

Giữ 13 Node, 18 Playwright và 10 probe nền, bổ sung kiểm thử cho contract mới thay vì hạ assertion cũ. Có screenshot thật cho các trạng thái mới ở 360, 390 và 412 px, 0 tràn ngang, không lỗi điều hướng và không lỗi P0/P1 chưa xử lý. Kiểm tra account scope, SQL transaction, timeout, retry, trạng thái rỗng và khởi động lại.

Tập đánh giá AI có ca đúng, mơ hồ và không có nợ; theo dõi sai người, sai chiều nợ, sai tiền, sai ngày, tự bịa trường và mức cần người dùng sửa. Chốt ngưỡng chấp nhận cùng bộ dữ liệu ở P0, không tự gán một tỷ lệ chính xác cao khi chưa chạy.

Tốc độ cần đo riêng cho forecast, preview và extraction trên bộ dữ liệu đã chốt. Preview tiền không phụ thuộc độ trễ model, UI có trạng thái đang phân tích và lựa chọn tiếp tục khi tín hiệu AI không sẵn sàng. Mọi API bên ngoài có timeout và giới hạn chi phí cấu hình.

Đưa hai feature sau feature flag. Phát hành thử Lịch dòng tiền trước, chạy chấm điểm bốc đồng ở chế độ chỉ ghi nhận để đánh giá, rồi mới bật cảnh báo cho phạm vi đã chọn. Có khả năng tắt AI hoặc Phanh Tay mà các luồng ví cũ tiếp tục hoạt động.

## Đo giá trị sau khi có người dùng

Đo mức người dùng sửa đề xuất, sai số forecast theo từng ngày, nghĩa vụ đến hạn được đáp ứng, cảnh báo bị cho là không liên quan, số cảnh báo mỗi checkout, quyết định sau 48 giờ và phản hồi hối hận có lý do. Phân biệt sai do model, khoản thu không đến và giao dịch chưa được nhập.

Các mục giảm thiếu tiền, giảm hối hận, giảm hoàn hàng và giữ tiền trong hệ sinh thái là giả thuyết sản phẩm. Kiểm chứng trên dữ liệu pilot và đối chứng phù hợp; không suy ra hiệu quả từ việc người dùng bấm Bỏ đơn.

## Quyết định còn cần chốt

1. Mục tiêu bản đầu là web local, web có AI API thật hay tích hợp MoMo production.
2. Deadline, số người thực hiện và ngân sách inference.
3. Nguồn dữ liệu, kênh nhắc nợ và quyền truy cập có sẵn.
4. Provider AI, quy tắc lưu hoặc xóa chat, và tiêu chí đánh giá ban đầu.

Tài liệu tham khảo cho giai đoạn tích hợp gồm [MoMo Payment API](https://developers.momo.vn/v3/vi/docs/payment/api/wallet/onetime/) cho luồng thanh toán đối tác và [Structured Outputs](https://developers.openai.com/api/docs/guides/structured-outputs) cho kết quả model có schema. Các nguồn này không xác nhận quyền đọc dữ liệu ví cá nhân cho dự án.
