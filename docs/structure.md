# Structure — bản đồ dự án Rental Store

`scripts/seed-products.ts` lấy riêng danh sách sản phẩm từ `src/components/layout-preview/fixtures.json`. Prisma tạo sản phẩm công khai với tồn kho mẫu là 1 và một ảnh bìa cho mỗi bản ghi mới trong cùng transaction. Slug trùng được bỏ qua, không thay đổi sản phẩm hoặc ảnh hiện có. Lệnh chỉ chạy thủ công và không nằm trong bước deploy.

`scripts/seed-accounts.ts` tạo tài khoản mẫu cho từng vai trò trên DB phát triển trong `SEED_DATABASE_URL`, dùng chung cách băm mật khẩu và danh sách quyền với ứng dụng. Lệnh chỉ chạy thủ công. Tài khoản quản trị thật do `scripts/provision-staff.ts` cấp.

CSS trang chủ dùng nền và khoảng cách để phân nhóm nội dung.

Trang chủ giữ các dải nền toàn chiều rộng và căn tiêu đề, nút cùng trục nội dung theo kích thước màn hình.

Trang chủ dùng dải nền toàn chiều rộng với lề riêng cho nội dung bên trong.

Trong `.store-cat`, chỉ dòng phụ trên tiêu đề chính và tiêu đề phụ của bộ lọc dùng Sofia Sans VN 700 từ `landing.css`. Nội dung và điều khiển kế thừa Geist từ giao diện cửa hàng. Phông trang trí của logo nằm ngoài phạm vi này.

Bố cục danh sách `/products` dùng `.store-cat` trong `src/app/styles/products.css`. Cụm standee dùng ảnh Soleil, Luna và Muse trong `public/images/` với đường cắt SVG theo dáng người mẫu. Mỗi ảnh xoay quanh tâm đáy riêng. CSS đặt hai ảnh ngoài lệch khỏi trục giữa. Trên desktop có chuột, `.store-cat-standees` là vùng hover chung cho ảnh và họa tiết SVG. SVG nền tạo chấm và tia trang trí. Khi đổi ảnh cần điều chỉnh đường cắt. Bóng thẻ được giới hạn ở `.store-cat .store-product-card`. Bản thử nghiệm dùng một bộ điều khiển trong `.store-cat-sidebar` cho cả hai kích thước màn hình. Các nhóm luôn mở cùng nhau và dùng chung luồng cuộn của trang. Chỉ trang danh sách gắn `.store-cat-collection`. Các trang khác giữ nguyên kiểu mặc định của Catalog, QuickBooking và ProductCard.

Menu chính và menu mở rộng dùng chung danh sách điều hướng trong `site-header.tsx`, trong đó `/products` chứa cả trang phục và phụ kiện. Nhãn dùng khóa tiếng Anh trong `src/lib/translations/vi.json`. Banner dùng ba ảnh cục bộ. Header và footer khu khách dùng màu riêng. `src/components/layout/site-header.tsx` chứa biểu tượng Tài khoản và Giỏ thuê dùng chung, còn thanh điều hướng cá nhân dựa trên phiên khách của ứng dụng.

CSS trang chủ dùng `src/assets/background_main.jpg` làm nền giấy chung và đặt các lớp màu nhẹ lên từng phần liền nhau trong phạm vi tuyến `/`. Header khu khách ghép biểu trưng từ `src/assets/logo_main.png` với tên và slogan. `src/app/styles/theme.css` định kiểu cụm này, nền hồng nhạt của header, nền đỏ đô đậm của footer, và màu đỏ đô chính `#660000` của khu khách.

Trang chủ `/` gồm phần giới thiệu, infographic quy trình Elmee, câu hỏi thường gặp và ưu đãi. Phần giới thiệu luân phiên ba ảnh minh họa trong `hero-carousel.tsx`, có nút dừng và không ghi giá hay tên mẫu. Danh mục và lịch thuê lần lượt mở tại `/products` và `/availability`.

Cập nhật 04/10/2026. Đây là website thuê quần áo/phụ kiện gồm khu khách và khu quản trị. Hãy bắt đầu ở `src/app` để tìm trang, `src/components` để tìm giao diện, `src/lib` để tìm quy tắc dùng chung, `src/server` để tìm xử lý có database, rồi `prisma` để xem dữ liệu được lưu ra sao. Nếu chỉ sửa chữ/hình trên trang, thường không cần sửa database.

## Một yêu cầu đi qua đâu?

1. Người dùng mở URL. Next.js chọn `page.tsx` tương ứng trong `src/app`.
2. Trang ghép các component. Component gọi API qua provider của khu mình (khách: `src/components/store/api-provider.tsx`, Admin: `src/components/admin/admin-provider.tsx`) và contract trong `src/lib/api`.
3. Request đi vào `src/app/api`, qua xác thực và kiểm tra ở `src/server/http`, nghiệp vụ ở `src/server/rental`, rồi tới PostgreSQL qua Prisma. Server Component có thể đọc trực tiếp qua service server-only.
4. Kết quả trả về giao diện. Thao tác lưu/xử lý chỉ báo thành công sau khi server hoàn tất.

Khu khách ở `src/app/(store)` (dấu ngoặc là nhóm thư mục, **không** xuất hiện trong URL). Khu quản trị ở `src/app/admin`; `/api/auth` và `/api/admin/auth` có phiên/cookie riêng. Không có link hoặc thông tin quản trị trong menu khách. Quyền nhân viên được đọc từ database, không lấy từ form hoặc nhà cung cấp đăng nhập.

## Vai trò thư mục và file gốc

| Vị trí                                                                                                                           | Chứa gì                                                                                                                                    | Khi nào cần mở?                                                                  |
| -------------------------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------ | -------------------------------------------------------------------------------- |
| `src/app/(store)/`                                                                                                               | Trang công khai, sản phẩm, lịch trống, giỏ, tài khoản; CSS theo trang                                                                      | Đổi bố cục hoặc thêm trang khách.                                                |
| `src/app/admin/`                                                                                                                 | Dashboard và trang đơn, sản phẩm, lịch khóa, khách, đánh giá, nhân viên; CSS admin                                                         | Đổi giao diện vận hành.                                                          |
| `src/app/api/` và `src/app/media/`                                                                                               | Cửa vào HTTP, đăng ký/đăng nhập, upload/đọc ảnh                                                                                            | Đổi tuyến API hoặc quyền truy cập file.                                          |
| `src/components/store/`                                                                                                          | Các khối giao diện khách: lịch, đặt thuê, tài khoản, danh mục, feedback, thông báo                                                         | Đổi cách khách thao tác.                                                         |
| `src/components/admin/`                                                                                                          | Giao diện quản trị và bảng dữ liệu                                                                                                         | Đổi form/bảng của nhân viên.                                                     |
| `src/components/layout/`, `src/components/ui/`                                                                                   | Header/footer và thành phần UI dùng lại                                                                                                    | Đổi phần chung, có thể ảnh hưởng nhiều trang.                                    |
| `src/lib/`                                                                                                                       | Quy tắc ngày thuê, giỏ/yêu thích, quy tắc danh mục, ngôn ngữ, thông tin liên hệ, hợp đồng và HTTP client                                   | Đổi quy tắc dùng ở nhiều nơi. `catalog.ts` định nghĩa kiểu và bộ lọc dùng chung. |
| `src/server/auth/`                                                                                                               | Xác thực mật khẩu, phiên customer/admin, quyền                                                                                             | Đổi cách đăng nhập hoặc phân quyền.                                              |
| `src/server/http/`                                                                                                               | Kiểm URL/method/body, origin, CSRF, rate limit, upload và lỗi API                                                                          | Đổi ranh giới bảo mật HTTP.                                                      |
| `src/server/rental/`                                                                                                             | Giá, tồn/lịch, đơn, sản phẩm, review, DTO, transaction; `service.ts` ghép các handler, `admin-read-service.ts` chứa truy vấn đọc của admin | Đổi nghiệp vụ và dữ liệu trả về.                                                 |
| `src/server/db/`                                                                                                                 | Kết nối Prisma/PostgreSQL, transaction, khóa bản ghi                                                                                       | Đổi cách kết nối/xử lý đồng thời.                                                |
| `prisma/schema.prisma`, `prisma/migrations/`                                                                                     | Bản thiết kế bảng và lịch sử thay đổi SQL                                                                                                  | Thêm/sửa dữ liệu bền vững. Không dùng `db push` thay migration có trigger/check. |
| `tests/`, `scripts/`                                                                                                             | Test unit/DOM/server/integration, smoke/browser, lệnh provision staff và bảo trì DB                                                        | Kiểm tra hoặc thao tác vận hành có kiểm soát.                                    |
| `public/images/`                                                                                                                 | Ảnh minh họa đóng gói cùng website                                                                                                         | Thay ảnh mẫu đã được phép dùng.                                                  |
| `docs/`                                                                                                                          | Ba tài liệu hiện hành này                                                                                                                  | Hiểu cấu trúc, tính năng, cài đặt.                                               |
| `package.json`, `package-lock.json`                                                                                              | Thư viện và lệnh npm, lock phiên bản                                                                                                       | Đổi dependency/lệnh chạy; luôn đi cùng nhau.                                     |
| `.env.example`, `prisma.config.ts`, `next.config.ts`, `tsconfig.json`, `eslint.config.mjs`, `postcss.config.mjs`, `.prettierrc*` | Mẫu biến môi trường, cấu hình DB/build/type/lint/CSS/format                                                                                | Cài đặt hoặc thay quy tắc build. Xem `setup.md` trước khi sửa.                   |
| `AGENTS.md`, `README.md`                                                                                                         | Quy tắc làm việc ngắn và điểm vào tài liệu                                                                                                 | Bắt đầu một lượt phát triển.                                                     |

`src/generated/prisma`, `node_modules`, `.next` là sản phẩm tạo ra từ cài đặt/build; không chỉnh tay hoặc đóng gói như source. File `.env` chứa bí mật cục bộ, không commit/gửi trong ZIP.

## Foundation đang áp dụng

`db:default` chạy `db:migrate`, sau đó `scripts/check-catalog.ts` dùng `getDatabase()` của ứng dụng để đếm sản phẩm đã xuất bản.

- Next.js App Router, React, TypeScript strict, Tailwind 4; route mặc định là Server Component, tương tác mới dùng Client Component.
- Đơn vị giá ("/ ngày", "/ 3 ngày") lấy từ `rentalUnit` trong `src/lib/catalog.ts` ở cả hai khu. Công thức nằm trong `src/server/rental/pricing.ts`, câu giải thích của báo giá nằm trong `src/server/rental/service.ts`. Form sản phẩm chỉ lưu giá một ngày cho sản phẩm mới; sản phẩm cũ giữ `rentalDays` tới khi nhân viên bấm đổi.
- Yêu cầu giao hàng nằm trong ghi chú của đơn. `src/lib/store-details.ts` giữ tiền tố dùng cho cả lúc ghi (`requestNotes`) và lúc đọc (`asksForDelivery`). Đổi tiền tố thì đơn cũ không còn được nhận ra.
- API contract và response validation nằm ở `src/lib/api`; service chỉ trả trường công khai qua mapper, không xuất thẳng model Prisma.
- Lỗi bắt được trong giao diện khách và trong `useApiAction` (dùng chung với Admin) đi qua `errorText` ở `src/lib/language.ts` trước khi hiện. Hàm này chỉ hiện câu có khóa trong `src/lib/translations/vi.json`, kể cả câu viết sẵn bằng tiếng Việt; câu khác thành câu chung. `tests/translations.test.mjs` quét source và báo đỏ khi thiếu khóa, câu ghép động chưa khai báo (kể cả trong `notify` và các hàm `set…Error/Notice/Message`) hoặc giao diện hiện thẳng nội dung lỗi bắt được. Câu nội bộ được miễn nằm trong `exemptions` của test đó. Quy tắc này áp dụng cho cả khu khách và khu Admin.
- Chữ khách thấy ngoài `<T>` và `t()` (tiêu đề tab, mô tả, nhãn ẩn, chữ JSX, prop hiện chữ) được `scanCustomer` trong `tests/translations.test.mjs` quét. Tiêu đề tab viết sẵn tiếng Việt theo mẫu "Tên trang — Elmee" ở `metadata` của từng trang. Từ được giữ nằm trong `keptPhrases`. Khi thêm prop hiện chữ mới, thêm tên prop vào `translatedProps` hoặc `writtenProps`. Ghi chú hệ thống trong lịch sử đơn được nhận ra bằng `isSystemNote` ở `src/lib/order-workflow.ts` rồi dịch khi hiện; ghi chú người dùng nhập giữ nguyên văn.
- PostgreSQL lưu dữ liệu thật; Prisma schema cùng migration là nguồn cấu trúc. Giao dịch thay đổi dùng kiểm quyền, version, idempotency, audit và transaction để hạn chế ghi trùng hoặc ghi nửa chừng.
- Không có biến thể size/SKU. Size là lời tư vấn trong ghi chú. Đơn khách gửi là `pending`; kho chỉ được giữ sau khi staff xác nhận. Thanh toán diễn ra ngoài app; app không có màn hình hay API ghi sổ thanh toán trong phạm vi hiện tại.
- Theme dùng token màu ở `src/app/globals.css`: nền trắng, điểm nhấn sakura pastel và chữ có tương phản đủ đọc. Giao diện hiện chỉ dùng tiếng Việt, không lưu lựa chọn ngôn ngữ trên thiết bị.
- Ứng dụng dùng một luồng nghiệp vụ. Thông tin xác thực và chính sách giá thuê cần được cấu hình khi vận hành.

## Tìm kiếm và chia sẻ liên kết

- `src/lib/site-metadata.ts` là nơi duy nhất quyết định site mở hay đóng với công cụ tìm kiếm, địa chỉ chính thức, ảnh chia sẻ và cách cắt mô tả. File chỉ gồm hàm thuần nhận biến môi trường. `next.config.ts` import file này nên trong đó không dùng `@/` hay module server.
- Header `X-Robots-Tag` nằm trong `next.config.ts`. `src/app/robots.ts` và các trang tĩnh lấy biến lúc build. `src/app/sitemap.ts` chạy ở mỗi yêu cầu và đọc sản phẩm qua `publishedSlugs()` trong `src/server/rental/storefront.ts`, chờ DB tối đa 8 giây.
- Trang công khai mới: gọi `publicMetadata({ path, title, description })` và thêm đường dẫn vào `publicPaths`. Trang riêng tư mới: đặt `robots: privatePage`. Không đặt canonical hay Open Graph ở layout gốc.
- `htmlLimitedBots: /.*/` giữ tiêu đề và thẻ chia sẻ trong `<head>` với mọi ứng dụng có gửi `User-Agent`. Đổi lại, lần mở trực tiếp trang sản phẩm chờ DB trả lời rồi mới hiện. Bấm từ trang khác như `/wishlist` vẫn hiện "Đang tải…"; đi từ `/products` thì trang cũ ở lại tới khi có kết quả.
- Ảnh chung là `public/images/elmee-share.jpg`, 1200 × 630 px, tối đa 300 KB. Khi thay ảnh, đổi cả tên file, vì Zalo và Facebook lưu ảnh cũ.
- Test: `tests/server/site-indexing.test.ts`, `tests/page-metadata.test.jsx` và phần tương ứng trong `scripts/smoke-test.mjs`.

## Quy tắc sửa an toàn

Trước code: xác định use case, file sở hữu và UAT mong đợi; không tự đặt giá/cọc/phí/quy định. Sau code: format, lint, test, build, smoke, security review và kiểm giao diện desktop/mobile liên quan. Nếu thiếu môi trường, ghi `BLOCKED`, không coi test cũ là kết quả mới. Mỗi file đổi cần được giải thích vai trò, có test và bản lưu source mới. Xem `feature.md` cho hành vi, `setup.md` cho cấu hình và lệnh.

- Catalog phân trang và lọc cục bộ, không đổi URL hay ghi DB.

## Xác thực bằng email và mật khẩu

Form đăng ký và đăng nhập gửi JSON đến route xác thực theo khu. Handler kiểm tra dữ liệu, Origin và giới hạn tần suất trước khi tạo `User` hoặc kiểm mật khẩu. Server phát cookie phiên và lưu hash token trong `Session`, theo scope. `sessionContext` trong `src/server/http/security.ts` đọc phiên và tạo token CSRF cho API. Nghiệp vụ Admin tiếp tục kiểm `StaffProfile` trên server; CLI cấp tài khoản qua `scripts/provision-staff.ts`.

**Hạn mức.** `rateLimit` trong `src/server/http/security.ts` đếm theo phút trong bảng `RateLimitBucket`, khóa là bản băm. `limits` giữ các con số riêng, `clientAddress` đọc địa chỉ mạng và gộp IPv6 theo dải `/64`. Mục đếm theo email luôn đi cùng địa chỉ mạng; không thêm hạn mức chỉ theo email, vì người lạ sẽ chặn được chủ tài khoản.

**Đổi và đặt lại mật khẩu.** Trình duyệt gọi `sendPasswordRequest` (`src/lib/api/password.ts`) → `POST /api/auth/{change-password,forgot-password,reset-password}` hoặc cùng tên dưới `/api/admin/auth/` → `src/server/auth/handler.ts` kiểm Origin, CSRF, hạn mức, dữ liệu → `src/server/auth/password-service.ts` ghi `User`, `Session`, `VerificationToken`, `AuditEvent`.

- Mọi nơi tạo phiên cho tài khoản có sẵn, tạo hoặc dùng liên kết, đổi mật khẩu đều gọi `lockUser` trước, rồi quyết định theo dữ liệu đọc sau khi khóa. Cách đăng nhập mới cũng phải làm vậy.
- Tìm tài khoản, tạo liên kết và gửi thư chạy trong `after()` của Next.js, sau khi đã trả lời. `after()` không tự thử lại; gửi lỗi thì liên kết bị xóa để không tính vào tối đa ba liên kết.
- Câu chữ của thư nằm trong `src/server/auth/password-emails.ts`.
- `src/components/password-forms.tsx` chứa ba form dùng chung cho hai khu. `src/components/store/account-password.tsx` và `src/components/admin/admin-password.tsx` nối form với phiên của từng khu.
- Trang khách: `/forgot-password`, `/reset-password`, form đổi mật khẩu ở `/account`. Trang quản trị: `/admin/forgot-password`, `/admin/reset-password` (khai trong `signedOutPages` của `admin-shell.tsx`, không kiểm phiên) và `/admin/account` (`adminAccount` trong `src/lib/access.ts`, mọi nhân viên có phiên đều mở được).
- `scripts/staff-password.ts` là lệnh `staff:password-reset`. `scripts/ask-password.ts` hỏi mật khẩu ẩn, dùng chung với `provision-staff.ts`.
- Test: `tests/integration/passwords.test.ts` (PostgreSQL, gồm các ca chạy cùng lúc), `tests/server/rate-limit.test.ts`, `tests/server/staff-password.test.ts`, `tests/password-forms.test.jsx`. Hộp thư SMTP giả là `tests/integration/mail-server.ts`.

## Thông báo đơn thuê

`order-service.ts` gọi `queueNotifications` (`src/server/notifications/outbox.ts`) trong cùng giao dịch với thay đổi của đơn để thêm dòng vào bảng `OrderNotification`. Sau khi trả lời, `src/app/api/v1/[...path]/route.ts` gọi `sendDueNotifications` bằng `after()` của Next.js. Hàm này nhận từng dòng tới hạn (dòng đang có máy khác gửi thì bỏ qua), đọc đơn, dựng thư bằng `order-emails.ts` và gửi qua `src/server/email/mailer.ts`. Dịch vụ từ chối một địa chỉ thì gửi tiếp thư khác, dịch vụ hỏng thì dừng lượt đó. Bảng chỉ giữ mã đơn, tên sự kiện và mã lỗi, không giữ email hay nội dung thư. Nếu máy chủ dừng đúng lúc vừa gửi xong, thư đó có thể được gửi lại; các lần gửi dùng cùng `Message-ID`.

`mailer.ts` không biết gì về đơn thuê và nói SMTP qua `nodemailer`, nên tính năng email khác có thể dùng lại. Thêm sự kiện mới: thêm tên và câu chữ trong `order-emails.ts` rồi gọi `queueNotifications` ở nơi thay đổi dữ liệu. Test: `tests/server/order-emails.test.ts` và các test email cuối `tests/integration/rental-service.test.ts`.

## Đọc tồn dùng chung

`src/server/rental/stock.ts` sở hữu truy vấn các đơn đang giữ tồn, khóa kho và phép tính tồn theo ngày, gồm lượng giữ không có ngày kết thúc của đơn thuê quá hạn và đơn `cleaning`. `src/lib/order-workflow.ts` sở hữu các bước chuyển, nhãn cho staff và điều kiện quá ngày lấy. `mapCustomerOrder` trong `mappers.ts` đổi `cleaning` thành `returned` và bỏ ghi chú tình trạng đồ trước khi trả đơn cho khách. Adapter `prisma-repository.ts` dùng cùng truy vấn và chỉ trả các trường tồn theo hợp đồng của adapter. `services.ts` giữ các kiểu dùng để ghép handler, còn `repositories.ts` mô tả contract đọc đang được dùng.

Thao tác công khai chỉ đọc `availability.check` đi từ `GET /api/v1/availability/check?pickupDate=&returnDate=` qua HTTP handler, `input.ts`, rồi `service.ts`. Service đọc sản phẩm công khai, đơn giữ tồn và khóa lịch trong một transaction `RepeatableRead`, tính bằng `dateRange`, `allocations` và `peakOccupancy`, trả số còn trống theo slug. Thao tác này không cần chính sách giá, không khóa sản phẩm và không ghi báo giá. Form tra lịch nhanh dùng thao tác này. Form thuê vẫn dùng `availability.quote`.

Quy tắc tạo checkpoint Git nằm trong `AGENTS.md`. Hook tại `.githooks/pre-commit` gọi `scripts/check-staged-secrets.mjs` để kiểm tra dữ liệu staged. Xem mục Checkpoint Git trong `docs/setup.md` để bật hook trên một checkout.

`AGENTS.md` giữ quy tắc làm việc và các quyết định nghiệp vụ hiện hành. `CLAUDE.md` nạp file này cho Claude Code. `.claude/settings.json` khai báo hai plugin ECC và pstack cùng mức hook của ECC. Cách cài nằm ở mục [Plugin Claude Code](setup.md#plugin-claude-code).

Dùng bản đồ này để lần từ route qua contract, handler/service, dữ liệu và test cần thiết. Cập nhật bản đồ khi đường dẫn hoặc quyền sở hữu source thay đổi.

## Vòng phát triển 5 agent

`.claude/agents/` định nghĩa năm vai trò: Business Analyst, Developer, QA, Code Reviewer và CI/CD. `.claude/skills/phat-trien/SKILL.md` điều phối thứ tự làm việc và mẫu summary gửi chủ shop. `.claude/workflow/backlog.md` giữ tiêu chí hoàn thiện, hạng mục và trạng thái. Mở phiên Claude Code mới tại thư mục repo rồi gõ `/phat-trien` để chạy hạng mục kế tiếp. Thay đổi chỉ vào `main` sau khi chủ shop duyệt summary.

## Admin Mốc 1

Đối chiếu trường vận hành với `prisma/schema.prisma`, sau đó kiểm tra trường đi qua biểu mẫu, contract và service trước khi ghi dữ liệu. Ma trận thao tác và UAT theo trường nằm ở `feature.md`. Tài liệu tham chiếu bố cục Mobbin và cách chạy kiểm tra nằm ở `setup.md`.

## Admin Mốc 2

Ảnh sản phẩm mới đi từ `POST /api/v1/admin/products/media` qua kiểm phiên Admin, quyền `catalog:manage`, Origin, CSRF và xử lý WebP trong `media.ts`. `product-photos.ts` đặt khóa theo slug và mã nội dung rồi chuyển cấu hình `PRODUCT_IMAGE_STORAGE_URL` cho util server `file-storage.ts`. Util chọn adapter và thực hiện ghi hoặc đọc tệp theo khóa hay URL thuộc đúng cấu hình. Khi dịch vụ xác nhận, server ghi sự kiện tải và trả đường dẫn của ứng dụng. `admin.products.save` kiểm bằng chứng tải và slug, sau đó lưu URL gốc bằng `product.id` và vị trí trong `ProductImage`. `/media/product/[slug]/[digest]` kiểm trạng thái công khai hoặc quyền Admin trước khi đọc ảnh.

`/admin/products` lưu qua `admin.products.save` → HTTP handler → `input.ts` và quyền `catalog:manage` → transaction trong `admin-service.ts` → `ProductImage`. `additionalPhotos` biểu diễn ảnh sau ảnh đại diện. Ghi vị trí từ thứ tự mảng và gỡ liên kết ảnh thừa trong cùng transaction. Media đã tải tiếp tục dùng endpoint và chính sách truy cập hiện có. DTO catalog vẫn trả ảnh đại diện.

Số đo, chất liệu và cách bảo quản nằm trong bảng riêng `ProductDetail`. `productDetailFields` trong `src/lib/product-details.ts` là danh sách ô duy nhất: nhãn, độ dài, ô nào là số đo, ô nào không dùng cho phụ kiện, và cách viết số hợp lệ (`cleanMeasurement`, lưu dấu phẩy thập phân). Form (`admin-product-details.tsx`), `input.ts` và trang khách (`src/components/store/product-details.tsx`) đều lấy từ đó. Thêm hoặc bớt ô: sửa danh sách này, model `ProductDetail` và thêm migration mới. `src/server/rental/product-details.ts` là nơi duy nhất đọc và ghi bảng, hỏi `to_regclass` ở mỗi lần dùng và không ghi nhớ kết quả, vì migration chạy tay sau khi code mới đã lên. Không thêm cột vào `Product` và không `include` quan hệ `detail`: Prisma đọc mọi cột nên DB chưa migrate sẽ hỏng cả danh mục. `admin.products.list` bỏ trường `details` khi chưa có bảng; `admin.products.save` không có `details` thì giữ số đã lưu, có mà chưa có bảng thì trả 503. API danh mục công khai, tồn, giá và báo giá không đọc bảng này. Test: `tests/product-details.test.jsx` và ba test cuối trong `tests/integration/rental-service.test.ts`.

`/admin/customers`, `/admin/reviews`, `/admin/team` đọc qua `admin-read-service.ts`. Lịch sử khách tải theo trang qua `admin.orders.list` với `customerId` sau khi giao diện kiểm quyền đơn, API tiếp tục kiểm quyền phía server. Quyết định feedback và chỉnh quyền nhân sự ghi qua service hiện hành.

Tổng quan đọc `admin.orders.summary`, Đơn thuê đọc `admin.orders.list` theo trang và `admin.orders.get` khi mở một đơn. Đường dẫn từ Tổng quan truyền hàng việc qua `queue` và mã đơn qua `order`. Ghi đơn tiếp tục qua `admin.orders.transition`. Sản phẩm dùng `admin.products.list/save` và endpoint tải ảnh sản phẩm hiện có. Lịch kho gọi `GET /api/v1/admin/availability/stock` → HTTP handler → contract và quyền `availability:manage` → `admin-read-service.ts` → truy vấn tồn Prisma. Phản hồi gồm thông tin vận hành của sản phẩm và số lượng mỗi ngày, không kèm dữ liệu cá nhân trên đơn. Các thao tác ghi khóa dùng các mutation hiện có.

## Khung quản trị

- **Kiểm quyền trang.** Mỗi `page.tsx` trong `src/app/admin` trả nội dung qua `adminPage` ở `src/server/auth/admin-page.tsx`. `adminAccess` trong `src/server/auth/admin-access.ts` đọc phiên Admin và `StaffProfile`, rồi cho qua, chuyển tới `/admin/login?from=<trang>` (đăng nhập xong thì về trang đó, chỉ nhận trang có trong `adminNavigation`), báo không có quyền, hoặc báo dịch vụ chưa sẵn sàng khi DB lỗi (có ghi log). Quyền của trang lấy từ `adminNavigation` trong `src/lib/access.ts`, cùng nguồn với menu. API vẫn kiểm quyền riêng qua `operationPermission` và là ranh giới bảo mật; thao tác `admin.*` không khai quyền thì luôn bị từ chối.
- **Provider riêng.** `src/components/admin/admin-provider.tsx` giữ phiên và thông báo của Admin, `src/components/admin/admin-sign-in.tsx` là form đăng nhập. `src/components/layout/app-providers.tsx` không bọc `/admin` bằng provider của khách. Hai khu chỉ dùng chung ngôn ngữ, `src/components/ui`, `src/components/action-notice.tsx` và `src/components/api-actions.ts`. `tests/admin-frame.test.jsx` chặn import chéo ngoài danh sách này.
- **Giữ form.** Provider phân biệt lỗi tạm thời khi kiểm phiên với phiên đã hết. Khi phiên hết, nội dung đang mở được ẩn và gắn với ID tài khoản cũ, chỉ hiện lại cho đúng tài khoản đó.
- **Phân trang.** `admin.orders.list`, `admin.customers.list`, `admin.reviews.list` trả `{ items, total, page, pageSize }`. `admin-read-service.ts` lọc, đếm và giới hạn trang trong SQL. Danh sách đơn chỉ có trường gọn, chi tiết đi qua `admin.orders.get`. Sản phẩm, khóa lịch và nhân viên vẫn trả trọn danh sách.
- **Đơn thuê.** `admin-orders.tsx` chọn giữa danh sách và chi tiết, `admin-order-detail.tsx` dựng chi tiết, `admin-order-steps.tsx` chứa nút theo bước, vùng xác nhận và thanh tiến trình. Các bước được phép vẫn lấy từ `orderTransitions` trong `src/lib/order-workflow.ts`; bước đứng đầu mỗi trạng thái là nút chính. `admin-order-parts.tsx` giữ nhãn trạng thái, tên hàng việc và cách ghi ngày dùng chung với Tổng quan và Khách hàng.
- **Người xử lý.** `adminOrderRelations` và `mapAdminOrder` trong `src/server/rental` thêm `actor` vào lịch sử đơn cho Admin. API khách dùng `orderRelations` và `mapCustomerOrder`, không đọc tên nhân viên.
- **Giao diện.** `src/app/styles/admin.css` giữ token `--admin-*` và mọi lớp `admin-*`: khung, thanh công cụ, bộ lọc, bảng, nhãn trạng thái, thông báo, form. `admin-ui.tsx` có nút Làm mới và khối trống, `admin-icons.ts` gắn biểu tượng theo đường dẫn trong `adminNavigation`. Trang mới dùng lại các lớp này. `/layout-preview` cũng dùng bảng đơn nên token đặt ở `:root`.
- **Mô tả sản phẩm.** `src/lib/rich-text.ts` đọc và ghi tập Markdown nhỏ, giữ giới hạn ký tự. `src/components/admin/admin-rich-text.tsx` là khung soạn (Tiptap), chỉ tải ở trang quản trị. `src/components/store/rich-text.tsx` dựng mô tả cho khách; kiểu chữ dùng chung là lớp `store-rich-text` trong `products.css`.
- **URL.** `src/components/admin/admin-list.tsx` đọc và ghi từ khóa, bộ lọc, trang và đơn đang mở vào query bằng `history.pushState/replaceState`, nên trang không dựng lại ở server. `admin-data.tsx` giữ nội dung đang hiện trong lúc tải lại.

## Xem trước bố cục

`/layout-preview` dùng một object trong `src/components/layout-preview/fixtures.json`. Component nhận dữ liệu qua props. `AppProviders` bỏ qua provider API, phiên và lựa chọn ở tuyến xem trước khi phát triển. Trang nghiệp vụ tiếp tục dùng provider HTTP theo scope và trả dữ liệu thật.

Danh mục mẫu hiển thị sáu mục từ mảng `products`, dùng ba ảnh minh họa có sẵn trong `public/images/`. Ba file `sakura-*.png` dùng cho banner, dữ liệu mẫu và smoke test. Ba file `standee-*.webp` là bản 800 × 1200 px của cùng ảnh, chỉ dùng để trang trí `/products`.

Trong môi trường phát triển, `src/app/(store)/page.tsx` chuyển `/` sang `/layout-preview` khi `DATABASE_URL` trống. Trang chủ không gọi `storeProducts()`.

`landing.css` định kiểu riêng cho khung giới thiệu, quy trình và ưu đãi trên trang chủ. Ở màn hình hẹp, nội dung và thao tác đứng trước ảnh. `home.css` tiếp tục chứa kiểu dùng chung. `product-card.tsx` dùng chung phần ảnh, tên và giá giữa cửa hàng và preview. `booking.css` trình bày lịch và drawer. `admin.css` quy định cách hiển thị bảng và điều hướng quản trị.

`catalog.tsx` giữ bộ lọc cục bộ và dùng thanh tìm gọn trong `store.css`. Nền giấy `#FDFAF6` trong `theme.css` dùng chung cho trang khách và preview.

`/products` ghép mục tra lịch `quick-booking.tsx` và danh mục `catalog.tsx` thành hai vùng độc lập. `products.css` đặt khung tra lịch ngang toàn vùng nội dung và áp dụng bố cục thanh lọc riêng cho danh mục. Tra lịch gửi một yêu cầu `availability.check` cho mọi sản phẩm công khai, lọc theo danh mục trên danh sách đã tải và hiển thị kết quả trong mục tra ngày. Danh mục dùng từ khóa, bộ lọc và sắp xếp cục bộ.

`catalog-data.tsx` giữ danh sách sản phẩm dùng chung. `ready` nghĩa là đã có một danh sách và vẫn đúng khi lần tải lại sau đó bị lỗi, `error` là lỗi của lần tải mới nhất. Chưa có cả hai nghĩa là đang tải. Lần tải mới hủy lần tải cũ. Kiểu của kết quả tra lịch, gồm nút "Đóng" và nhãn còn trống, nằm ở `store-quick-results` trong `booking.css` để `/products` và `/availability` dùng chung. Test: `tests/catalog-loading.test.jsx`.

`saved-region.tsx` là vùng nội dung chung của `/cart` và `/wishlist`: chờ, tải lỗi kèm "Thử lại", hoặc món đã lưu. Vùng này không bị gỡ khi đổi trạng thái nên giữ được tiêu điểm. `failed` của `useSelection` nghĩa là chưa có danh sách nào và lần tải mới nhất lỗi. `RemovalHandoff` trong `focus.tsx` đưa tiêu điểm về vùng này khi danh sách tải lại gỡ mất món hoặc form khách đang đứng; phiếu thuê dùng cùng cách cho câu báo giá đã đổi.

`src/lib/customer-account.ts` là nơi duy nhất quyết định "dữ liệu này của ai" ở khu khách; `api-provider.tsx` nối nó với API và sự kiện cửa sổ. Mỗi lần tài khoản đổi hoặc không còn chắc chắn, `visit` tăng: yêu cầu riêng tư đang chờ bị hủy, phản hồi muộn bị bỏ, và giá trị giữ bằng `useAccountState` (báo giá, xác nhận đơn) không đọc được nữa. Riêng báo giá chưa gửi được giữ với `returns`: cùng khách đăng nhập lại thì đọc lại được, cho tới khi `draftId` đổi (đăng xuất hoặc khách khác). Dữ liệu mới thuộc về một khách phải đi qua `useAccountState`, `draft` (phần khách nhập) hoặc `key={visit}`. `known` nghĩa là đã xác nhận ai đang đăng nhập hoặc không có ai, `error` là lỗi của lần kiểm mới nhất. Khóa `rental-store.account-change.v1` trong `localStorage` chỉ chứa một mã ngẫu nhiên, đổi khi có người đăng nhập hoặc đăng xuất để các tab khác kiểm lại; không đọc được thì coi như tài khoản có thể đã đổi. `catalog-data.tsx` đếm trong `revisions` số lần một sản phẩm bị ẩn hoặc đổi tên, giá, số ngày, để form bỏ báo giá cũ. `customer-account.ts` cũng giữ các báo giá đã gửi mà khách chưa thấy mã đơn, trong bộ nhớ của trang và ở khóa `rental-store.sent-quotes.v1` trong `localStorage` để còn sau khi tải lại và ở tab khác. Mỗi mục chỉ có `id` (mã báo giá) và `at` (thời điểm gửi). `sendingQuote` ghi lần gửi trước khi yêu cầu rời trình duyệt và trả tối đa 20 mã mới nhất trong 7 ngày để gửi kèm; gửi lại cùng báo giá và ghi chú thì trả đúng danh sách cũ, vì cùng khóa chống gửi trùng. `quotesAnswered` bỏ mã khi `rental-request.tsx` đã hiện đơn (`src/lib/send-request.ts` gửi yêu cầu và đọc đơn trước nếu server báo đã có). Mỗi lần ghi đều đọc lại thiết bị và chỉ thêm hoặc bỏ mã liên quan. Đăng xuất thành công ở tab này thì xóa cả khóa; khách khác đăng nhập thì chỉ bỏ mã trang này đã gửi. Thiết bị không cho lưu thì chỉ còn bộ nhớ của trang. `api-provider.tsx` giữ `signOutSettled` để form đăng nhập chờ lần đăng xuất đang chạy của tab. Test: `tests/account-data.test.jsx`.

Form khách dùng `useApiAction` từ `api-provider.tsx`. Hook này bọc bản dùng chung ở `src/components/api-actions.ts` và trả tiêu điểm về nút hoặc ô vừa dùng khi gửi xong, trừ khi khách đã chuyển chỗ. Gắn `outcomeRef` vào kết quả (nhận tiêu điểm khi thành công) và câu lỗi (nhận khi nút còn khóa). Form bị gỡ khi thành công thì truyền thêm hàm tìm nơi đến, như `SessionPanel` làm cho đăng nhập và đăng xuất. Admin import thẳng bản dùng chung nên không đổi. Test: `tests/focus-recovery.test.jsx`.

`ApiProvider` giữ lượt mới nhất của cả trang khách (`claimFocus`, `settleFocus`), nên yêu cầu cũ không kéo tiêu điểm khỏi việc khách làm sau. Thao tác tự đưa tiêu điểm tới một vùng, như "Thử lại" hay xóa món, gọi `claimFocus`. `src/components/store/focus.tsx` chứa phần không gắn với yêu cầu: `LockableButton` (nút hết dùng được mà vẫn giữ tiêu điểm, kiểu ở `.store-lockable` trong `shell.css`), `useFocusHandoff` (nút bị gỡ), `useDisabledHandoff` (nút vừa bị khóa) và `NoticeFocus` (đóng thông báo nổi). Admin không dùng file này.

`src/app/(store)/products/[slug]/page.tsx` nhận slug và đọc sản phẩm công khai qua `storefront.ts`. Hai tuyến dùng utility trực tiếp trong JSX và các utility cho biểu mẫu, mục thu gọn trong `src/app/styles/products.css`.

Chuyển động khu khách nằm trong CSS của ảnh trang chủ, thẻ danh mục và khung tra lịch. Mỗi hiệu ứng chuyển động chỉ chạy khi thiết bị cho phép; viền focus và trạng thái mở của khung lịch vẫn hiển thị khi bật giảm chuyển động.

`preview-sign-in.tsx` đọc hai tài khoản mẫu từ fixture và giữ vai trò đã chọn trong state của component. Vai trò chỉ quyết định khối đơn/phản hồi khách hoặc bảng Admin mẫu được hiển thị trên trang phát triển. Tải lại trang sẽ xóa state.

`src/app/styles/theme.css` giữ màu nhấn `#660000` đã xác minh và nền giấy CSS tạm thời của khu khách. Root layout nạp các utility qua `globals.css`. Lớp `store-theme` giới hạn bảng màu trong khu khách. Các portal khách nhận token theo lớp của từng sheet. Phần khách trong preview dùng bộ màu này. Bảng Admin dùng token gốc. Font tiêu đề và tiêu đề phụ tiếp tục lấy từ CSS hiện tại trong khi chờ thông số và tài nguyên font Canva dùng được trên web.

## Trang hướng dẫn thuê và Góc feedback

`/rental-guide` lấy sáu bước từ `rentalSteps` trong `home-rental-policy.tsx` và câu hỏi từ `rental-faq.tsx`, nên sửa ở đó sẽ đổi cả trang chủ. Các mốc thời gian nằm trong `keyTerms` của trang. Kiểu dáng ở `src/app/styles/guide.css`.

`/feedback` đọc đánh giá đã duyệt qua `src/server/rental/published-reviews.ts`. `published-reviews.tsx` truyền kết quả cùng nội dung của `src/lib/feedback-wall.ts` vào `feedback-wall.tsx`. File `feedback-wall.ts` liệt kê ảnh trong `src/assets/feedback/anh` và `src/assets/feedback/tin-nhan` khi build. Kiểu dáng ở `src/app/styles/feedback.css`.

## Nguồn thiết kế và phạm vi token

Đi từ route trong `src/app` tới các component trong `src/components/store`, `src/components/admin`, `src/components/layout` và thành phần shadcn/Radix trong `src/components/ui`. Đối chiếu CSS toàn cục, CSS theo khu, token portal, và font ở `src/app/layout.tsx` trước khi đề xuất token mới.

Quyết định đã duyệt và thông số ELMEE nằm trong [feature.md](feature.md#giao-diện-elmee-cho-khu-khách). Khi thiết kế thay đổi, ghi giá trị token đã xác minh, layout cần giữ, quy ước typography và component, nguồn tham chiếu, cách áp dụng, điều đã loại và điểm chưa xử lý trong tài liệu hiện có. Cách chạy kiểm tra trực quan nằm trong [setup.md](setup.md#kiểm-tra-trực-quan).

Tailwind CSS v4 được nạp tại root layout qua `src/app/globals.css`. Đặt utility bố cục đơn giản trong JSX. Các utility có tên trong `src/app/styles/` nhóm style dùng chung, trạng thái và breakpoint. Tailwind tạo CSS từ tên class tĩnh trong source. Nút cơ sở và form dùng layer `components` để utility tại nơi sử dụng có thể ghi đè.

## Chẩn đoán API

`src/server/http/handler.ts` phân biệt lỗi khi đọc phiên, cập nhật bộ đếm và gọi service. Tên thao tác lấy từ hợp đồng API. Phản hồi công khai vẫn qua `errorResponse`. Hàm này gọi `src/server/http/failure-log.ts` để ghi một dòng JSON đã lọc cho mỗi lỗi server, ở mọi môi trường, với cùng mã yêu cầu trong `X-Request-Id`.

`src/server/db/transaction.ts` là nơi duy nhất thử lại giao dịch `Serializable` bị PostgreSQL hủy vì xung đột, kể cả khi xung đột chỉ lộ ra lúc `COMMIT` hoặc trong truy vấn thô khóa dòng. Hết lượt thì hàm này ném lỗi 503 kèm câu mời gửi lại. Mã truyền vào có thể chạy tới 8 lần nên chỉ được làm việc với DB. Test: `tests/server/transaction.test.ts` và các test gửi cùng lúc trong `tests/integration/rental-service.test.ts`.

`orders.create` nhận `unansweredQuoteIds` (không bắt buộc, tối đa 20): các báo giá khách đã gửi mà không nhận được trả lời. Trong một giao dịch, `order-service.ts` khóa báo giá của khách theo thứ tự mã (`lockQuotes`), rồi mới khóa sản phẩm. Nếu một báo giá đã có đơn thì trả 409 kèm `fields.orderId`; nếu chưa thì xóa các báo giá cũ và tạo đơn, nên lần gửi cũ tới muộn nhận 404. Gửi lại cùng khóa chống gửi trùng thì `mutation` gọi hàm `replay` của `orders.create`: đọc lại đơn của chính khách qua `mapCustomerOrder` để trả trạng thái hiện tại, không ghi gì. Thao tác không truyền `replay` vẫn trả bản đã lưu.

`GET /api/health` (`src/app/api/health/route.ts` → `src/server/http/health.ts`) đọc thử một đơn theo trạng thái `cleaning`, nên cũng báo 503 khi DB chưa có migration `20261223000000_order_cleaning_status`.

`mappers.ts` bỏ sản phẩm có dữ liệu chưa đủ khỏi danh mục khách và trả sản phẩm đó cho Admin kèm `needsRepair`.

## Workflow database

Job `verify` của `.github/workflows/database.yml` chạy format, lint, test giao diện và test server, rồi kiểm tra migration bằng PostgreSQL tạm. `scripts/check-catalog.ts` kiểm tra bảng giới hạn yêu cầu, phiên và sản phẩm. `scripts/smoke-test.mjs --database` gọi hai API khách trên bản build với DB kiểm thử loopback. Job `integration` chạy song song, dùng PostgreSQL có sẵn trên runner để chạy `tests/integration/rental-service.test.ts` qua `scripts/integration-test.mjs`. Job Render riêng chỉ chạy khi cả hai đạt và chỉ nhận URL thật ở bước migration.

Bản thử Funky Bird khai báo font ở `src/app/styles/theme.css` cho dòng trên logo. Trang chủ tách từng chữ ELMEE trong hero và giữ tên truy cập chung cho tiêu đề. Trong `landing.css`, các hiệu ứng `store-letter-*` dùng thứ tự chữ để đặt nhịp hiện và nghiêng. Hiệu ứng rê chuột chỉ chạy trên thiết bị có con trỏ chính xác. Font trong `landing.css` áp dụng cho ELMEE ở hero và chữ “Nàng” trong tiêu đề FAQ mà `rental-faq.tsx` tách sau khi dịch, chỉ trong trang chủ.

Các danh mục trong hero giữ nguyên tên cho trình đọc màn hình. Mỗi chữ hiển thị dùng hai mặt thẻ CSS và nét kẹp CSS trên dây cong `src/assets/category-line.svg`.
`category-tags.tsx` là Server Component. Vị trí ký tự trên dây xác định độ trễ intro, mỗi vị trí cách nhau 10 ms. Trong `landing.css`, `store-tag-enter` chạy trên thẻ ngoài trong 580 ms. Phần tử bên trong xử lý lật khi rê chuột. Cả hai hiệu ứng đều tắt khi giảm chuyển động.

`landing.css` định nghĩa bóng chữ ELMEE và hiệu ứng cho chữ Nàng. Chỉ `FaqHeading` tách chữ Nàng và Elmee để tạo hiệu ứng trong tiêu đề.
Trong trang chủ, `landing.css` giới hạn Sofia Sans VN Bold cho tiêu đề h2, tiêu đề phụ và nhãn. Trong h2, chỉ chữ Nàng dùng Funky Bird. Không áp dụng font này lên vùng nội dung cha.

`theme.css` đồng bộ màu và chuyển động của biểu tượng và chữ trên liên kết `store-header-brand` ở đầu và cuối trang.

Từ 1024 px, hero, Chính sách, FAQ và Ưu đãi dùng `--store-landing-columns` theo tỷ lệ 45/55. Mốc chữ bên phải của FAQ và Ưu đãi cách mép cột `--store-landing-text-inset` (2 rem), bằng lề chữ trên ảnh hero. Danh sách Chính sách bắt đầu bằng cột số 2,5 rem sát đầu đường kẻ, tiếp đến khoảng cách 1,25 rem rồi đến nội dung. `--store-landing-column-gap` giữ khoảng trống ở cuối cột trái. Trong `landing.css`, hàng nhãn Chính sách và đường nhấn Ưu đãi rộng 95% cột tương ứng. Đường Chính sách chiếm phần còn lại cạnh nhãn. Khối giới thiệu chính sách căn trái, lưới chính sách căn số và biểu tượng giữa khối nội dung, bỏ cột biểu tượng trên điện thoại.

Tiêu đề Chính sách dùng cỡ chữ theo chiều rộng cột. Khi Sofia Sans VN chưa tải, trình duyệt ưu tiên Arial Bold cục bộ với `size-adjust: 88%`. Tiêu đề có thể xuống dòng nếu font dự phòng quá rộng.

`StaggeredList`, `StaggeredOffers` và `StaggeredFaq` dùng chung `useStaggeredItems` để theo dõi các dòng Chính sách, bước thuê, thẻ ưu đãi và câu hỏi FAQ trang chủ. Tiêu đề và mô tả Ưu đãi dùng trạng thái data-visible của đường nhấn để mở từ phải sang trái. Mỗi danh sách có một `IntersectionObserver`. Mục nhận focus hiện ngay. `RentalFaq` chỉ bật hiệu ứng khi nhận prop `staggered`. Hiệu ứng `store-list-item-in` chỉ áp dụng cho các mục trực tiếp của danh sách. Khi ít nhất 20% diện tích dòng nằm trong màn hình, trình duyệt bắt đầu hiệu ứng và ngừng theo dõi dòng đó. Biến `--row-delay` giữ khoảng cách tối thiểu 65 ms giữa các lần bắt đầu. Tiêu đề và từng dòng dùng chung `--section-title-start` (60 ms). Mỗi dòng trượt lên 12 px trong 480 ms. Khi mở trực tiếp #uu-dai, nội dung hiện ngay.

Tiêu đề quy trình thuê và Chính sách dùng chung kiểu chữ và `--section-title-intro` trong `landing.css`. Riêng tiêu đề quy trình thuê dùng màu chữ `--primary`. Quy trình thuê lấy giới hạn cỡ chữ theo chiều rộng cột Chính sách, giữ liên kết hướng dẫn bên phải và bắt đầu hiệu ứng khi `ScrollReveal` báo phần này vào màn hình. Quy trình và FAQ dùng `triggerOnly` để giữ nền và nút tĩnh. Chính sách và Ưu đãi chỉ theo dõi đường nhấn và danh sách.

`vi.json` lưu điểm xuống dòng của tiêu đề FAQ. `FaqHeading` tách riêng tên Elmee để áp dụng ánh sáng trong tiêu đề.

`LandingAccentLine` theo dõi từng đường nhấn bằng `IntersectionObserver`. Trong `landing.css`, nhãn Chính sách dùng chung trạng thái và thời gian chuyển động với đường nhấn. Quãng đường di chuyển bằng chiều rộng hàng trừ chiều rộng nhãn và khoảng cách giữa hai phần. Khi đường nhấn có `data-visible="true"`, tiêu đề dùng `store-section-title-in` để trượt vào 28 px và mở `clip-path` từ trái sang phải. Mô tả dùng `store-section-copy-in` để trượt vào 14 px và hiện dần. Tiêu đề chạy trong 650 ms sau 60 ms chờ, mô tả chạy trong 550 ms sau 260 ms chờ. Cả cụm dùng chung `--accent-ease`.
