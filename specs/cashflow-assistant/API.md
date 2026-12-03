# API và phạm vi bản local — nâng cấp v2

Backend Fastify/SQLite hiện tại, chỉ dùng tài khoản và tiền mẫu. Không có xác thực, kết nối tài khoản MoMo, TikTok Shop hoặc hệ thống thanh toán thật. Chỉ chạy backend trên loopback; không mở bản API này ra Internet. Contract thực thi: `apps/backend/src/cashflow-types.ts`, `cashflow-store.ts`, `cashflow-routes.ts`.

## Endpoint

Prefix `/assistant/:account`, ví dụ `/assistant/A`. Đường dẫn trong bảng được nối vào prefix; GET trạng thái dùng đúng `/assistant/A`, không cần dấu `/` cuối. Các mutation thông thường trả `AssistantState`; ngoại lệ được ghi rõ.

| Method / đường dẫn | Payload và kết quả |
| --- | --- |
| GET tại prefix | Tổng số dư, số dư khả dụng, túi bảo vệ, lịch và forecast, bản kế hoạch đầu kỳ, đề xuất, checkout, model, nhắc local, cuộc gọi lương và merchant intent. `serverNow` là giờ ISO của server. |
| PUT `/plan` | `{payday?,reserve?,autoRemind?,today?}`; ngày mặc định UTC+7. `today` là fixture cố định, không phải tính năng thay đổi đồng hồ người dùng. |
| POST `/events`; PATCH hoặc DELETE `/events/:id` | Tạo/sửa/xóa khoản chưa thanh toán; sửa định kỳ áp dụng từ kỳ đang chọn tới các kỳ tương lai chưa trả. Số tiền nguyên VND dương, ngày hợp lệ; khoản chưa xác nhận chỉ xuất hiện trong forecast lạc quan. |
| POST `/events/:id/settle` | `{key}`: ghi thu/chi, journal và trạng thái nghĩa vụ trong cùng transaction. |
| POST `/events/batch` | `{kind,title,total,date,count,parties?,direction?}`; `kind=installments\|group`, `count=2..24`, giữ nguyên tổng VND. |
| POST `/extract` | `{text}` tối đa 8.000 ký tự: đề xuất nợ từ văn bản, chưa ghi nghĩa vụ hay tiền. Tên `Minh` được phân biệt với đại từ `mình`. |
| POST `/extract-image` | `{dataUrl,filename,selfName?}`: PNG/JPEG base64, tối đa 8 MiB ảnh giải mã và 12 triệu pixel; request JSON tối đa 12 MiB. OCR local thật, trả đề xuất có `imageHash`, `ocrConfidence`, `ocrEngine`, `ocrWarnings`, `sourceSpan`. |
| POST `/proposals/:id/confirm` hoặc `/dismiss` | Confirm nhận các trường khoản thu/chi do người dùng duyệt. Không tự xác nhận số tiền, hạn trả, người liên quan hoặc chiều nợ còn thiếu. |
| POST `/recurring` | Tìm ít nhất hai quan sát cùng tên/số tiền, cách nhau một tháng trong hai tháng gần nhất của lịch sử mẫu. Chỉ đề xuất; người dùng duyệt trước khi tạo nghĩa vụ định kỳ. |
| POST `/salary/receive` | `{amount,key}`: ghi nhận khoản lương mẫu một lần, mở chu kỳ kế hoạch tới ngày tương ứng tháng sau, tạo `SalaryCall` đang `ringing`. Chưa khóa tiền. |
| POST `/salary/calls/:id/action` | `{action:"answer"\|"dismiss"\|"done"}`: đổi trạng thái cuộc gọi nhắc trong ứng dụng. Không thực hiện cuộc gọi viễn thông. |
| POST `/pockets/lock` | `{eventIds,key}`: người dùng xác nhận giữ riêng tiền cho 1–100 khoản chi cố định đã xác nhận, còn pending và trước kỳ lương. Nguồn bill/installment/recurring hoặc recurrence monthly. |
| POST `/pockets/release` | `{eventId,key}`: giải phóng khoản đã giữ riêng; tổng tiền trong ví không đổi. |
| POST `/purchases/preview` | `{title,amount,context,plannedEventId?,purchaseId?}` → `Purchase` cùng assessment; chưa trừ tiền. Refresh khoản mua gắn merchant phải giữ nguyên thông tin intent. |
| POST `/purchases/:id/decision` | `{choice:"hold"\|"buy"\|"cancel",assessmentId,key}` → trạng thái. Mua kiểm tra lại assessment ID, revision, ngày, tổng/khả dụng và phiên bản model. |
| POST `/purchases/:id/feedback` | `{kind,reason}`; kind=`regret\|unused\|returned-fault\|returned-change-mind\|useful`. Phản hồi không tự hoàn tiền. |
| POST `/purchases/:id/refund` | `{key,reason:"changed-mind"\|"fault"\|"other"}`: xác nhận tiền hoàn cho khoản đã mua, tối đa một refund journal mỗi purchase. |
| POST `/learning/reset` | `{}`: đặt lại trọng số và lịch sử model của tài khoản; không thay đổi tiền, đơn hàng hoặc lịch nghĩa vụ. |
| POST `/merchant/intents` | `{title,amount,context,returnUrl}` → `MerchantIntent` với `paymentUrl`. Chỉ mô phỏng cửa hàng ngoài chuyển về ví. |
| GET `/merchant/intents/:id` | Đọc trạng thái intent từ backend, không tin trạng thái do query URL tự khai báo. |
| POST `/merchant/intents/:id/open` | `{}` → `Purchase`; mở/refresh checkout cùng intent, không tạo thêm lần thanh toán. |
| POST `/reminders/run` | Xử lý nhắc ngay qua kênh local; không gửi tin nhắn cho người thật. |
| POST `/scenario` | `{name:"rent-risk"\|"comfortable"\|"already-short"}`: đổi bộ kế hoạch mẫu và mốc so sánh ban đầu, tăng revision, giữ số dư và lịch sử giao dịch đã ghi. Giải phóng các allocation thuộc bộ mẫu cũ. |

`context.source` là `livestream`, `flash-sale`, `planned`, `normal` hoặc `unknown`; `decisionSeconds`, `recentOrders`, `hour` là thông tin mẫu/người dùng cung cấp, không phải dữ liệu theo dõi ứng dụng khác.

## Tiền và bản kế hoạch đầu kỳ

`balance` và API tài khoản nền vẫn là tổng tiền. `protectedAmount` là tổng allocation còn giữ riêng; `availableBalance = balance − protectedAmount`. Allocation được lưu trong SQLite và có pocket journal. Khóa/giải phóng không tạo thu/chi mới. Forecast dùng tổng tiền và nghĩa vụ pending, không trừ allocation thêm lần nữa. P2P và khoản mua khác không được tiêu tiền đã bảo vệ; nghĩa vụ được liên kết có thể dùng chính allocation của nó khi thanh toán. Settlement, debit và giải phóng allocation cùng transaction. Sửa/xóa nghĩa vụ cũng giải phóng allocation không còn hợp lệ.

`monthPlan` chụp lịch khi tạo state, khi ghi nhận lương mở chu kỳ mới hoặc khi đổi bộ scenario mẫu. CRUD nghĩa vụ và sửa `/plan` thông thường không viết lại snapshot. Assessment so sánh cả lịch hiện tại và lịch đầu kỳ: giữ nghĩa vụ đầu kỳ bị sửa/xóa trong phép so sánh, thêm khoản mới, loại ID đã settlement. `monthPlanBefore`, `monthPlanAfter`, `monthPlanDifference` cho thấy ảnh hưởng thực tế, giá/ngày kế hoạch và độ chênh. Khoản mua có `plannedEventId` thay thế nghĩa vụ đó bằng giá/ngày mua thật, tránh tính hai lần. Mức E chọn rủi ro lớn hơn giữa hai lịch.

Purchase, settlement, salary và refund dùng transaction `BEGIN IMMEDIATE`, journal và key idempotency. Key chỉ gồm chữ/số/`_`/`-`, tối đa 128 ký tự; dùng lại cho hành động khác trả `KEY_REUSED`. Mỗi purchase được debit tối đa một lần, refund được credit tối đa một lần kể cả retry với key khác. Số tiền/tổng tiền phải trong giới hạn integer VND an toàn. Preview lỗi thời trả `STALE_ASSESSMENT`; thay thông tin checkout đã liên kết cửa hàng trả `MERCHANT_INTENT_MISMATCH`. Thiếu số dư khả dụng trả `INSUFFICIENT_BALANCE`/409. `/reset` nền xóa cả dữ liệu module này.

## Ma trận Phanh Tay và model

E được phân loại sau mua, so với cả forecast hiện tại và forecast lịch đầu kỳ:

- **Vỡ lịch / broken:** có thời điểm dự báo tiền mặt âm khi thực hiện nghĩa vụ đã xác nhận.
- **Mỏng / thin:** chưa âm, nhưng số dư tối thiểu `≤ reserve + max(2 × dailyBudget trước mua, floor(balance × 10%))`, hoặc số tiền mua vượt số dư khả dụng do tiền đang được bảo vệ.
- **An toàn / safe:** không thuộc hai điều kiện trên. `planScore` là chỉ số hiển thị: broken 95, thin 80, safe 20 nếu tăng rủi ro hoặc 0 nếu không, không phải xác suất hay điều kiện phanh độc lập.

I là chỉ số 0–100 từ model logistic cục bộ của từng tài khoản: dưới 40 là thấp, 40–69 là vừa, từ 70 là cao. `unknown` giữ `impulseScore=null`; không gán bừa là thấp.

| I × E | An toàn | Mỏng | Vỡ lịch |
| --- | --- | --- | --- |
| Thấp | Cho qua | Nhắc tài chính nhẹ | Nhắc tài chính nhẹ |
| Vừa | Nhắc nhẹ | Nhắc nhẹ | Nhắc nhẹ |
| Cao | Nhắc nhẹ | Phanh đỏ | Phanh đỏ |

`unknown` nhận nhắc nhẹ với giới hạn ngữ cảnh. Tiền bảo vệ vẫn được chặn ở ledger dù người dùng chọn Vẫn mua. Functional PASS không chứng minh độ chính xác dự báo hay hiệu quả hành vi.

Model dùng urgency (livestream/flash sale), quyết định dưới 60 giây, `min(recentOrders/3,1)`, khung giờ 23:00–04:59 và nguồn planned. Khởi tạo bias −2,2; trọng số lần lượt 1,4 / 1,25 / 1,05 / 1,35 / −3. Điểm là sigmoid của logit đã giới hạn [−10,10], làm tròn tới 0–100; đây là chỉ số, chưa được hiệu chuẩn như xác suất hối hận.

Cập nhật online thực sự bằng sai số logistic: mua tiếp có target 0,35, bỏ đơn 0,65, learning rate 0,08 — đều là tín hiệu yếu. Phản hồi useful dùng target 0; regret/unused/returned-change-mind và hoàn tiền đã xác nhận do đổi ý dùng target 1, rate 0,45. Returned-fault không huấn luyện; hoàn do fault/other không được coi là bốc đồng. Ngữ cảnh unknown không huấn luyện. Trọng số hành vi giới hạn từ 0 đến 4, planned từ −5 đến −0,2, bias từ −4 đến −0,2. State công khai version, updates, weights, lastUpdate với source/target/rate/weightDelta/reason; lịch sử model giữ 200 update và chống source trùng trong lịch sử đang giữ. Chưa có đánh giá cải thiện độ chính xác dài hạn hoặc model LLM.

`scoringMode` và `learningModel.mode` là `online-logistic`, `assessment.policyVersion` là `matrix-3x3-online-v2`. `analysisMode`/`assessment.mode=sample-rules` được giữ để tương thích contract cũ, không dùng các trường cũ này để kết luận rằng chưa có model.

## Giữ đơn, OCR và giới hạn tích hợp

Hold thật là **600 giây**. `holdUntil`, `holdCycle` được lưu; `serverNow` dùng đồng bộ countdown; `reviewDue` được tính lại khi tải state. Hết hạn chỉ hỏi lại, không tự mua hoặc tự trừ tiền. Người dùng giữ thêm sau hạn sẽ mở chu kỳ 10 phút mới; retry cùng key không khởi động lại timer. Nhắc due có ID theo purchase/cycle. Scheduler kiểm tra mỗi 30 giây khi server chạy, giờ yên lặng 22:00–08:00 UTC+7; kiểm tra thủ công bỏ qua giờ yên lặng. Nhắc nợ cần quyền chung và quyền từng khoản; không gửi ra ngoài. Endpoint tua đồng hồ chỉ thuộc test server quay video được bật bằng biến môi trường, không nằm trong backend production.

OCR dùng Tesseract local vie+eng; lần đầu có thể tải model đã ghim, ảnh không được gửi dịch vụ OCR ngoài và không lưu bản ảnh lâu dài. Text/source span cùng hash được lưu theo tài khoản để duyệt. Confidence OCR chỉ đo nhận dạng ký tự, không chứng minh quan hệ nợ. Chỉ suy ra chiều từ tên chủ sở hữu rõ ràng; đại từ trong screenshot, câu phủ định/đã trả/có điều kiện/không đủ trường phải kiểm tra thủ công. Chi tiết mô hình/giới hạn: `OCR_SETUP.md`.

Merchant returnUrl chỉ cho HTTP trên localhost/127.0.0.1/[::1], cổng 48338/48340/48341/48344/8081, không userinfo. URL trả về chứa `intent` và `status`; xác nhận trạng thái bằng GET intent. Luồng này không gọi API TikTok/MoMo, không thanh toán thật, không gửi callback Internet. Cuộc gọi lương là UI trong ứng dụng, âm thanh cần thao tác người dùng; không gọi điện cho người khác.

Dữ liệu v1 được migration khi đọc: held 48 giờ chuyển thành 600 giây tính từ thời điểm giữ đơn cũ (suy ra từ deadline), không cộng thêm thời gian từ lúc nâng cấp. Active preview/held được đánh giá lại; đơn đã mua/bỏ giữ điểm lịch sử, chỉ thêm metadata tương thích và feature fallback cho phản hồi. Không thay đổi tiền hoặc trạng thái đơn. V1 chưa có snapshot đầu kỳ, nên snapshot đầu tiên sau nâng cấp lấy lịch đang lưu tại migration; không tuyên bố đã phục hồi lịch đầu tháng đã mất.
