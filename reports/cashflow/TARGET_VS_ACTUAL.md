# Kiểm chứng bản dữ liệu mẫu

Kiểm chứng tự động đã chạy; chờ người dùng nghiệm thu. Không chấm điểm tương đồng thị giác.

| Metric | Target | Actual | Status | Evidence |
| --- | --- | --- | --- | --- |
| Node baseline | 13 | 13 | PASS | tests/backend.test.mjs; reports/cashflow/node-tests.log |
| Node feature | 37 | 37 | PASS | tests/cashflow.test.mjs; reports/cashflow/node-tests.log |
| Playwright baseline | 18 | 18 | PASS | reports/cashflow/playwright.json |
| Playwright feature | 8 | 8 | PASS | tests/cashflow.spec.ts; reports/cashflow/playwright.json |
| Supplementary probes | 10 | 10 | PASS | reports/cashflow/probes.json |
| Actual new screenshots | 33 | 33 | PASS | reports/cashflow/screenshots.json; screenshots/cashflow/ |
| Horizontal overflow at 360/390/412 | 0 | 0 | PASS | CASHFLOW actual sample journey assertions |
| Page errors in three screenshot journeys | 0 | 0 | PASS | reports/cashflow/browser-{width}.json |
| Build and typecheck exit code | 0 | 0 | PASS | reports/cashflow/build.log; reports/cashflow/typecheck.log |

Phạm vi chưa có: model AI thật, huấn luyện cá nhân hóa, connector MoMo, thanh toán merchant và gửi nhắc nợ ra ngoài.
