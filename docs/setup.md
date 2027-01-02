# Cài đặt và vận hành Elmee

Tài liệu này đi từ máy trống tới web chạy thật. Web làm được gì nằm ở [feature.md](feature.md). Mã nguồn nằm ở đâu xem [structure.md](structure.md).

- [1. Bốn mảnh ghép](#1-bốn-mảnh-ghép)
- [2. Xem nhanh bố cục](#2-xem-nhanh-bố-cục)
- [3. Chạy đủ tính năng trên máy](#3-chạy-đủ-tính-năng-trên-máy)
- [4. Tài khoản](#4-tài-khoản)
- [5. Biến môi trường](#5-biến-môi-trường)
- [6. Bật từng phần](#6-bật-từng-phần)
- [7. Đưa lên Render và Vercel](#7-đưa-lên-render-và-vercel)
- [8. Migration](#8-migration)
- [9. Việc vận hành thường ngày](#9-việc-vận-hành-thường-ngày)
- [10. Lỗi thường gặp](#10-lỗi-thường-gặp)
- [11. Test và cổng chất lượng](#11-test-và-cổng-chất-lượng)
- [12. Git và Claude Code](#12-git-và-claude-code)
- [13. Tự vận hành trên một VPS](#13-tự-vận-hành-trên-một-vps)

Trên Windows, dùng PowerShell và gõ `npm.cmd` thay cho `npm`.

## 1. Bốn mảnh ghép

| Mảnh                | Là gì                                                                   | Bắt buộc?                  |
| ------------------- | ----------------------------------------------------------------------- | -------------------------- |
| Web                 | Mã nguồn này, chạy trên máy hoặc trên Vercel                            | Có                         |
| Database PostgreSQL | Nơi lưu sản phẩm, đơn, tài khoản. Bản chạy thật dự kiến đặt trên Render | Có                         |
| Kho ảnh             | Cloudinary hoặc Supabase, giữ ảnh sản phẩm                              | Khi đăng ảnh sản phẩm thật |
| Dịch vụ email SMTP  | Gửi thư báo đơn và thư đặt lại mật khẩu                                 | Nên có                     |

**Biến môi trường** là các ô cài đặt nằm ngoài mã nguồn, ví dụ địa chỉ database. Trên máy, chúng nằm trong file `.env`. Trên Vercel, chúng nằm ở Settings → Environment Variables. Hai nơi không tự đồng bộ. Đổi xong phải khởi động lại, hoặc triển khai lại trên Vercel.

**Migration** là file mô tả thay đổi cấu trúc database. Đưa mã mới lên không tự chạy migration.

## 2. Xem nhanh bố cục

Cần [Node.js](https://nodejs.org) 22.18 trở lên và mạng Internet. Mở terminal tại thư mục dự án:

```sh
npm ci
npm run dev
```

Mở <http://localhost:3000/layout-preview>. Trang này dùng dữ liệu mẫu, không cần database, và chỉ có khi chạy `npm run dev`. Khi `DATABASE_URL` trống, trang chủ tự chuyển tới đây.

Trên trang có form đăng nhập **mô phỏng** để xem khối của từng vai trò:

| Vai trò | Email                      | Mật khẩu          |
| ------- | -------------------------- | ----------------- |
| Khách   | `customer@preview.invalid` | `demo-khach-2026` |
| Admin   | `admin@preview.invalid`    | `demo-admin-2026` |

Hai tài khoản này không đăng nhập được vào web thật. Muốn đổi dữ liệu mẫu, sửa `src/components/layout-preview/fixtures.json`.

## 3. Chạy đủ tính năng trên máy

1. Cài PostgreSQL và tạo một database trống dành riêng cho việc thử. **Không dùng database của cửa hàng.** CI chạy trên PostgreSQL 17 và 18.
2. Chạy `npm ci` nếu chưa chạy ở mục 2. Chép `.env.example` thành `.env` (đã có `.env` thì giữ nguyên và chỉ thêm biến còn thiếu), rồi điền:

   ```dotenv
   DATABASE_URL=postgresql://USER:PASSWORD@HOST:5432/DBNAME?schema=public
   AUTH_SECRET=THAY_BANG_SECRET_NGAU_NHIEN_DU_MANH
   APP_ORIGIN=http://localhost:3000
   RENTAL_PRICING_MODE=per-block
   RENTAL_PRICING_VERSION=2026-12-24-theo-ngay
   SEED_DATABASE_URL=postgresql://USER:PASSWORD@HOST:5432/DBNAME?schema=public
   ```

   Thay `USER`, `PASSWORD`, `HOST`, `DBNAME` bằng thông tin thật; database trên máy thì `HOST` là `localhost`. Mật khẩu có ký tự `@`, `:`, `/` phải mã hóa kiểu URL. Tạo `AUTH_SECRET` bằng lệnh:

   ```sh
   node -e "console.log(require('node:crypto').randomBytes(32).toString('hex'))"
   ```

3. Tạo bảng và nạp dữ liệu mẫu:

   ```sh
   npm run db:default
   npm run db:seed:products -- --apply
   npm run db:seed:accounts -- --apply
   ```

   `db:default` áp dụng migration rồi kiểm tra database. Lệnh thứ hai thêm sáu sản phẩm mẫu, giá một ngày, đang hiển thị. Lệnh thứ ba tạo ba tài khoản và in mật khẩu ra màn hình **một lần**. Bỏ `-- --apply` thì hai lệnh nạp chỉ xem trước.

   Lệnh nạp sản phẩm **không** kiểm tra database có nằm trên máy hay không. Xem kỹ `SEED_DATABASE_URL` trước khi thêm `--apply`, vì sản phẩm mẫu hiện ngay cho khách. Chạy lại không ghi đè sản phẩm đã có.

4. Chạy `npm run dev`. Mở <http://localhost:3000>, rồi <http://localhost:3000/api/health>: phải thấy `{"status":"ok"}`.
5. Đăng nhập khách ở `/account`, điền số điện thoại, gửi một yêu cầu thuê. Ở cửa sổ khác, đăng nhập Admin tại `/admin/login` và duyệt đơn.

Muốn chạy như bản thật trên máy: `npm run build` rồi `npm run start`. Đăng nhập ở chế độ này cần `APP_ORIGIN` là HTTPS, nên hằng ngày hãy dùng `npm run dev`.

## 4. Tài khoản

### Tài khoản mẫu, chỉ cho database thử

`npm run db:seed:accounts -- --apply` ghi vào `SEED_DATABASE_URL`:

| Vai trò   | Email                  | Làm được gì                                                     |
| --------- | ---------------------- | --------------------------------------------------------------- |
| Admin     | `admin@example.com`    | Mọi việc trong khu quản trị                                     |
| Nhân viên | `staff@example.com`    | Mọi việc, trừ Danh mục, Dịp mặc, Feedback, Nhân viên và Nhật ký |
| Khách     | `customer@example.com` | Khu khách                                                       |

- Muốn tự chọn mật khẩu chung, điền `SEED_ACCOUNT_PASSWORD`, tối đa 128 ký tự. Tài khoản mẫu được phép dùng mật khẩu ngắn, tài khoản thật vẫn cần từ 15 ký tự. Email mẫu nằm trong repo công khai, nên phải khóa các tài khoản này hoặc đổi sang mật khẩu mạnh trước khi mở web cho khách.
- Chạy lại lệnh sẽ đặt lại mật khẩu, vai trò và đăng xuất ba tài khoản này. Database đã có Admin khác thì lệnh bỏ qua Admin mẫu.
- Bốn tài khoản mẫu của bản trước (`owner@`, `orders@`, `products@`, `reviews@example.com`) bị khóa nếu database còn có. Mọi tài khoản khác giữ nguyên.
- Lệnh tạo tài khoản mẫu từ chối chế độ production và database không nằm trên máy. Với database thử ở xa, thêm `--remote`.
- Địa chỉ `@example.com` dành riêng cho ví dụ, không ai sở hữu và không nhận được thư.

### Tài khoản thật

Khách tự đăng ký ở `/account`. Mỗi shop có một **Admin**, tạo bằng lệnh. **Nhân viên** do Admin mời ở `/admin/team` khi đã [bật email](#bật-email), hoặc tạo bằng lệnh. Lệnh ghi vào `DATABASE_URL` trong `.env`, vì vậy **kiểm tra địa chỉ này trước khi chạy**.

```sh
npm run staff:provision -- --email EMAIL_CUA_BAN --name "Tên Admin" --role admin
npm run staff:provision -- --email EMAIL_NHAN_VIEN --name "Tên nhân viên" --role staff
```

- Lệnh hỏi mật khẩu hai lần và không hiện chữ. Đừng ghi mật khẩu vào dòng lệnh.
- Email phải chưa có tài khoản, kể cả tài khoản khách.
- Đã có Admin thì lệnh từ chối tạo thêm. Không còn `--permissions`: mọi nhân viên có cùng quyền.
- Dùng email thật đọc được thư, để lấy lại mật khẩu.

**Thay Admin**, khi mất tài khoản Admin, đổi người, hoặc bỏ Admin mẫu:

```sh
npm run staff:provision -- --email EMAIL_MOI --name "Tên Admin mới" --role admin --replace-admin
```

Trong cùng một bước, lệnh tạo Admin mới và khóa Admin cũ: đăng xuất ở mọi nơi, hủy liên kết mật khẩu, ghi Nhật ký. Admin mới có thể mở lại tài khoản đó ở `/admin/team`, khi đó nó là nhân viên. Email mới phải chưa có tài khoản. Chỉ quên mật khẩu thì dùng lệnh dưới đây, không cần thay Admin.

**Admin hoặc nhân viên quên mật khẩu mà không nhận được thư:**

```sh
npm run staff:password-reset -- --email EMAIL_CAN_DAT_LAI
```

Lệnh in tên máy chủ và database trước khi hỏi mật khẩu mới. Sai database thì bấm Ctrl+C. Lệnh đăng xuất người đó ở mọi nơi, không đổi quyền, không mở khóa tài khoản đã khóa và không dùng cho khách.

## 5. Biến môi trường

Không đặt mật khẩu hay khóa bí mật vào biến có tên bắt đầu bằng `NEXT_PUBLIC_`: ai mở web cũng đọc được.

Cột "Mở bán" cho biết có cần biến đó khi web chạy thật không. `.env.example` có đủ các biến trong bảng, trừ các biến chỉ dùng khi test. Mức cộng 30.000đ mỗi ngày thuê thêm không phải biến môi trường: xem [feature.md](feature.md#5-giá-thuê-theo-ngày).

| Biến                        | Lấy ở đâu, điền gì                                                                         | Thiếu hoặc sai thì sao                                                                                         | Mở bán          |
| --------------------------- | ------------------------------------------------------------------------------------------ | -------------------------------------------------------------------------------------------------------------- | --------------- |
| `DATABASE_URL`              | Địa chỉ kết nối do Render cấp. Trên máy: database thử                                      | Không có sản phẩm, đăng nhập hay đơn. Trỏ nhầm là ghi nhầm database                                            | Bắt buộc        |
| `AUTH_SECRET`               | Chuỗi ngẫu nhiên tạo bằng lệnh ở [mục 3](#3-chạy-đủ-tính-năng-trên-máy). Mỗi nơi một chuỗi | Không đăng nhập được. Đổi chuỗi: trang đang mở phải tải lại mới lưu được                                       | Bắt buộc        |
| `APP_ORIGIN`                | Địa chỉ web, ví dụ `https://shop.example`, không có `/` cuối                               | Không khớp địa chỉ đang mở: đăng nhập và mọi thao tác lưu bị từ chối. Bản thật phải là HTTPS                   | Bắt buộc        |
| `RENTAL_PRICING_MODE`       | `per-block`, giá trị duy nhất                                                              | Không báo giá, không gửi được đơn                                                                              | Bắt buộc        |
| `RENTAL_PRICING_VERSION`    | Tên phiên bản giá, đang dùng `2026-12-24-theo-ngay`                                        | Như trên. Đổi tên thì báo giá chưa gửi hết hạn, đơn cũ giữ nguyên                                              | Bắt buộc        |
| `TRUST_PROXY_IP`            | `true` khi khách vào thẳng Vercel. Trên máy: `false`                                       | `false` trên Vercel: mọi khách chung một hạn mức, một người gây nghẽn cả shop. `true` sai nơi: tin địa chỉ giả | Bắt buộc        |
| `PRODUCT_IMAGE_STORAGE_URL` | Xem [Kho ảnh](#kho-ảnh-sản-phẩm)                                                           | Không tải được ảnh sản phẩm mới                                                                                | Cần để đăng ảnh |
| `EMAIL_SMTP_HOST`           | Máy chủ SMTP của dịch vụ email                                                             | Trống: tắt mọi email                                                                                           | Nên có          |
| `EMAIL_SMTP_PORT`           | `465` hoặc `587`; trống là `465`. Vercel chặn cổng 25                                      | Không gửi được thư                                                                                             | Nên có          |
| `EMAIL_SMTP_USER`           | Tên đăng nhập SMTP                                                                         | Tắt email                                                                                                      | Nên có          |
| `EMAIL_SMTP_PASSWORD`       | Khóa SMTP hoặc mật khẩu ứng dụng                                                           | Không gửi được thư                                                                                             | Nên có          |
| `EMAIL_FROM`                | Người gửi đã xác minh, ví dụ `Elmee <shop@example.com>`                                    | Tắt email, hoặc dịch vụ từ chối                                                                                | Nên có          |
| `NOTIFICATION_STAFF_EMAILS` | Email shop nhận báo đơn mới, cách nhau bằng dấu phẩy                                       | Shop không nhận thư, khách vẫn nhận                                                                            | Nên có          |
| `ALLOW_SEARCH_INDEXING`     | `true` khi muốn lên Google                                                                 | Khác `true`: đóng với Google                                                                                   | Khi sẵn sàng    |
| `RENTAL_QUOTE_TTL_SECONDS`  | Số giây báo giá có hạn, từ 30 đến 3600                                                     | Trống hoặc sai: 3600 giây                                                                                      | Không           |
| `DATABASE_POOL_SIZE`        | Chỉ giá trị `1` có tác dụng: một kết nối mỗi tiến trình                                    | Giá trị khác hoặc trống: tối đa 10 kết nối                                                                     | Không           |
| `RENTAL_BUILD_DIR`          | Thư mục build thay cho `.next`                                                             | Build và start phải dùng cùng giá trị                                                                          | Không           |
| `SEED_DATABASE_URL`         | Database thử để nạp dữ liệu mẫu                                                            | Lệnh nạp dừng                                                                                                  | Không đặt       |
| `SEED_ACCOUNT_PASSWORD`     | Mật khẩu chung cho tài khoản mẫu                                                           | Trống: lệnh tự sinh                                                                                            | Không đặt       |

`NODE_ENV` do lệnh chạy tự đặt. `VERCEL_ENV` do Vercel tự đặt; giữ bật tùy chọn cung cấp biến hệ thống để bản xem trước luôn đóng với Google.

**Chỉ dùng khi test:** `POSTGRES_BIN_DIR`, `RENTAL_TEST_DATABASE_URL`, `CHROMIUM_EXECUTABLE_PATH`.

Các lệnh Prisma chỉ đọc `.env`, không đọc `.env.local`. Đừng commit `.env` hay gửi nó cho ai. Trong `.env.example`, biến chứa mật khẩu phải để trống.

## 6. Bật từng phần

### Bật giá thuê theo ngày

Cách tính nằm ở [feature.md](feature.md#5-giá-thuê-theo-ngày).

1. Mở `/admin/products`. Món nào còn ghi "/ 3 ngày" thì bấm "Đổi sang giá một ngày" và nhập giá mới.
2. Đặt `RENTAL_PRICING_MODE` và `RENTAL_PRICING_VERSION` như [bảng ở mục 5](#5-biến-môi-trường), rồi triển khai lại.
3. Kiểm tra lịch một món giá một ngày, nhận hôm nay và trả ngày mai. Tiền phải bằng giá cộng 30.000đ.

Muốn ngừng nhận đơn, xóa `RENTAL_PRICING_MODE` rồi triển khai lại. Khách vẫn xem được đồ.

### Bật email

Web gửi qua SMTP nên dùng được hầu hết dịch vụ. Đổi dịch vụ chỉ cần đổi các biến `EMAIL_*`.

Chủ shop đã chọn gửi bằng Gmail của shop. Địa chỉ cụ thể do chủ shop tự điền, tài liệu này không ghi.

1. Chuẩn bị Gmail của shop:
   - Bật xác minh hai bước cho tài khoản Google đó, rồi tạo **mật khẩu ứng dụng**. Không dùng mật khẩu đăng nhập Gmail.
   - Điền `EMAIL_SMTP_HOST=smtp.gmail.com`, `EMAIL_SMTP_PORT=465`.
   - `EMAIL_SMTP_USER` là địa chỉ Gmail đầy đủ, `EMAIL_SMTP_PASSWORD` là mật khẩu ứng dụng.
   - `EMAIL_FROM` dùng đúng địa chỉ đó, dạng `Elmee <địa-chỉ-gmail-của-shop>`.
   - Đổi mật khẩu Google thì mật khẩu ứng dụng cũ mất hiệu lực, phải tạo lại. Gmail giới hạn số thư mỗi ngày.
   - Không gửi mật khẩu ứng dụng qua chat, không commit vào mã nguồn.

   Dùng dịch vụ khác thì lấy máy chủ, cổng, tên đăng nhập, khóa SMTP và địa chỉ gửi đã xác minh của dịch vụ đó.

2. Điền các biến vào `.env` rồi gửi thư thử. Lệnh không cần database:

   ```sh
   npm run email:test -- ban@example.com
   ```

3. Điền cùng các biến trên Vercel, triển khai lại.
4. Gửi một yêu cầu thuê thử và thử quên mật khẩu. Xem cả thư rác.

| Mã lỗi                                        | Ý nghĩa                               |
| --------------------------------------------- | ------------------------------------- |
| `EAUTH`                                       | Sai tên đăng nhập hoặc khóa           |
| `ESOCKET`, `ECONNECTION`, `ETIMEDOUT`, `EDNS` | Sai máy chủ hoặc cổng, hoặc mạng chặn |
| `EENVELOPE`                                   | Dịch vụ từ chối địa chỉ gửi hoặc nhận |

Thư về đơn cần migration `20261223080000_order_notifications`. Thiếu nó thì đơn vẫn chạy nhưng không có thư.

### Kho ảnh sản phẩm

Điền một trong hai dạng vào `PRODUCT_IMAGE_STORAGE_URL`:

| Dịch vụ    | Dạng                                                      | Chuẩn bị                              |
| ---------- | --------------------------------------------------------- | ------------------------------------- |
| Cloudinary | `cloudinary://<api-key>:<api-secret>@<cloud-name>`        | Ảnh được tải ở chế độ `authenticated` |
| Supabase   | `supabase://:<secret-key>@<project-ref>/<private-bucket>` | Tạo trước một bucket **riêng tư**     |

Ký tự đặc biệt trong khóa phải mã hóa kiểu URL. Khởi động lại, rồi ở `/admin/products` tải ảnh, lưu, mở lại để kiểm tra.

- Đổi sang kho khác thì ảnh cũ không tự chuyển theo. Phải chuyển ảnh và cập nhật liên kết trước khi bỏ kho cũ.
- Ảnh đã tải nhưng không lưu vào sản phẩm có thể còn nằm trong kho.
- Ảnh trong đánh giá của khách nằm trong database, không cần kho này.

### Kênh liên hệ

Địa chỉ Facebook, Instagram và TikTok nằm ở `contactPages` trong `src/lib/store-details.ts`. Sửa ở đó rồi triển khai lại.

### Mở site cho Google

1. Chốt tên miền dùng lâu dài.
2. Mở web trong cửa sổ ẩn danh. Nếu bị hỏi đăng nhập Vercel, tắt Deployment Protection cho bản chính thức.
3. Trên Vercel, chỉ ở môi trường Production, đặt `APP_ORIGIN` là tên miền đó và `ALLOW_SEARCH_INDEXING=true`.
4. **Triển khai lại.** Biến này được đọc lúc build.
5. Mở `/robots.txt` và `/sitemap.xml`, kiểm tra địa chỉ, rồi gửi sơ đồ site trong Google Search Console.

Muốn đóng lại, xóa `ALLOW_SEARCH_INDEXING` và triển khai lại. Google cần thời gian để gỡ kết quả cũ.

### Thêm feedback của khách

1. Chỉ đăng khi khách đồng ý. Che tên, ảnh đại diện, số điện thoại, địa chỉ. Nên cắt ảnh chat chỉ còn vài dòng khen.
2. Đăng nhập Admin, mở `/admin/feedback`, bấm "Thêm feedback", chọn ảnh chat và ảnh mặc đồ, đặt trạng thái rồi lưu. Không cần triển khai lại.

Cần migration `20261228000000_feedback`. Ảnh nằm trong database nên không cần kho ảnh, và có trong bản sao lưu database.

Cụm mẫu nằm ở `src/assets/feedback/mau/` và tự ẩn khi có feedback thật. Muốn gỡ sớm, đổi `showSamples` thành `false` trong `src/lib/feedback-wall.ts` rồi triển khai lại.

## 7. Đưa lên Render và Vercel

Web đang chạy tại <https://rental-eta-blush.vercel.app>. Mỗi lần merge vào `main`, Vercel tự đưa bản mới lên; database thì không tự cập nhật. Các bước dưới đây dùng khi dựng lại từ đầu hoặc trước khi mở bán. Tên miền dùng lâu dài còn chờ chủ shop chốt ([BL-11](feature.md#11-còn-chờ-chủ-shop)).

Làm đúng thứ tự:

1. **Database.** Tạo PostgreSQL trên Render. Lấy External Database URL, thêm `?sslmode=verify-full`. Bật sao lưu.
2. **Migration.** Chạy một trong hai cách ở [mục 8](#8-migration), **trước** khi mở web.
3. **Tên miền.** Gắn tên miền vào dự án Vercel. Chọn Node.js 22 trở lên. `vercel.json` đặt máy chủ web ở Singapore (`sin1`) vì database Render ở Singapore; chuyển database sang vùng khác thì đổi theo. Đặt xa nhau, mỗi lượt hỏi mất khoảng 0,3 giây và trang quản trị chờ nhiều giây.
4. **Biến môi trường.** Điền mọi biến "Bắt buộc" ở [mục 5](#5-biến-môi-trường) cho môi trường Production. Đừng cho bản Preview dùng chung database thật.
5. **Triển khai lại**, rồi mở `/api/health`: phải thấy `{"status":"ok"}`.
6. **Admin.** Trên máy, điền `DATABASE_URL` của database chạy thật vào `.env` và kiểm tra lại. Tạo [tài khoản thật](#tài-khoản-thật) `--role admin`; database còn Admin mẫu thì thêm `--replace-admin`. Rồi trả `.env` về database thử. Đăng nhập thử ở `/admin/login`. Nhân viên thì mời ở `/admin/team` sau bước 7, hoặc tạo bằng lệnh ngay lúc này.
7. **Kho ảnh và email.** Bật theo [mục 6](#6-bật-từng-phần) và gửi thư thử.
8. **Sản phẩm thật.** Nhập ảnh, số lượng, giá một ngày, rồi chuyển sang "Đang hiển thị". Không nạp dữ liệu mẫu vào database này.
9. **Việc của chủ shop.** Xem [bảng còn chờ](feature.md#11-còn-chờ-chủ-shop): kênh liên hệ, trang chính sách, giấy phép font, thủ tục pháp lý.
10. **Thử trọn luồng** trên điện thoại và máy tính: đăng ký, kiểm tra lịch, gửi đơn, duyệt, giao, nhận trả, hoàn tất. Hủy đơn thử sau khi xong.
11. **Mở cho khách.** Kiểm tra cửa sổ ẩn danh không bị hỏi đăng nhập Vercel.
12. **Mở cho Google**, khi chủ shop muốn.

## 8. Migration

Migration sửa cấu trúc của database trong `DATABASE_URL`. **Sao lưu và kiểm tra đúng địa chỉ trước.**

**Cách 1, từ máy:** lấy đúng bản mã sắp chạy, điền `DATABASE_URL` của database đích vào `.env`, rồi:

```sh
npm ci
npx prisma migrate status
npm run db:default
```

Lệnh giữa liệt kê migration còn thiếu. Chạy `db:default` lần hai không đổi gì thêm. Chỉ muốn kiểm tra database mà không sửa gì thì chạy `npm run db:verify`. Xong thì trả `.env` về database thử.

**Cách 2, từ GitHub:** vào Actions → Database → Run workflow, chọn `main`, bật `migrate_render`. Lần đầu cần chuẩn bị ở Settings → Environments: tạo môi trường `render`, chỉ cho nhánh `main`, đặt secret `DATABASE_URL` là External Database URL của Render có đúng `?sslmode=verify-full`. Workflow chạy lại mọi kiểm tra rồi mới migrate. Nó không triển khai web và không tạo tài khoản.

Merge là Vercel triển khai ngay. Vì vậy, migration nào **phải chạy trước mã mới** thì làm theo cách 1 trước khi merge. Danh sách hiện có:

| Migration                              | Việc                     | Cần nhớ                                                                                                       |
| -------------------------------------- | ------------------------ | ------------------------------------------------------------------------------------------------------------- |
| `20260928000000_backend_foundation`    | Tạo các bảng gốc         |                                                                                                               |
| `20260928010000_service_rate_limit`    | Bảng hạn mức yêu cầu     |                                                                                                               |
| `20260929010000_media_assets`          | Bảng ảnh đánh giá        |                                                                                                               |
| `20261121090000_credentials_auth`      | Đăng nhập bằng mật khẩu  | Xóa mọi phiên đăng nhập cũ                                                                                    |
| `20261223000000_order_cleaning_status` | Trạng thái giặt/kiểm     | **Phải chạy trước mã mới.** Thiếu thì lịch, báo giá và duyệt đơn lỗi 503                                      |
| `20261223080000_order_notifications`   | Bảng thư chờ gửi         | Thiếu thì không có thư về đơn                                                                                 |
| `20261224000000_product_details`       | Bảng số đo, chất liệu    | Trước hay sau đều được. Thiếu thì form báo phần chất liệu chưa dùng được                                      |
| `20261227000000_product_sizes`         | Bảng size từng sản phẩm  | Trước hay sau đều được. Thiếu thì form báo bảng size chưa dùng được và khách thấy bảng size mẫu               |
| `20261228000000_feedback`              | Bảng feedback và ảnh     | Trước hay sau đều được. Thiếu thì trang quản lý feedback báo chưa dùng được, `/feedback` vẫn chạy             |
| `20261229000000_categories`            | Bảng danh mục và dịp mặc | Trước hay sau đều được. Thiếu thì web dùng năm danh mục và năm dịp cũ, trang Danh mục và Dịp mặc chỉ xem được |

Không dùng `prisma db push`. Không sửa migration đã chạy.

## 9. Việc vận hành thường ngày

- **Theo dõi:** `/api/health` trả 200 khi web nối được database và có đủ trạng thái đơn; trả 503 khi không.
- **Tìm lỗi:** mỗi lỗi server ghi một dòng JSON trong log Vercel, không kèm thông tin khách. Khớp mã `X-Request-Id` trong phản hồi với dòng log. Lỗi email có `"operation":"notifications"` hoặc `"operation":"email"`.
- **Thư không gửi được:** xem bảng `OrderNotification`, dòng có trạng thái `failed` và mã ở `lastError`.
- **Dọn database:** `npm run db:maintenance` chỉ xóa phiên, liên kết đặt lại mật khẩu và bộ đếm hạn mức đã hết hạn. Không xóa đơn hay khách.
- **Quay lại bản web cũ:** Vercel cho chọn lại bản triển khai trước; database không quay lại theo. Bản trước khi có giặt/kiểm không đọc được đơn "Đang giặt/kiểm đồ", nên hoàn tất các đơn đó trước.
- **Đổi database, tên miền hoặc `AUTH_SECRET`:** triển khai lại, rồi thử đăng nhập và lưu ở cả hai khu. Đổi database thì sửa cả secret `DATABASE_URL` trong môi trường `render` của GitHub.

## 10. Lỗi thường gặp

| Biểu hiện                                             | Kiểm tra                                                                                                                                                           |
| ----------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| `npm ci` lỗi                                          | Node từ 22.18, có mạng, đang đứng ở thư mục có `package-lock.json`                                                                                                 |
| `npm run build` lỗi khi tải font                      | Build cần mạng để tải font Geist từ Google                                                                                                                         |
| Mở `/` lại ra trang xem bố cục                        | `DATABASE_URL` đang trống                                                                                                                                          |
| `db:validate` đạt nhưng web không có dữ liệu          | Lệnh này không thử kết nối. Kiểm tra địa chỉ, mật khẩu, SSL, rồi chạy `db:default`                                                                                 |
| `/api/health` trả 503                                 | Database không vào được: kiểm tra địa chỉ, `sslmode`, danh sách IP được phép trên Render. Hoặc thiếu migration giặt/kiểm. Không chạy migration để chữa lỗi kết nối |
| Danh mục trống                                        | Chưa có sản phẩm "Đang hiển thị", hoặc sản phẩm "Cần bổ sung thông tin"                                                                                            |
| Đăng nhập hoặc lưu bị từ chối                         | `APP_ORIGIN` khác địa chỉ đang mở, có `/` cuối, hoặc chưa HTTPS ở bản thật; thiếu `AUTH_SECRET`                                                                    |
| Xem được lịch nhưng không có báo giá                  | `RENTAL_PRICING_MODE` và `RENTAL_PRICING_VERSION`                                                                                                                  |
| Khách bị báo gửi quá nhanh dù mới dùng                | `TRUST_PROXY_IP` chưa là `true` trên Vercel                                                                                                                        |
| Không tải được ảnh sản phẩm                           | `PRODUCT_IMAGE_STORAGE_URL`; ảnh trên 4 MB, trên 16 triệu điểm ảnh hoặc sai loại                                                                                   |
| Quên mật khẩu báo chưa gửi được thư                   | Các biến `EMAIL_*`; chạy `email:test`                                                                                                                              |
| Form sản phẩm báo bảng size, chất liệu chưa dùng được | Chưa chạy [migration](#8-migration) `product_sizes`, `product_details`                                                                                             |
| Đổi `.env` mà web không đổi                           | Khởi động lại; trên Vercel phải sửa biến ở đó và triển khai lại                                                                                                    |

## 11. Test và cổng chất lượng

| Lệnh                       | Kiểm tra gì                                   | Cần gì                                  |
| -------------------------- | --------------------------------------------- | --------------------------------------- |
| `npm run format:check`     | Định dạng file; sửa bằng `npm run format`     |                                         |
| `npm run lint`             | Quy tắc mã                                    |                                         |
| `npm test`                 | Quy tắc thuần và giao diện                    |                                         |
| `npm run test:server`      | Quy tắc phía server, không có database        |                                         |
| `npm run db:validate`      | File schema                                   |                                         |
| `npm run build`            | Build bản chạy thật, gồm kiểm kiểu TypeScript | Mạng                                    |
| `npm run test:smoke`       | Mở các trang trên bản vừa build               | Build khi `ALLOW_SEARCH_INDEXING` trống |
| `npm run test:security`    | Lỗ hổng thư viện                              | Mạng                                    |
| `npm run check`            | Tất cả các lệnh trên                          | Mạng                                    |
| `npm run test:integration` | Nghiệp vụ và mật khẩu trên PostgreSQL tạm     | `POSTGRES_BIN_DIR`                      |
| `npm run test:e2e`         | Mọi luồng khách và quản trị trên trình duyệt  | Bản build, `POSTGRES_BIN_DIR`, Chromium |

`POSTGRES_BIN_DIR` là thư mục có `initdb` và `postgres`, ví dụ `/usr/lib/postgresql/16/bin`. Lệnh tự tạo một database tạm rồi xóa, không chạm `DATABASE_URL`.

### Test tự động mọi luồng

Bộ này mở bản build bằng Chromium rồi bấm như khách và nhân viên thật, trên màn hình máy tính và điện thoại. Mỗi lần chạy khoảng một phút rưỡi:

```sh
npx playwright install chromium # một lần trên mỗi máy
npm run build
npm run test:e2e
```

- **Không cần `.env` và không chạm dữ liệu thật.** Lệnh tự tạo database, hộp thư và kho ảnh tạm trên máy, và không cho web thử hay trình duyệt gọi ra ngoài. Bộ test từ chối chạy với database hoặc web không nằm trên máy này.
- **Tự xóa sau khi chạy**, kể cả khi có test lỗi, bấm Ctrl+C hoặc đóng cửa sổ: tắt máy chủ, xóa database và các tệp tạm, rồi kiểm tra là đã mất.
- **Báo cáo** nằm ở `artifacts/e2e/bao-cao.html`: luồng nào đạt, lỗi ở bước nào, ảnh màn hình lúc lỗi và phần dọn dữ liệu. Lệnh thoát mã khác 0 khi có luồng lỗi hoặc chưa dọn sạch.
- Chạy một phần: `npm run test:e2e -- tests/e2e/admin` hoặc `npm run test:e2e -- -g "Giỏ thuê"`. Máy đã có Chromium ở nơi khác thì đặt `CHROMIUM_EXECUTABLE_PATH`.
- Không cài gì trên máy: GitHub → **Actions** → **Database** → **Run workflow**, để trống ô Render. Kết quả hiện ngay trên trang lượt chạy, báo cáo đầy đủ là tệp `bao-cao-test` ở cuối trang. Mỗi pull request cũng tự chạy như vậy.

Bộ này không kiểm được dịch vụ email và kho ảnh thật, Safari, điện thoại thật, cấu hình trên Vercel.

**Prisma:** `npm ci` và `npm run build` tự tạo lại Prisma Client. Vừa sửa `prisma/schema.prisma` mà chưa build thì chạy `npm run db:generate`; `npm run db:format` định dạng file schema. `npm run db:migrate` chỉ áp dụng migration, không kiểm tra sau đó; hằng ngày dùng `db:default`.

**Kiểm tra dịch:** `node scripts/check-translations.mjs <file.tsx>` tìm chữ trong `<T>` chưa có tiếng Việt.

**CI.** Mỗi pull request và mỗi lần đẩy vào `main`, GitHub chạy bốn job. `verify` chạy định dạng, lint, test, migration hai lần, build và smoke. `integration` chạy test nghiệp vụ. `e2e` chạy mọi luồng trên trình duyệt. `image` đóng gói web cho [VPS](#13-tự-vận-hành-trên-một-vps) và chạy thử gói đó. Trên `main`, khi cả bốn xanh, `publish` đưa gói lên GitHub. Đẩy thêm lên một pull request thì lượt CI cũ của nó tự dừng. CI không chạy `npm audit` và không chạm database của shop.

**Quy tắc khi cổng đỏ:** tìm ra test cũ hay sản phẩm sai rồi sửa đúng bên. Không bỏ qua test, không nới quy tắc. Thiếu môi trường thì ghi BLOCKED, không coi kết quả cũ là kết quả mới. `npm run check` không thay cho việc xem bằng mắt ở 390 và 1440 px, bằng chuột, bàn phím và khi bật giảm chuyển động.

**Thư viện có lỗ hổng:** ưu tiên gói chạy trên web, chọn bản vá gần nhất. Không dùng `npm audit fix --force`. `overrides` trong `package.json` ghim bản đã vá cho gói con; bỏ từng dòng khi gói cha tự dùng bản vá. Giữ jsdom 26: các bản mới hơn đã thử làm sai một test Tổng quan.

## 12. Git và Claude Code

### Chặn lộ mật khẩu khi commit

Bật một lần trên mỗi bản clone:

```sh
git config --local core.hooksPath .githooks
```

Trên macOS hoặc Linux, nếu hook không chạy thì thêm `chmod +x .githooks/pre-commit`. Trước khi commit, chọn đúng file, xem `git diff --cached`, rồi chạy `node scripts/check-staged-secrets.mjs`. Bị chặn thì gỡ phần nhạy cảm khỏi stage. Công cụ chỉ nhận ra các dạng phổ biến, nên vẫn phải tự đọc lại.

### Plugin Claude Code

`.claude/settings.json` bật hai plugin, nhưng không tự tải về. Trên mỗi bản clone, chạy một lần rồi mở phiên mới:

```sh
claude plugin marketplace add affaan-m/ECC
claude plugin marketplace add michael-denyer/pstack-claude
claude plugin install ecc@ecc --scope project
claude plugin install pstack@pstack-claude --scope project
claude plugin list
```

- [ECC](https://github.com/affaan-m/ECC) là bộ skill theo chủ đề, gọi bằng `/ecc:<tên>`. [pstack](https://github.com/michael-denyer/pstack-claude) là quy trình cho việc ngoài vòng 5 agent, gọi bằng `/pstack:poteto-mode`.
- Phiên cloud không đọc hai nguồn khai trong repo. Thêm chúng tại [claude.ai/customize/plugins](https://claude.ai/customize/plugins).
- `ECC_HOOK_PROFILE=minimal` tắt các hook chặn lần sửa đầu và hook tự định dạng. Muốn tắt một plugin trên máy mình, đặt nó thành `false` trong `.claude/settings.local.json`.
- Cách làm tính năng bằng 5 agent nằm ở [structure.md](structure.md#9-vòng-phát-triển-5-agent).

## 13. Tự vận hành trên một VPS

Bộ này **chưa dùng cho web thật**: chưa thuê máy. Web thật vẫn theo [mục 7](#7-đưa-lên-render-và-vercel).

VPS là một máy tính thuê, bật cả ngày, ban đầu chỉ có Ubuntu. Ở đó bạn tự làm phần việc Vercel và Render đang làm hộ: chạy web, giữ database, sao lưu, vá lỗi. Bộ trong `deploy/` làm sẵn các việc này.

Máy chạy ba phần: Caddy (HTTPS), web và PostgreSQL 17. Database không mở ra Internet.

### Từ máy trống tới web chạy

Làm lần lượt. Các bước gõ trên máy chủ, bằng tài khoản `root`.

1. **Tạo khóa giải mã sao lưu, trên máy tính của bạn, không phải trên máy chủ.** Cài `age` (Windows: `winget install FiloSottile.age`), chạy `age-keygen -o elmee-age.txt`. Lệnh in ra nửa công khai, bắt đầu bằng `age1`. Cất file `elmee-age.txt` ở hai nơi. Mất nó là mất mọi bản sao lưu.
2. **Cài máy.** Cần Ubuntu 24.04 và khóa SSH của bạn đã có trong máy.

   ```sh
   curl -fsSL https://raw.githubusercontent.com/ngkhoa1610/rental/main/deploy/setup.sh | bash
   ```

   Script cài Docker, tường lửa (chỉ mở SSH, 80, 443), bộ nhớ dự phòng 2 GB, tự vá lỗi và lịch chạy. Chạy lại không làm mất cấu hình; đó cũng là cách cập nhật bộ lệnh `elmee`.

3. **Khóa cửa.** Mở cửa sổ thứ hai, vào bằng khóa SSH, chạy `elmee lock-ssh`. Lệnh chỉ tắt mật khẩu khi thấy đã có người vào được bằng khóa.
4. **Cảnh báo.** Bước 2 in ra tên kênh. Thêm kênh đó vào ứng dụng ntfy, rồi chạy `elmee test-alert`.
5. **Cấu hình web.** Chạy `nano /opt/elmee/server.env`. Hai mật khẩu ngẫu nhiên đã có sẵn. Điền địa chỉ, giá, kho ảnh và email như [mục 5](#5-biến-môi-trường).

   | Dòng           | Bản thử                | Bản thật           |
   | -------------- | ---------------------- | ------------------ |
   | `SHOP_MODE`    | `trial`                | `live`             |
   | `SITE_ADDRESS` | `thu.TÊN-MIỀN`         | `TÊN-MIỀN`         |
   | `APP_ORIGIN`   | `https://thu.TÊN-MIỀN` | `https://TÊN-MIỀN` |
   | `WWW_ADDRESS`  | để trống               | `www.TÊN-MIỀN`     |

   Các địa chỉ này phải trỏ về IP của máy (bản ghi A). Bản thử luôn đóng với Google. Bản thật thì dựng trên máy cài lại từ đầu, không đổi từ bản thử sang.

6. **Kho sao lưu.** Điền nửa công khai vào `AGE_RECIPIENT` trong `/opt/elmee/backup.env`. Chạy `elmee connect-backblaze`, nhập khóa Master của Backblaze. Lệnh tạo kho, quy tắc dọn và một khóa yếu hơn cho máy chủ, rồi bỏ khóa Master. Sau đó chép `backup.env` về hai nơi ngoài máy chủ.
7. **Đưa web lên.** Mỗi lần `main` có thay đổi và mọi test đạt, GitHub đóng gói một bản, đánh số như `r128`. Số nằm ở trang tóm tắt của lượt chạy trong Actions → Database. Chạy `elmee deploy r128`, rồi `elmee backup`.

   Lần đầu tiên, gói trên GitHub ở chế độ riêng tư nên máy chủ không tải được. Vào trang gói `elmee` → Package settings → Change visibility → Public. Gói chỉ chứa mã nguồn vốn đã công khai, không có mật khẩu.

8. **Tài khoản.** Bản thật: `elmee admin EMAIL "TÊN"`. Bản thử: `elmee sample-data`. Rồi `elmee test-email EMAIL`.
9. **Theo dõi từ bên ngoài.** Cả máy mất điện thì máy không tự báo được. Tạo một mục trong UptimeRobot, địa chỉ `https://TÊN-MIỀN/api/health`.

### Lệnh hằng ngày

| Lệnh                      | Việc                                                          |
| ------------------------- | ------------------------------------------------------------- |
| `elmee status`            | Bản đang chạy, RAM, ổ đĩa, lần sao lưu gần nhất               |
| `elmee deploy BẢN`        | Sao lưu, migration, thử bản mới cạnh bản cũ, rồi mới đổi      |
| `elmee rollback`          | Quay lại bản web trước đó. Database và đơn giữ nguyên         |
| `elmee restart`           | Áp dụng thay đổi trong `server.env`                           |
| `elmee password EMAIL`    | Đặt lại mật khẩu cho Admin hoặc nhân viên                     |
| `elmee rebuild FILE_KHÓA` | Dựng lại shop trên máy trống, từ bản sao lưu mới nhất         |
| `elmee unblock MIGRATION` | Cho deploy tiếp sau lỗi `P3009`, khi migration đó chưa đổi gì |

Gõ `elmee` để xem đủ các lệnh.

**Khi mất máy:** cài máy mới theo bước 2 và 3, chép `backup.env` đã cất vào `/opt/elmee/`, chép file khóa giải mã lên, chạy `elmee rebuild FILE_KHÓA`, xóa file khóa khỏi máy, rồi trỏ tên miền sang IP mới. `server.env` nằm sẵn trong bản sao lưu.

**Lỡ khóa mình ở ngoài:** mở màn hình máy (console) trên trang của nhà cung cấp, đăng nhập, chạy `rm /etc/ssh/sshd_config.d/00-elmee.conf && systemctl restart ssh`.

### Máy tự làm gì

| Khi nào (giờ Việt Nam) | Việc                                                                                                                   |
| ---------------------- | ---------------------------------------------------------------------------------------------------------------------- |
| Mỗi phút               | Bật lại phần dừng hoặc treo. Báo khi đĩa từ 80%, RAM từ 90% hoặc CPU quá tải trong 5 phút, hoặc quá 7 giờ chưa sao lưu |
| 3, 9, 15 và 21 giờ     | Sao lưu: xuất, khôi phục thử, mã hóa, gửi đi, tải lại để so                                                            |
| 3 giờ 20               | Vá lỗi bảo mật của Ubuntu và Docker                                                                                    |
| 3 giờ 40               | Dọn phiên và liên kết hết hạn                                                                                          |
| 4 giờ 30, chỉ khi cần  | Khởi động lại máy; web tự lên lại                                                                                      |

Mỗi sự cố báo một lần trong 6 giờ, và báo thêm một tin khi đã ổn.

### Quy tắc phải giữ

- Không đổi bản khi sao lưu, migration hoặc bản mới lỗi. Bản mới phải trả `/api/health` 200 cạnh bản cũ rồi mới được thay.
- Migration phải để bản web trước vẫn chạy được, vì `rollback` không quay lại database.
- Bản sao lưu chỉ được tính khi đã khôi phục thử, đủ số đơn, và bản tải lên khớp bản gốc.
- Máy chủ không giữ nửa bí mật của khóa `age` và không giữ khóa Master của Backblaze. Khóa trên máy chỉ thêm, đọc và ẩn được bản sao lưu. Bản quá 30 ngày bị ẩn, Backblaze xóa hẳn sau 7 ngày nữa. Vì vậy, nếu máy chủ bị chiếm và kẻ xấu ẩn hết bản sao lưu, bạn có 7 ngày để vào Backblaze hiện chúng lại.
- `rebuild` chỉ chạy trên máy trống. `sample-data` chỉ chạy khi `SHOP_MODE=trial`.
- PostgreSQL và Caddy được vá mỗi lần `deploy`. Nếu lâu không có bản web mới, deploy lại đúng bản đang chạy, ít nhất mỗi tháng một lần. Khi có bản vá, database dừng vài giây.
- Không đổi `POSTGRES_PASSWORD` sau lần đưa web lên đầu tiên.
- Hai image của một bản nặng tổng cộng dưới 1,5 GB. CI chặn khi vượt.

**Mở cho Google:** đặt biến `APP_ORIGIN` và `ALLOW_SEARCH_INDEXING=true` ở GitHub → Settings → Secrets and variables → Actions → Variables, đóng gói lại, deploy bản mới. Máy phải đang ở `SHOP_MODE=live`.

**Kiểm tra bộ này:** `bash deploy/test-release.sh KHO BẢN` dựng một shop tạm bằng Docker, mở các trang qua HTTPS rồi xóa. CI chạy lệnh đó trên mỗi pull request. Tự đóng gói: `docker build -f deploy/Dockerfile --target web -t KHO:web-BẢN .`, rồi làm lại với `--target ops` và `KHO:ops-BẢN`.

**Đã diễn tập ngày 31/12/2026**, chưa chạy trên VPS thật:

| Phần                                    | Kết quả                                                                                    |
| --------------------------------------- | ------------------------------------------------------------------------------------------ |
| Cài máy, trên máy ảo Ubuntu 24.04 trống | Đạt. Chạy lại không đổi cấu hình. Sau `lock-ssh`, mật khẩu bị từ chối và khóa vẫn vào được |
| Dung lượng                              | Hai image tổng cộng 1,3 GB. Ổ 20 GB dùng 9%, chưa tính Ubuntu                              |
| Đưa web lên lần đầu, rồi cập nhật       | 26 giây, rồi 12 giây                                                                       |
| Bản không khởi động được                | Bị chặn, web vẫn chạy bản cũ                                                               |
| `rollback`                              | 5 giây                                                                                     |
| Tắt web                                 | Tự lên lại sau 37 giây, có cảnh báo                                                        |
| Mất cả máy                              | Cài lại 30 giây, dựng lại 26 giây, đơn thử còn nguyên                                      |

Thời gian đo trên một container Ubuntu giới hạn 1 CPU và 2 GB RAM, mạng nhanh. VPS thật sẽ lâu hơn, nhất là lúc tải. Trên máy ảo, CPU giả lập chậm hơn nhiều lần: web chạy được qua HTTPS, nhưng `deploy` hết giờ chờ và từ chối bản mới, nên phần này được đo ở container.

**Chưa thử được:** Backblaze thật (mới thử với kho giả lập, gồm cả quyền ẩn bản cũ), ntfy tới điện thoại, gửi thư từ VPS, chứng chỉ HTTPS của tên miền thật.
