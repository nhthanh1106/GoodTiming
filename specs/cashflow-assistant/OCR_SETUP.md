# Local screenshot OCR

`npm ci` installs backend dependencies. Build with `npm run build -w @mam/backend`, then start the existing backend and web app. In **Lịch dòng tiền → Ảnh tin nhắn nợ**, choose a PNG/JPEG or **Dùng ảnh mẫu**, supply your name as it appears in the conversation, and request extraction. Review names, direction, amount and date before confirming each proposal. Extraction alone never creates a calendar event or transfers money.

| Component | Pinned version | Official source / license |
|---|---|---|
| Tesseract.js | 7.0.0 | [Repository and API](https://github.com/naptha/tesseract.js), Apache-2.0 |
| Sharp | 0.35.5 | [Repository](https://github.com/lovell/sharp), Apache-2.0 |
| Vietnamese model package | `@tesseract.js-data/vie@1.0.0`, `4.0.0_best_int` | [Exact model URL](https://cdn.jsdelivr.net/npm/@tesseract.js-data/vie@1.0.0/4.0.0_best_int/vie.traineddata.gz) |
| English model package | `@tesseract.js-data/eng@1.0.0`, `4.0.0_best_int` | [Exact model URL](https://cdn.jsdelivr.net/npm/@tesseract.js-data/eng@1.0.0/4.0.0_best_int/eng.traineddata.gz) |

The two model distribution packages declare MIT. Upstream [tessdata model licensing](https://github.com/naptha/tessdata/blob/gh-pages/LICENSE) is Apache-2.0. Dependency license files remain in installed packages; model binaries are not committed. See [official local installation documentation](https://github.com/naptha/tesseract.js/blob/master/docs/local-installation.md).

Models download once from the exact URLs above to repository-root `.data/ocr/`, independent of server working directory. Subsequent starts verify SHA-256 and reuse valid files without downloading them. `.data/` is ignored by Git. `models-manifest.json` records URLs, hashes and sizes; the trusted hashes are also pinned in `apps/backend/src/cashflow-ocr.ts`:

```text
vie  112f6fd1d04ab4cb0208cad9cada8de214ae33a1e4db3750ffcda69262aef0a8
eng  5dc5d8d640a212c9d6184921ba103b186f50e0fed9ee716c53e6b312b400d747
```

First use needs network access only to obtain missing/invalid language models. OCR runs locally; uploaded image bytes and recognized text are not sent to the model host. A fresh process with valid cache was tested with application `fetch` disabled: recognition still succeeded.

`POST /assistant/:account/extract-image` accepts `{dataUrl, filename, selfName?}`. Uploads must actually decode as PNG/JPEG, at most 8 MiB and 12 million pixels, one frame. Input is normalized in memory; OCR uses a serialized, reused worker, a 30-second recognition timeout and idle/application-close cleanup. The API returns account review proposals with source text, original-image SHA-256, engine, confidence and warnings. Raw uploaded images are not written to disk or retained in account storage. The browser holds the image preview in component memory; OCR text is retained only as account-scoped proposal `sourceSpan`, not a global chat corpus. No uploaded image/text logging is performed by the OCR module.

This is OCR plus conservative rule-based debt parsing, not general chat understanding or a financial integration. An OCR confidence value measures recognition, not the truth of a debt. Missing owner names, screenshot first-person pronouns, negation, already-paid statements and ambiguous wording require human review. Blurry text, cropped context, line wrapping, slang, non-explicit dates and multiple speakers can remain unknown. Neither debt validity nor the identity of a message sender is verified.

The public sample `apps/mobile/public/samples/debt-chat.png` and test copy `tests/fixtures/debt-chat.png` are original synthetic artwork produced by `tests/fixtures/debt-chat-image.mjs`, with fictional debts and names. No third-party chat screenshot or UI asset was copied. The generator/artwork are dedicated to CC0-1.0. Test images with changed names/amounts and identical filenames verify that OCR reads pixels rather than looking up fixtures.

Verification commands:

```powershell
npm.cmd run build -w @mam/backend
node --test tests/ocr.test.mjs tests/ocr-route.test.mjs
```
