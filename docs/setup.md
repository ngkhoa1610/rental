# SETUP — bắt đầu từ số 0 đến khi chạy cửa hàng

## Nạp mẫu cho danh sách sản phẩm

Chạy `npm.cmd run db:seed:products` để xem trước mà không kết nối DB. Để ghi, đặt `SEED_DATABASE_URL` trong môi trường hoặc `.env` trỏ tới PostgreSQL phát triển đã migrate, sau đó chạy `npm.cmd run db:seed:products -- --apply`. Kiểm tra đúng đích trước khi ghi vì dữ liệu mẫu được công khai. Không dùng DB cửa hàng. Để xem tại `/products`, ứng dụng cần kết nối cùng DB phát triển qua `DATABASE_URL`.

Script không tự migrate hay lấy `DATABASE_URL` làm đích mặc định. Kiểm tra độc lập bằng `node --test tests/integration/seed-products.test.mjs`.

Kiểm tra chuyển tiếp giữa các phần trang chủ trên desktop và điện thoại. Thử mở câu hỏi thường gặp và dùng nút điều khiển banner bằng bàn phím.

Khi nghiệm thu trang chủ, kiểm tra banner, các bước thuê, FAQ và ưu đãi ở 390, 768 và 1440 px. Thử các nút bằng bàn phím và bật chế độ giảm chuyển động.

Mở trang chủ ở 390, 768 và 1440 px. Kiểm tra nền hồng nhạt `#f4e6e2` và điểm nhấn đỏ đô của header với menu chữ trên desktop và nhãn dưới biểu tượng trên điện thoại. Mở Tủ đồ Elmee trên desktop hoặc từ menu mở rộng trên điện thoại. Dùng Tab và Enter trên cụm logo ở trang Giỏ thuê để quay lại trang chủ.

Kiểm tra ba ảnh banner, nút tạm dừng và chuyển ảnh. Ở 390, 768 và 1440 px, dùng Tab và Enter trên hai biểu tượng Tài khoản và Giỏ thuê trong header để mở `/account` và `/cart`. Kiểm tra viền focus và lặp lại trước khi đăng nhập, sau đăng nhập và sau đăng xuất.

Khi nghiệm thu chuyển động, cuộn đến quy trình thuê, thử các nút bằng bàn phím, bật giảm chuyển động và đối chiếu header với trang danh mục.

Trong DevTools, đối chiếu Rendered Fonts của dòng phụ, mô tả và nút tra lịch ở `/products` với tiêu đề phụ, mô tả và nút chính trên trang chủ. Kiểm tra tiêu đề chính và tên trang phục dùng Geist. Kiểm tra cả khi mở bộ lọc và lịch trên điện thoại.

Dùng Enter và Space để chọn và bỏ lọc, thử ba nút sắp xếp, kiểm tra các nhóm luôn hiện và không có thanh cuộn riêng. Ở 960 và 1440 px cuộn qua lưới sản phẩm, kiểm tra cột lọc dừng trước chân trang. Ở 390 px mở bộ lọc, chọn dịp rồi nhấn Escape để quay về nút mở.

Mở `/products` ở 320, 390, 768, 960 và 1440 px. Kiểm tra chuyển từ một sang ba standee khi tăng chiều rộng từ 959 lên 960 px, kiểm tra hai mẫu ngoài đứng cách trục giữa, nghiêng nhẹ và không che mặt nhau, kiểm tra hiệu ứng xòe một lần khi tải và bản tĩnh khi bật giảm chuyển động, rê chuột lần lượt qua ba người mẫu và khoảng trống giữa các ảnh, xác nhận cả cụm phóng đồng thời, sao và tia chỉ nhấn một lần mỗi lượt hover, không che nút kiểm tra lịch, mở lịch thuê, mở bộ lọc, tìm kiếm không dấu và phân trang bằng bàn phím. Đối chiếu bóng thẻ trong danh sách và kết quả tra lịch khi rê chuột và dùng Tab. Kiểm tra trang chi tiết vẫn giữ kiểu cũ.

Kiểm tra năm mục menu ở 901, 980, 1024 và 1120 px. Đảm bảo không che logo hoặc nút tài khoản, mở “Tủ đồ Elmee” cả trên điện thoại và xác nhận không còn mục “Thuê phụ kiện”. Chạy `node scripts/check-translations.mjs (git ls-files "*.tsx" "*.jsx")` trong PowerShell để kiểm tra các khóa tĩnh.

Để nghiệm thu trang chủ Elmee, chạy `npm run dev` với PostgreSQL phát triển đã cấu hình rồi mở `/`. Kiểm tra ranh giới các phần và thứ tự infographic ở 390, 768 và 1440 px. Dùng bàn phím để mở `/products`, `/availability` và liên kết `#uu-dai`. Bật giảm chuyển động để kiểm tra thao tác. Đối chiếu nội dung với mục [Trang chủ và chính sách thuê Elmee](feature.md#trang-chủ-và-chính-sách-thuê-elmee).

Tài liệu này dành cho người nhận bàn giao chưa biết dự án. Bạn có thể xem giao diện mẫu ngay mà không có database. Để nhận đơn thật, cần thêm PostgreSQL, cấu hình đăng nhập, dữ liệu sản phẩm và chính sách giá được cửa hàng duyệt. Staff xác nhận và cập nhật đơn; thanh toán nằm ngoài ứng dụng.

## 1. Hiểu 4 thứ trước khi bắt đầu

| Thuật ngữ                              | Hiểu đơn giản                          | Trong dự án này                                                                               |
| -------------------------------------- | -------------------------------------- | --------------------------------------------------------------------------------------------- |
| Source code                            | Các file tạo nên website               | Thư mục chứa `package.json`, `src/`, `prisma/`, `docs/`                                       |
| Terminal                               | Cửa sổ gõ lệnh                         | Mở tại **thư mục gốc** nói trên, không mở tại `docs/`                                         |
| Environment variable (biến môi trường) | Giá trị cài đặt riêng cho mỗi nơi chạy | Bản mẫu ở `.env.example`; máy của bạn dùng `.env`; server thật dùng secret của nơi triển khai |
| Database (DB)                          | Nơi giữ sản phẩm, tài khoản, đơn       | PostgreSQL cho các trang nghiệp vụ                                                            |

Ứng dụng luôn dùng API và PostgreSQL cho nghiệp vụ. Trang xem trước đọc fixture JSON trực tiếp qua props.

**Bạn cần chuẩn bị:** máy có Node.js **22.18 trở lên**, npm và chương trình sửa văn bản thuần (VS Code, Notepad…). Có thể kiểm tra bằng `node --version` và `npm --version`. Với chế độ thật, cần người có quyền tạo PostgreSQL và có quyền cấu hình nơi triển khai.

## 2. Xem bố cục cục bộ

1. Giải nén source; mở Terminal trong thư mục gốc, nơi có `package.json`.
2. Chạy các lệnh sau theo thứ tự:

   ```bash
   npm ci
   npm run db:validate
   npm run dev
   ```

3. Mở [trang chủ local](http://localhost:3000). Khi chưa đặt `DATABASE_URL`, trang chủ tự chuyển sang `/layout-preview`. Bạn cũng có thể mở [trang xem bố cục](http://localhost:3000/layout-preview) trực tiếp. Dừng server bằng `Ctrl+C`.

`npm ci` cài đúng thư viện theo `package-lock.json` và tạo Prisma Client. `db:validate` chỉ kiểm tra **định nghĩa schema**, không xác nhận DB đã kết nối.

Trang xem trước dùng ảnh và dữ liệu minh họa. Trang nghiệp vụ đọc dữ liệu từ PostgreSQL đã cấu hình.

## 3. Tìm biến môi trường ở đâu, sửa ở đâu?

File `.env.example` ngay cạnh `package.json` là **mẫu danh sách**; không chứa khóa thật. Hãy sao chép nó thành `.env` trong **cùng thư mục**, rồi sửa phần **sau dấu `=`** của từng dòng. Ví dụ:

```text
DATABASE_URL=
```

Trên macOS/Linux: `cp .env.example .env`. Trên Windows PowerShell: `Copy-Item .env.example .env`. Trên Windows Command Prompt: `copy .env.example .env`. Nếu đã có `.env`, giữ nguyên file đó và chỉ bổ sung biến còn thiếu, vì lệnh sao chép có thể ghi đè giá trị đang dùng. Có thể sao chép bằng File Explorer/Finder và đặt tên `.env`. Nếu không thấy file bắt đầu bằng dấu chấm, bật hiển thị file ẩn. Không thêm dấu `< >` quanh giá trị thật. Không gửi `.env`, mật khẩu, URL DB hay secret qua email/chat hoặc đưa vào ZIP/Git. `.env.example` chỉ là bản chỉ dẫn; sửa nó **không** thay cấu hình đang chạy.

**Chỗ đọc thêm để tự kiểm:** tìm `process.env` trong `src/`, `prisma.config.ts` và `scripts/`; bảng ở mục 7 bao gồm cả biến tùy chọn có trong code nhưng không có trong `.env.example`. Trên hosting, điền cùng tên biến ở trang **Environment Variables/Secrets** của dịch vụ đó; chỉnh `.env` trên máy chỉ ảnh hưởng máy của bạn. Sau khi đổi biến, dừng/chạy lại `npm run dev`; với production phải **build và triển khai lại**. Biến `NEXT_PUBLIC_` nằm trong mã gửi xuống trình duyệt, tuyệt đối không đặt secret vào đó.

> **Lưu ý Prisma:** `prisma.config.ts` nạp `dotenv/config` từ `.env`. Nếu chỉ tạo `.env.local`, các lệnh `npm run db:migrate` và `npm run db:validate` không tự lấy `DATABASE_URL` từ file đó. Hướng dẫn này dùng `.env` cho cả ứng dụng và Prisma; hosting có thể cấp biến trực tiếp cho process.

## 4. Sửa dữ liệu xem bố cục

Chỉnh `src/components/layout-preview/fixtures.json` để thêm dữ liệu hiển thị trên trang xem trước. Dữ liệu nghiệp vụ chỉ xuất hiện sau khi có bản ghi tương ứng trong PostgreSQL.

Để thêm thẻ mẫu, thêm một mục có `slug` riêng vào `products` và dùng ảnh minh họa từ `public/images/`.

## 5. Gắn PostgreSQL thật — từng bước

**Quy tắc khởi tạo.** `npm run db:default` áp dụng migration còn thiếu trên DB đã chọn và kiểm tra truy vấn danh mục. Không reset, nạp dữ liệu minh họa hay cấp tài khoản.

**UAT.** Chạy hai lần trên PostgreSQL thử nghiệm. Lần hai không có migration mới và số sản phẩm giữ nguyên. Khi thiếu URL, lệnh phải báo lỗi.

Trên Render, đặt `DATABASE_URL` trong môi trường chạy lệnh và trên dịch vụ web. Dùng External Database URL khi kết nối từ máy cá nhân, với `sslmode=verify-full`. Chạy `npm run db:default` sau `npm ci` ở môi trường có Prisma CLI và tsx. Kiểm tra đích và sao lưu trước khi nâng cấp DB có dữ liệu. Migration `20261121090000_credentials_auth` xóa các phiên đăng nhập cũ.

**Quyết định trước:** dùng một DB phát triển riêng để thử. Với DB đang có dữ liệu, người vận hành cần backup và kế hoạch migration trước khi chạy lệnh. Không trỏ bản thử vào DB production. Có thể chạy PostgreSQL trên máy hoặc thuê dịch vụ PostgreSQL; lấy từ người quản trị DB: host, port, tên database, username, password, yêu cầu SSL/TLS, quyền chạy migration và bản sao lưu.

1. Tạo DB rỗng trên PostgreSQL theo hướng dẫn của nhà cung cấp. Xác nhận bạn đã chọn đúng môi trường (dev/staging/production).
2. Trong `.env`, điền URL do người quản trị DB cấp:

   ```dotenv
   DATABASE_URL=postgresql://USER:PASSWORD@HOST:5432/DBNAME?schema=public
   APP_ORIGIN=http://localhost:3000
   AUTH_SECRET=THAY_BANG_SECRET_NGAU_NHIEN_DU_MANH
   ```

   Dòng URL là **mẫu cú pháp**, không phải tài khoản dùng được. Nếu password có ký tự đặc biệt như `@`, `:`, `/`, hãy URL-encode theo hướng dẫn provider. Nếu provider yêu cầu SSL, dùng đúng tham số kết nối họ cung cấp; không đoán rồi tắt SSL. `APP_ORIGIN` trong production phải là URL HTTPS thật, không có `/` cuối. Tạo `AUTH_SECRET` ngẫu nhiên bằng công cụ quản lý secret của hosting hoặc bằng lệnh dưới đây rồi dán kết quả vào `.env`; đừng dùng chuỗi mẫu trên.

   ```sh
   node -e "console.log(require('node:crypto').randomBytes(32).toString('hex'))"
   ```

3. Cài thư viện bằng `npm ci` nếu chưa làm. Chạy `npm run db:validate` để kiểm schema; lệnh này **không kiểm tra kết nối**.
4. **Kiểm tra lại `DATABASE_URL` đang trỏ đúng DB** và đã có backup nếu DB không rỗng. Chạy `npm run db:migrate`. Lệnh này kết nối DB và áp dụng migration trong `prisma/migrations/`, tức là có thể thay đổi schema/dữ liệu DB đích. Không dùng `db push` để lách migration.
5. Cấu hình đăng nhập ở mục 6, chính sách giá ở mục 7. Tạo và công khai sản phẩm thật từ admin. Khởi động lại `npm run dev` hoặc chạy `npm run build` rồi `npm run start` để dùng bản production.
6. Kiểm tra danh sách sản phẩm, đăng nhập theo hai vai trò, lịch trống, gửi yêu cầu và quản trị đơn.

Nếu `DATABASE_URL` đổi sang DB khác, ứng dụng nhìn thấy dữ liệu ở DB mới; DB cũ không bị xóa bởi thao tác đổi URL. Nếu thiếu URL hoặc DB không vào được, tính năng HTTP/Auth lỗi. Nếu schema chưa migrate, API cũng không làm việc đúng. DB rỗng sau migration vẫn chưa có catalog, account owner hay chính sách cửa hàng.

## 6. Cấu hình đăng nhập và cấp tài khoản quản trị

### Tài khoản mẫu của kiểm thử tự động

DB phát triển mới sau migration chưa có tài khoản nào. Để có tài khoản đăng nhập được cho từng vai trò, dùng [lệnh tạo tài khoản mẫu](#tạo-tài-khoản-mẫu-theo-vai-trò).

Chuẩn bị bản production build bằng `npm run build` với `RENTAL_BUILD_DIR=.next-http`, Playwright kèm Chromium và DB test dùng `POSTGRES_BIN_DIR` đã cấu hình. Sau đó chạy `npm run test:integration -- scripts/http-browser-test.mjs` để tạo hai tài khoản dưới đây trong DB cô lập của bài kiểm thử HTTP/trình duyệt.

| Vai trò          | Email                   | ID người dùng   | ID phiên  | Phạm vi phiên |
| ---------------- | ----------------------- | --------------- | --------- | ------------- |
| Khách            | `customer@test.invalid` | `http-customer` | `http-cs` | `customer`    |
| Chủ shop (Admin) | `admin@test.invalid`    | `http-admin`    | `http-as` | `admin`       |

Script cấp phiên tạm thời trực tiếp cho kiểm thử HTTP và trình duyệt. Hai bản ghi mẫu không có mật khẩu để đăng nhập bằng biểu mẫu. Để thử đăng nhập thủ công, hãy tạo tài khoản riêng trên DB phát triển theo hướng dẫn dưới đây.

### Tạo tài khoản mẫu theo vai trò

**Quy tắc.** `npm run db:seed:accounts` tạo mỗi vai trò một tài khoản đăng nhập được, chỉ trên DB phát triển trong `SEED_DATABASE_URL`. Lệnh không tự lấy `DATABASE_URL`, không chạy ở chế độ production và từ chối DB không nằm trên máy, trừ khi thêm `--remote`. Repo công khai nên không ghi sẵn mật khẩu nào trong mã. Không dùng cho DB cửa hàng; tài khoản thật vẫn cấp bằng `staff:provision`.

| Vai trò            | Email                           | Đăng nhập      | Quyền                          |
| ------------------ | ------------------------------- | -------------- | ------------------------------ |
| Chủ shop           | `chu-shop@elmee.test`           | `/admin/login` | Tất cả, gồm phân quyền         |
| Nhân viên đơn thuê | `nhan-vien-don@elmee.test`      | `/admin/login` | Đơn thuê, lịch kho, khách hàng |
| Nhân viên sản phẩm | `nhan-vien-san-pham@elmee.test` | `/admin/login` | Sản phẩm, lịch kho             |
| Nhân viên đánh giá | `nhan-vien-danh-gia@elmee.test` | `/admin/login` | Đánh giá                       |
| Khách hàng         | `khach@elmee.test`              | `/account`     | Khu khách                      |

1. Trong `.env`, đặt `SEED_DATABASE_URL` trỏ tới DB phát triển đã chạy migration. Để đăng nhập được, `DATABASE_URL` của ứng dụng phải trỏ cùng DB đó.
2. Có thể đặt `SEED_ACCOUNT_PASSWORD` từ 15 đến 128 ký tự làm mật khẩu chung. Để trống thì mỗi lần chạy sinh mật khẩu mới và in ra một lần.
3. Chạy `npm.cmd run db:seed:accounts` để xem trước, rồi `npm.cmd run db:seed:accounts -- --apply` để tạo.

Chạy lại sẽ đưa các tài khoản mẫu về đúng quyền trong bảng, đặt lại mật khẩu theo bước 2 và đăng xuất chúng. Tài khoản khác giữ nguyên. Nếu DB đã có chủ shop khác, lệnh bỏ qua chủ shop mẫu. Địa chỉ `.test` không nhận được thư, nên khi thử email hãy dùng tài khoản khách khác.

**UAT.** Tạo tài khoản, đăng nhập từng vai trò và đối chiếu menu admin với bảng trên. Khách mẫu không vào được `/admin/login`. Chạy lại lệnh và xác nhận phiên cũ hết hiệu lực. Kiểm tra tự động: `tests/server/seed-accounts.test.ts`.

### Tạo tài khoản để kiểm thử thủ công

Khách mở `/account` để đăng ký bằng tên, email mới và mật khẩu tự đặt, rồi đăng nhập bằng email đó. Thử quyền khách với tài khoản vừa đăng ký. Quản trị đăng nhập ở `/admin/login` bằng tài khoản được cấp qua CLI. Hai khu có cookie và phiên riêng.

1. Xác nhận đã cấu hình `DATABASE_URL`, `AUTH_SECRET`, `APP_ORIGIN` và đã chạy migration theo mục 5.
2. Từ Terminal tương tác, tạo owner đầu tiên bằng email riêng của quản trị:

   ```sh
   npm run staff:provision -- --email owner@example.com --name "Tên quản trị" --role owner
   ```

   Công cụ nhắc nhập rồi xác nhận mật khẩu với phần nhập được ẩn. Owner chỉ tạo một lần. Tạo nhân viên bằng `--role staff` và `--permissions` chứa danh sách quyền ngăn cách bằng dấu phẩy, ví dụ `orders:manage,availability:manage`. Dùng email mới, chưa có trong hệ thống.

3. Mở `/admin/login` để kiểm tra tài khoản quản trị, rồi quản lý quyền staff từ `/admin/team` nếu tài khoản được cấp quyền.

Môi trường triển khai sử dụng HTTPS. Sau khi đổi domain hoặc secret, khởi động lại và UAT đăng nhập, đăng xuất và thao tác ghi ở cả hai khu.

### Đăng nhập mô phỏng để xem bố cục

Mở `/layout-preview` khi chạy `npm run dev`. Danh mục và lịch mẫu mở sẵn. Dùng một cặp thông tin công khai sau để xem khối mẫu theo vai trò.

| Vai trò mẫu | Email                      | Mật khẩu mô phỏng |
| ----------- | -------------------------- | ----------------- |
| Khách       | `customer@preview.invalid` | `demo-khach-2026` |
| Admin       | `admin@preview.invalid`    | `demo-admin-2026` |

Các cặp này chỉ dùng trong form mô phỏng trên `/layout-preview`. Đăng xuất hoặc tải lại trang sẽ xóa lựa chọn vai trò. Đăng nhập thủ công vào `/account` hoặc `/admin/login` dùng tài khoản đã tạo trên DB phát triển theo hướng dẫn ở trên.

## 7. Danh sách biến môi trường và hậu quả khi đổi

Trang xem trước chạy mà không cần DB hoặc secret. Tạo đơn cần PostgreSQL, cấu hình xác thực và chính sách giá đã phê duyệt.

| Biến                        | Lấy/điền ở đâu                                                                    | Nếu thiếu hoặc đổi                                                                                                                            |
| --------------------------- | --------------------------------------------------------------------------------- | --------------------------------------------------------------------------------------------------------------------------------------------- |
| `DATABASE_URL`              | URL PostgreSQL do người quản trị DB/provider cấp                                  | HTTP/Auth cần DB. Đổi URL là trỏ sang dữ liệu khác; DB cũ vẫn còn. Migration tác động **DB đang trỏ tới**.                                    |
| `AUTH_SECRET`               | Secret ngẫu nhiên của operator/hosting                                            | Thiếu thì đăng nhập không chạy; đổi có thể làm người dùng phải đăng nhập lại, không xóa DB.                                                   |
| `APP_ORIGIN`                | URL chính xác của site, ví dụ `https://shop.example`, không `/` cuối              | Sai host/protocol làm xác thực và mutation lỗi. Production dùng HTTPS.                                                                        |
| `ALLOW_SEARCH_INDEXING`     | Tùy chọn; chỉ đặt `true` khi chủ shop muốn site xuất hiện trên Google             | Trống hoặc giá trị khác: mọi trang báo Google không lập chỉ mục. Xem mục 8, "Mở site cho Google".                                             |
| `RENTAL_PRICING_MODE`       | Đặt `per-block`; chủ shop đã duyệt giá theo ngày                                  | Thiếu/sai: quote HTTP bị chặn `POLICY_REQUIRED`.                                                                                              |
| `RENTAL_PRICING_VERSION`    | Tên phiên bản cách tính, đang dùng `2026-12-24-theo-ngay`                         | Thiếu: quote bị chặn. Đổi nhãn policy có thể khiến quote cũ phải báo lại; đơn đã tạo lưu snapshot của nó.                                     |
| `RENTAL_QUOTE_TTL_SECONDS`  | Tùy chọn, 30–3600; mặc định 300 giây                                              | Giá trị sai phạm vi dùng mặc định. Đổi ảnh hưởng quote mới; quote cũ đã có hạn lưu riêng.                                                     |
| `TRUST_PROXY_IP`            | `true` trên Vercel; `false` khi chạy ở máy hoặc không rõ proxy                    | `false`: mọi khách chung một hạn mức, người lạ chặn được đăng nhập và việc xin đặt lại mật khẩu của cả shop. Bật sai nơi thì tin địa chỉ giả. |
| `DATABASE_POOL_SIZE`        | Tùy chọn, server; code giới hạn tối đa 10, `1` cho trường hợp test                | Đổi số kết nối/hiệu năng và giới hạn của provider, không đổi dữ liệu.                                                                         |
| `PRODUCT_IMAGE_STORAGE_URL` | Tùy chọn, URL kết nối Cloudinary hoặc Supabase theo mục 8                         | Thiếu: không tải được ảnh sản phẩm mới. Đổi chỉ áp dụng cho lượt tải mới.                                                                     |
| `SEED_DATABASE_URL`         | Tùy chọn, URL PostgreSQL phát triển để nạp sản phẩm và tài khoản mẫu              | Chỉ `db:seed:products` và `db:seed:accounts` dùng. Thiếu thì lệnh ghi dừng. Không đặt URL DB cửa hàng.                                        |
| `SEED_ACCOUNT_PASSWORD`     | Tùy chọn, mật khẩu chung 15–128 ký tự cho tài khoản mẫu                           | Trống: `db:seed:accounts -- --apply` sinh mật khẩu ngẫu nhiên và in ra một lần.                                                               |
| `EMAIL_SMTP_HOST`           | Tùy chọn, địa chỉ máy chủ SMTP do dịch vụ email cấp                               | Trống: tắt mọi email, gồm thư đặt lại mật khẩu; đơn vẫn chạy. Xem mục 8.                                                                      |
| `EMAIL_SMTP_PORT`           | `465` hoặc `587` theo dịch vụ; mặc định `465`                                     | Sai: không gửi được. Vercel chặn cổng 25.                                                                                                     |
| `EMAIL_SMTP_USER`           | Tên đăng nhập SMTP do dịch vụ cấp                                                 | Thiếu: tắt gửi email và ghi log.                                                                                                              |
| `EMAIL_SMTP_PASSWORD`       | Mật khẩu ứng dụng hoặc khóa SMTP, giữ bí mật                                      | Thiếu hoặc sai: không gửi được.                                                                                                               |
| `EMAIL_FROM`                | Tên và địa chỉ người gửi đã xác minh với dịch vụ, dạng `Elmee <shop@example.com>` | Thiếu hoặc sai dạng: tắt gửi email. Địa chỉ chưa xác minh có thể bị dịch vụ từ chối.                                                          |
| `NOTIFICATION_STAFF_EMAILS` | Email shop nhận báo đơn mới, cách nhau bằng dấu phẩy                              | Trống: chỉ khách nhận email.                                                                                                                  |
| `RENTAL_BUILD_DIR`          | Tùy chọn, thư mục output Next thay `.next`                                        | Đổi nơi chứa build; build/start cần cùng cấu hình, không đổi DB.                                                                              |
| `NODE_ENV`                  | Next/npm thường tự đặt theo dev/production                                        | Ảnh hưởng cookie bảo mật và kiểm HTTPS; không đặt `production` giả khi chạy HTTP local.                                                       |

**Giá thật:** `src/server/rental/pricing.ts` đếm số ngày thuê, tính cả ngày nhận và ngày trả, chia cho `Product.rentalDays`, làm tròn lên, rồi nhân `Product.price` và số lượng. Với `rentalDays` là 1, kết quả đúng bằng giá một ngày × số ngày × số lượng. Tên chế độ vẫn là `per-block` vì công thức không đổi. Cấu hình này không tạo mức cọc hay phí ship. Sản phẩm mới thường đang ẩn; chỉ sản phẩm đang hiển thị xuất hiện trong danh mục.

### Bật giá thuê theo ngày

Quy tắc: [feature.md](feature.md#giá-thuê-theo-ngày). Làm sau khi BL-60 đã vào `main`, để khách không thấy chữ "block". Không cần migration.

1. Mở `/admin/products`. Sản phẩm nào còn ghi "/ 3 ngày" thì mở ra, bấm đổi sang giá một ngày và nhập giá mới. Chưa đổi thì sản phẩm vẫn tính theo giá 3 ngày cũ.
2. Trong Vercel → Settings → Environment Variables, môi trường Production, đặt đúng các giá trị sau:

   ```dotenv
   RENTAL_PRICING_MODE=per-block
   RENTAL_PRICING_VERSION=2026-12-24-theo-ngay
   TRUST_PROXY_IP=true
   ```

   `RENTAL_QUOTE_TTL_SECONDS` để trống: báo giá có hạn 5 phút. `TRUST_PROXY_IP=true` chỉ dùng khi khách vào thẳng Vercel, không qua proxy khác.

3. Triển khai lại. Biến mới chỉ có hiệu lực ở bản triển khai sau đó.
4. Kiểm tra lịch một sản phẩm giá một ngày, nhận hôm nay và trả ngày mai: tiền phải bằng hai lần giá.

Muốn ngừng nhận yêu cầu thuê, xóa `RENTAL_PRICING_MODE` rồi triển khai lại. Đổi cách tính sau này thì đổi `RENTAL_PRICING_VERSION` để báo giá cũ chưa gửi hết hiệu lực. Đơn đã gửi không đổi tiền.

**Biến dành cho test, không phải cấu hình shop:** `POSTGRES_BIN_DIR`, `RENTAL_TEST_DATABASE_URL`, `RENTAL_QA_ORIGIN`, `RENTAL_QA_OUTPUT`, `PLAYWRIGHT_MODULE_PATH`, `CHROMIUM_EXECUTABLE_PATH`. Đừng trỏ integration test vào DB chứa dữ liệu khách.

## 8. Link, dịch vụ và thông tin liên hệ

### Cấu hình storage cho ảnh sản phẩm

Trong `.env` cục bộ hoặc mục Secrets của hosting, điền duy nhất `PRODUCT_IMAGE_STORAGE_URL`. Cloudinary dùng dạng `cloudinary://<api-key>:<api-secret>@<cloud-name>` và tải ảnh ở chế độ `authenticated`. Supabase dùng cùng biến ở dạng `supabase://:<secret-key>@<project-ref>/<private-bucket>` với bucket riêng tư đã tạo. Mã hóa URL cho ký tự đặc biệt trong phần xác thực khi nhập tay. URL kết nối chỉ dùng ở server. Khởi động lại ứng dụng sau khi đổi cấu hình.

Các tính năng phía server có thể gọi `createFileStorage` bằng URL kết nối hoặc cấu hình chứa đủ thông tin xác thực của nhà cung cấp. Khi đọc tệp, truyền khóa đối tượng hoặc URL gốc thuộc cấu hình đang dùng. Muốn hỗ trợ dịch vụ khác, bổ sung adapter trong `src/server/storage/file-storage.ts`.

Trong `/admin/products`, nhập slug trước khi tải ảnh. Thử tải ảnh đại diện và ảnh phụ, bấm lưu, mở lại sản phẩm rồi xác nhận ảnh và thứ tự. Thử mở đường dẫn ảnh dưới phiên khách khi sản phẩm ở trạng thái nháp và công khai. Khi thiếu cấu hình, lượt tải ảnh sản phẩm mới báo lỗi. Đổi cấu hình chọn dịch vụ cho các lượt tải mới; cần chuyển ảnh đã tải và cập nhật liên kết tương ứng trước khi ngừng dùng cấu hình cũ. Ảnh đã tải lên nhưng chưa được lưu vào sản phẩm có thể còn trong bucket, ví dụ khi hủy biểu mẫu. Bỏ ảnh khỏi album chỉ gỡ liên kết trong ứng dụng.

### Mở site cho Google

Mặc định site không cho Google lập chỉ mục. Quy tắc đầy đủ: [feature.md](feature.md#tìm-kiếm-trên-google-và-chia-sẻ-liên-kết).

1. Chốt địa chỉ sẽ dùng lâu dài. Đổi địa chỉ sau khi Google đã ghi nhận thì phải làm thêm chuyển hướng.
2. Kiểm tra khách mở được site trong cửa sổ ẩn danh, không bị hỏi đăng nhập Vercel. Nếu bị hỏi, tắt Deployment Protection cho bản chính thức trong Vercel.
3. Trong Vercel, chỉ ở môi trường Production, đặt `APP_ORIGIN` là địa chỉ đó và `ALLOW_SEARCH_INDEXING=true`. Giữ tùy chọn tự cung cấp biến hệ thống của Vercel để app nhận ra bản xem trước qua `VERCEL_ENV`.
4. Triển khai lại. Header, `robots.txt` và các trang tĩnh đọc `APP_ORIGIN`, `ALLOW_SEARCH_INDEXING` và `VERCEL_ENV` lúc build, nên chỉ khởi động lại là chưa đủ.
5. Mở `/robots.txt` và `/sitemap.xml`, kiểm tra địa chỉ đúng, rồi gửi sơ đồ site trong Google Search Console nếu muốn.

Để đóng lại, xóa `ALLOW_SEARCH_INDEXING` rồi triển khai lại. Google cần thời gian để gỡ kết quả cũ.

`npm run test:smoke` kiểm tra bản build ở trạng thái đóng. Nếu `.env` cục bộ có `ALLOW_SEARCH_INDEXING=true`, xóa dòng đó rồi build lại trước khi chạy.

### Email thông báo đơn thuê

Web gửi email qua SMTP, chuẩn mà hầu hết dịch vụ email đều có. Muốn đổi dịch vụ, chỉ đổi giá trị các biến `EMAIL_*` rồi triển khai lại, không cần sửa code.

Khi chọn dịch vụ, cần lấy năm thông tin: máy chủ SMTP, cổng, tên đăng nhập, mật khẩu hoặc khóa SMTP, và địa chỉ gửi đã xác minh. Khi chưa có tên miền, có thể thử bằng Gmail: bật xác minh hai bước, tạo mật khẩu ứng dụng, rồi dùng `smtp.gmail.com`, cổng `465`, và để `EMAIL_FROM` trùng với tài khoản Gmail đó. Gmail cá nhân giới hạn khoảng 500 người nhận mỗi 24 giờ. Khi có tên miền, nên chuyển sang dịch vụ gửi email chuyên dụng và xác minh tên miền ở đó.

Bật tính năng trên bản chạy thật theo thứ tự:

1. Áp dụng migration `20261223080000_order_notifications` theo mục [Migration Render và GitHub Actions](#migration-render-và-github-actions). Migration chỉ thêm một bảng. Nếu bật email trước bước này, đơn vẫn chạy nhưng không có email nào được gửi.
2. Điền các biến vào `.env` trên máy, chạy `npm run email:test -- ban@example.com`. Lệnh gửi một thư thử, không cần DB.
3. Điền cùng các biến ở phần Environment Variables của hosting, rồi triển khai lại.
4. Gửi một yêu cầu thuê thử và kiểm tra hộp thư, cả mục thư rác.

Lệnh thử chỉ in mã lỗi. `EAUTH`: sai tên đăng nhập hoặc mật khẩu. `ESOCKET`, `ECONNECTION`, `ETIMEDOUT`, `EDNS`: sai máy chủ hoặc cổng, hoặc mạng chặn. `EENVELOPE`: dịch vụ từ chối địa chỉ gửi hoặc nhận. Trên hosting, tìm dòng log có `"operation":"notifications"` hoặc `"operation":"email"`. Thư bỏ cuộc nằm trong bảng `OrderNotification` với trạng thái `failed`.

### Đổi và đặt lại mật khẩu

Quy tắc: [feature.md](feature.md#đổi-và-đặt-lại-mật-khẩu). Tính năng dùng bảng `VerificationToken` đã có từ migration đầu tiên, nên không cần migration mới.

- **Bật thư đặt lại mật khẩu:** điền các biến `EMAIL_*` như mục trên và `APP_ORIGIN` là địa chỉ HTTPS thật, rồi triển khai lại. Liên kết trong thư lấy địa chỉ từ `APP_ORIGIN`.
- **Email của nhân viên phải nhận được thư.** Kiểm tra email đã dùng khi cấp tài khoản chủ shop. Nếu đó là địa chỉ không có thật, chỉ lấy lại tài khoản được bằng lệnh dưới đây.
- **Không có email hoặc thư không tới:** người vận hành mở Terminal ở thư mục dự án, kiểm tra `DATABASE_URL` trỏ đúng DB, rồi chạy `npm run staff:password-reset -- --email ten@example.com`. Lệnh in tên máy chủ và tên DB trước khi hỏi: thấy sai thì bấm Ctrl+C. Lệnh hỏi mật khẩu mới hai lần, không hiện chữ, không in mật khẩu, và đăng xuất tài khoản đó ở mọi nơi. Không ghi mật khẩu vào dòng lệnh. Nếu `.env` có `EMAIL_*`, chủ tài khoản nhận thư báo mật khẩu vừa đổi. Lệnh chỉ nhận tài khoản nhân viên, không đổi quyền và không mở khóa tài khoản đã bị khóa.
- **Giới hạn:** mỗi địa chỉ mạng xin liên kết tối đa 5 lần và gửi mật khẩu mới tối đa 10 lần một phút. Chưa bật `TRUST_PROXY_IP` thì mọi người chung hai hạn mức này.
- **Khách không nhận được thư** thì chưa có cách tự lấy lại tài khoản. Kiểm tra thư rác và log có `"operation":"email"` trước.

### Thêm bảng số đo sản phẩm

Quy tắc: [feature.md](feature.md#số-đo-chất-liệu-và-bảo-quản-của-sản-phẩm). Migration `20261224000000_product_details` (BL-65) thêm bảng `ProductDetail`, không sửa bảng cũ. Merge đưa code mới lên Vercel ngay, còn migration chạy tay, nên thứ tự nào cũng phải an toàn:

| Trạng thái       | Web chạy thế nào                                                                    |
| ---------------- | ----------------------------------------------------------------------------------- |
| Code mới, DB cũ  | Khách thấy như trước. Admin lưu sản phẩm bình thường, phần số đo báo chưa dùng được |
| Code mới, DB mới | Đủ tính năng, không cần triển khai lại                                              |
| Code cũ, DB mới  | Không ảnh hưởng, code cũ không đọc bảng này. Có thể quay lại bản cũ mà không sửa DB |

Sau khi merge, sao lưu DB rồi vào Actions → Database → Run workflow, chọn `main`, bật `migrate_render`. Xong thì mở form một sản phẩm và kiểm tra các ô số đo đã hiện.

### Địa chỉ của web

| Địa chỉ/dịch vụ                                                      | Dùng để làm gì                                                           | Ai cần cấu hình?                                                                                                                                                                                 |
| -------------------------------------------------------------------- | ------------------------------------------------------------------------ | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| `http://localhost:3000`                                              | Site trên máy khi chạy dev                                               | Không cần mua domain; production đổi sang HTTPS domain thật qua `APP_ORIGIN`/hosting.                                                                                                            |
| `/`, `/products`, `/availability`, `/cart`                           | Tìm đồ/lịch và chuẩn bị thuê                                             | Khách; catalog thật cần sản phẩm published trong DB.                                                                                                                                             |
| `/account`, `/account/orders`, `/forgot-password`, `/reset-password` | Hồ sơ, đổi mật khẩu, đơn của khách và lấy lại tài khoản                  | Email, mật khẩu và DB.                                                                                                                                                                           |
| `/admin/login`, `/admin/*`                                           | Quản trị đơn, sản phẩm, kho, khách, đánh giá, nhân sự                    | Email, mật khẩu và StaffProfile có quyền. Không đưa link này vào navigation của khách.                                                                                                           |
| `/api/auth/*`, `/api/admin/auth/*`                                   | Endpoint đăng ký khách, đăng nhập, đổi và đặt lại mật khẩu của hai scope | Tài khoản admin do người vận hành cấp qua CLI.                                                                                                                                                   |
| `/api/v1/*`, `/media/[id]`                                           | API nghiệp vụ, ảnh do hệ thống phục vụ                                   | App cùng origin; server kiểm session/quyền/Origin.                                                                                                                                               |
| `src/lib/store-details.ts`                                           | Zalo, Facebook, hotline **công khai**                                    | Shop xác minh thông tin rồi developer điền và deploy. Zalo phải `https://zalo.me/...`; Facebook dùng `facebook.com`, `www.facebook.com` hoặc `m.me`; số điện thoại 8–15 chữ số, có thể thêm `+`. |

Staff tự kiểm tra và thỏa thuận thanh toán ngoài app rồi cập nhật trạng thái đơn. App không hiển thị hướng dẫn chuyển khoản, không ghi thu/hoàn tiền và không xác nhận tiền. Email báo đơn là tùy chọn. Không có SMS/Zalo API, payment gateway hay push realtime được cấu hình sẵn.

## 9. Những file cấu hình khác: sửa thì mất/đổi gì?

| File                                                              | Chứa gì                                       | Tác động khi sửa                                                                                 |
| ----------------------------------------------------------------- | --------------------------------------------- | ------------------------------------------------------------------------------------------------ |
| `.env.example`                                                    | Tên biến mẫu, không có secret                 | Chỉ đổi bản mẫu, không tự cập nhật `.env`/hosting.                                               |
| `.env` (tự tạo)                                                   | Giá trị cho máy này, không commit             | Sửa ảnh hưởng môi trường local sau restart; xóa nó mất cấu hình local, **không** xóa DB.         |
| `package.json`, `package-lock.json`                               | Lệnh chạy và phiên bản thư viện               | Cài lại bằng `npm ci`, build/test; lockfile và package cần khớp.                                 |
| `prisma/schema.prisma`, `prisma/migrations/*`, `prisma.config.ts` | Model DB, lịch sử migration, cách lấy URL     | Thay model cần migration/review/backup; sửa migration đã áp dụng có thể làm các môi trường lệch. |
| `next.config.ts`                                                  | Build output, security headers, cấu hình Next | Build lại; sửa sai có thể ảnh hưởng ảnh, browser hoặc bảo mật.                                   |
| `tsconfig.json`                                                   | Kiểm TypeScript, alias import                 | Sai gây lỗi compile; không xóa DB.                                                               |
| `postcss.config.mjs`, `components.json`, `src/app/globals.css`    | Style, Tailwind, token màu nền trắng/sakura   | Có thể đổi giao diện nhiều trang; build/kiểm desktop và mobile lại.                              |
| `eslint.config.mjs`, `.prettierrc.json`, `.prettierignore`        | Quy tắc code/format                           | Đổi tiêu chí kiểm code, không tự đổi đơn/DB.                                                     |
| `.gitignore`                                                      | File không đưa vào Git                        | Sửa sai có thể làm lộ `.env`/file build; kiểm kỹ trước commit/ZIP.                               |
| `src/lib/store-details.ts`                                        | Kênh liên lạc công khai                       | Đổi thông tin khách nhìn thấy sau build/deploy.                                                  |

## 10. Kiểm tra trước khi bàn giao/chạy thật

- **Bố cục:** chạy `npm run dev`, mở `/layout-preview` ở 1440 px và 390 px, kiểm tra bàn phím và reduced motion.
- **DB:** kiểm đúng `DATABASE_URL`; `npm run db:validate` chỉ kiểm schema, `npm run db:migrate` mới kết nối và sửa DB. Xác nhận migration và sản phẩm published thật.
- **Auth/phân quyền:** thử khách đăng nhập và xem đơn của mình; thử admin có quyền và người không có quyền; kiểm customer UI không hiện lối vào admin.
- **Flow đơn:** thử ngày trống/kín, quote/giá đã duyệt, gửi yêu cầu, mã đơn và trạng thái chờ staff xác nhận.
- **Gate code:** `npm run check` chạy validate, format, lint, test, test server, build, smoke và audit; `npm run test:integration` dùng DB test cô lập khi có hạ tầng test. Kiểm thêm đăng ký, đăng nhập, DB và browser thật của môi trường triển khai.

Khi thay secret/domain/DB hoặc giá, cần kiểm lại những flow tương ứng; không suy từ việc trang chủ mở được rằng admin/đơn hoạt động. Bản source đã bàn giao trước đó có ghi nhận build/audit/integration còn bị chặn bởi môi trường cài dependency; các kết quả lịch sử **không** thay cho lần test mới với `npm ci` đúng lockfile. Không chạy `db:maintenance` trên production nếu chưa đọc `scripts/db-maintenance.ts` và thống nhất vận hành.

### Cập nhật thư viện có lỗ hổng

**Quy tắc.** `.env.example` luôn có trong source, chỉ chứa tên biến và giá trị không nhạy cảm; biến chứa thông tin xác thực để trống. Khi `npm audit` báo lỗi, ưu tiên gói chạy trên website, chọn bản vá gần nhất và không dùng `npm audit fix --force`. `overrides` trong `package.json` ghim bản đã vá cho gói phụ thuộc gián tiếp của Prisma (`effect`, `mysql2`) và jsdom (`parse5`); bỏ từng dòng khi gói cha tự dùng bản đã vá. Giữ jsdom 26 vì các bản 27.0.1 đến 31.3.0 đã thử làm sai tên truy cập trong bài kiểm thử Tổng quan Admin.

**UAT.** Từ bản clone sạch, sao chép `.env.example` thành `.env`, chạy `npm ci`, `npm run db:validate`, `npm run dev` và mở được `/layout-preview`. Điền DB phát triển, chạy `npm run db:default`, build rồi mở `/products`. `npm run test:security` không báo lỗ hổng.

### Đưa trạng thái giặt/kiểm đồ lên bản chạy thật

**Quy tắc.** Migration `20261223000000_order_cleaning_status` chỉ thêm giá trị `cleaning` vào enum `RentalStatus`, không sửa dòng dữ liệu nào. Phải áp dụng migration vào DB **trước** khi code mới được triển khai. Nếu code mới lên trước, tra lịch, báo giá và duyệt đơn sẽ lỗi 503. Đây là bước thủ công của chủ shop hoặc người giữ DB. Quá trình phát triển không chạm DB vận hành.

1. Xác nhận bản công khai đang nối DB nào và sao lưu DB đó.
2. **Trước khi merge**, lấy đúng commit đã duyệt về máy, đặt `DATABASE_URL` của DB đó trong `.env`, chạy `npm ci` rồi `npm run db:default`. Lệnh áp dụng mọi migration còn thiếu, nên chạy `npx prisma migrate status` trước để xem danh sách. Nếu `20261121090000_credentials_auth` cũng còn thiếu, các phiên đăng nhập cũ sẽ bị xóa.
3. Mở lại bản đang chạy và kiểm tra danh mục, lịch. Code cũ vẫn chạy với enum mới khi chưa có đơn `cleaning`.
4. Merge và triển khai code mới. Mở `/api/health`, phải trả 200 `{"status":"ok"}`. Nếu trả 503, kiểm tra DB và migration trước khi dùng Admin.

Tùy chọn `migrate_render` trong GitHub Actions chỉ chạy từ `main`, tức là sau khi merge. Merge có thể tự triển khai web qua Vercel, nên chỉ dùng tùy chọn này khi đã tạm dừng tự triển khai production.

**Quay lại bản cũ.** Code cũ không đọc được đơn `cleaning`. Trước khi quay lại, chuyển hết các đơn này sang hoàn tất trong Admin. Giữ nguyên giá trị enum trong DB.

**UAT.** Trên PostgreSQL thử nghiệm chỉ có các migration cũ, chạy code mới: `/api/health` trả 503. Chạy `npm run db:default` hai lần: lần hai không có migration mới, `/api/health` trả 200 và số đơn, sản phẩm giữ nguyên.

## 11. Lỗi thường gặp

| Biểu hiện                                 | Kiểm ngay                                                                                    |
| ----------------------------------------- | -------------------------------------------------------------------------------------------- |
| `npm ci` lỗi                              | Phiên bản Node >=22.18, mạng/registry và đúng thư mục có `package-lock.json`.                |
| `db:validate` qua nhưng app không thấy DB | Lệnh validate không kiểm kết nối; kiểm `.env`, URL, quyền, SSL và `db:migrate` trên DB đúng. |
| Catalog rỗng                              | Kiểm tra DB có sản phẩm **published**.                                                       |
| Báo `POLICY_REQUIRED`/503                 | `AUTH_SECRET`, `APP_ORIGIN`, `DATABASE_URL` và đã khởi động lại ứng dụng.                    |
| Không tạo được quote                      | `RENTAL_PRICING_MODE=per-block`, version, giá và số ngày block của sản phẩm thật; lịch kho.  |
| Nút liên hệ Zalo không mở                 | `src/lib/store-details.ts` còn rỗng/URL sai host; đã build/deploy lại chưa.                  |
| Vừa đổi `.env` mà trang vẫn như cũ        | Khởi động lại dev hoặc build và triển khai lại bản production.                               |

Nếu cần biết một tính năng lưu gì và file nào xử lý, xem tiếp `docs/feature.md`; để hình dung cấu trúc folder, xem `docs/structure.md`.

## Kiểm tra refactor phần tồn

Chạy `npm run test:server` để kiểm tra contract truy vấn và `npm run test:integration` với `POSTGRES_BIN_DIR` trỏ tới thư mục `bin` của PostgreSQL để kiểm thử trên fixture cô lập. Sau build, chạy `npm run test:smoke` để kiểm tra tuyến công khai và trang lỗi mà không kết nối DB. Với DB phát triển, tra lịch, gửi đơn và cập nhật bằng phiên admin riêng.

## Checkpoint Git theo mốc

Với tuyến sản phẩm, kiểm tra hai trang bằng `node scripts/check-translations.mjs 'src/app/(store)/products/page.tsx' 'src/app/(store)/products/[slug]/page.tsx'`. Lệnh đọc cụm chữ tĩnh trong `<T>` và báo vị trí khóa còn thiếu.

**Quy tắc giới hạn:** tạo commit cục bộ sau khi hoàn thành và kiểm tra một tính năng, bản sửa lỗi hoặc refactor có phạm vi rõ ràng. Chọn đúng file hoặc hunk của mốc. Kiểm tra dữ liệu staged để chặn file chứa credential và các mẫu secret nhận diện được.

**UAT:** với repo Git thử nghiệm, commit thay đổi nguồn sạch thành công. Hook phải từ chối file credential bị force-add và secret nhận diện được trong blob staged, kể cả khi bản làm việc đã được sửa sạch. Thông báo chỉ nêu đường dẫn và loại vi phạm.

Trên mỗi checkout, chạy `git config --local core.hooksPath .githooks` để bật kiểm tra cho các lệnh `git commit` thông thường. Nếu cài từ source rời trên macOS/Linux, chạy `chmod +x .githooks/pre-commit`. Khi đưa hook lên Git lần đầu, dùng `git add --chmod=+x -- .githooks/pre-commit` để lưu quyền thực thi vào Git.

Khi tới một mốc, stage đúng file hoặc hunk, kiểm tra `git diff --cached --stat` và xem nội dung thay đổi, rồi chạy:

```sh
node scripts/check-staged-secrets.mjs
git -c core.hooksPath=.githooks commit -m "checkpoint: mô tả mốc"
```

Nếu bị chặn, gỡ phần vi phạm khỏi stage hoặc thay dữ liệu nhạy cảm bằng biến môi trường trước khi thử lại. Biến chứa thông tin xác thực trong `.env.example` phải để trống. Kiểm tra tự động nhận diện các định dạng phổ biến và chỉ đọc blob được stage cho commit hiện tại. Vẫn cần rà diff để phát hiện secret có định dạng riêng hoặc nằm trong dữ liệu nhị phân.

## Chạy thử Admin Mốc 1

Đăng nhập `/admin/login` trên một DB phát triển để kiểm tra Tổng quan, Đơn thuê, Sản phẩm và Lịch kho. Kiểm tra thay đổi ảnh, trạng thái sản phẩm và ngày khóa ở 1440 px và 390 px.

Nguồn thiết kế trong đợt này: [Mobbin — Dashboard Design](https://mobbin.com/blog/what-good-dashboard-design-looks-like), [Booqable — Dashboard](https://help.booqable.com/en/articles/5603615-how-to-use-the-dashboard), [Shopify — Lọc đơn](https://help.shopify.com/en/manual/fulfillment/managing-orders/viewing-orders), [Square — Quản lý sản phẩm](https://squareup.com/help/us/en/article/8335-create-and-edit-items), [Carbon — Data table](https://v10.carbondesignsystem.com/components/data-table/usage/) và [WCAG 2.2](https://www.w3.org/TR/WCAG22/).

- Tham chiếu thứ tự ưu tiên của hàng việc và cách chuyển từ tổng quan sang tác vụ tại [Mobbin — Dashboard Design](https://mobbin.com/blog/what-good-dashboard-design-looks-like).
- Tham chiếu điều hướng, bộ lọc và biểu mẫu tạo/sửa cho Đơn thuê, Sản phẩm và Lịch kho tại [Mobbin — Web Internal Tools](https://mobbin.com/explore/web/screens/internal-tool).
- Tham chiếu cách nhóm biểu mẫu sản phẩm với phần xem trước ảnh trên desktop. Kiểm tra các nhóm nội dung đọc theo thứ tự khi xếp dọc trên mobile. [Mobbin — Web Multi-Column Layout](https://mobbin.com/explore/web/screens/multi-column-layout)

## Chạy thử Admin Mốc 2

Trên DB phát triển, mở `/admin/products`, `/admin/customers`, `/admin/reviews` và `/admin/team`. Kiểm tra album, bộ lọc, lịch sử khách và quyền theo tài khoản được cấp.

## Kiểm tra giao diện ELMEE

Với dữ liệu mẫu trên DB cô lập, mở `/` và `/products` ở 390 px, 768 px và 1440 px. Kiểm tra hai thao tác đầu trang chủ, khung tra lịch đủ rộng để đọc nút và chọn danh mục, rồi thu gọn và mở lại khung bằng Enter. Tìm trang phục trong vùng “Tất cả sản phẩm” và áp dụng bộ lọc tại chỗ. Tra lịch cùng ngày, kiểm tra kết quả và mở chi tiết để đối chiếu luồng yêu cầu hiện có. Bật giảm chuyển động và kiểm tra tiêu điểm bàn phím.

Trong `/products`, thử tra lịch rồi lọc danh mục bằng từ khóa để kiểm tra hai kết quả độc lập. Kiểm tra trạng thái đang xử lý và thông báo lỗi ngay bên dưới biểu mẫu “Xem lịch trống”.

Ở 390 px, 768 px và 1440 px, kiểm nền giấy sáng `#FDFAF6`, điểm nhấn `#660000`, độ gọn của thanh tìm kiếm khi bộ lọc đóng và thao tác bộ lọc bằng bàn phím.

Tải lại trang chủ để kiểm tra chuyển động nhẹ của ảnh. Trên thiết bị có chuột, rê lên ảnh thẻ. Trên `/products`, dùng Enter để kiểm tra mũi tên và phần thân khung lịch khi mở. Lặp lại với `prefers-reduced-motion: reduce` để xác nhận hiệu ứng ngừng, khung vẫn mở và viền focus vẫn rõ.

Ở 390 px, 768 px và 1440 px, kiểm tra form mô phỏng đứng trước danh mục, ảnh và giá trên thẻ, và bảng đơn mẫu sau khi đăng nhập Admin. Mở “Xem email và mật khẩu mẫu” để nhập từng cặp bằng tay. Trên DB phát triển, thử thứ tự nhập bộ lọc rồi áp dụng và thứ tự chọn ngày trước tư vấn size trên trang sản phẩm.

Mở `/layout-preview` ở 1440 px và 390 px để kiểm màu nhấn `#660000`, nền giấy kem tạm thời, chữ tiếng Việt, độ tương phản và ô ngày. Mở ảnh lớn để kiểm token trong sheet. Trên môi trường phát triển đã cấu hình, thử menu mobile, drawer thuê, liên hệ và xác nhận xóa giỏ. Đối chiếu bảng Admin trong preview và trang Admin với màu gốc.

Đối chiếu font của tiêu đề chính và tiêu đề phụ sau khi có tên font, độ đậm và nguồn font được phép dùng trên web. Đối chiếu nền sau khi có mã màu và tài nguyên vân giấy gốc từ Canva.

## Plugin Claude Code

`.claude/settings.json` khai báo hai plugin:

| Plugin                 | Nguồn                                                                           | Dùng cho                                                                |
| ---------------------- | ------------------------------------------------------------------------------- | ----------------------------------------------------------------------- |
| `ecc@ecc`              | [affaan-m/ECC](https://github.com/affaan-m/ECC)                                 | Bộ skill và agent theo chủ đề, gọi bằng `/ecc:<tên>`.                   |
| `pstack@pstack-claude` | [michael-denyer/pstack-claude](https://github.com/michael-denyer/pstack-claude) | Quy trình lập kế hoạch, giao việc và kiểm chứng, `/pstack:poteto-mode`. |

File cấu hình chỉ bật plugin, chưa tải plugin về máy. Trên mỗi bản clone, mở terminal tại thư mục repo và chạy một lần:

```sh
claude plugin marketplace add affaan-m/ECC
claude plugin marketplace add michael-denyer/pstack-claude
claude plugin install ecc@ecc --scope project
claude plugin install pstack@pstack-claude --scope project
claude plugin list
```

Mở phiên Claude Code mới để nạp plugin. Phiên cloud không đọc marketplace khai báo trong repo; để dùng ở đó, thêm hai nguồn trên tại [claude.ai/customize/plugins](https://claude.ai/customize/plugins).

`ECC_HOOK_PROFILE=minimal` tắt các hook chặn lần sửa đầu tiên của mỗi file và hook tự format hoặc typecheck sau mỗi lượt. Đổi thành `standard` trong `.claude/settings.json` nếu cần. Để tắt một plugin riêng trên máy mình, đặt plugin đó thành `false` trong `.claude/settings.local.json`.

## Kiểm tra trực quan

Với một thay đổi giao diện sau này, mở route liên quan hoặc `/layout-preview` trong môi trường phát triển. Kiểm tra 1440 px, 768 px và 390 px, thứ tự focus bằng bàn phím, tương phản, tiếng Việt có dấu, reduced motion và trạng thái liên quan. Ghi bằng chứng đã xem và điều kiện còn thiếu. Trang preview phục vụ kiểm hình thức. Kiểm nghiệp vụ dùng DB phát triển riêng theo hướng dẫn ở trên.

Tailwind v4 dùng plugin PostCSS trong `postcss.config.mjs`. Chạy `npm.cmd run build` để biên dịch cả các utility trong JSX và các định nghĩa `@utility` và `@apply` trong `src/app/styles/`, sau đó chạy `npm.cmd run test:smoke`.

Để kiểm tra lại trên bản build mặc định bằng Chrome và fixture SQL cô lập, dùng Playwright đã cài theo mục tài khoản kiểm thử, đặt `RENTAL_BUILD_DIR=.next` và `POSTGRES_BIN_DIR` rồi chạy `npm.cmd run test:integration -- scripts/http-browser-test.mjs`. Bài kiểm tra dùng hai viewport 390 px và 1440 px, mở FAQ bằng bàn phím trong chế độ giảm chuyển động, kiểm tra sản phẩm và bố cục hàng bộ lọc Admin.

## Xử lý 503 đồng thời ở products và session

Tìm dòng JSON có `"event":"rental-api-failure"` trong terminal dev, hoặc trong log của nơi chạy web ở production. Mã `requestId` trong dòng đó trùng với header `X-Request-Id` của phản hồi lỗi. Nếu lỗi ở `rateLimit`, kiểm tra kết nối PostgreSQL trước khi kiểm tra quyền ghi trên `RateLimitBucket`. Nếu kết nối bị đóng trước xác thực, đối chiếu trạng thái database, External Database URL và danh sách IP được phép trong Render Dashboard. Giữ `sslmode=verify-full`. Không chạy migration để xử lý lỗi kết nối.

## Cổng chất lượng trước khi merge

**Quy tắc giới hạn:** pull request và push vào `main` phải chạy format, lint, test giao diện và test server, cùng các bước DB, build và smoke hiện có. Một cổng lỗi làm CI đỏ. Khi test không khớp giao diện, xác định test cũ hay sản phẩm sai rồi sửa đúng bên. Không bỏ qua test, không nới quy tắc để qua cổng. Tìm, lọc, sắp xếp và phân trang ở `/products` giữ nguyên hành vi tại chỗ và không đổi URL. Migration Render vẫn chỉ chạy thủ công.

**UAT:** chạy `npm run format:check`, `npm run lint`, `npm test`, `npm run test:server`, tất cả phải thoát mã 0. Chạy `npm run build` rồi chạy lại `npm run format:check`. Trên pull request, mở lượt chạy Database và xác nhận bốn cổng có trong job `verify`, còn job `render` được bỏ qua. Ở 390 px và 1440 px, mở `/products`, kết hợp từ khóa với danh mục, gỡ từng điều kiện, sắp xếp theo giá, xóa bộ lọc bằng bàn phím và xác nhận URL không đổi.

## Test nghiệp vụ PostgreSQL trong CI

**Quy tắc giới hạn:** pull request và push vào `main` chạy `npm run test:integration` trong job `integration`, song song với `verify`. Job dùng PostgreSQL có sẵn trên runner qua `POSTGRES_BIN_DIR`, tạo một cụm DB tạm và xóa sau khi chạy. Không dùng secret hay DB của shop. Thiếu PostgreSQL thì job đỏ, không bỏ qua và không chuyển sang PGlite. Test này không còn chạy với PGlite (`RENTAL_TEST_DB_ENGINE` đã gỡ) vì bộ mô phỏng trả lẫn kết quả giữa các truy vấn. Migration Render chỉ chạy khi cả `verify` và `integration` đạt. Khi quy tắc tồn kho hoặc quyền thay đổi có chủ đích, sửa quy tắc và test cùng lúc; không nới test để qua cổng.

**UAT:** cài PostgreSQL, đặt `POSTGRES_BIN_DIR` tới thư mục có `initdb` và `postgres`, chạy `npm run test:integration` và xác nhận mọi test đạt, không có test bị bỏ qua. Bỏ biến hoặc trỏ sai thư mục rồi chạy lại, lệnh phải thoát mã khác 0. Trong một bản sao tạm của source, bỏ `"confirmed"` khỏi điều kiện giữ tồn ở `src/server/rental/stock.ts` rồi chạy lại, test duyệt đồng thời món cuối phải đỏ. Trên pull request, mở lượt chạy Database và xác nhận `integration` và `verify` cùng xanh, còn `render` được bỏ qua.

## Migration Render và GitHub Actions

- Trên máy cá nhân, xác nhận đích trong `.env`, kiểm tra bản sao lưu nếu DB có dữ liệu, rồi chạy `npm.cmd run db:default`. Dùng `npm.cmd run db:verify` để chỉ kiểm tra DB. Hai lệnh cần Prisma Client đã tạo bằng `npm.cmd ci`.
- Sau khi push workflow lên GitHub, tạo Environment tên `render` trong Settings → Environments, giới hạn nhánh triển khai ở `main`. Đặt secret `DATABASE_URL` của environment bằng External Database URL có `sslmode=verify-full`. Cấu hình reviewer nếu cần. Không đưa URL vào YAML hoặc input. Runner cần có quyền kết nối tới Render.
- Pull request và push vào main chỉ kiểm tra trên PostgreSQL tạm. Để nâng cấp DB chung, xác nhận đúng đích và backup, vào Actions → Database → Run workflow, chọn main và bật `migrate_render`. Migration credentials_auth xóa phiên cũ nếu chưa áp dụng. Không bật tùy chọn này nếu chỉ muốn kiểm tra CI.
- Khi thay DB, cập nhật riêng URL ở môi trường chạy ứng dụng và secret GitHub. Workflow không triển khai web, không chuyển dữ liệu cũ và không tạo tài khoản. Sau khi ứng dụng nạp lại cấu hình, kiểm tra `/api/v1/products` và `/api/v1/session` trả 200.

Bản thử cục bộ dùng `src/assets/FunkyBird.otf` (PERSONAL USE ONLY). Kiểm tra giấy phép web thương mại trước khi phát hành. Mở `/` và `/rental-guide` để so sánh FAQ. Tải lại trang, chờ 4 giây để xem chữ E đầu tiên nghiêng, rồi rê chuột lên từng chữ. Bật giảm chuyển động và kiểm tra lại.

Ở 320 px và desktop, tải lại trang để xem thẻ hiện lần lượt cùng ELMEE, dòng phụ, mô tả và nút. Kiểm tra bốn tên danh mục trên cùng một dòng, các nét kẹp chạm dây và thẻ cuối không bị cắt. Rê chuột trong và sau intro để xem mặt sau và kiểm tra chữ không bị ngược. Bật giảm chuyển động rồi tải lại để kiểm tra cả cụm hiện ngay.
Bấm rồi rời chuột, kiểm tra thẻ lật về chậm hơn và không giữ mặt sau.

Lướt nhanh qua hàng thẻ, mở ba câu trả lời FAQ và kiểm tra chữ Nàng đứng thẳng, không có nháy kép ở tiêu đề, sáng nhẹ, không cắt dấu. Quan sát một chu kỳ 10 giây để kiểm tra chỉ chữ Nàng ở tiêu đề nhún, các câu trả lời giữ kiểu chữ thường.
Bản thử dùng `src/assets/sofia-sans-vn-bold.ttf`. Kiểm tra quyền sử dụng web trước khi phát hành và kiểm tra font của bốn tiêu đề phần và tiêu đề phụ so với đoạn nội dung ngay dưới. Kiểm tra tiêu đề chính sách và Elmee ở tiêu đề FAQ đều dùng Sofia Sans VN.

Kiểm tra logo đầu và cuối trang bằng chuột và Tab, cả khi bật giảm chuyển động.

Kiểm tra nhãn, tiêu đề và mô tả chính sách thẳng lề trái. Ở 1024, 1280, 1440 và 1920 px, so sánh mép trái ảnh hero với đầu đường kẻ trên dòng 01, đầu danh sách FAQ và đường phân cách Ưu đãi. Kiểm tra cột số nằm trọn trong đường kẻ và nội dung bắt đầu cách đầu đường kẻ 3,75 rem. So sánh riêng vị trí tên mẫu trên ảnh với câu hỏi, câu trả lời và chữ sau biểu tượng ưu đãi. Đối chiếu kích thước Chính sách với bản trước khi căn lề, gồm cỡ số 01–05, chiều rộng nội dung và chiều cao từng dòng. Hàng nhãn và đường nhấn Ưu đãi đều rộng 95% cột tương ứng. Đường Chính sách mờ ở đầu trái và cách nhãn 0,625 rem, đường Ưu đãi mờ ở đầu phải. Ở độ rộng 390 px, kiểm tra số 03 nằm giữa khối tiêu đề và mô tả và phần mô tả thẳng cột với tiêu đề.

Ở 320 px và tại điểm chuyển sang hai cột 1024 px, chặn `sofia-sans-vn-bold.ttf` rồi tải lại trang. Kiểm tra tiêu đề Chính sách không tràn cột và trang không cuộn ngang. Bỏ chặn và tải lại để xác nhận tiêu đề vẫn trên một dòng với Sofia Sans VN.

Cuộn từ Chính sách đến CÁCH THUÊ ĐỒ ở màn hình hẹp và rộng. Kiểm tra hai tiêu đề có cùng cỡ chữ, giãn chữ bình thường và mở từ trái sang phải trong 650 ms. Cuộn chậm trên điện thoại rồi cuộn nhanh trên desktop để kiểm tra sáu bước chạy theo thứ tự 01–06, từ trái sang phải rồi xuống hàng. Cuộn lại để xác nhận hiệu ứng không lặp. Kiểm tra CÁCH THUÊ ĐỒ có màu đỏ đô đồng nhất và chữ vẫn rõ trong chế độ tương phản cao. Dùng Tab để kiểm tra liên kết hướng dẫn và bật giảm chuyển động để kiểm tra tiêu đề hiện ngay.

Cuộn tới FAQ trang chủ. Kiểm tra thứ tự tiêu đề, mô tả và ba câu hỏi, cả khi bật và tắt giảm chuyển động. Kiểm tra nhịp nhún của Nàng và vệt sáng trên Elmee. Dùng Tab và Enter để mở, đóng câu hỏi trong lúc intro chạy. So sánh với FAQ tại /rental-guide, nơi không áp dụng intro.

Bấm từng nút “Lướt xem tủ đồ” và xác nhận /products mở được. Thử chọn lại ảnh hero sau 6 giây và kiểm tra đồng hồ chạy lại từ đầu trong 7 giây. Bấm “Sử dụng ưu đãi” và kiểm tra nội dung đã rõ khi dừng cuộn.

Tải trang chủ, chờ 2 giây rồi cuộn đến Chính sách. Trên desktop, cuộn để thấy đồng thời cả hai cột. Kiểm tra dòng 01 bắt đầu cùng tiêu đề, các dòng cách nhau 65 ms và dòng 05 dừng ở 0,8 giây nếu cùng vào màn hình. Trên điện thoại, dừng sau dòng đầu rồi cuộn tiếp để kiểm tra các dòng phía dưới vẫn có intro. Thử cuộn lại và bật giảm chuyển động.

Trên điện thoại và máy tính, tải lại trang chủ rồi cuộn đến Chính sách và Ưu đãi. Kiểm tra chữ “Cam kết từ Elmee” di chuyển cùng đầu đường nhấn, tiêu đề hiện lần lượt từ chữ CHÍNH đến chữ KHÔNG, mô tả trượt vào và hiện dần sau tiêu đề 200 ms. Kiểm tra dấu tiếng Việt và chữ KHÔNG ở cuối dòng không bị cắt khi hiệu ứng kết thúc. Tiêu đề dừng ở 0,71 giây, đường nhấn mở hết sau 1,04 giây và mô tả dừng ở 0,81 giây. Đường Ưu đãi mở từ phải sang trái trong 0,9 giây. Kiểm tra tiêu đề và mô tả theo cùng hướng sau 60 ms và 260 ms. Ba thẻ trượt lên lần lượt, nút cuối danh sách vẫn dùng được bằng bàn phím. Cuộn lại để kiểm tra hiệu ứng không lặp và bật giảm chuyển động để kiểm tra chữ và đường nhấn hiện ngay.

## Thêm feedback

1. Che tên, ảnh đại diện, số điện thoại và địa chỉ của khách trong ảnh. Chỉ đăng khi khách đồng ý.
2. Chép ảnh khách mặc đồ vào `src/assets/feedback/anh/`, ảnh chụp tin nhắn vào `src/assets/feedback/tin-nhan/`. Dùng file `.jpg`, `.png` hoặc `.webp`. Trang xếp theo tên file, ví dụ `01.jpg` đứng trước `02.jpg`.
3. Muốn chép tin nhắn bằng chữ hoặc thêm chú thích cho ảnh, sửa `feedbackMessages` hoặc `captions` trong `src/lib/feedback-wall.ts` theo ví dụ ghi sẵn trong file.
4. Chạy `npm run dev`, mở `/feedback` để kiểm tra, rồi commit và đưa lên như thay đổi khác. Ảnh mới chỉ xuất hiện trên website sau khi build lại.
