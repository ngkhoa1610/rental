# Handoff dự án Rental Store · Elmee

Ảnh chụp mã nguồn và cây làm việc ngày **08/12/2026**. Dùng file này để tiếp quản dự án, xác định luồng chịu ảnh hưởng trước khi sửa, và chọn cách chạy kiểm tra phù hợp.

## 1. Trạng thái checkout

- Repo `K:\RentalStore\rental-store`, nhánh `main`, đang theo dõi `origin/main`. Git không báo lệch so với ref theo dõi cục bộ tại thời điểm ghi nhận.
- `HEAD` là `ce2516a2bc3a15cb9e970c3cb9d436993275731e` (`Add secure product photo storage`). Các commit liền trước tập trung chỉnh trang chủ, hero và điều hướng khách.
- Cây làm việc đã có các thay đổi dưới đây trước khi tạo handoff. Chưa có file bị xóa hoặc đổi tên trong báo cáo Git.

| File                                                     | Trạng thái khi bắt đầu | Nội dung quan sát được                                                                                                        |
| -------------------------------------------------------- | ---------------------- | ----------------------------------------------------------------------------------------------------------------------------- |
| [site-header.tsx](src/components/layout/site-header.tsx) | Đã sửa, chưa stage     | Bỏ mục `/rental-guide` khỏi danh sách dùng chung cho menu desktop và menu mở rộng mobile. Trang hướng dẫn vẫn có tuyến riêng. |
| [vi.json](src/lib/translations/vi.json)                  | Đã sửa, chưa stage     | Đổi năm bản dịch của `Home`, `Feedback`, `Rent clothing`, `Check available dates` và `Size & rental guide`.                   |
| [background_main.jpg](src/assets/background_main.jpg)    | Chưa được Git theo dõi | Tài nguyên ảnh có sẵn trong thư mục làm việc.                                                                                 |
| [logo_main.png](src/assets/logo_main.png)                | Chưa được Git theo dõi | Tài nguyên ảnh có sẵn trong thư mục làm việc.                                                                                 |

Để tái lập mốc, dùng commit trên và đối chiếu phần chưa commit bằng `git status --short --branch --untracked-files=all` và `git diff -- src/components/layout/site-header.tsx src/lib/translations/vi.json`. Hai ảnh chưa theo dõi cần giữ cùng cây làm việc nếu chuyển máy hoặc checkout khác. Tìm theo đúng tên file trong `src` chưa thấy tham chiếu đến hai ảnh.

## 2. Người dùng và nghiệp vụ

| Khu vực               | Tuyến và nhiệm vụ                                                                                                                                                        |
| --------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| Trang chủ             | `/` có hero luân phiên, quy trình thuê, FAQ và ưu đãi do Elmee cung cấp. Lối vào chính dẫn tới danh mục và tra lịch.                                                     |
| Danh mục              | `/products`, `/accessories`, `/products/[slug]`. Danh mục và chi tiết chỉ hiển thị sản phẩm công khai. Tìm kiếm, lọc và sắp xếp thực hiện tại chỗ.                       |
| Đặt thuê              | `/availability` và chi tiết sản phẩm để chọn khoảng ngày, số lượng, xem tồn và tiếp tục gửi yêu cầu. `/cart` và `/wishlist` lưu lựa chọn trên thiết bị.                  |
| Tài khoản khách       | `/account`, `/account/orders` để xác thực, cập nhật hồ sơ và xem đơn thuộc tài khoản hiện tại.                                                                           |
| Thông tin và phản hồi | `/rental-guide` giải thích cách thuê và chọn size. `/feedback` hiển thị đánh giá đủ điều kiện công khai và nhận phản hồi từ khách có đơn đã hoàn tất.                    |
| Admin mốc 1           | `/admin/login`, `/admin`, `/admin/orders`, `/admin/products`, `/admin/availability`. Nhân viên đăng nhập, xử lý hàng việc, đơn thuê, sản phẩm, ảnh đại diện và khóa tồn. |
| Admin mốc 2           | Album trong `/admin/products`, tra khách tại `/admin/customers`, duyệt phản hồi tại `/admin/reviews`, quản lý quyền tại `/admin/team`.                                   |

- Ngày thuê tính theo `Asia/Ho_Chi_Minh`, bao gồm ngày nhận và trả. Cùng ngày và trả ngày kế tiếp đều hợp lệ. Tồn quản lý theo sản phẩm; size là tư vấn.
- Khách gửi yêu cầu và nhận mã đơn `pending`. Staff xác nhận sau khi kiểm tồn. Đơn `confirmed` và `renting` cùng khóa kho có hiệu lực mới chiếm tồn; đơn `pending` vẫn có thể cạnh tranh cùng lịch.
- Luồng chính `pending → confirmed → renting → returned → completed`. Staff có thể từ chối đơn `pending` và hủy đơn `pending` hoặc `confirmed`. Đơn lưu snapshot liên hệ và giá. Khi đổi giá catalog, dữ liệu lịch sử của đơn vẫn đọc theo snapshot. [order-workflow.ts](src/lib/order-workflow.ts)
- Giá theo số block làm tròn lên từ số ngày thuê chia số ngày mỗi block, nhân đơn giá theo block và số lượng. Chỉ áp dụng chính sách do shop duyệt. Elmee xác nhận cọc, giao nhận, ưu đãi và thanh toán ngoài ứng dụng.
- Giữ ranh giới phiên, quyền và menu giữa khách và Admin. Nhân viên dùng email/mật khẩu và quyền từ `StaffProfile`. Người dùng đăng ký phía khách chỉ nhận được tài khoản khách.

## 3. Bản đồ mã và dữ liệu

| Phần                 | Điểm vào và đường đi khi cần sửa                                                                                                                                                                                                                                                                                                                                                                                                                                         |
| -------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| Giao diện            | `src/app/(store)` và `src/app/admin` ghép trang. Thành phần ở `src/components/store`, `src/components/admin`, `src/components/layout` và `src/components/ui`. Ưu tiên Server Components, phần tương tác dùng Client Components.                                                                                                                                                                                                                                          |
| Catalog              | Trang danh mục/chi tiết đọc qua [storefront.ts](src/server/rental/storefront.ts), giữ trường công khai qua mapper. [catalog.ts](src/lib/catalog.ts) sở hữu kiểu và quy tắc lọc cục bộ.                                                                                                                                                                                                                                                                                   |
| HTTP nghiệp vụ       | [contracts.ts](src/lib/api/contracts.ts), [http.ts](src/lib/api/http.ts) và [response-validation.ts](src/lib/api/response-validation.ts) định nghĩa operation, đường dẫn, dữ liệu trả về. `src/app/api/v1/[...path]/route.ts` chuyển tới [handler.ts](src/server/http/handler.ts), kiểm input tại [input.ts](src/server/rental/input.ts) và ghép nghiệp vụ qua [service.ts](src/server/rental/service.ts). Đọc operation đang được ánh xạ trước khi sửa một contract cũ. |
| Xác thực             | `/api/auth/[action]` và `/api/admin/auth/[action]` đi qua `src/server/auth`. Cookie và phiên tách theo scope, DB giữ hash token phiên. [security.ts](src/server/http/security.ts) xử lý context phiên, Origin, CSRF và giới hạn tần suất ở các điểm cần áp dụng.                                                                                                                                                                                                         |
| Đơn và tồn           | [order-service.ts](src/server/rental/order-service.ts), [pricing.ts](src/server/rental/pricing.ts), [stock.ts](src/server/rental/stock.ts) xử lý báo giá, đơn và khả dụng. [prisma-repository.ts](src/server/rental/prisma-repository.ts) dùng truy vấn tồn chung. Kiểm chủ sở hữu, hạn quote, phiên bản chính sách, idempotency, version và audit ở các mutation liên quan.                                                                                             |
| Truy vấn Admin       | [admin-read-service.ts](src/server/rental/admin-read-service.ts) sở hữu truy vấn danh sách. [admin-service.ts](src/server/rental/admin-service.ts) xử lý ghi sản phẩm/album, khóa tồn, duyệt review và quản lý nhân sự.                                                                                                                                                                                                                                                  |
| Lưu trữ              | [schema.prisma](prisma/schema.prisma), [migrations](prisma/migrations/) và `src/server/db` định nghĩa dữ liệu, thay đổi schema và transaction. Các nhóm chính gồm `User/Session/StaffProfile`, `Product/ProductImage`, `RentalQuote/QuoteLine`, `RentalOrder/OrderLine/InventoryBlock`, `CustomerReview/ReviewMedia/MediaAsset`, và bảng kiểm soát ghi. Các model lịch sử còn phục vụ tính liên tục của schema.                                                          |
| Giao diện tiếng Việt | Token gốc ở [globals.css](src/app/globals.css), CSS khu khách ở `src/app/(store)`, CSS Admin ở `src/app/admin/admin.css`. Câu qua `<T>` cần key trong [vi.json](src/lib/translations/vi.json). Giữ bản sắc Elmee, điều hướng bàn phím, reduced motion và phản hồi tại thao tác tương ứng.                                                                                                                                                                                |

### Ảnh sản phẩm và ảnh phản hồi

1. Admin nhập slug và tải ảnh đại diện hoặc ảnh phụ qua `POST /api/v1/admin/products/media`. [media.ts](src/server/http/media.ts) kiểm quyền `catalog:manage`, Origin, CSRF và chuẩn hóa ảnh thành WebP.
2. [product-photos.ts](src/server/storage/product-photos.ts) tạo khóa theo slug và mã nội dung. [file-storage.ts](src/server/storage/file-storage.ts) chọn Cloudinary authenticated hoặc bucket Supabase riêng theo `PRODUCT_IMAGE_STORAGE_URL`. Khi lưu, service xác thực bằng chứng tải và gắn URL gốc, ID sản phẩm, vị trí ảnh vào `ProductImage`.
3. `/media/product/[slug]/[digest]` kiểm sản phẩm công khai hoặc quyền Admin trước khi đọc từ storage. Tải rồi hủy biểu mẫu có thể để lại tệp trong storage; bỏ ảnh khỏi album chỉ gỡ liên kết. Khi đổi nhà cung cấp cần kế hoạch di chuyển tệp và cập nhật liên kết.
4. Ảnh phản hồi vẫn đi qua `/api/v1/me/reviews/media`, lưu bằng cơ chế `MediaAsset` và đọc qua `/media/[id]`. Hiển thị công khai cần đơn hoàn tất, khách đồng ý và review được duyệt.

## 4. Chạy và cấu hình

Repo khai báo Next.js 16.3.8 App Router, React 19.2.8, TypeScript, Tailwind 4, Prisma 7.9.1 và PostgreSQL. Tài liệu setup yêu cầu Node.js 22.18 trở lên. Lúc ghi nhận, shell đang dùng Node.js 26.8.1 và npm 11.19.0. [package.json](package.json)

### Xem giao diện cục bộ

```powershell
npm.cmd ci
npm.cmd run db:validate
npm.cmd run dev
```

Mở `http://localhost:3000/layout-preview`. Tuyến này dùng [fixtures.json](src/components/layout-preview/fixtures.json) và đăng nhập mô phỏng để xem bố cục khách/Admin. Trong môi trường dev, `/` chuyển tới preview khi thiếu `DATABASE_URL`. Với DB đã cấu hình, luồng thật dùng phiên và dữ liệu trong PostgreSQL.

### Chạy nghiệp vụ trên DB phát triển

1. Tạo PostgreSQL phát triển riêng. Checkout này thiếu `.env.example` được nhắc trong tài liệu, nên dùng mục 5 và 7 của [docs/setup.md](docs/setup.md) để tạo `.env` cục bộ. Các biến chính gồm `DATABASE_URL`, `APP_ORIGIN`, `AUTH_SECRET`, `RENTAL_PRICING_MODE` và `RENTAL_PRICING_VERSION`. Khai báo `PRODUCT_IMAGE_STORAGE_URL` nếu cần thử tải ảnh sản phẩm. Giữ secret trong môi trường server.
2. Xác nhận URL trỏ tới DB phát triển rồi chạy `npm.cmd run db:migrate` để áp dụng lịch sử migration. `db:validate` kiểm schema cục bộ. `db:migrate` kết nối và thay đổi DB đích.
3. Cấp owner bằng CLI `staff:provision` theo mục 6 của [docs/setup.md](docs/setup.md), đăng nhập `/admin/login`, tạo sản phẩm và công khai sản phẩm thử. Mở khu khách bằng một phiên khách riêng để thử báo giá, gửi đơn và theo dõi trạng thái.
4. Khi chuẩn bị môi trường vận hành, xác minh origin HTTPS, cấu hình PostgreSQL, tài khoản nhân sự, chính sách giá và cọc đã duyệt, thông tin liên hệ, dữ liệu sản phẩm và nhà cung cấp lưu ảnh. Trạng thái triển khai thực tế cần bằng chứng từ môi trường đích.

## 5. Kiểm tra khi tiếp quản

| Mục tiêu              | Lệnh hoặc cách tái hiện                                                                                                                                                                         |
| --------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Cổng kiểm tra chính   | `npm.cmd run check` chạy Prisma validate, format, lint, test, test server, build, smoke và audit dependency.                                                                                    |
| Test nghiệp vụ cô lập | Đặt `$env:RENTAL_TEST_DB_ENGINE = 'pglite'` rồi chạy `npm.cmd run test:integration`. Nhánh PostgreSQL native cần `POSTGRES_BIN_DIR`.                                                            |
| UAT HTTP/trình duyệt  | Build với `RENTAL_BUILD_DIR=.next-http`, chuẩn bị Playwright/Chromium và DB test. Chạy `npm.cmd run test:integration -- scripts/http-browser-test.mjs` theo tài liệu setup.                     |
| Kiểm giao diện        | 390, 768 và 1440 px. Khu khách kiểm hero, menu, lọc tại chỗ, tra lịch cùng ngày, chi tiết, gửi đơn và thông báo. Admin kiểm đơn, ảnh/album, khóa tồn và quyền. Dùng bàn phím và reduced motion. |
| Kiểm bản dịch         | `node scripts/check-translations.mjs` kèm đường dẫn các file `.tsx` hoặc `.jsx` đã đổi.                                                                                                         |
| Kiểm workflow Codex   | `node --test tests/agent-protocol.test.mjs tests/codex-config.test.mjs`.                                                                                                                        |

### Kết quả khi lập handoff

- `npm.cmd test` chạy thành công với 104 test đạt và 1 test bỏ qua. Test bỏ qua bị giới hạn bởi shell hook của Git for Windows trong sandbox.
- `npm.cmd run test:server` đạt 16/16. Kiểm bản dịch có phạm vi cho `site-header.tsx` và `git diff --check` cũng đạt.
- Build, smoke, audit dependency, HTTP/trình duyệt, migration trên DB phát triển, kết nối storage thực và môi trường triển khai chưa được xác minh trong lượt này. Báo cáo trong [docs/setup.md](docs/setup.md) ghi nhận có lần build, audit và integration bị chặn bởi môi trường dependency.

## 6. Quy trình bàn giao thay đổi tiếp theo

1. Đọc [AGENTS.md](AGENTS.md) và ba tài liệu gốc. Chốt một quy tắc phạm vi và kịch bản UAT trong tài liệu liên quan trước khi sửa. Nếu chạm nhiều tầng, lần route → contract → handler/service → persistence và xác định các điều kiện phải giữ.
2. Với khu khách/Admin, dùng [skill UI/UX](.agents/skills/ui-ux/SKILL.md). Với xác thực, quyền, upload hoặc ghi dữ liệu nhạy cảm, dùng [skill security review](.agents/skills/security-review/SKILL.md) cho rà soát phòng thủ và kiểm trên fixture cục bộ.
3. Codex main điều phối designer, developer/debugger, tester và reviewer theo phạm vi. TaskEnvelope và ResultEnvelope có validator và ví dụ. ECC hỗ trợ theo nhu cầu; trạng thái hook `SessionStart` khi chuyển phiên cần kiểm trong host. [.codex/README.md](.codex/README.md) · [Agent protocol](.codex/protocol/README.md)
4. Khi có mốc tính năng hoặc bản sửa đã xác minh, rà diff, stage đúng phạm vi, chạy `node scripts/check-staged-secrets.mjs` trên phần đã stage và commit cục bộ với `git -c core.hooksPath=.githooks commit -m "..."`. Ghi file thay đổi, vai trò từng file, xóa/đổi tên nếu có, cách tái hiện và giới hạn kiểm tra.

Tài liệu gốc theo mục đích đọc: [Cấu trúc và vị trí mã](docs/structure.md) · [Tính năng, quy tắc nghiệp vụ và UAT](docs/feature.md) · [Cài đặt, cấu hình và vận hành](docs/setup.md).
