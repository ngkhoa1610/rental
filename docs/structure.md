# Bản đồ mã nguồn Elmee

Tài liệu này dành cho người sửa mã. Hành vi của web nằm ở [feature.md](feature.md). Lệnh và cấu hình nằm ở [setup.md](setup.md). Quy tắc làm việc nằm ở [AGENTS.md](../AGENTS.md).

- [1. Nền tảng](#1-nền-tảng)
- [2. Bản đồ thư mục](#2-bản-đồ-thư-mục)
- [3. Một yêu cầu đi qua đâu](#3-một-yêu-cầu-đi-qua-đâu)
- [4. Ai giữ quy tắc nào](#4-ai-giữ-quy-tắc-nào)
- [5. Dữ liệu](#5-dữ-liệu)
- [6. Đăng nhập, quyền và bảo mật](#6-đăng-nhập-quyền-và-bảo-mật)
- [7. Sửa việc thường gặp](#7-sửa-việc-thường-gặp)
- [8. Test](#8-test)
- [9. Vòng phát triển 5 agent](#9-vòng-phát-triển-5-agent)

## 1. Nền tảng

Next.js 16 (App Router), React 19, TypeScript strict, Tailwind CSS 4, Prisma 7 và PostgreSQL. Web là một ứng dụng duy nhất, chứa cả khu khách, khu quản trị và API. Bản chính xác của từng thư viện nằm trong `package.json`. Đọc hướng dẫn của đúng bản Next.js đã cài tại `node_modules/next/dist/docs/` trước khi đổi phần khung.

Trang mặc định là Server Component. Chỉ phần cần tương tác mới dùng `"use client"`.

## 2. Bản đồ thư mục

| Vị trí                                                   | Chứa gì                                                                    |
| -------------------------------------------------------- | -------------------------------------------------------------------------- |
| `src/app/(store)/`                                       | Trang khách. Dấu ngoặc không xuất hiện trong địa chỉ                       |
| `src/app/admin/`                                         | Trang quản trị                                                             |
| `src/app/api/`, `src/app/media/`                         | Cửa vào HTTP: nghiệp vụ, đăng nhập, tải và đọc ảnh, `/api/health`          |
| `src/app/layout-preview/`                                | Trang xem bố cục, chỉ có khi phát triển                                    |
| `src/app/globals.css`, `src/app/styles/`                 | Màu, font và kiểu theo khu                                                 |
| `src/components/store/`, `admin/`                        | Giao diện riêng từng khu                                                   |
| `src/components/layout/`, `ui/`                          | Đầu trang, chân trang, provider; nút, sheet và khối dùng chung             |
| `src/lib/`                                               | Quy tắc thuần, kiểu dữ liệu API, bản dịch. Trình duyệt và server cùng dùng |
| `src/server/http/`                                       | Kiểm phiên, nguồn gửi, hạn mức; dựng câu trả lời; ghi log                  |
| `src/server/auth/`                                       | Mật khẩu, phiên, quyền                                                     |
| `src/server/rental/`                                     | Nghiệp vụ: giá, kho, đơn, sản phẩm, đọc dữ liệu quản trị                   |
| `src/server/db/`, `email/`, `notifications/`, `storage/` | Kết nối và giao dịch; gửi thư; hàng chờ thư; kho ảnh                       |
| `prisma/`                                                | Schema và migration                                                        |
| `scripts/`                                               | Lệnh vận hành, dữ liệu mẫu, smoke test, kiểm tra trước commit              |
| `deploy/`                                                | Bộ tự vận hành trên một VPS, chưa dùng cho web thật                        |
| `tests/`                                                 | Test giao diện và quy tắc; `server/`; `integration/`; `e2e/`               |
| `.claude/`, `.github/`, `.githooks/`                     | Vai trò agent, việc cần làm và đã xong; CI; chặn commit có mật khẩu        |

`src/generated/prisma`, `node_modules` và `.next` do máy tạo ra, không sửa tay.

## 3. Một yêu cầu đi qua đâu

```mermaid
flowchart LR
  A[Trang và component] --> B[Provider của khu]
  B --> C["lib/api/http.ts"]
  C --> D["app/api/v1"]
  D --> E["server/http/handler.ts"]
  E --> F["server/rental"]
  F --> G[(PostgreSQL)]
  A -. Server Component đọc .-> H["storefront.ts, published-reviews.ts"]
  H --> G
```

1. Component gọi `api.call("tên.thao.tác", dữ liệu)` qua `api-provider.tsx` (khách) hoặc `admin-provider.tsx` (quản trị).
2. `src/lib/api/contracts.ts` khai kiểu vào và ra. `apiRoutes` trong `src/lib/api/http.ts` ghép tên thao tác với phương thức và đường dẫn. Phản hồi được kiểm tra trước khi dùng.
3. `handler.ts` kiểm phiên, nguồn gửi, CSRF, hạn mức. `input.ts` kiểm dữ liệu.
4. `service.ts` ghép các hàm xử lý. `authorize` trong `unit-of-work.ts` kiểm quyền bằng dữ liệu vừa đọc từ database.
5. `mappers.ts` chỉ trả trường được phép. Đơn cho khách luôn đi qua `mapCustomerOrder`, nơi bỏ mã nhân viên. Không trả thẳng dòng Prisma.

Thao tác ghi nghiệp vụ đi qua `mutation` trong `unit-of-work.ts`, trừ tạo báo giá, sửa hồ sơ, đăng xuất, tải ảnh và các thao tác đăng nhập, mật khẩu. Hàm này gói quyền, khóa chống gửi trùng và phần ghi trong **một** giao dịch. Nghiệp vụ bên trong kiểm `version` và ghi `AuditEvent`.

**Giao dịch.** `serializable` trong `src/server/db/transaction.ts` thử lại tối đa 8 lần trong 5 giây khi nhiều người ghi cùng lúc. Vì hàm bên trong có thể chạy nhiều lần, nó chỉ được làm việc với database: không gửi thư, không gọi mạng. Khi cần khóa, khóa báo giá (`lockQuotes`) trước rồi mới khóa sản phẩm (`lockProducts`). Khi chuyển bước đơn, khóa đơn trước rồi mới khóa sản phẩm.

**Địa chỉ API**

| Đường dẫn                                                           | Dùng cho                                                    |
| ------------------------------------------------------------------- | ----------------------------------------------------------- |
| `/api/v1/*`                                                         | Nghiệp vụ hai khu; danh sách ở `apiRoutes`                  |
| `/api/auth/*`, `/api/admin/auth/*`                                  | Đăng ký (chỉ khách), đăng nhập, đổi và đặt lại mật khẩu     |
| `/api/v1/admin/products/media`, `/api/v1/admin/feedback/media`      | Tải ảnh                                                     |
| `/media/<id>`, `/media/product/<slug>/<mã>`, `/media/feedback/<id>` | Đọc ảnh đánh giá, ảnh sản phẩm, ảnh feedback, có kiểm quyền |
| `/api/health`                                                       | Theo dõi web                                                |

## 4. Ai giữ quy tắc nào

Mỗi quy tắc có một chủ. Tìm chủ trước khi sửa, đừng viết lại quy tắc ở nơi khác.

| Quy tắc                                             | File                                                                                  |
| --------------------------------------------------- | ------------------------------------------------------------------------------------- |
| Ngày thuê, hôm nay theo giờ Việt Nam                | `src/lib/rental-dates.ts`, `rental-calendar.ts`                                       |
| Bước chuyển và tên trạng thái đơn                   | `src/lib/order-workflow.ts`                                                           |
| Đơn nào giữ đồ, còn bao nhiêu                       | `src/server/rental/stock.ts`                                                          |
| Cách tính tiền; câu trên báo giá; đơn vị giá        | `src/server/rental/pricing.ts`; `service.ts`; `rentalUnit` trong `src/lib/catalog.ts` |
| Tạo báo giá, tạo và chuyển đơn                      | `src/server/rental/service.ts`, `order-service.ts`                                    |
| Sản phẩm, lịch tạm ngưng, đánh giá, nhân viên (ghi) | `src/server/rental/admin-service.ts`                                                  |
| Danh sách, tìm, phân trang quản trị (đọc)           | `src/server/rental/admin-read-service.ts`                                             |
| Số liệu dashboard quản trị (đọc)                    | `src/server/rental/dashboard-read.ts`                                                 |
| Việc nào vào Nhật ký, câu ghi thay đổi              | `src/server/rental/activity.ts`                                                       |
| Feedback do Admin đăng và ảnh của nó                | `src/lib/feedback.ts`; `src/server/rental/feedback.ts`                                |
| Vai trò nào có quyền gì; menu quản trị              | `rolePermissions`, `adminNavigation` trong `src/lib/access.ts`                        |
| Tài khoản này là vai trò nào; thao tác cần quyền gì | `src/server/auth/policy.ts`; `operationPermission` trong `unit-of-work.ts`            |
| Mời nhân viên, liên kết đặt mật khẩu                | `src/server/rental/admin-service.ts`; `src/server/auth/password-service.ts`           |
| Tạo và thay Admin, khóa tài khoản bằng lệnh         | `src/server/auth/staff-accounts.ts`                                                   |
| Danh mục và dịp mặc: tên, loại, thứ tự, xóa         | `src/lib/categories.ts`; `src/server/rental/categories.ts`                            |
| Tìm và lọc sản phẩm                                 | `src/lib/catalog.ts`                                                                  |
| Chất liệu, kích thước phụ kiện                      | `src/lib/product-details.ts`; `src/server/rental/product-details.ts`                  |
| Bảng size, bảng mẫu                                 | `src/lib/size-chart.ts`; `src/server/rental/size-chart.ts`                            |
| Mô tả có định dạng                                  | `src/lib/rich-text.ts`                                                                |
| Số điện thoại hợp lệ, dùng ở form và server         | `src/lib/contact-details.ts`                                                          |
| Kênh liên hệ, ghi chú giao hàng, size khách chọn    | `src/lib/store-details.ts`                                                            |
| Dữ liệu này của khách nào                           | `src/lib/customer-account.ts`                                                         |
| Giỏ và yêu thích trên thiết bị                      | `src/lib/rental-selection.ts`                                                         |
| Nhớ lần gửi đơn chưa rõ kết quả                     | `src/lib/customer-account.ts`, `send-request.ts`                                      |
| Hạn mức, CSRF, nguồn gửi                            | `src/server/http/security.ts`                                                         |
| Khi nào gửi thư, thử lại; lời thư; SMTP             | `src/server/notifications/outbox.ts`; `order-emails.ts`; `src/server/email/mailer.ts` |
| Đóng mở với Google, thẻ chia sẻ                     | `src/lib/site-metadata.ts`                                                            |
| Câu tiếng Việt                                      | `src/lib/translations/vi.json`, `src/lib/language.ts`                                 |

## 5. Dữ liệu

Schema đầy đủ nằm ở `prisma/schema.prisma`.

| Nhóm           | Bảng                                                                           | Ghi nhớ                                                                                      |
| -------------- | ------------------------------------------------------------------------------ | -------------------------------------------------------------------------------------------- |
| Tài khoản      | `User`, `Session`, `VerificationToken`, `StaffProfile`                         | Có `StaffProfile` là nhân viên. Phiên và liên kết chỉ lưu bản băm                            |
| Sản phẩm       | `Product`, `Category`, `ProductDetail`, `ProductSize`, `ProductImage`          | Ảnh vị trí 0 là ảnh đại diện. `Product.category` giữ id của `Category`, không có khóa ngoại  |
| Đơn            | `RentalQuote`, `QuoteLine`, `RentalOrder`, `OrderLine`, `OrderNotification`    | Đơn chụp lại liên hệ, tên món và tiền lúc gửi                                                |
| Kho            | `InventoryBlock`                                                               | Không có bảng tồn. Số còn lại tính từ đơn, lịch tạm ngưng và `Product.quantity`              |
| Đánh giá       | `CustomerReview`, `ReviewMedia`, `MediaAsset`                                  | Ảnh nằm trong database                                                                       |
| Feedback       | `Feedback`, `FeedbackPhoto`                                                    | Ảnh nằm trong database, xóa theo feedback. Ảnh chưa thuộc feedback nào có `feedbackId` trống |
| Hệ thống       | `AuditEvent`, `IdempotencyRecord`, `RateLimitBucket`                           | `AuditEvent` chỉ thêm, database chặn sửa và xóa                                              |
| Không còn dùng | `Account`, `OrderChange`, `PaymentEntry`, `EditorialContent`, `ContentProduct` | Giữ lại vì có thể còn dữ liệu cũ. Đừng xóa hay dùng lại mà chưa có phạm vi mới               |

Không còn mã nào ghi vào bốn bảng cuối. `OrderChange` chỉ được đọc để chặn chuyển bước đơn cũ còn yêu cầu thay đổi đang chờ; nhân viên chưa có cách gỡ trên web; khách vẫn hủy được khi đơn còn chờ duyệt. Hai quyền cũ `payments:write` và `content:manage` không vai trò nào có.

**Quy tắc khi đổi dữ liệu**

- Thêm migration mới. Không sửa migration đã chạy, không dùng `db push`: database có ràng buộc và trigger viết bằng SQL.
- Vercel có thể chạy mã mới trước khi migration chạy. Hãy làm cho mã mới sống được với database cũ, hoặc ghi rõ thứ tự trong [setup.md](setup.md#8-migration).
- **Không thêm cột vào `Product` cho thông tin phụ và không `include` quan hệ `detail`.** Prisma đọc mọi cột, nên database chưa migrate sẽ làm hỏng cả danh mục. `ProductDetail` và `ProductSize` là mẫu làm đúng: bảng riêng, hỏi `to_regclass` ở mỗi lần dùng, không nhớ kết quả. `Category` cũng vậy; khi chưa có bảng thì dùng `defaultCategories`.
- Xóa danh mục phải kèm `moves` cho đúng mọi sản phẩm đang dùng nó, và không lưu được sản phẩm vào danh mục đã xóa. `categories.ts` giữ điều này trong giao dịch serializable. Chuyển sản phẩm tăng `version` để form sản phẩm đang mở ở nơi khác không ghi đè lại. Đừng ghi `Product.category` hay `Product.occasions` ở nơi khác mà không gọi `requireCategories`.
- `Category.kind` tách hai danh sách: `category` (mỗi sản phẩm một) và `occasion` (sản phẩm có nhiều hoặc không). Cùng bảng, API và trang; tên và vị trí tính riêng từng danh sách. Khi xóa dịp, `moves` có `category` rỗng nghĩa là chỉ bỏ dịp.
- Mã quyết định theo `accessory` của danh mục, không theo id hay tên. Tên là chữ của shop nên hiện nguyên văn, không đưa qua `t()`.
- Trong giao dịch, kiểm bảng bằng `to_regclass`. Bắt lỗi truy vấn là quá muộn vì giao dịch đã hỏng.

## 6. Đăng nhập, quyền và bảo mật

- Khách và quản trị có cookie, phiên và CSRF riêng. Cookie là HttpOnly; database chỉ giữ bản băm của mã phiên.
- Trang quản trị nào cũng trả nội dung qua `adminPage` (`src/server/auth/admin-page.tsx`). Trang ẩn hay hiện chỉ để tiện dùng; **API mới là nơi quyết định quyền**. Thao tác `admin.*` chưa khai quyền luôn bị từ chối.
- Có hai vai trò: Admin và Staff. `StaffProfile.isOwner` là dữ kiện được lưu: `true` là Admin, `false` là Staff. Cột giữ tên cũ vì đổi tên cần migration.
- Quyền tính từ vai trò mỗi lần đọc `StaffProfile`, không tin dữ liệu gửi lên. Cột `permissions` không quyết định gì; `storedRole` vẫn ghi đủ quyền của vai trò để quay lại mã cũ được.
- Thư mời dùng chung liên kết với đặt lại mật khẩu, sống 24 giờ, chỉ thư mời mới nhất dùng được. Thư gửi sau khi lưu; gửi lỗi thì xóa liên kết và báo Admin. Khóa hay mở tài khoản đều xóa liên kết. Phản hồi, nhật ký và `IdempotencyRecord` không chứa liên kết.
- Hai khu không import mã của nhau, trừ vài file dùng chung. `tests/admin-frame.test.jsx` giữ danh sách đó.
- Thao tác ghi cần đúng nguồn (`APP_ORIGIN`) và CSRF. Riêng báo giá công khai không cần CSRF.
- `lockUser` phải chạy **trước** mọi lần tạo phiên cho tài khoản có sẵn, đổi mật khẩu, tạo hoặc dùng liên kết. Quyết định dựa trên dữ liệu đọc sau khi khóa. Băm mật khẩu trước khi mở giao dịch.
- Không đặt hạn mức chỉ theo email: người lạ sẽ khóa được tài khoản người khác. Bộ đếm chỉ lưu bản băm.
- Tìm tài khoản và gửi thư đặt lại chạy trong `after()`, sau khi đã trả lời, để thời gian trả lời không lộ email. `after()` không tự thử lại.
- Không trang nào được phép hiện trong khung (iframe) của web khác: `next.config.ts` gửi `frame-ancestors 'none'` và `X-Frame-Options: DENY` cho mọi đường dẫn, smoke test giữ điều này. UAT: nhúng `/admin/login` vào một trang khác thì khung trống.
- Ảnh dưới `/media/` không được đi qua bộ tối ưu ảnh của Next.js, vì bộ này giữ bản lưu tới 4 giờ và vẫn đưa ảnh ra sau khi shop gỡ. UAT: duyệt một đánh giá có ảnh, mở ảnh, từ chối đánh giá, mở lại thì ảnh trả 404.
- Log lỗi đi qua `failure-log.ts`, không ghi dữ liệu khách hay địa chỉ database. Đổi cách đăng nhập cần phạm vi được duyệt riêng.

| Hạn mức mỗi phút                    | Số lần                                             |
| ----------------------------------- | -------------------------------------------------- |
| Đăng nhập, đăng ký                  | 5 theo địa chỉ mạng và email; 20 theo địa chỉ mạng |
| Đổi mật khẩu; xin liên kết; đặt lại | 5; 5; 10                                           |
| Mời nhân viên; gửi lại thư mời      | 10; 10                                             |
| Báo giá; tải ảnh; tải ảnh feedback  | 20; 12; 30                                         |
| Đọc khác; ghi khác                  | 120; 60                                            |

Người đã đăng nhập được đếm theo tài khoản, người khác theo địa chỉ mạng. IPv6 gộp theo dải `/64`.

## 7. Sửa việc thường gặp

### Chữ và thông báo

- Chữ tiếng Anh trong `<T>` hoặc `t()` phải có bản dịch trong `vi.json`. Chữ Admin và nhiều trang khách viết thẳng tiếng Việt.
- Lỗi hiện cho người dùng đi qua `errorText`. Câu chưa có trong `vi.json`, kể cả câu tiếng Việt, sẽ thành "Có lỗi xảy ra. Vui lòng thử lại."
- `tests/translations.test.mjs` tìm chữ sót. Từ được giữ thêm vào `keptPhrases`; câu nội bộ vào `exemptions`; prop mới có hiện chữ vào `translatedProps` hoặc `writtenProps`.
- Sáu bước thuê ở `home-rental-policy.tsx`, hỏi đáp ở `rental-faq.tsx`, 5 Không ở `five-no-policy.tsx`, mốc thời gian ở `keyTerms` trong trang hướng dẫn, chính sách bảo mật ở `policies/privacy/page.tsx`. Sửa một nơi thì đối chiếu các nơi kia. Nội dung chính sách phải do chủ shop duyệt.

### Thêm trang

- Trang khách công khai: dùng `publicMetadata` và thêm đường dẫn vào `publicPaths`. Trang riêng tư: đặt `robots: privatePage`. Tiêu đề theo mẫu "Tên trang — Elmee". Không đặt canonical hay ảnh chia sẻ ở layout gốc.
- `site-metadata.ts` được `next.config.ts` nạp, nên không import bằng `@/` và không dùng mã server.
- **Không đặt `loading.tsx` ở `(store)/`, `products/` hay `products/[slug]/`.** File đó làm Next gửi mã 200 trước khi biết sản phẩm có tồn tại. Liên kết tới sản phẩm đặt `OpeningHint` bên trong để báo đang mở.
- `/products` dựng theo từng yêu cầu. `catalogForHtml` chỉ đọc database khi trình duyệt tải cả trang; `NavLink` ở đầu trang tải trước trang này để chuyển trang vẫn tức thì.
- Trang quản trị: thêm vào `adminNavigation`, bọc bằng `adminPage`, dùng `admin-data.tsx`, `admin-list.tsx`, `admin-ui.tsx`. Trang có bộ lọc trong địa chỉ thì khai tên tham số ở `params` của mục đó và truyền `searchParams` cho `adminPage`; thiếu một trong hai thì đăng nhập xong sẽ mất bộ lọc. Liên kết giữa các trang quản trị dùng `admin-link.tsx`, ảnh nhỏ dùng `ProductThumb`, để trang không tải thừa.
- Đổi ảnh chia sẻ chung thì đổi cả tên file, vì Zalo và Facebook nhớ ảnh cũ. Ảnh 1200 × 630, tối đa 300 KB.

### Thêm thao tác API

Khai trong `contracts.ts`, `apiRoutes`, phần kiểm phản hồi, `input.ts`, service và `operationPermission`. Thao tác ghi dùng `mutation`, `requireVersion` và `audit`. Thêm test quyền cho đúng và sai vai trò.

- Trường chỉ dành cho một số quyền (`orders` ở lịch kho, `customerName` ở đánh giá) thì hàm đọc gọi lại `authorize` trong giao dịch và **bỏ hẳn trường đó** khi thiếu quyền. Hiện hai vai trò đều có các quyền này; giữ điều kiện để phòng khi vai trò đổi.
- `staff:manage` là quyền riêng của Admin: `admin.staff.*`, `admin.feedback.*`, `admin.activity.list`, `admin.categories.save` và `admin.categories.remove`. `admin.categories.list` vẫn là `catalog:manage` vì form sản phẩm cần. Thao tác mới chỉ dành cho Admin thì khai quyền này và thêm vào bảng trong test "BL-82 AC1, AC7".
- Bảng `AuditEvent` không sửa được, nên ghi chú phải đúng ngay từ đầu: tối đa 1.000 ký tự, không chứa liên kết, email, số điện thoại hay mật khẩu do mã tự thêm vào. Đổi mẫu câu trong `blockNote` thì giữ `blockNoteProduct` đọc được mẫu cũ, vì lịch tạm ngưng đã xóa chỉ còn tên món ở đó.

### Dữ liệu của khách trên trang

- Dữ liệu thuộc một tài khoản phải đi qua `useAccountState`, `draft` hoặc `key={visit}`. Nếu không, khách sau có thể thấy dữ liệu khách trước. `sessionEnded` cho biết phiên vừa hết và phần đang nhập còn chờ đúng khách đó.
- `ready` nghĩa là đã từng có danh sách. `error` là lỗi của lần tải mới nhất. `known` nghĩa là đã biết ai đang đăng nhập. Đừng báo "trống" khi chưa `ready` hoặc chưa `known`.
- Trình duyệt giữ ba khóa: `rental-store.selection.v1` (giỏ, yêu thích), `rental-store.account-change.v1` (mã ngẫu nhiên báo tab khác), `rental-store.sent-quotes.v1` (mã báo giá đã gửi, 7 ngày). Không thêm thông tin cá nhân vào đây.
- Tiền tố ghi chú giao hàng trong `store-details.ts` dùng cho cả ghi và đọc. Đổi nó thì đơn cũ không còn được nhận ra.

### Tiêu điểm bàn phím

Form dùng `useApiAction`; gắn `outcomeRef` vào kết quả và câu lỗi. Nút bị khóa hoặc biến mất ở khu khách dùng `LockableButton`, `useFocusHandoff`, `useDisabledHandoff` hoặc `RemovalHandoff` trong `focus.tsx`. `src/components/ui/notice-focus.tsx` là file tiêu điểm dùng chung hai khu: giữ chỗ khi đóng thông báo; `focus.tsx` xuất lại cho khu khách. Form quản trị có nút bị khóa lúc gửi dùng `useAdminAction` trong `admin-provider.tsx` để trả tiêu điểm về nút. Thao tác tự chuyển tiêu điểm gọi `claimFocus` để yêu cầu cũ không kéo khách về.

### Khóa nút

Quy tắc ở [feature.md](feature.md#nút-chưa-dùng-được). Cả hai khu dùng `src/components/ui/lockable-button.tsx`; `focus.tsx` chỉ xuất lại cho khu khách. Nút thiếu điều kiện dùng `LockableButton` với `aria-disabled` và `aria-describedby`, không dùng `disabled`, vì nút `disabled` không nhận tiêu điểm. Truyền câu lý do vào `reason`. Form dùng `useFormLock`: hàm truyền vào đọc giá trị thật trong ô và trả về câu lý do đầu tiên, hoặc chuỗi rỗng. `disabled` chỉ dành cho lúc đang gửi. `onSubmit` phải gọi `blocked(event)` trước tiên để kiểm lại cùng điều kiện, vì Enter trong ô cũng gửi form. Mỗi điều kiện khóa phải có kiểm tra tương ứng ở server.

### Giao diện

- Token chung ở `globals.css`; khu khách ở `theme.css` (đỏ `#660000`, nền giấy `#FDFAF6`); quản trị dùng `--admin-*` trong `admin.css` (menu mận sậm, phần còn lại nền trắng, màu phẳng; `.admin-surface` chỉ là một phần có đường kẻ, không phải card). Lớp khu khách bắt đầu bằng `store-`, quản trị bằng `admin-`.
- Sheet hiện ngoài khung trang nên phải có lớp riêng được liệt kê trong `theme.css` để nhận màu khu khách.
- Thanh ngày thuê là `rental-bar.tsx`, kiểu `store-dock*` trong `theme.css`. `dates-availability.tsx` tra cả danh mục một lần cho ngày trong bản nháp thuê, thanh, thẻ sản phẩm và danh sách `/products` cùng đọc kết quả này. Thanh tra ngày của danh sách là `catalog-dates.tsx`, phần lọc nằm trong `catalog.tsx`; `quick-booking.tsx` chỉ còn dùng ở `/availability`. Nút chỉ có biểu tượng dùng `IconTooltip` ở `ui/tooltip.tsx` và vẫn phải có `aria-label`. Tooltip hiện ngoài khung trang nên lấy màu gốc ở `globals.css`.
- Tailwind chỉ thấy tên lớp viết đầy đủ. Đừng ghép tên lớp lúc chạy.
- Giữ nhận diện sakura và ELMEE. FAO Camera chỉ để tham khảo cách bố trí.
- Chữ trên nút và nền tương phản tối thiểu 4,5:1. Hiệu ứng nằm trong `prefers-reduced-motion: no-preference`. Kiểm tra ở 320, 390, 768, 960, 1440 px.
- `landing.css` là kiểu riêng của trang chủ, `products.css` của trang sản phẩm. Ba ảnh `standee-*.webp` có đường cắt SVG theo dáng người, đổi ảnh thì chỉnh lại đường cắt. Ba ảnh `sakura-*.png` còn dùng cho banner, dữ liệu mẫu và smoke test.
- Font: Geist cho nội dung; Funky Bird cho logo, chữ ELMEE và "Nàng"; Sofia Sans VN cho tiêu đề trang chủ và tiêu đề phụ ở `/products`. Giấy phép hai font sau [chưa rõ](feature.md#11-còn-chờ-chủ-shop). File Funky Bird vẽ thông báo giấy phép thay cho chữ số, nên CSS không dùng nó cho số.

### Email

Thêm sự kiện: khai lời thư trong `order-emails.ts`, rồi gọi `queueNotifications` trong cùng giao dịch với thay đổi đơn. Thư gửi sau khi trả lời. Không đưa tên, số điện thoại, ghi chú vào thư.

### Bảng size và ô chất liệu

Cột của bảng size: sửa `sizeColumns`, model `ProductSize` và thêm migration. Ô chất liệu, kích thước: sửa `productDetailFields`, model `ProductDetail` và thêm migration. Form, kiểm dữ liệu và trang khách lấy từ hai danh sách đó. Số trong bảng mẫu nằm ở `sampleSizeChart`. Các ô `garmentOnly` của `ProductDetail` là số đo nhập trước khi có bảng size: `ownSizeChart` đổi chúng thành một dòng, form xóa chúng khi lưu bảng.

### Ảnh sản phẩm

Danh mục chỉ mang ảnh đại diện. Trang chi tiết lấy đủ ảnh qua `storeProductPhotos`.

Trình duyệt gửi ảnh bằng `upload-image.ts`, luôn gọi bên trong `upload` của provider từng khu, để phiên hết hạn được xử lý như mọi thao tác khác. Ảnh đi qua `media.ts` (kiểm, đổi sang WebP) → `product-photos.ts` → `file-storage.ts`. Thêm dịch vụ mới bằng cách viết thêm adapter trong `file-storage.ts`. Ảnh sản phẩm luôn đọc qua `/media/product/...` để kiểm quyền mỗi lần; đừng đưa địa chỉ kho ảnh ra trang.

## 8. Test

Lệnh nằm ở [setup.md](setup.md#11-test-và-cổng-chất-lượng).

| Nơi                                        | Kiểm gì                                                                                                                     |
| ------------------------------------------ | --------------------------------------------------------------------------------------------------------------------------- |
| `tests/*.test.mjs`                         | Quy tắc thuần: ngày, danh mục, bản dịch, chặn mật khẩu                                                                      |
| `tests/*.test.jsx`                         | Giao diện trong jsdom: form, tiêu điểm, đổi tài khoản, quản trị                                                             |
| `tests/server/`                            | Giá, câu ghi nhật ký, hạn mức, thư, kho ảnh, giao dịch, đóng mở Google, danh mục trong HTML                                 |
| `tests/integration/rental-service.test.ts` | Kho, đơn, quyền, gửi cùng lúc, email trên PostgreSQL thật                                                                   |
| `tests/integration/access.test.ts`         | Quyền của từng vai trò trên mọi API, CSRF, đơn của người khác, dữ liệu sai. Thao tác API mới phải khai ở đây                |
| `tests/integration/destructive.test.ts`    | Thử chèn SQL, nội dung độc, làm hỏng kho/tiền, lặp idempotency; database phải không đổi                                     |
| `tests/integration/categories.test.ts`     | Danh mục: thêm, sửa, xóa, trùng tên, chạy đua, database chưa cập nhật                                                       |
| `tests/integration/passwords.test.ts`      | Đổi, đặt lại mật khẩu, mời nhân viên, thay Admin và các ca chạy đua                                                         |
| `tests/integration/seed-products.test.mjs` | Lệnh nạp sản phẩm; chạy riêng bằng `node --test`                                                                            |
| `scripts/smoke-test.mjs`                   | Các trang trên bản build                                                                                                    |
| `tests/e2e/`                               | Mọi luồng khách và quản trị bằng trình duyệt trên bản build; tên test và từng bước là tiếng Việt vì chúng lên thẳng báo cáo |

`scripts/e2e-test.mjs` dựng và dọn môi trường của `tests/e2e/`: database từ `temporary-postgres.mjs`, HTTPS từ `local-https.mjs` vì bản build chỉ cho đăng nhập qua HTTPS, kho ảnh giả từ `support/outside-world.mjs`. Trong test, `support/shop.ts` tạo khách, sản phẩm và đơn riêng cho từng test để chúng chạy song song; `support/test.ts` mở trình duyệt đã đăng nhập và tự báo lỗi khi trang hỏng, máy chủ trả 5xx hoặc trang khách dẫn sang quản trị. Thêm hoặc đổi một luồng thì thêm hoặc sửa test của luồng đó.

Sửa kho, quyền, giao dịch hoặc mật khẩu thì phải chạy test integration. Test giả lập không thay được PostgreSQL ở các phần này.

## 9. Vòng phát triển 5 agent

Tính năng mới đi qua `/phat-trien` trong Claude Code. Quy trình nằm ở `.claude/skills/phat-trien/SKILL.md`, vai trò ở `.claude/agents/`, việc cần làm ở `.claude/workflow/backlog.md`, việc đã xong ở `.claude/workflow/done.md`.

1. **Business Analyst** chọn việc, viết quy tắc và tiêu chí nghiệm thu.
2. **Developer** làm trên nhánh riêng, kèm test.
3. **QA** và **Code Reviewer** kiểm tra độc lập. Có lỗi thì quay lại bước 2.
4. **CI/CD** chạy các cổng, đẩy nhánh và gửi chủ shop bản tóm tắt tiếng Việt.
5. Chủ shop duyệt đúng bản đó thì mới merge vào `main`.

Trước khi viết mã, ghi quy tắc và UAT ngắn vào đúng mục của ba tài liệu. Khi đường dẫn, chủ quy tắc hoặc cách vận hành đổi, **sửa mục đang có, đừng thêm mục theo ngày ở cuối**. Lịch sử nằm trong Git và backlog.
