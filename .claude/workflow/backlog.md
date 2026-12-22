# Backlog hoàn thiện app

Nguồn trạng thái chung của năm agent. Business Analyst sở hữu file này. Cách chạy nằm ở `.claude/skills/phat-trien/SKILL.md`.

Trạng thái: `ready` (làm được ngay), `needs-owner` (chờ thông tin từ chủ shop), `in-progress`, `awaiting-approval` (đã gửi summary), `done`.

Lần đối chiếu source gần nhất: 22/12/2026, commit `42e7fa7`.

## 1. Tiêu chí "app hoàn thiện"

App hoàn thiện khi mọi dòng dưới đây quan sát được trên cùng một commit của `main`.

| #   | Tiêu chí                                                                                                                            | Hiện tại                                                 |
| --- | ----------------------------------------------------------------------------------------------------------------------------------- | -------------------------------------------------------- |
| C1  | `npm run check` thoát mã 0; CI chạy cùng các cổng format, lint, test, test server, build, smoke và xanh                             | Chờ duyệt: BL-01                                         |
| C2  | Khách đi hết luồng duyệt → tra lịch → đăng ký → gửi yêu cầu → thấy mã đơn "chờ duyệt" ở 390 và 1440 px, bằng chuột và bằng bàn phím | Chưa có bằng chứng trên trình duyệt: BL-04               |
| C3  | Staff duyệt, giao, nhận trả, hoàn tất đơn; quản lý sản phẩm, album, khóa lịch, khách, feedback, quyền                               | Chưa có bằng chứng trên trình duyệt: BL-04               |
| C4  | Đơn chờ không giữ tồn, đơn confirmed/renting giữ tồn, phiên khách không vào được Admin; có test tự động trong CI                    | Test đạt trên PostgreSQL cục bộ, chưa có trong CI: BL-03 |
| C5  | Mọi liên kết nội bộ mở được trang có nội dung, không có 404                                                                         | Chưa: BL-06                                              |
| C6  | Mọi chữ khách thấy là tiếng Việt, gồm lỗi API và tiêu đề tab; không còn câu "bản trải nghiệm"                                       | Chưa: BL-02, BL-05                                       |
| C7  | Liên hệ, giá, chính sách và font đã được chủ shop duyệt; báo giá chạy với cấu hình đã duyệt                                         | Chưa: BL-07 đến BL-10                                    |
| C8  | Bản triển khai HTTPS với DB thật qua được C2 và C3                                                                                  | Chưa: BL-11                                              |

## 2. Hạng mục theo thứ tự ưu tiên

| ID    | Hạng mục                                         | Bằng chứng                                                                                                                                                                                                                                                                                                                                                                                      | Trạng thái          |
| ----- | ------------------------------------------------ | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ------------------- |
| BL-01 | Cổng chất lượng đáng tin                         | `npm test`: 42 đạt, 6 lỗi từ `a6ec366`; `format:check` lỗi 7 file; `database.yml` không chạy lint, format, test, test server                                                                                                                                                                                                                                                                    | `awaiting-approval` |
| BL-02 | Lỗi API hiện bằng tiếng Việt                     | UI gọi `t(error)` (`rental-request.tsx:270`, `quick-booking.tsx:199`) nhưng `vi.json` thiếu nhiều câu của server, ví dụ hết đồ (`stock.ts:114`), chưa có chính sách giá (`pricing.ts:26`), gửi quá nhanh (`security.ts:160`). `translate` trả nguyên câu tiếng Anh. Form đăng nhập đã có câu tiếng Việt riêng. `/products` còn câu tiếng Anh dưới ô chọn ngày (`rental-date-fields.tsx:93,107`) | `ready`             |
| BL-03 | Chạy test nghiệp vụ SQL trong CI                 | `npm run test:integration` đạt 12/12 trên PostgreSQL cục bộ nhưng không có trong `database.yml`. Với PGlite lỗi 2/12 (`rental-service.test.ts:155` nhận 503 thay vì 401), nên cần dùng PostgreSQL hoặc sửa đường PGlite                                                                                                                                                                         | `ready`             |
| BL-04 | Nghiệm thu trình duyệt trọn luồng khách và Admin | `scripts/http-browser-test.mjs` cần Playwright nhưng `package.json` không khai báo; chưa có kết quả trên commit hiện tại                                                                                                                                                                                                                                                                        | `ready`             |
| BL-05 | Tiêu đề tab và câu chữ bản thử                   | Tab tiếng Anh: `products/page.tsx:7`, `cart/page.tsx:6`, `wishlist/page.tsx:6`, `account/orders/page.tsx:4`, `app/layout.tsx`. Câu "Bản trải nghiệm" còn ở `rental-guide/page.tsx:94`, `contact-options.tsx:84`. Đơn của khách in "RENTAL STORE" (`rental-orders.tsx:191`) trong khi header là ELMEE                                                                                            | `ready`             |
| BL-06 | Trang hợp đồng thuê và chính sách riêng tư       | `site-footer.tsx:103,108` trỏ tới `/policies/contract`, `/policies/privacy`; không có route trong `src/app`                                                                                                                                                                                                                                                                                     | `needs-owner`       |
| BL-07 | Kênh liên hệ thật                                | `store-details.ts` để trống Zalo, Facebook, hotline; mọi nút liên hệ báo "đang cập nhật"                                                                                                                                                                                                                                                                                                        | `needs-owner`       |
| BL-08 | Chính sách giá đã duyệt                          | `pricing.ts:26` chặn báo giá khi thiếu `RENTAL_PRICING_MODE`/`VERSION`, nên chưa gửi được đơn                                                                                                                                                                                                                                                                                                   | `needs-owner`       |
| BL-09 | Giấy phép font Funky Bird                        | `docs/setup.md` ghi `FunkyBird.otf` là PERSONAL USE ONLY; đang dùng ở logo, hero, FAQ                                                                                                                                                                                                                                                                                                           | `needs-owner`       |
| BL-10 | Danh mục phụ kiện                                | `/accessories` chỉ có ba thẻ "chờ shop xác nhận"; `categories` trong `catalog.ts` không có phụ kiện                                                                                                                                                                                                                                                                                             | `needs-owner`       |
| BL-11 | Triển khai và DB vận hành                        | CI chỉ có migration Render thủ công, không triển khai web; `docs/feature.md` ghi DB vận hành chưa được cung cấp                                                                                                                                                                                                                                                                                 | `needs-owner`       |
| BL-12 | Quên hoặc đổi mật khẩu                           | Không có route hay UI; `src/server/auth/handler.ts` chỉ có login và register. `AGENTS.md` yêu cầu duyệt phạm vi riêng cho xác thực                                                                                                                                                                                                                                                              | `needs-owner`       |
| BL-13 | Phân trang danh sách Admin                       | `admin-read-service.ts:27,113` đọc toàn bộ đơn và khách mỗi lần mở; sẽ chậm khi dữ liệu lớn                                                                                                                                                                                                                                                                                                     | `ready`             |
| BL-14 | Sitemap, robots và ảnh chia sẻ                   | `src/app` không có `sitemap`, `robots`, `opengraph-image`                                                                                                                                                                                                                                                                                                                                       | `ready`             |

Đã vào `main` ngày 22/12/2026, không làm lại: PR 1 (dọn Codex, cấu hình plugin), PR 2 (lỗ hổng dependency, `.env.example`).

### BL-01: tiêu chí nghiệm thu

Phạm vi: `tests/`, `.github/workflows/database.yml`, định dạng các file bị báo lỗi, và `catalog.tsx` nếu xác định sản phẩm sai. Không đổi API, service hay bảng DB. Quy tắc và UAT: `docs/setup.md`, mục "Cổng chất lượng trước khi merge".

- **AC1.** `npm test` thoát mã 0, không có test lỗi, bị `skip`, `todo` hoặc bị xóa mà không có test thay thế.
- **AC2.** Bản bàn giao ghi kết luận "test cũ" hay "sản phẩm sai" kèm lý do cho từng test:
  1. lọc kết hợp và gỡ chip, không đổi URL hay lịch sử;
  2. không có kết quả, chuỗi `<script>` chỉ hiện như chữ;
  3. sắp xếp theo giá, mở lại trang thì về mặc định;
  4. thao tác lặp lại không tạo điều hướng;
  5. lọc tại chỗ, tìm tiếng Việt không dấu (`language-interactions.test.jsx`);
  6. sáu mẫu mỗi trang, lọc xong về trang 1 (`language-interactions.test.jsx`).
- **AC3.** Sáu hành vi trên vẫn được kiểm bằng thao tác của giao diện hiện tại (nút bấm có hiệu lực ngay, không có nút "Áp dụng bộ lọc"). Tiêu điểm bàn phím sau khi xóa bộ lọc vẫn được kiểm.
- **AC4.** `npm run format:check` thoát mã 0, và vẫn đạt sau `npm run build`. Không thêm file vào `.prettierignore` để né lỗi. Diff của file chỉ định dạng không đổi hành vi.
- **AC5.** Job `verify` chạy `format:check`, `lint`, `npm test`, `test:server` trên cả pull request và push vào `main`, không có `continue-on-error`. Một bước lỗi làm job đỏ.
- **AC6.** Các bước DB, build, smoke cũ còn nguyên. Job `render` vẫn chỉ chạy thủ công trên `main` sau `verify`.
- **AC7.** `npm run lint`, `npm run test:server`, `npm run build`, `npm run test:smoke` vẫn đạt. CI của nhánh xanh.

## 3. Chỉ chủ shop cung cấp được

1. Zalo, Facebook, số hotline công khai (BL-07).
2. Đơn giá, số ngày mỗi block, cách tính và tên phiên bản giá đã duyệt (BL-08).
3. Nội dung hợp đồng thuê và chính sách riêng tư, hoặc đồng ý tạm gỡ hai liên kết (BL-06).
4. Giấy phép thương mại của Funky Bird, hoặc đồng ý đổi font (BL-09).
5. Có cho thuê phụ kiện không; nếu có thì danh sách, ảnh, giá (BL-10).
6. Hosting, tên miền, PostgreSQL vận hành, kho ảnh và người giữ secret (BL-11).
7. Sản phẩm thật: tên, ảnh, số lượng, số đo.
8. Có cần quên hoặc đổi mật khẩu trước khi mở bán không (BL-12).
