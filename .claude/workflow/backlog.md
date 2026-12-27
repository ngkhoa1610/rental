# Backlog hoàn thiện app

Nguồn trạng thái chung của năm agent. Business Analyst sở hữu file này. Cách chạy nằm ở `.claude/skills/phat-trien/SKILL.md`.

Trạng thái: `ready` (làm được ngay), `needs-owner` (chờ thông tin từ chủ shop), `in-progress`, `awaiting-approval` (đã gửi summary), `done`.

Lần đối chiếu source gần nhất: 25/12/2026, commit `6102757` (PR 30). Lượt này chỉ tìm lại nơi gọi sáu thao tác của BL-81 và cập nhật trạng thái các hạng mục đã vào `main`. Tiêu chí C1, C2, C4 vẫn ghi bằng chứng của commit cũ, chưa kiểm lại trên commit này.

## 1. Tiêu chí "app hoàn thiện"

App hoàn thiện khi mọi dòng dưới đây quan sát được trên cùng một commit của `main`.

| #   | Tiêu chí                                                                                                                                                                                       | Hiện tại                                                                                                                                     |
| --- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | -------------------------------------------------------------------------------------------------------------------------------------------- |
| C1  | `npm run check` thoát mã 0; CI chạy cùng các cổng format, lint, test, test server, build, smoke và xanh                                                                                        | Đạt trên `621c52c`: `verify`, `integration` xanh                                                                                             |
| C2  | Khách đi hết luồng duyệt → tra lịch → đăng ký → gửi yêu cầu → thấy mã đơn "chờ duyệt" ở 390 và 1440 px, bằng chuột và bằng bàn phím                                                            | Đạt với `af4a14f`, `4f9edb8` (BL-04). Các đợt sau kiểm theo phần đã đổi; chạy trọn lại trước khi mở bán                                      |
| C3  | Staff duyệt, giao, nhận trả, hoàn tất đơn; quản lý sản phẩm, album, khóa lịch, khách, feedback, quyền                                                                                          | Như C2. Lịch kho, trang khách, đánh giá, nhật ký, hai vai trò và lời mời nhân viên (PR 29), giao diện mới và dashboard (PR 30) đã vào `main` |
| C4  | Đơn chờ và đơn đã trả không giữ tồn; đơn confirmed/renting giữ theo ngày, đơn thuê quá hạn và đơn cleaning giữ tới khi staff xử lý; phiên khách không vào được Admin; có test tự động trong CI | Đạt trên `621c52c`, job `integration` (BL-03)                                                                                                |
| C5  | Mọi liên kết nội bộ mở được trang có nội dung, không có 404                                                                                                                                    | Chưa: BL-06                                                                                                                                  |
| C6  | Mọi chữ khách thấy là tiếng Việt, gồm lỗi API và tiêu đề tab; không còn câu "bản trải nghiệm"                                                                                                  | Đã vào `main` (BL-05)                                                                                                                        |
| C7  | Liên hệ, giá, chính sách và font đã được chủ shop duyệt; báo giá chạy với cấu hình đã duyệt                                                                                                    | Cách tính giá đã chốt (BL-60). Còn BL-09, BL-66                                                                                              |
| C8  | Bản triển khai HTTPS với DB thật qua được C2 và C3                                                                                                                                             | Chưa: BL-11                                                                                                                                  |

## 2. Hạng mục theo thứ tự ưu tiên

<!-- prettier-ignore -->
| ID | Hạng mục | Bằng chứng | Trạng thái |
| --- | --- | --- | --- |
| BL-01 | Cổng chất lượng đáng tin | `npm test`: 42 đạt, 6 lỗi từ `a6ec366`; `format:check` lỗi 7 file; `database.yml` không chạy lint, format, test, test server | `done` |
| BL-02 | Lỗi và thông báo hiện bằng tiếng Việt | Quét `c6a5d40`: 60 câu tiếng Anh có thể tới màn hình nhưng thiếu trong `vi.json`, gồm 56 câu lỗi và 4 câu giao diện (danh sách ở mục BL-02). `translate` (`language.ts:12`) trả nguyên câu khi thiếu khóa. `useApiAction` (`api-provider.tsx:186`) hiện nguyên `message` của mọi lỗi, kể cả lỗi của trình duyệt khi tải ảnh | `done` |
| BL-03 | Chạy test nghiệp vụ SQL trong CI | Trên `69ed119`, `npm run test:integration` đạt 15/15 với PostgreSQL 16 cục bộ (7 giây) nhưng không có trong `database.yml`. Với PGlite lỗi 2/15: `rental-service.test.ts:155` nhận 503 thay vì 401, và một truy vấn `User` nhận về dòng của bảng hạn mức | `done` |
| BL-04 | Nghiệm thu trình duyệt trọn luồng khách và Admin | `scripts/http-browser-test.mjs` cần Playwright nhưng `package.json` không khai báo; chưa có kết quả trên commit hiện tại. Không phải chờ chủ shop: chạy được với DB và giá thử nghiệm. Nên chạy sau khi BL-14 vào `main` để bằng chứng thuộc đúng commit cuối | `done` (chạy trọn trên trình duyệt với `af4a14f`, chạy lại các luồng đã siết với `4f9edb8`, cả hai PASS) |
| BL-05 | Chữ tiếng Việt trong toàn khu khách | Kiểm kê lại trên `001e7f4`: 10 tiêu đề tab và mô tả gốc còn tiếng Anh hoặc "Rental Store", 7 chỗ chữ và nhãn tiếng Anh, một ghi chú tiếng Anh trong mọi đơn mới, một câu "bản trải nghiệm". Danh sách ở mục BL-05 | `done` |
| BL-06 | Trang hợp đồng thuê và chính sách riêng tư | `site-footer.tsx:103,108` trỏ tới `/policies/contract`, `/policies/privacy`; không có route trong `src/app` | `needs-owner` |
| BL-07 | Kênh liên hệ thật | Facebook, Instagram, TikTok đã gắn (BL-96). Chủ shop chốt 27/12/2026: bỏ Zalo và hotline | `done` (PR 34) |
| BL-08 | Chính sách giá đã duyệt | `pricing.ts:26` chặn báo giá khi thiếu `RENTAL_PRICING_MODE`/`VERSION`, nên chưa gửi được đơn. Chủ shop chốt 24/12/2026: tính giá theo một ngày | `done` (chủ shop duyệt giá theo ngày; chỉ còn điền biến trên Vercel, xem `docs/setup.md`, mục "Bật giá thuê theo ngày") |
| BL-09 | Giấy phép font Funky Bird | `docs/feature.md` mục 11 ghi `FunkyBird.otf` là PERSONAL USE ONLY; đang dùng ở logo, hero, FAQ. Mục này cũng yêu cầu kiểm tra quyền dùng web của `sofia-sans-vn-bold.ttf`, đang dùng ở trang chủ và `/products` | `needs-owner` |
| BL-10 | Phụ kiện là sản phẩm trong `/products` | Chủ shop chốt 22/12/2026: bỏ trang `/accessories`, phụ kiện dùng model `Product` với danh mục `Accessories`. Tiêu chí: `docs/feature.md`, mục "Tìm và lọc sản phẩm". Sản phẩm phụ kiện thật do shop nhập trong Admin | `done` |
| BL-11 | Triển khai và DB vận hành | Repo đã nối Vercel: homepage GitHub là https://rental-samui4.vercel.app, Vercel dựng preview cho mỗi pull request và báo "Deployment has completed" trên commit `c6a5d40` của `main`. Merge vào `main` có thể tự đưa web lên bản công khai. Không có `vercel.json`; chưa xác minh nhánh production, biến môi trường, DB đang nối hay trang có chạy được không. `database.yml` chỉ migrate Render thủ công, nên code mới có thể lên trước migration. Kiểm tra 23/12/2026: người chưa đăng nhập mở https://rental-samui4.vercel.app bị chuyển sang trang đăng nhập Vercel (302 tới `vercel.com/sso-api`), nên khách chưa vào được site | `needs-owner` |
| BL-12 | Quên hoặc đổi mật khẩu | Không có route hay UI; `src/server/auth/handler.ts` chỉ có login và register. `AGENTS.md` yêu cầu duyệt phạm vi riêng cho xác thực. Chủ shop chốt đặt lại qua email 22/12/2026, đồng ý làm 24/12/2026 | `done` (thay bằng BL-63, PR 23) |
| BL-13 | Phân trang danh sách Admin | `admin-read-service.ts` đọc toàn bộ đơn và khách mỗi lần mở. Làm trong BL-30 (AC1 đến AC4), không làm riêng | `done` (PR 11, trong BL-30) |
| BL-14 | Sitemap, robots, ảnh chia sẻ và thông tin trang | Trên bản build của `38344c7`: `/robots.txt` và `/sitemap.xml` trả 404; không trang nào có canonical, Open Graph hay Twitter; `/cart`, `/wishlist`, `/account` không có noindex; `/products`, `/availability`, `/rental-guide` dùng chung mô tả gốc. Gồm phần khu khách của BL-55. Chi tiết ở mục BL-14 | `done` (PR 23) |
| BL-15 | Tra lịch cả danh mục trong một yêu cầu | `quick-booking.tsx` gửi một yêu cầu báo giá cho mỗi mẫu, server cho 20 lần mỗi phút (`security.ts:160`): danh mục trên 20 mẫu luôn báo quá nhanh, 6 mẫu thì lần tra thứ tư trong một phút bị chặn | `done` |
| BL-16 | Danh mục không báo trống khi chưa tải xong | Đối chiếu lại trên `7dc1c26`, mọi điểm QA nêu vẫn còn, thêm một lỗi mất lựa chọn trong giỏ khi tải lại danh sách bị lỗi. Chi tiết ở mục BL-16 | `done` |
| BL-17 | Khách vãng lai dùng chung một hạn mức yêu cầu | `security.ts:130-138`: khi `TRUST_PROXY_IP` không phải `true` (mặc định), mọi khách chưa đăng nhập có chung định danh `anonymous`. Cả cửa hàng cộng lại chỉ được 20 báo giá mỗi phút và 120 lần cho mỗi thao tác đọc. Bật biến này chỉ an toàn khi proxy đáng tin ghi đè `x-forwarded-for`, nên phụ thuộc nơi chạy ở BL-11. Cách đặt: `docs/setup.md`, mục "Bật giá thuê theo ngày" | `needs-owner` (đặt biến trên Vercel) |
| BL-18 | Test quyền cho từng thao tác Admin | Bỏ kiểm tra quyền trong `requirePermission` thì chỉ một test integration đỏ (ảnh Cloudinary), 14 test vẫn đạt. `rental-service.test.ts:372` chỉ thử thu hồi nhân viên; `auth-boundary.test.ts:47` chỉ thử hàm. Chưa có test nhân viên thiếu quyền gọi từng thao tác `admin.*`, nên gán sai quyền cho một thao tác có thể lọt. Làm trong BL-30 (AC7) | `done` (PR 11, trong BL-30) |
| BL-20 | Admin xây lại, giai đoạn 1: đúng tồn và dễ chẩn đoán | Trên `ad0b32c`: `stock.ts:63` chỉ giữ tồn tới ngày trả đã hẹn nên đồ trả muộn vẫn báo trống; `order-workflow.ts:14` không có bước giặt/kiểm; `admin-orders.tsx:44` bỏ sót đơn đã xác nhận quá ngày lấy; `admin-availability.tsx:360` bắt đổi ngày đầu của khóa đã chạy; `admin-service.ts:113` tính cả đơn và khóa đã qua khi giảm số lượng; `mappers.ts:34` làm hỏng cả danh sách vì một sản phẩm; `handler.ts:166` không ghi log ở production | `done` |
| BL-21 | Lời gọi "trang phục" cho phụ kiện ngoài trang chi tiết | Phụ kiện nằm chung `/products` nhưng menu điện thoại, giỏ thuê, yêu thích, ô tìm và phiếu thuê trống vẫn gọi mọi món là trang phục. Đã đọc từng câu trên trình duyệt với `e9d60ba`. Danh sách ở mục BL-27 và BL-21 | `done` (PR 22) |
| BL-22 | Gửi đơn khi nhiều khách gửi cùng lúc | Đã tái hiện trên `bb42292` với PostgreSQL 16 tạm. 8 khách gửi cùng lúc cho 8 sản phẩm khác nhau: 14 trong 160 yêu cầu trả 503, 61 trả 409. Từ 4 khách cùng một sản phẩm: một phần tư trả 409 dù còn đồ. Nguyên nhân ở `transaction.ts:17-21`. Chi tiết ở mục BL-22 | `done` |
| BL-23 | Cuộn trang theo chế độ giảm chuyển động | `catalog.tsx:218,242` luôn cuộn mượt khi đổi bộ lọc hoặc đổi trang danh mục; `section-button.tsx:18` đã theo `prefers-reduced-motion`. Hiệu ứng mở form chọn ngày trên điện thoại (`.store-quick-bar-shell.is-open`, `products.css:1307`) cũng chưa theo. Làm trong BL-24 | `done` (PR 16) |
| BL-24 | Giỏ thuê và yêu thích khi danh sách tải lỗi | Lần tải danh sách đầu tiên lỗi thì `/cart` (`rental-bag.tsx:36`) và `/wishlist` (`saved-looks.tsx:17`) ghi "Đang tải trang phục đã lưu…" mãi, dù đầu trang đã báo lỗi | `done` (PR 16) |
| BL-25 | Tiêu điểm sau "Thử lại" ở trang lỗi và trang 404 | Thông báo tải lỗi hiện ở mọi trang nhưng nút đưa tiêu điểm về `store-main`, chỉ có trong `(store)/layout.tsx`. Ở `src/app/not-found.tsx` và `src/app/error.tsx` tiêu điểm rơi về `body`. Làm trong BL-24 | `done` (PR 16) |
| BL-26 | Tiêu điểm bàn phím sau khi gửi đơn lỗi | QA BL-22: ở `/cart`, gửi bằng Enter rồi lỗi thì nút bị khóa lúc đang gửi (`rental-request.tsx`), tiêu điểm rơi về `body`, phải nhấn Tab 48 lần mới về lại nút. Làm trong BL-24 | `done` (PR 16) |
| BL-27 | Tiêu điểm khi nút vừa bấm biến mất ở tài khoản và lịch | Tái hiện bằng bàn phím trên bản build của `e9d60ba`: 15 thao tác làm tiêu điểm rơi về `body`, một trường hợp bị kéo về form cũ. Gồm câu xác nhận sai khi gửi lại đơn đã bị từ chối hoặc đã hủy. Chi tiết ở mục BL-27 và BL-21 | `done` (PR 22) |
| BL-28 | Giỏ mất địa chỉ khi danh sách sản phẩm vừa thay đổi | Đã tái hiện trên `51eea95` bằng provider thật: quay lại cửa sổ khi shop vừa thêm hoặc ẩn một sản phẩm bất kỳ thì địa chỉ, báo giá và mã đơn vừa hiện đều mất (`selection-provider.tsx:38-41`, `saved-region.tsx:29`). Chi tiết ở mục BL-28 | `done` (PR 18) |
| BL-29 | Tài khoản và đơn thuê báo sai khi chưa biết dữ liệu | Đã tái hiện trên `51eea95`: tải lại phiên lỗi 503 thì `/account/orders` trống hẳn, không báo lỗi, không có nút thử lại; `/account` và `/cart` hiện form đăng nhập (`api-provider.tsx:127-132`, `rental-orders.tsx:17`). Tìm đơn không khớp thì ghi "Chưa có phiếu thuê". Làm trong BL-28 | `done` (PR 18) |
| BL-50 | Địa chỉ và mã đơn của khách trước còn hiện cho khách sau | Đã tái hiện trên `51eea95`: ở `/cart`, khách A gửi đơn có địa chỉ giao rồi đăng xuất, khách B đăng nhập cùng trang thì vẫn thấy địa chỉ và mã đơn của A. `rental-request.tsx:33-35,278` không gắn dữ liệu với tài khoản; ghi chú ở `api-provider.tsx:111` cũng vậy. Làm trong BL-28 | `done` (PR 18) |
| BL-51 | Mất phản hồi khi gửi, kiểm tra lịch lại rồi gửi thành hai đơn | QA BL-28, có cả trên `51eea95`: server đã nhận đơn nhưng phản hồi bị mất. Khách kiểm tra lịch lại thì có báo giá mới, khóa chống gửi trùng mới, và gửi tạo đơn chờ duyệt thứ hai. Rời `/cart` rồi quay lại cũng vậy vì khóa chỉ nằm trong form (`useRequestKey` ở `api-actions.ts`, `rental-request.tsx`). Gửi lại ngay bằng báo giá cũ thì không bị. Đã tái hiện trên `30da4fe`, chi tiết ở mục BL-51 | `done` (PR 20) |
| BL-52 | Phản hồi đăng xuất đến muộn, tìm đơn bằng khoảng trắng | Đã tái hiện trên `30da4fe`: form đăng nhập gửi được khi đăng xuất chưa có kết quả; 204 về muộn mang `Set-Cookie` xóa đúng tên cookie của phiên mới (`src/server/http/handler.ts`, nhánh `session.logout`); 401 về muộn lúc tải phiên lỗi thì hiện "Đã đăng xuất". Không lộ dữ liệu. Tìm bằng ba khoảng trắng hoặc mã có khoảng trắng hai đầu thì ẩn hết đơn (`rental-orders.tsx`). Phần trong một tab làm trong BL-51; phần cookie ở server tách sang BL-54 | `done` (PR 20, trong BL-51) |
| BL-53 | Nhớ lần gửi chưa rõ kết quả sau khi tải lại trang | BL-51 chỉ nhớ trong bộ nhớ của trang (`src/lib/customer-account.ts`). Mất phản hồi, tải lại trang rồi gửi vẫn thành hai đơn. Đã tái hiện trên trình duyệt với `c6937df`, cả khi đóng trang và ở tab thứ hai. Gồm cả câu "chờ duyệt" sai khi gửi lại y nguyên mà shop đã duyệt. Chi tiết ở mục BL-53 | `done` (PR 21) |
| BL-54 | Đăng xuất và đăng nhập ở hai tab | `src/server/http/handler.ts`, nhánh `session.logout`, luôn gửi `Set-Cookie` xóa cookie theo tên chung. Đăng xuất chậm ở tab một, đăng nhập ở tab hai thì phiên mới có thể mất cookie; phải đăng nhập lại, không lộ dữ liệu. Server không biết trình duyệt đã có cookie mới chưa, nên phải đổi cách đặt tên hoặc cách xóa cookie. Đây là thay đổi xác thực, `AGENTS.md` yêu cầu duyệt phạm vi riêng | `needs-owner` |
| BL-55 | Tiêu điểm khi nội dung tự đổi, và khi đóng thông báo ở Admin | Phần khu khách xong trong BL-14. Phần Admin đã tái hiện trên `621c52c` bằng chuột và Enter: đóng thông báo thì tiêu điểm về `body`. `admin-provider.tsx:192` hiện `ActionNotice` không bọc gì, còn khu khách bọc `NoticeFocus` (`api-provider.tsx:358`) | `done` (khu khách PR 23, Admin PR 29) |
| BL-56 | Mã HTTP đúng ở trang sản phẩm | Trên bản build của `38344c7`: `/products/khong-co` và sản phẩm nháp trả 200 kèm noindex; mất DB thì `/products/<slug>` trả 200, không có tiêu đề lẫn noindex. Nguyên nhân: `(store)/loading.tsx` bắt đầu gửi trang trước khi biết kết quả. Bản thử chuyển file này vào `feedback/`: trả đúng 404 và 500, nhưng bấm mở sản phẩm không còn hiện "Đang tải…" trong lúc chờ và tiêu đề 404 thành tiêu đề gốc. Cần cách báo đang tải thay thế nên không gộp vào BL-14 | `done` (PR 24) |
| BL-57 | HTML của danh mục không có sản phẩm | Trên bản build của `38344c7`, HTML `/products` không có liên kết `/products/<slug>` nào; danh sách chỉ có sau khi trình duyệt gọi `/api/v1/products` (`catalog-data.tsx`). Công cụ tìm kiếm không chạy JavaScript chỉ thấy sản phẩm qua sơ đồ site | `done` (PR 24) |
| BL-30 | Admin xây lại, giai đoạn 2: khung quản trị mới | Trên `037a50c`: `admin-read-service.ts` (`admin.orders.list`, `admin.customers.list`, `admin.reviews.list`) trả toàn bộ dòng, Tổng quan tải hết đơn chỉ để đếm; `admin-shell.tsx` chỉ kiểm phiên và quyền ở trình duyệt; `app/layout.tsx` bọc cả `/admin` bằng provider của khu khách; `policy.ts` vẫn trả quyền cũ `payments:write` nên `response-validation.ts` từ chối phản hồi; `tests/translations.test.mjs:85` miễn trừ Admin | `done` (PR 11) |
| BL-31 | Admin xây lại, giai đoạn 3: đơn, tổng quan, giao diện | Trên `33e9fad`: `admin-orders.tsx:578` đổi trạng thái bằng ô chọn rồi mới lưu; `admin-orders.tsx:237-250` không hiện người xử lý dù `AuditEvent.actorId` có sẵn; `admin-overview.tsx` cho sáu hàng việc cùng độ nổi, hàng trống vẫn chiếm một khung; `admin-shell.tsx` dùng menu chữ xuống dòng trên điện thoại | `done` (PR 13) |
| BL-32 | Mã nội bộ nhân viên trong phản hồi đơn cho khách | `mappers.ts:161` đưa `actorId` vào mọi mục lịch sử, `mapCustomerOrder` và `orders.create` (`order-service.ts:165`) trả nguyên trường này cho khách; `response-validation.ts:121` bắt buộc có. Đây là mã, không phải tên hay liên hệ, và giao diện khách không hiện. Cần đổi contract khu khách nên không làm trong BL-31 | `done` (PR 24) |
| BL-35 | Lịch kho theo tuần, ai đang giữ đồ | Trên `621c52c`: `admin-availability.tsx:241` xếp các ngày thành lưới tự dàn, không theo tuần; `stock.ts:109-111` không lấy mã đơn nên trang chỉ có tổng số; `admin-read-service.ts:189-194` trả mọi lịch tạm ngưng từ trước tới nay rồi trình duyệt mới lọc. Kéo dài lịch đang chạy đã làm được (`stock.ts:28`, `admin-service.ts:200-211`, test `rental-service.test.ts:1720`), không làm lại | `done` (PR 29) |
| BL-36 | Trang riêng của từng khách | Lịch sử thuê đã phân trang ở server nhưng mở ngay trong danh sách bằng trạng thái tạm (`admin-customers.tsx:20,99-139`): không có địa chỉ, tải lại hoặc Back là mất. Chưa có thao tác đọc một khách theo mã | `done` (PR 29) |
| BL-37 | Tên khách và món thuê ở trang duyệt đánh giá | `admin-reviews.tsx:109` chỉ hiện mã đơn và số sao; `mapReview` (`mappers.ts:226-238`) không có tên khách hay món | `done` (PR 29) |
| BL-38 | Nhật ký hoạt động cho chủ shop | `AuditEvent` có ghi nhưng chỉ lịch sử đơn được đọc. Ghi chú lại quá nghèo: sản phẩm chỉ có tên (`admin-service.ts:167-174`), quyền chỉ ghi "Permissions updated" (`:411-418`), lịch tạm ngưng chỉ có lý do (`:252-259`), duyệt đánh giá không ghi duyệt hay từ chối (`:371-378`) | `done` (PR 29) |
| BL-39 | Liên kết trong thư mở đúng đơn sau khi đăng nhập | Thư báo đơn dẫn tới `/admin/orders?order=…` (`order-emails.ts:79`) nhưng `admin-page.tsx:15` chỉ giữ đường dẫn, `admin-shell.tsx:20-26` cũng vậy. Phiên quản trị chỉ dài 8 giờ, nên nhân viên thường rơi vào danh sách đơn | `done` (PR 29) |
| BL-80 | Admin mời nhân viên ngay trên web | Tài khoản chỉ tạo được bằng lệnh (`scripts/provision-staff.ts`); `admin.staff.*` chỉ có xem và khóa. Chủ shop đồng ý thay đổi cách tạo tài khoản ngày 25/12/2026 ("Có, làm trên web"). Làm cùng BL-82 | `done` (PR 29) |
| BL-82 | Chỉ còn hai vai trò: Admin và Staff | Chủ shop 25/12/2026: bỏ Owner, gọi là Admin; gộp các quyền lẻ của Staff thành một; chỉ một Admin. Hiện `StaffProfile.permissions` quyết định từng quyền (`policy.ts`), `/admin/team` cho chọn quyền lẻ, lệnh có `--permissions`, có bốn tài khoản nhân viên mẫu | `done` (PR 29) |
| BL-81 | Gỡ mã server không có đường gọi | Trên `6102757`: `orders.change`, `admin.orders.resolve`, `admin.payments.*`, `admin.content.*` có contract và xử lý nhưng không có trong `apiRoutes` (`http.ts:13-56`). Không người dùng nào gọi được. Gỡ an toàn nhưng không đổi gì cho shop và sửa cùng file với BL-35 đến BL-38, nên làm ở đợt riêng ngay sau | `done` (PR 31) |
| BL-91 | Sửa lỗi thấy khi nghiệm thu: phiên hết hạn, tiêu điểm, tương phản | Trên `30b8392`: đánh giá đang viết mất khi phiên hết hạn lúc gửi và không có câu nào báo; tải ảnh gặp 401 không hiện form đăng nhập vì `upload-image.ts` không đi qua phần xử lý phiên của provider; tiêu điểm rơi về `body` ở đăng nhập quản trị và lưu sản phẩm bị từ chối; vài chỗ thiếu tương phản hoặc nhảy bậc tiêu đề | `done` (PR 31) |
| BL-92 | Xếp lại danh sách ở trang Nhân viên | Chủ shop 25/12/2026: "Chỉnh lại layout các card nhân viên". Mỗi người một kiểu: nhãn của Admin ở mép phải, nhãn của nhân viên cạnh tên, email và nút không thẳng cột | `done` (PR 31) |
| BL-93 | Trang Nhật ký nói rõ dùng để làm gì | Chủ shop 25/12/2026: "page nhật ký chưa rõ ràng ý nghĩa vai trò". Trang không có lời dẫn, mỗi dòng tách rời người, việc và món | `done` (PR 31) |
| BL-94 | Bảng size riêng từng sản phẩm, nhiều ảnh, bỏ phần xem size chung | Chủ shop 26/12/2026: "mỗi quần áo thì có 1 bộ size riêng nên size sẽ được show trong chi tiết sản phẩm luôn", thêm bảng size mẫu cho mỗi sản phẩm, sửa cả form quản trị, xem nhiều ảnh | `done` (PR 32) |
| BL-95 | Khối thông tin rõ ràng và trang quản trị tải nhẹ | Chủ shop 27/12/2026: "cách điệu các card thông tin ra - để khơi khơi vậy khó nhìn sau đó thì lazy load hay gì đó để web không bị lag khi load admin page". Chủ shop 27/12/2026, 01:31: "phân tách thông tin bằng line đơn giản và giảm thiểu chữ lại […] đừng dùng nhiều màu quá - cứ sử dụng nguyên tắc bảng màu và cách điệu dựa trên theme màu ở các page customer". Chủ shop 27/12/2026, 14:20: "tôi nghĩ bạn cần đi tham khảo 1 số page overview admin ở trên mạng". Trên `06dd4aa`, ảnh 48 px tải file gốc nên Tổng quan và Đơn thuê nặng 6,2 MB ảnh; mỗi trang gọi sẵn 16 yêu cầu cho menu. Tiêu chí: `docs/feature.md`, mục 3, "Giao diện" và "Tải nhẹ" | `awaiting-approval` |
| BL-96 | Gắn Facebook, Instagram, TikTok, bỏ Zalo và hotline | Chủ shop gửi ba địa chỉ ngày 27/12/2026, rồi yêu cầu bỏ Zalo và hotline. Bảng liên hệ chỉ có ba trang này, mở ở tab mới | `done` (PR 34) |
| BL-40 | Thông báo, bước 1: email báo đơn cho khách và shop | Chủ shop yêu cầu 23/12/2026. Trên `c4692f6` không có mã gửi email, SMS hay thông báo; shop phải tự mở Admin mới biết có đơn mới | `done` (PR 15) |
| BL-41 | Thông báo, bước 2: lịch thử lại và nhắc ngày nhận, ngày trả | Bước 1 chỉ thử lại khi có thao tác ghi kế tiếp. Nhắc lịch cần một bộ hẹn giờ, phụ thuộc nơi chạy | `needs-owner` |
| BL-33 | Câu chữ và bố cục form Admin | Chủ shop phản hồi ngày 23/12/2026 trên bản vừa merge: "Các word chưa chuẩn còn khó hiểu, mỗi block là gì? Và layout form hơi tệ". Form sản phẩm dùng "block", "slug", nút chọn tệp mặc định; Lịch kho dùng "khóa lịch". Tiêu chí: `docs/feature.md`, mục "Câu chữ và form Admin" | `done` (PR 17) |
| BL-34 | Soạn mô tả sản phẩm có định dạng, sửa ô chọn và box Admin | Chủ shop yêu cầu ngày 23/12/2026 khi xem bản BL-33. Tiêu chí: `docs/feature.md`, mục "Soạn mô tả sản phẩm và ô chọn Admin" | `done` (PR 17) |
| BL-90 | Giao diện Admin thoáng, tông sậm và dashboard | Chủ shop yêu cầu ngày 25/12/2026: "UI rất đau đầu - rất nhiều card, layout nhìn choáng và bị ngợp", màu admin sậm hơn để dễ phân biệt với trang khách, thêm trang dashboard. Bản đầu bị trả lại vì "nhạt toẹt", nhất là Tổng quan và Đơn thuê: thêm ảnh món đồ và nhãn trạng thái có màu. Bản hai bị trả lại: "Bỏ gradient đi, làm theo kiểu modern simplicity đi": nền trắng, màu phẳng, một màu nhấn. Bản ba: chủ shop muốn Tổng quan "dễ nắm bắt" hơn: ba nhóm việc, dòng đơn gọn, lịch 7 ngày dạng bảng cột. Bản bốn, theo góc nhìn chủ shop: chủ shop chọn có giá trị đơn, chỉ Admin thấy, ghi rõ không phải tiền đã thu; thêm đơn có thể thiếu đồ, thời gian khách đợi, so với tuần trước, món lâu chưa ai thuê. Bản năm: chủ shop thấy thông tin "bị loạn", muốn cách điệu: tách hai phần xem riêng, biểu tượng, màu đậm nhạt, thanh so sánh, ảnh lớn. Bản sáu: "Nhớ góc nhìn của owner nhé", nên Admin mở ra thấy tình hình shop và việc cần để ý trước. Tiêu chí: `docs/feature.md`, mục 3, "Tổng quan" và "Giao diện" | `done` (PR 30) |
| BL-60 | Giá thuê theo một ngày | Chủ shop chốt 24/12/2026. Trên `38344c7`: `pricing.ts` đếm cả ngày nhận và ngày trả; `rentalDays` 1 đã cho đúng giá × ngày × số lượng nên công thức không cần sửa. Còn sai: báo giá cho khách ghi "Giá theo block niêm yết… Chính sách <phiên bản>" (`service.ts`, `rental-request.tsx`), giỏ ghi "giá gói" (`rental-bag.tsx`), giá ghi "/ 1 ngày", form Admin vẫn hỏi "Cho mấy ngày", sáu mẫu nạp thử đều có giá 3 ngày | `done` (PR 23) |
| BL-61 | Lời nói đúng về giao nhận và đổi đơn | `rental-orders.tsx` ghi cố định "Nhận–trả tại cửa hàng" cho mọi đơn dù khách chọn ship; câu đầu form ở `rental-request.tsx` cũng vậy; `/account` hứa "gửi yêu cầu thay đổi ngay tại đây" nhưng `orders.change` không có trong `apiRoutes` và không có nút | `done` (PR 23) |
| BL-62 | Banner không có giá giả, ảnh trang trí nhẹ | `hero-carousel.tsx` viết sẵn 350.000đ, 320.000đ, 280.000đ "/ 3 ngày", size và chất liệu cho ba ảnh minh họa. `/products` tải ba PNG gốc 6,35 MB qua `<image href>`; đã thử trên Chromium: ảnh trong SVG `display: none` vẫn tải, nên điện thoại cũng tải đủ | `done` (PR 23) |
| BL-63 | Đổi mật khẩu và đặt lại qua email | Thay BL-12. `auth/handler.ts` chỉ có login và register. Bảng `VerificationToken` có từ migration đầu tiên, chưa nơi nào dùng ngoài lệnh dọn dẹp, nên không cần migration mới | `done` (PR 23) |
| BL-64 | Người lạ không chặn được đăng nhập | Đã tái hiện trên PostgreSQL 16 tạm: 5 lần sai từ một địa chỉ thì chủ shop nhập đúng mật khẩu từ địa chỉ khác nhận 429 (`security.ts`, `auth.account` chỉ theo email). Khi `TRUST_PROXY_IP` không bật, 20 lần thử với email bất kỳ chặn mọi người đăng nhập (`auth.credentials`) | `done` (PR 23) |
| BL-65 | Số đo, chất liệu và bảo quản của sản phẩm | `products/[slug]/page.tsx` luôn ghi shop chưa cung cấp số đo, chất liệu; model `Product` và form Admin không có chỗ nhập | `done` (PR 23) |
| BL-66 | Thủ tục và thông tin pháp lý trước khi mở bán | Chủ shop yêu cầu ghi lại 24/12/2026. Chi tiết ở mục BL-66. Không phải tư vấn pháp lý | `needs-owner` |
| BL-67 | Khách tự hủy yêu cầu chờ duyệt | Chủ shop chốt 24/12/2026: khách hủy khi đơn còn `pending`, sau đó nhắn shop; đổi ngày là hủy rồi gửi lại. Trên `df80d10` khách không có thao tác hủy; `orders.change` chỉ tạo yêu cầu thay đổi và không có đường gọi | `done` (PR 23) |
| BL-68 | Nút dừng banner trang chủ | `hero-carousel.tsx` tự đổi ảnh mỗi 7 giây và không có nút dừng, dù `docs/setup.md` lúc đó yêu cầu kiểm tra nút này. Người bật giảm chuyển động không bị ảnh hưởng | `done` (PR 23) |
| BL-69 | Lỗi nhỏ từ lượt chạy nghiệm thu toàn bộ | Trên `155c8b9`: gửi từ `/cart` mất size đã chọn (`rental-bag.tsx` không truyền size cho form); ngày dạng 2026-12-25 hiện cho khách và nằm trong tin nhắn; ô đồng ý đăng đánh giá quá to và nằm trên câu của nó; nhân viên đăng xuất thì tiêu điểm rơi về `body` | `done` (PR 23) |
| BL-70 | Giao đồ trước ngày nhận | Trên `df80d10`: `stock.ts:89-97` chỉ tính đơn `renting`, `cleaning` từ `pickupDate`; `order-service.ts:291-300` chỉ kiểm kho khi duyệt. Giao sớm thì lịch vẫn báo còn tới ngày nhận | `done` (PR 23) |
| BL-71 | Server kiểm lại đủ như giao diện | Rà soát `df80d10`: sáu chỗ server nhận điều giao diện không cho. Chi tiết và bằng chứng ở mục BL-71 | `done` (PR 23) |
| BL-72 | Khóa nút khi chưa dùng được, kèm lý do | Chủ shop yêu cầu 24/12/2026. Trên `df80d10` nhiều nút vẫn bật rồi mới báo lỗi, nút gửi đơn bị khóa mà không nói thiếu gì. Bảng ở mục BL-72 | `done` (PR 23) |
| BL-73 | Bỏ "số lượng" ở bước 1 trang chủ | Chủ shop chốt 24/12/2026. `home-rental-policy.tsx:24` và `vi.json:15` bảo khách chọn số lượng, form luôn gửi một món mỗi mẫu | `done` (PR 23) |

Ngày 22/12/2026 chủ shop yêu cầu không sửa mã khu Admin (`src/components/admin`, `src/app/admin`) cho tới khi có phạm vi xây lại, rồi nói "Bắt đầu" cho giai đoạn 1 (BL-20). Ngày 23/12/2026 chủ shop nói "làm đợt 2 đi nhé", nên giới hạn này được gỡ cho toàn bộ phạm vi giai đoạn 2 (BL-30), gồm bỏ miễn trừ `isFrozenAdmin` trong `tests/translations.test.mjs`. Cùng ngày, chủ shop duyệt merge giai đoạn 2 và cho làm giai đoạn 3 kèm thiết kế lại giao diện các trang quản trị (BL-31). Ngày 25/12/2026 chủ shop nói "còn bây giờ tập trung xong các tính năng trước", nên phần còn lại của giai đoạn 4 (lịch kho), 5 (khách, feedback) và 6 (nhật ký) được bắt đầu, xem mục "Đợt quản trị". Cùng ngày chủ shop đồng ý tạo tài khoản nhân viên trên web (BL-80) và chốt chỉ còn hai vai trò, một Admin (BL-82).

Đã vào `main` ngày 22/12/2026, không làm lại: PR 1 (dọn Codex, cấu hình plugin), PR 2 (lỗ hổng dependency, `.env.example`), PR 3 (workflow năm agent, BL-01), PR 4 (BL-10), PR 5 (trang hướng dẫn thuê và Góc feedback), PR 6 (BL-02), PR 7 (BL-15), PR 8 (BL-03), PR 9 (BL-20). PR 10 (BL-05), PR 11 (BL-30, gồm BL-13 và BL-18) và PR 12 (BL-16), PR 13 (BL-31), PR 14 (BL-22), PR 15 (BL-40), PR 16 (BL-24, gồm BL-23, BL-25, BL-26), PR 17 (BL-33, BL-34), PR 18 (BL-28, gồm BL-29, BL-50), PR 19 (script tạo tài khoản mẫu, làm ở luồng khác), PR 20 (BL-51, BL-52), PR 21 (BL-53) và PR 22 (BL-27, BL-21) vào `main` ngày 23/12/2026. PR 23 (BL-14, BL-60 đến BL-65, BL-67 đến BL-73) và PR 24 (BL-56, BL-57, BL-32) vào `main` ngày 24/12/2026. PR 29 (BL-35 đến BL-39, BL-55, BL-80, BL-82) và PR 30 (BL-90) vào `main` ngày 25/12/2026. Chủ shop đã áp dụng migration của BL-20 vào DB lúc 18:01 UTC ngày 22/12/2026 (01:01 ngày 23/12 giờ Việt Nam).

Mã BL-19 được bỏ trống có chủ ý để tránh trùng mã giữa hai luồng làm song song. Vì lý do đó, luồng Admin dùng mã từ BL-30 trở lên. Luồng khu khách dùng BL-50 đến BL-59 cho hạng mục mới. BL-60 đến BL-69 dành cho các việc rút ra từ lượt rà soát trước khi mở bán ngày 24/12/2026. BL-70 đến BL-79 dành cho góp ý của chủ shop trên bản `df80d10`. Chủ shop cho phép sửa file Admin trong các hạng mục BL-60 đến BL-65. Lượt này không đụng ưu đãi 20% và font Funky Bird. BL-35 đến BL-39 và BL-80 trở đi dành cho phần quản trị còn lại, bắt đầu ngày 25/12/2026.

Bảng hạng mục có `prettier-ignore` để sửa một hàng chỉ đổi một dòng. Mỗi hàng viết liền, một dấu cách mỗi bên, không căn cột.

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

### BL-02: tiêu chí nghiệm thu

Phạm vi: khách và Admin cùng lúc, vì hai khu dùng chung `translate`, `useApiAction`, `http.ts` và cùng nguồn lỗi server. Đổi `vi.json`, cách giao diện hiện lỗi và test. Không đổi mã lỗi, HTTP status, câu tiếng Anh trong phản hồi `/api/v1/*`, `/api/auth/*`, `/api/admin/auth/*`, service hay bảng DB. Quy tắc và UAT: `docs/feature.md`, mục "Lỗi và thông báo bằng tiếng Việt".

Điều chỉnh 22/12/2026: khu Admin tạm không được sửa, nên AC4 không áp dụng cho các chỗ Admin tự đọc lỗi (`admin-data.tsx`, `admin-availability.tsx`). Câu dịch dùng chung vẫn hiện ở Admin.

- **AC1.** Có test tự động trong `npm test` hoặc `npm run test:server` (đã chạy trong CI) quét source, gom mọi câu trong `new ApiError(...)` và `message:` của phản hồi lỗi tại `src/server`, `src/lib/api`, mọi `new Error("...")` mà giao diện hiện ra, câu trả về của `rentalDateError` và câu dự phòng trong `setError`. Câu tiếng Anh thiếu khóa trong `vi.json` làm test đỏ và in câu cùng file, dòng. Câu nội bộ được miễn phải nằm trong danh sách ngắn có lý do.
- **AC2.** Test ở AC1 phát hiện được hồi quy: thêm tạm một `ApiError` có câu mới, hoặc xóa một khóa đang dùng, thì test đỏ. Câu ghép động không quét được cũng làm test đỏ, trừ khi được khai báo có lý do. QA ghi lại kết quả thử.
- **AC3.** Test cũng bao gồm chuỗi cố định trong `t("...")`, kể cả câu nằm trong biểu thức điều kiện. Bốn câu giao diện còn thiếu có tiếng Việt: gợi ý dưới ô ngày (`rental-date-fields.tsx:93,107`, `quick-booking.tsx:189-192`), `booking-confirmation.tsx:29`, `booking-drawer.tsx:37`, `admin-orders.tsx:517`.
- **AC4.** Lỗi không có trong từ điển, lỗi của trình duyệt (`Failed to fetch`, hết giờ khi tải ảnh) và phản hồi lỗi không phải JSON hiện một câu chung tiếng Việt: "Có lỗi xảy ra. Vui lòng thử lại." Không hiện câu gốc, stack, tên biến môi trường hay chi tiết DB. Test render một lỗi lạ có chuỗi `PRIVATE` ở `useApiAction`, và ở một chỗ đọc dữ liệu không dùng hook này, rồi xác nhận chuỗi đó không có trên màn hình.
- **AC5.** Lỗi cấu hình server (DB, đăng nhập, origin chưa cấu hình) và lỗi 503 hiện câu dịch vụ tạm thời chưa sẵn sàng, không nói thiếu cấu hình gì.
- **AC6.** Lỗi vốn viết bằng tiếng Việt (form đăng nhập, sản phẩm Admin, `media.ts:50`, `admin-read-service.ts:60,83`) vẫn hiện đúng câu cũ, không bị thay bằng câu chung.
- **AC7.** Test giao diện xác nhận câu tiếng Việt ở ít nhất: hết đồ, chưa có chính sách giá, gửi quá nhanh (429), hết phiên, ngày không hợp lệ ở khu khách; xung đột phiên bản ở Admin. Lỗi hiện trong `role="alert"` và dữ liệu đã nhập còn nguyên.
- **AC8.** Câu dịch chỉ nói điều đã xảy ra và bước tiếp theo có thật trên trang. Không thêm giá, cọc, thời gian phản hồi, cách liên hệ, hứa giữ đồ. Câu thiếu chính sách giá chỉ nói chưa báo giá được.
- **AC9.** `format:check`, `lint`, `npm test`, `test:server`, `build`, `test:smoke` đạt. Mở `/products` ở 390 và 1440 px: gợi ý ngày và lỗi là tiếng Việt, không tràn ngang.

Danh sách câu thiếu, theo nhóm (56 câu lỗi):

- **Phiên, quyền, bảo mật (15).** Please sign in again. (`api/upload-image.ts:7`); This action requires a customer session. (`auth/authorization.ts:40`); Endpoint not found. (`auth/handler.ts:48`); Authentication is not configured. (`auth/handler.ts:61`); Check the account fields and try again. (`auth/handler.ts:82`); This email is already registered. (`auth/handler.ts:110`); Invalid email or password. (`auth/handler.ts:121`); The service origin is not configured. (`http/security.ts:13`); This request origin is not allowed. (`http/security.ts:34`); Cookie header is too large. (`http/security.ts:53`); Your form token is invalid. Refresh your account and retry. (`http/security.ts:118`); Too many requests. Please wait a minute and retry. (`http/security.ts:162`); Use application/json. (`http/security.ts:174`); Request is too large. (`http/security.ts:176`); Invalid JSON request. (`http/security.ts:198`)
- **Tải ảnh và đánh giá (14).** Each photo must be at most 4 MB. (`api/upload-image.ts:8`); Unable to upload photo. (`api/upload-image.ts:22`); The service is temporarily unavailable. Please retry. (`http/handler.ts:35`); A completed rental of your own is required. (`http/media.ts:66`); Choose a JPEG, PNG or WebP photo. (`http/media.ts:75`); Choose a photo. (`http/media.ts:88`); This photo could not be processed. Choose a JPEG, PNG or WebP photo. (`http/media.ts:135`); The processed photo is too large. (`http/media.ts:139`); You already reviewed this rental. (`http/media.ts:184`); Each rental can have at most 3 photos. (`http/media.ts:192`); Photo not found. (`http/media.ts:230`); Duplicate photos are not allowed. (`rental/service.ts:54`); Only your uploaded photos for this rental can be attached. (`rental/service.ts:67`); Invalid file content type. (`storage/file-storage.ts:242`)
- **Báo giá và đơn (13).** Product data is not ready for the storefront. (`rental/mappers.ts:36`); Unsupported currency. (`rental/mappers.ts:71`); The payment ledger is inconsistent. (`rental/mappers.ts:103`); This quote already belongs to an order. (`rental/order-service.ts:89`); Some products are no longer offered. Check availability again. (`rental/order-service.ts:116`); The pricing policy changed. Check availability again. (`rental/order-service.ts:121`); This order already has a pending change or no longer accepts changes. (`rental/order-service.ts:170`); These dates require a new agreed quote. The current order has not been changed. (`rental/order-service.ts:275`); The store must configure its rental pricing policy before quoting. (`rental/pricing.ts:28`); The rental amount exceeds the supported limit. (`rental/pricing.ts:41`); Duplicate products are not allowed. (`rental/service.ts:203`); Choose a range of at most 367 days. (`rental/stock.ts:15`); Items are no longer available for these dates. Please check again. (`rental/stock.ts:116`)
- **Admin (4).** Upload a valid product image first. (`rental/admin-service.ts:61`); Record not found. (`rental/admin-service.ts:245`); Choose valid related products. (`rental/admin-service.ts:273`); Owner access cannot be delegated. (`rental/admin-service.ts:359`)
- **Chung và giao diện (10).** Please retry. (`store/api-provider.tsx:186`); Unable to load orders. (`store/rental-orders.tsx:73`); This operation is not available. (`api/http.ts:95`); This record changed. Refresh it before trying again. (`http/handler.ts:25`); Method not allowed. (`http/handler.ts:104`); The database is not configured. (`http/handler.ts:116`); Duplicate query parameters are not allowed. (`http/handler.ts:137`); Check this value. (`rental/input.ts:213`); Please check the highlighted fields. (`rental/input.ts:216`); This request key was already used for different data. (`rental/unit-of-work.ts:110`)

Ngoài phạm vi: bong bóng kiểm tra form do trình duyệt tạo, tiêu đề tab (BL-05), và nhánh `{name} is unavailable...` ở `rental-request.tsx:259` mà server không còn gửi.

### BL-15: tiêu chí nghiệm thu

Phạm vi: khu khách, form tra lịch nhanh ở `/products` và `/availability`. Quy tắc và UAT: `docs/feature.md`, mục "Tra lịch cả danh mục trong một yêu cầu". Không migration, không sửa khu Admin, không đổi `availability.quote`, `availability.calendar`, giỏ thuê hay cách tạo đơn.

Quyết định: thêm thao tác chỉ đọc `availability.check`, `GET /api/v1/availability/check?pickupDate=&returnDate=`, trả `{ pickupDate, returnDate, checkedAt, items: [{ productSlug, available }] }` cho mọi sản phẩm đang công khai. Lý do:

- `availability.quote` nhận tối đa 100 mẫu nhưng một mẫu hết làm cả yêu cầu lỗi (`stock.ts:113`), khóa sản phẩm và ghi `RentalQuote`, `QuoteLine` (`service.ts:195-259`). Tra lịch không cần báo giá.
- `availability.calendar` đã công khai số còn trống mà không cần giá, nhưng chỉ một mẫu và một tháng. `admin.availability.stock` thuộc quyền Admin. Cả hai cho thấy có thể dùng lại `dateRange`, `allocations` và `peakOccupancy`.
- Client lọc danh mục trên danh sách đã tải như hiện nay. Server không nhận danh mục hay danh sách slug, nên không cần giới hạn số mẫu và không phụ thuộc PR 4.

Tiêu chí:

- **AC1.** Một lần bấm "Kiểm tra lịch thuê" gửi đúng một yêu cầu `availability.check` và không gửi `/availability/quotes`, với danh mục bất kỳ. Danh mục không có sản phẩm thì không gửi yêu cầu và báo "Chưa tìm thấy món phù hợp."
- **AC2.** `available` là số lượng trừ mức giữ cao nhất trong khoảng ngày, không âm. Đơn `confirmed`, `renting` và khóa lịch giữ tồn; đơn `pending` và các trạng thái khác thì không. Ngày nhận và ngày trả đều tính. Hai đơn không chồng ngày không bị cộng dồn. Tái dùng hàm trong `stock.ts`, không viết công thức thứ hai.
- **AC3.** Test trong `tests/integration/rental-service.test.ts`, chạy trên PostgreSQL thật (`POSTGRES_BIN_DIR`, không phải PGlite), có hơn 20 sản phẩm công khai gồm: trống, hết, còn một phần, `pending`, `confirmed`, `renting`, khóa lịch, chạm đúng ngày nhận, chạm đúng ngày trả, ngoài khoảng, hai đơn không chồng ngày, số lượng 0. Với từng sản phẩm, `available >= 1` đúng khi và chỉ khi `availability.quote` số lượng 1 thành công; khi thành công, `available` bằng `lines[0].available`. Quote bị từ chối phải là `UNAVAILABLE`. Có thêm giá trị mong đợi viết tay, không chỉ so hai hàm với nhau.
- **AC4.** Cũng trên PostgreSQL: sản phẩm `draft` không có trong kết quả; gọi `availability.check` không đổi số dòng `RentalQuote`, `QuoteLine`, `AuditEvent`; mỗi item chỉ có `productSlug` và `available`, phản hồi không có mã đơn, khách, lý do khóa lịch.
- **AC5.** Khách chưa đăng nhập gọi được; phạm vi Admin gọi thì bị từ chối. Ngày thiếu, sai, quá khứ, trả trước nhận, dài hơn 367 ngày hoặc tham số lạ trả 400 `VALIDATION`. "Hôm nay" theo Asia/Ho_Chi_Minh; cùng ngày hợp lệ.
- **AC6.** Áp hạn mức GET sẵn có, 120 lần mỗi phút cho thao tác này, tính một lần cho mỗi lần tra. Hạn mức 20 của `availability.quote` giữ nguyên. Test HTTP: 21 lần tra liên tiếp cùng một phút đều 200; lần 121 trả 429.
- **AC7.** Thiếu chính sách giá thì `availability.check` vẫn trả kết quả, còn `availability.quote` vẫn bị chặn `POLICY_REQUIRED`. Form thuê mở từ kết quả hiện "Hiện chưa thể báo giá cho yêu cầu này."
- **AC8.** `response-validation.ts` từ chối phản hồi sai dạng: thiếu trường, `available` âm hoặc không nguyên, slug trùng. Client từ chối phản hồi có ngày khác ngày đã gửi. Không hiện số mẫu trong các trường hợp này.
- **AC9.** Giữ quy tắc BL-02: yêu cầu lỗi (429, 503, mất mạng, phản hồi hỏng) chỉ hiện một lỗi tiếng Việt, không có số mẫu, ngày đã chọn còn nguyên. Mẫu có trong danh sách đã tải nhưng vắng trong phản hồi là "chưa kiểm tra được", không tính là hết đồ. Test tra lịch nhanh trong `tests/error-messages.test.jsx` được chuyển sang thao tác mới, không bỏ hành vi nào.
- **AC10.** Test giao diện với hơn 20 sản phẩm: một yêu cầu, số mẫu và thẻ hiện đúng theo danh mục đã chọn.
- **AC11.** Trình duyệt, DB thử nghiệm có hơn 20 sản phẩm công khai, ở 390 và 1440 px: tra "Tất cả danh mục" rồi tra lại ít nhất 5 lần trong một phút, không gặp lỗi quá nhanh, tab mạng cho thấy một yêu cầu mỗi lần; làm được bằng bàn phím, tiêu điểm tới kết quả, không tràn ngang.
- **AC12.** `format:check`, `lint`, `npm test`, `test:server`, `test:integration`, `build`, `test:smoke` đạt. Không có thay đổi trong `prisma/`, `src/components/admin`, `src/app/admin`. `docs/structure.md` mô tả đúng thao tác mới.

Lưu ý gộp: PR 4 sửa dòng tùy chọn danh mục trong `quick-booking.tsx`, cùng `docs/` và file này; không đụng dòng đó. Test integration chưa chạy trong CI (BL-03), nên QA phải chạy tại chỗ và ghi kết quả.

### BL-03: tiêu chí nghiệm thu

Phạm vi: `.github/workflows/database.yml`, `scripts/integration-test.mjs`, một dòng chọn số kết nối ở `tests/integration/rental-service.test.ts:29`, `docs/setup.md`. Không đổi mã sản phẩm, khu Admin, route, contract, service, bảng hay migration. Quy tắc và UAT: `docs/setup.md`, mục "Test nghiệp vụ PostgreSQL trong CI".

Quyết định:

- **PostgreSQL có sẵn trên runner.** Script tự tạo cụm tạm, không nhận URL từ ngoài, nên không có đường chạm DB thật và không cần sửa cách khởi động. Image `ubuntu-26.04` của lượt CI 51122396412 có PostgreSQL 18.7. Ghim job ở `ubuntu-26.04` với `POSTGRES_BIN_DIR=/usr/lib/postgresql/18/bin`. Không dùng service `postgres:17`: script phải nhận thêm URL ngoài và DB đó đang dùng chung cho migration và smoke.
- **Job `integration` riêng, song song với `verify`.** `verify` đang mất khoảng 100 giây. Job mới ước tính dưới 60 giây (cài đặt 18 giây, test 7 giây), nên không kéo dài thời gian chờ và lỗi hiện đúng tên.
- **Job `render` chờ cả hai**, để không migrate DB chung từ commit có lỗi tồn kho hoặc quyền.
- **Gỡ đường PGlite khỏi script này.** Bộ mô phỏng trả lẫn kết quả giữa các truy vấn, nên lỗi ở công cụ test và kết quả đạt cũng không đáng tin. Giữ hai gói PGlite vì `sql-models.test.ts` và `seed-products.test.mjs` dùng và đang đạt.

Tiêu chí:

- **AC1.** Job `integration` chạy `npm run test:integration` trên pull request và push vào `main`, không có `needs`, `if`, `continue-on-error` hay secret, có `timeout-minutes` tối đa 10. Trên CI của nhánh: 15 test đạt, 0 lỗi, 0 `skipped`, 0 `todo`; thời gian cả job được ghi trong bàn giao và không dài hơn `verify`.
- **AC2.** Thiếu `POSTGRES_BIN_DIR`, hoặc biến trỏ tới thư mục không có PostgreSQL, thì lệnh thoát mã khác 0. Đặt `RENTAL_TEST_DB_ENGINE=pglite` mà không có `POSTGRES_BIN_DIR` cũng thoát mã khác 0 và không chạy test nào.
- **AC3.** Trong bản sao tạm ngoài repo, sửa hỏng từng quy tắc rồi chạy lại, mỗi lần lệnh phải thoát mã khác 0: (a) `stock.ts` không tính đơn `confirmed`; (b) `stock.ts` tính cả đơn `pending`; (c) `requirePermission` bỏ kiểm tra quyền. Bản không sửa thoát mã 0. QA ghi tên test đỏ. Không đẩy bản hỏng lên GitHub.
- **AC4.** Job `render` có `needs: [verify, integration]`; điều kiện chạy thủ công trên `main`, environment và các bước giữ nguyên. Các bước của `verify` giữ nguyên.
- **AC5.** Không còn `RENTAL_TEST_DB_ENGINE` trong `scripts/`, `tests/` và phần hướng dẫn chạy của `docs/setup.md` (chỉ mục quy tắc BL-03 được nhắc để nói đã gỡ). Test vẫn đạt với 8 kết nối. `package.json` và lockfile không đổi.
- **AC6.** `format:check`, `lint`, `npm test`, `test:server`, `build`, `test:smoke` đạt.

Giới hạn: `main` chưa bật branch protection (GitHub API trả `protected: false`). CI đỏ chặn merge theo quy trình `cicd.md`, GitHub chưa tự chặn. Luồng xây lại Admin phải lấy `main` có job này trước khi merge; nếu quy tắc giữ tồn được chủ shop đổi, luồng đó sửa quy tắc trong `docs/feature.md` và test cùng lúc, không nới test để qua cổng.

### BL-05: tiêu chí nghiệm thu

Phạm vi: chữ trong khu khách và test quét chữ. Không đổi route, contract, service, bảng, mã lỗi hay câu tiếng Anh server lưu. Không sửa `src/components/admin`, `src/app/admin`. Quy tắc và UAT: `docs/feature.md`, mục "Chữ tiếng Việt trong khu khách".

Kiểm kê trên `001e7f4`:

- **Tiêu đề và mô tả.** `src/app/layout.tsx:18,20`; trong `src/app/(store)`: `products/page.tsx:7`, `products/[slug]/page.tsx:26,29`, `cart/page.tsx:6`, `wishlist/page.tsx:6`, `account/orders/page.tsx:4` (tiếng Anh); `account/page.tsx:3`, `availability/page.tsx:4`, `rental-guide/page.tsx:7` (đuôi "Rental Store"). `src/app/not-found.tsx` không có tiêu đề riêng.
- **Chữ và nhãn.** `products/[slug]/page.tsx:67` "Breadcrumb", `:129` "Category and occasions", `:149` "Look details", `:209` "Ask the store"; `products/[slug]/not-found.tsx:8,11`; `ui/sheet.tsx:79` "Close" (bảng liên hệ, form gửi yêu cầu).
- **Đơn của khách.** `rental-orders.tsx:188` "RENTAL STORE". Phần cập nhật đơn in thẳng `entry.note`, nên mọi đơn mới hiện "Pending approval; no reservation or payment." (`order-service.ts:152`) dù `vi.json` đã có câu dịch.
- **Bản thử.** `contact-options.tsx:84` hiện "Bản trải nghiệm chưa có thông tin liên hệ…". Câu ở trang hướng dẫn thuê đã hết từ PR 5.
- **Phụ kiện ở trang chi tiết.** `products/[slug]/page.tsx:151-172,194-211`, `product-booking.tsx:34-61`, `product-gallery.tsx:48,57`, các nhãn "Tất cả trang phục", "Trang phục khác", và cột "Trang phục" trong đơn.
- **Đã đúng.** `(store)/error.tsx`, `app/error.tsx`, header, footer, trang chủ, `/feedback`, chữ trong `t()` và `<T>`. Nhánh tiếng Anh của `isVi` và `labelText` không hiện ra.

Tiêu chí:

- **AC1.** Mọi trang khách có tiêu đề tab tiếng Việt theo mẫu "Tên trang — Elmee" và mô tả tiếng Việt; trang chủ và `/feedback` giữ tiêu đề hiện có. Sản phẩm dùng "Tên sản phẩm — Elmee". Đường dẫn sai và sản phẩm không tồn tại cũng có tiêu đề tiếng Việt. Mô tả gốc chỉ nói xem trang phục, phụ kiện, tra lịch và gửi yêu cầu thuê.
- **AC2.** Các chữ và nhãn trong kiểm kê hiện tiếng Việt. Nút đóng của `SheetContent` có tên truy cập "Đóng". Trang sản phẩm không tồn tại có tiêu đề, giải thích và nút về danh mục bằng tiếng Việt.
- **AC3.** Đơn của khách ghi ELMEE. Ghi chú hệ thống trong phần cập nhật đơn hiện tiếng Việt; ghi chú do khách hoặc nhân viên nhập giữ nguyên văn, kể cả xuống dòng. Dữ liệu đã lưu không đổi.
- **AC4.** Bỏ câu "Bản trải nghiệm chưa có thông tin liên hệ…" vì từng kênh đã ghi "đang cập nhật". `vi.json` không còn câu dịch nào chứa "bản trải nghiệm" hoặc "Rental Store"; chỉ xóa khóa không còn nơi dùng.
- **AC5.** Trang chi tiết của sản phẩm `category === "Accessories"`: không có phần hướng dẫn đo ngực, eo, hông, không có nhóm nút S/M/L, không có chữ "trang phục" do ứng dụng viết; lời mời hỏi shop nói về phụ kiện, tin nhắn soạn sẵn không nhắc size mặc. Lịch, ngày, thêm giỏ và gửi yêu cầu không đổi. Trang chi tiết của bốn danh mục còn lại giữ phần số đo và chọn size. Nhãn dùng chung như "Tất cả trang phục", "Trang phục khác", "Ảnh trang phục" và cột tên món trong đơn đổi sang từ "sản phẩm" cho mọi danh mục.
- **AC6.** `tests/translations.test.mjs` quét thêm khu khách (`src/app` trừ `admin`, `api`, `layout-preview`; `src/components/store`, `layout`, `ui`) các chỗ: `title` và `description` của `metadata` và `generateMetadata`; chữ JSX nằm ngoài `<T>`; `aria-label`, `alt`, `placeholder`, `title`; prop hiện chữ như `label`, `description`, `eyebrow`, kể cả giá trị mặc định. Đọc được chuỗi trong điều kiện và template; bỏ qua nhánh tiếng Anh của `isVi` và `labelText`. Prop được component dịch thì đạt khi có khóa trong `vi.json`; `metadata`, thuộc tính HTML và chữ JSX trực tiếp phải là tiếng Việt sẵn. Từ được giữ nằm trong một danh sách ngắn khớp nguyên cụm. "Rental Store" và "bản trải nghiệm" luôn làm test đỏ.
- **AC7.** Test của bộ quét có ví dụ sai cho từng loại ở AC6: tiêu đề tab, mô tả, chữ JSX, `aria-label`, `alt`, `placeholder`, prop thiếu khóa, giá trị mặc định, template, tên cũ; và ví dụ hợp lệ không bị báo nhầm. Bộ quét mới chạy trên `001e7f4` báo được các chỗ tiếng Anh cố định trong kiểm kê. Các kiểm tra BL-02 giữ nguyên. Ngoại lệ không còn dùng làm test đỏ.
- **AC8.** Test render kiểm: đơn mới của khách (ELMEE, ghi chú hệ thống tiếng Việt, ghi chú tự nhập nguyên văn), tên nút đóng, và khác biệt giữa phụ kiện và trang phục ở `ProductBooking`.
- **AC9.** `scripts/smoke-test.mjs:114-115` theo tiêu đề mới; các dòng Admin giữ nguyên. Chạy `format:check`, `lint`, `npm test`, `test:server`, `build`, `test:smoke` trước khi bàn giao.
- **AC10.** Trình duyệt ở 390 và 1440 px theo UAT: ghi lại tiêu đề tab của từng trang, không có chữ tiếng Anh ngoài danh sách được giữ, không tràn ngang, mở và đóng bảng liên hệ bằng bàn phím, tiêu điểm trở về nút mở.

Giới hạn: tiêu đề Admin vẫn là "Quản trị Rental Store" cho tới khi xây lại; các trang Admin không có mô tả riêng nên nhận mô tả gốc mới, không hiện trên màn hình. Bong bóng kiểm tra form, nút chọn tệp và ô ngày do trình duyệt vẽ theo ngôn ngữ máy. Tên, mô tả và chữ thay ảnh của sản phẩm do shop nhập. PR 9 cũng sửa `vi.json`, `docs/` và file này nhưng không sửa file giao diện khách, nên chỉ cần gộp các dòng đó.

### BL-16: tiêu chí nghiệm thu

Phạm vi: khu khách, `/products` và `/availability`, cùng nơi giữ danh sách sản phẩm dùng chung. Contract `catalog.list` (`GET /api/v1/products`) và `availability.check` giữ nguyên; không đổi service, bảng, URL. Không sửa `src/components/admin`, `src/app/admin`. Quy tắc và UAT: `docs/feature.md`, mục "Trạng thái danh mục khi tải".

Đối chiếu trên `7dc1c26`:

- **Báo trống sai.** `catalog.tsx:69` chỉ đọc `products`, nên lúc đang tải hoặc tải lỗi vẫn hiện "0 trang phục", "Chưa có trang phục trong danh mục", số 0 ở mọi bộ lọc và "Xem 0 mẫu". Khi đang lọc thì hiện "Chưa tìm thấy món phù hợp."
- **Tải chồng nhau.** `catalog-data.tsx:33-58` tải khi mở trang, khi cửa sổ được chọn lại và khi bấm "Thử lại", không xếp thứ tự. Phản hồi cũ về sau ghi đè phản hồi mới.
- **Mất lựa chọn (mới phát hiện khi đọc source, chưa tái hiện).** Tải lại lỗi đặt `ready: false` (`catalog-data.tsx:42`) dù danh sách cũ còn đó. `selection-provider.tsx:75-91` liền ngắt `localStorage`: món thêm vào giỏ sau đó không được lưu, và biến mất khi danh sách tải lại được vì giỏ đọc lại bản cũ. Form tra lịch cũng bị chặn.
- **Chuyển động.** `quick-booking.tsx:186` dùng `animate-spin` không có điều kiện; hiệu ứng mở kết quả ở `products.css:434` cũng vậy.
- **`/availability`.** Kiểu của `store-quick-results-header`, `-title`, `-close`, `store-quick-result-item` và `store-card-badge` chỉ có bên trong `.store-cat` (`products.css:436-473,1065-1089`), mà trang này không có lớp đó. Chữ "Còn trống theo lịch đã chọn" có trong DOM nhưng bị ảnh che. Lưới sản phẩm và nút tim đã có kiểu chung, không cần làm lại.
- **Nút "Đóng".** Bấm xong thì nút biến mất và tiêu điểm không được chuyển đi đâu.

Tiêu chí:

- **AC1. Đang tải.** Khi chưa có danh sách nào, `/products` hiện "Đang tải…" và khung chờ ở vùng sản phẩm, vùng này có `aria-busy="true"`. Không có số sản phẩm, số ở bộ lọc, "Xem 0 mẫu", câu danh mục trống hay câu không tìm thấy, kể cả khi khách đã nhập từ khóa hoặc chọn bộ lọc. HTML do server trả cũng vậy.
- **AC2. Tải lỗi lần đầu.** Vùng sản phẩm ghi chưa tải được danh sách và có nút "Thử lại" ngay tại đó. Không có các số và câu bị cấm ở AC1. Lý do lỗi vẫn hiện ở thông báo đầu trang; chỉ một `role="alert"` đọc lỗi danh sách trước khi khách bấm tra lịch. Lỗi lạ chứa `PRIVATE` không lộ ra màn hình.
- **AC3. Thử lại.** Bấm "Thử lại" thì vùng sản phẩm về trạng thái đang tải, thành công thì hiện danh sách, lỗi thì trở lại AC2. Từ khóa, bộ lọc, ngày và loại sản phẩm đã chọn còn nguyên. Khi nút vừa bấm biến mất, tiêu điểm tới vùng sản phẩm (nút trong vùng này) hoặc nội dung chính của trang (nút đầu trang), không rơi về `body`. Khi lần tải lại tự động thành công làm mất nút "Thử lại" đang giữ tiêu điểm, tiêu điểm cũng tới đúng chỗ đó; nếu tiêu điểm ở nơi khác thì giữ nguyên.
- **AC4. Đã tải.** Danh sách rỗng thật thì mới hiện "Chưa có sản phẩm trong danh mục". Có sản phẩm nhưng không khớp bộ lọc thì hiện "Chưa tìm thấy món phù hợp." Số đếm ghi "{n} sản phẩm" ở vùng `role="status"`. Tìm, lọc, sắp xếp, phân trang vẫn tại chỗ, không đổi URL.
- **AC5. Tải lại khi đã có danh sách.** Trong lúc tải lại không chớp về trạng thái chờ. Tải lại lỗi thì danh sách cũ, bộ lọc và trang đang xem còn nguyên, thông báo đầu trang có "Thử lại"; tra lịch vẫn gửi `availability.check` và dùng được. Thêm một món vào giỏ sau lần tải lỗi đó, rồi tải lại thành công hoặc mở lại trang: món vẫn trong giỏ, và không có câu báo thiết bị không lưu được.
- **AC6. Thứ tự.** Lần tải bắt đầu sau cùng quyết định kết quả. Lần cũ về muộn, dù thành công hay lỗi, không đổi danh sách, lỗi hay trạng thái chờ. Test điều khiển thứ tự phản hồi cho ba trường hợp: cũ thành công về sau mới thành công, cũ lỗi về sau mới thành công, cũ thành công về trong khi lần mới còn chờ. Rời trang thì phản hồi về muộn không gây cập nhật hay cảnh báo.
- **AC7. Giảm chuyển động.** Với `prefers-reduced-motion: reduce`, biểu tượng chờ của nút tra lịch đứng yên nhưng chữ "Đang tải…" hoặc "Đang kiểm tra…" vẫn hiện; khung chờ và phần mở kết quả tra lịch không có hiệu ứng, ở cả hai trang. Khi không giảm chuyển động thì biểu tượng vẫn xoay.
- **AC8. Kết quả ở `/availability`.** Phần đầu kết quả có tiêu đề và nút "Đóng" cùng hàng khi đủ chỗ, xuống dòng gọn khi hẹp, có đường ngăn. Nút "Đóng" có viền, trạng thái rê chuột, viền focus thấy rõ và vùng bấm cao ít nhất 44 px. Mỗi thẻ có nhãn "Còn trống theo lịch đã chọn" đọc được trên ảnh, không đè nút tim. Kết quả ở `/products` không đổi bố cục, trừ vùng bấm của nút "Đóng".
- **AC9. Đóng kết quả.** Bấm "Đóng" bằng chuột hoặc bàn phím thì kết quả ẩn, ngày và loại sản phẩm còn nguyên, tiêu điểm về nút "Kiểm tra lịch thuê". Trên điện thoại ở `/products`, nếu form đang thu gọn thì tiêu điểm về nút mở form.
- **AC10. Test và cổng.** Có test giao diện cho AC1 đến AC6 và AC9; test AC1, AC2, AC5, AC6 đỏ trên `7dc1c26`. Test cũ của tra lịch (chờ danh sách, báo lỗi danh sách rồi tải lại) vẫn đạt. `format:check`, `lint`, `npm test`, `test:server`, `build`, `test:smoke` đạt. UAT trên trình duyệt ở 390 và 1440 px, chuột và bàn phím, không tràn ngang; AC7 và AC8 kiểm trên trình duyệt vì jsdom không tính CSS.

Trùng với BL-21: chỉ hai chuỗi của danh mục mà hạng mục này buộc phải sửa, là số đếm (`look`, `looks`, chỉ dùng ở `catalog.tsx:511`) và câu danh mục trống (`catalog.tsx:592`). Phần còn lại của BL-21 không làm ở đây. Các câu có chữ "mẫu" giữ nguyên.

Ngoài phạm vi: BL-23, BL-24, thứ tự tải phiên khách, và trang chủ, trang chi tiết vốn đọc danh sách từ server.

Giới hạn: danh sách cũ còn hiện sau khi tải lại lỗi có thể thiếu thay đổi mới của shop. Tra lịch, báo giá và gửi yêu cầu vẫn kiểm tra ở server.

Câu hỏi cho chủ shop: không có câu nào chặn hạng mục này.

### BL-22: tiêu chí nghiệm thu

Quy tắc và UAT: `docs/feature.md`, mục "Nhiều khách gửi yêu cầu cùng lúc".

Phạm vi: `POST /api/v1/me/orders` (`orders.create`) và `POST /api/v1/availability/quotes` (`availability.quote`); `src/server/db/transaction.ts`, `src/server/http/handler.ts`, `src/lib/translations/vi.json` và test. Không migration, không đổi bảng, đường dẫn, dữ liệu gửi lên hay phản hồi thành công. Không sửa `src/components/admin`, `src/app/admin`.

Hàm `serializable` dùng chung, nên các thao tác ghi sau của Admin cũng được thử lại nhiều hơn và đổi câu báo khi vẫn trùng: chuyển trạng thái đơn, lưu sản phẩm, lưu và gỡ khóa lịch, duyệt feedback, sửa quyền nhân viên, ghi nhận ảnh sản phẩm đã tải. Phía khách còn có sửa hồ sơ, gửi đánh giá và ảnh đánh giá.

Tái hiện trên `bb42292` (PostgreSQL 16.16 tạm, tối đa 10 kết nối, gọi thẳng `handleRentalRequest`, 20 lượt mỗi dòng, kho đủ đồ):

| Trường hợp gửi cùng lúc                   | 200 | 409 sai | 503 |
| ----------------------------------------- | --- | ------- | --- |
| 2 khách, cùng sản phẩm                    | 40  | 0       | 0   |
| 4 khách, cùng sản phẩm                    | 60  | 20      | 0   |
| 8 khách, cùng sản phẩm                    | 100 | 60      | 0   |
| 16 khách, cùng sản phẩm                   | 124 | 196     | 0   |
| 8 khách, 8 sản phẩm khác nhau             | 85  | 61      | 14  |
| 1 khách, 8 báo giá khác nhau              | 127 | 33      | 0   |
| 1 khách, cùng khóa chống trùng, gửi 8 lần | 160 | 0       | 0   |

Có sẵn 3.000 đơn thì vẫn vậy: 7 trong 96 yêu cầu trả 503 ở trường hợp khác sản phẩm. Khi 3 đơn, 3 báo giá, 3 tra lịch và 3 lượt duyệt chạy cùng lúc (15 lượt), 9 trong 45 lượt duyệt và 7 trong 45 đơn trả 409. Chỉ báo giá hoặc chỉ tra lịch chạy cùng lúc thì không lỗi. Không có lần nào đặt trùng hay duyệt quá số lượng.

Nguyên nhân:

- **503.** Mọi lỗi đều là PostgreSQL `40001`. Khi xung đột chỉ lộ ra lúc `COMMIT`, Prisma ném `DriverAdapterError` có `cause.kind` là `TransactionWriteConflict`, không phải `P2034`. `transaction.ts:17-19` chỉ nhận `PrismaClientKnownRequestError` nên không thử lại, còn `handler.ts` coi là lỗi lạ.
- **409.** `transaction.ts:20-21` chỉ thử 3 lần, chờ cố định 25 rồi 50 ms, nên các yêu cầu thua cùng lúc lại đụng nhau. Hết lượt thì khách thấy câu "Vui lòng làm mới", trong khi làm mới làm mất địa chỉ đang nhập.
- **Đã loại trừ.** Không gặp hết thời gian chờ kết nối hay giao dịch (`P2028`), và bảng hạn mức `RateLimitBucket` không gây lỗi nào. Chỉ có 1 kết nối thì các giao dịch chạy lần lượt và không lỗi; 3 kết nối vẫn lỗi.
- **Cảnh báo của `pg`** ("client.query() when the client is already executing a query") không liên quan. Nó đến từ các truy vấn chạy song song trong một giao dịch, thư viện tự xếp hàng. Chỉ thành vấn đề khi lên `pg` 9; `Promise.all` trong `stock.ts` có thể là một nguồn, nên kiểm lại khi nâng cấp.

Thử nghiệm ngoài source (tối đa 8 lần, chờ ngẫu nhiên tăng dần, nhận cả lỗi lúc `COMMIT`): mọi trường hợp trên thành công, kể cả 16 khách, chậm nhất khoảng 1 giây, dùng nhiều nhất 7 lần.

Tiêu chí:

- **AC1. Nhận đúng xung đột.** `serializable` thử lại khi giao dịch bị hủy vì xung đột, dù lỗi đến dạng `P2034` hay `DriverAdapterError` có `cause.kind` là `TransactionWriteConflict`. Lỗi khác của `DriverAdapterError` không được thử lại. Có test trong `test:server` cho cả ba, đỏ trên `bb42292` ở trường hợp lỗi lúc `COMMIT`.
- **AC2. Thử lại có giới hạn.** Xung đột được chạy tối đa 8 lần, chờ ngẫu nhiên và tăng dần, không bắt đầu lần mới khi đã quá 5 giây từ lần đầu. Trùng khóa duy nhất (`P2002`) giữ tối đa 3 lần như cũ. Lỗi nghiệp vụ (`ApiError`) không thử lại. Mức `Serializable` và thứ tự khóa giữ nguyên.
- **AC3. Gửi cùng lúc.** Test integration qua `handleRentalRequest`, tối đa 10 kết nối, kho đủ đồ, mỗi trường hợp ít nhất 10 lượt: 8 khách cùng sản phẩm, 8 khách khác sản phẩm, và 1 khách với 8 báo giá. Mọi yêu cầu trả 200, mỗi báo giá có đúng một đơn `pending`. Test đỏ trên `bb42292`. Với 16 khách thì chỉ được có 200 hoặc phản hồi ở AC6.
- **AC4. Chống trùng.** Gửi 8 lần cùng khóa và cùng dữ liệu: mọi phản hồi 200 cùng một mã đơn, DB có một đơn, một `AuditEvent` tạo đơn và một `IdempotencyRecord`. Cùng báo giá nhưng 8 khóa khác nhau: một 200, còn lại 409 "This quote already belongs to an order." Cùng khóa nhưng khác dữ liệu vẫn 409.
- **AC5. Tồn kho.** Sản phẩm có 1 món, 4 đơn `pending` trùng ngày: tạo được cả 4 vì đơn chờ không giữ tồn. Duyệt cả 4 cùng lúc thì đúng một đơn `confirmed`, còn lại bị từ chối vì hết đồ. Chạy lẫn gửi đơn, báo giá, tra lịch và duyệt: tổng lượng `confirmed` trong mọi ngày không vượt số lượng, và không có 5xx khi kho đủ đồ.
- **AC6. Hết lượt thử.** Xung đột vẫn còn sau AC2 thì API trả 503, mã `UNAVAILABLE`, câu "Many requests are being processed. Please send again." cho mọi thao tác dùng `serializable`, cả hai dạng lỗi ở AC1. Không ghi gì vào DB. Có đúng một dòng log theo quy tắc sẵn có, không chứa câu lỗi gốc. `P2002`, `P2025` và sai `version` vẫn trả 409 như cũ.
- **AC7. Khách gửi lại an toàn.** `vi.json` có câu "Đang có nhiều yêu cầu cùng lúc. Vui lòng bấm gửi lại." Test giao diện: `orders.create` trả lỗi AC6 thì câu này hiện trong `role="alert"`; ngày, ghi chú, cách nhận, địa chỉ và báo giá còn nguyên; nút gửi bấm lại được; lần bấm sau dùng cùng `Idempotency-Key` và thành công.
- **AC8. Không hồi quy.** Origin, CSRF, quyền, hạn mức và `version` giữ nguyên; thử lại trong server không trừ thêm hạn mức. `format:check`, `lint`, `npm test`, `test:server`, `test:integration`, `build`, `test:smoke` đạt. Test mới làm `test:integration` dài thêm không quá 30 giây, chạy 3 lần liên tiếp đều đạt.

Rủi ro và giới hạn:

- Lúc đông, một yêu cầu có thể chờ lâu hơn trước và giữ kết nối nhiều lần. Đo được khoảng 1 giây với 16 yêu cầu; chưa đo trên Vercel hay DB vận hành. Mốc 5 giây chỉ chặn việc bắt đầu lần mới; lần đang chạy vẫn theo giới hạn giao dịch 10 giây.
- Mã chạy trong giao dịch phải chỉ làm việc với DB, vì có thể chạy tới 8 lần. Hiện ảnh sản phẩm được tải lên trước khi vào giao dịch.
- Hạ mức cách ly xuống `ReadCommitted` cũng hết lỗi trong thử nghiệm và nhanh hơn, nhưng cần rà lại từng thao tác ghi dùng chung với Admin. Không làm ở đây.

Câu hỏi cho chủ shop: không có câu nào chặn hạng mục này.

### BL-24: tiêu chí nghiệm thu

Gộp BL-23, BL-25 và BL-26 vì cùng một quy tắc ở khu khách. Quy tắc và UAT: `docs/feature.md`, mục "Lỗi tải và lỗi gửi không làm mất chỗ đang dùng".

Phạm vi: `/cart`, `/wishlist`, form yêu cầu thuê, các form khách gửi lỗi, trang lỗi, trang 404, cuộn ở `/products`. Contract `catalog.list`, `availability.quote`, `orders.create` giữ nguyên; không đổi service, bảng, URL hay khóa `rental-store.selection.v1`. Không sửa `src/components/admin`, `src/app/admin` và hành vi của Admin. Ưu tiên câu đã có trong `vi.json` vì PR 13 đang sửa file này.

Đối chiếu trên `c54c9cd` (đọc source):

- **BL-24 đúng.** `rental-bag.tsx:36` và `saved-looks.tsx:17` chỉ xem `ready` của lựa chọn, mà `selection-provider.tsx:76` chỉ đọc thiết bị sau khi có danh sách. Cùng lỗi: dòng "Đang tải lựa chọn" (`SelectionNotice`) ở hai trang, và số trên liên kết giỏ trong menu tài khoản (`BagCount`). Dữ liệu trên thiết bị không bị ghi khi chưa có danh sách.
- **Cùng loại ở trang chi tiết.** Form yêu cầu thuê tìm tên món trong danh sách chung (`rental-request.tsx:66-76`), nên khi danh sách lỗi thì mục "Sản phẩm đã chọn" có tiêu đề mà trống.
- **BL-25 đúng.** `not-found.tsx` dùng `recovery-main`, `error.tsx` không có `id`. Thêm: `(store)/error.tsx` dùng `reset`, chỉ vẽ lại mà không tải lại dữ liệu server. Tài liệu Next.js 16.5.3 khuyên dùng `retry`.
- **BL-26 đúng.** Nút và ô nhập bị `disabled` khi đang xử lý, nên trình duyệt bỏ tiêu điểm. Cùng cách làm ở "Kiểm tra lịch thuê" trong form, tra lịch nhanh, đăng nhập, lưu liên hệ và gửi đánh giá.
- **BL-23 đúng.** `catalog.tsx:218,241-244`, `products.css:1307`. Cùng lỗi ở bảng bộ lọc trên điện thoại: `products.css:1147,1164,1179`.

Tiêu chí:

- **AC1. Tải lỗi lần đầu.** `/cart` và `/wishlist` hiện "Chưa tải được danh sách sản phẩm." và nút "Thử lại" ngay tại vùng nội dung. Không còn chữ "Đang tải…" nào ở hai trang, không có số món, không có câu giỏ trống hay yêu thích trống, dù thiết bị có món đã lưu hay không. Menu tài khoản không ghi số 0 hay "Đang tải giỏ thuê". Lý do lỗi chỉ đọc một lần, ở thông báo đầu trang (`role="alert"`). Lỗi chứa `PRIVATE` không lộ ra.
- **AC2. Thử lại.** Bấm thì về trạng thái đang tải; lỗi tiếp thì về AC1; thành công thì hiện đúng các món đã lưu. Danh sách đã tải mà không có món nào được lưu thì mới hiện câu trống. Tải lại tự động khi quay lại cửa sổ cho cùng kết quả.
- **AC3. Không mất món.** Từ lúc mở trang tới khi có danh sách, qua ít nhất hai lần lỗi, chuỗi trong `localStorage` không đổi từng ký tự và không có lần ghi nào. Sau khi tải được, giỏ và yêu thích đủ món cũ. Khi đã có danh sách mà lần tải lại lỗi, hai trang vẫn hiện món, bỏ và thêm vẫn lưu được.
- **AC4. Form ở trang chi tiết.** Danh sách đang tải hoặc lỗi thì form yêu cầu thuê không hiện mục món đã chọn trống; hoặc hiện đúng tên món, hoặc ẩn cả mục. Vẫn kiểm tra lịch và gửi được.
- **AC5. Tiêu điểm sau "Thử lại" của danh sách.** Bằng Enter, chuột, hoặc khi tải lại tự động làm mất nút đang giữ tiêu điểm: nút tại vùng nội dung của `/cart`, `/wishlist` đưa tiêu điểm tới vùng đó và vẫn ở đó khi nội dung đổi từ chờ sang món hoặc lỗi; nút ở đầu trang đưa tới `main`, kể cả ở `src/app/not-found.tsx` và `src/app/error.tsx`. Không rơi về `body`. Tiêu điểm đang ở nơi khác thì giữ nguyên. Liên kết "bỏ qua tới nội dung" vẫn chạy.
- **AC6. "Thử lại" của trang lỗi.** Nút ở `(store)/error.tsx` tải lại dữ liệu từ server; hết lỗi thì trang hiện và tiêu điểm ở `store-main`.
- **AC7. Form yêu cầu thuê, `/cart` và ngăn đặt thuê.** Bấm "Kiểm tra lịch thuê" hoặc "Gửi yêu cầu thuê" bằng Enter hay chuột rồi lỗi: xử lý xong thì tiêu điểm về đúng nút hoặc ô vừa dùng, Enter lần nữa gửi lại được với cùng `Idempotency-Key`. Nếu nút vẫn bị khóa (báo giá hết hạn, hết phiên) thì tiêu điểm tới câu lỗi của form. Kiểm tra lịch thành công cũng không mất tiêu điểm; gửi thành công vẫn tới phần xác nhận đơn. Ngày, ghi chú, cách nhận, địa chỉ còn nguyên.
- **AC8. Form khách khác.** Tra lịch nhanh, đăng nhập, đăng ký, lưu liên hệ và gửi đánh giá bị lỗi: tiêu điểm về nút hoặc ô vừa dùng, dữ liệu còn nguyên.
- **AC9. Không giành tiêu điểm, không gửi trùng.** Khách đã chuyển tới chỗ khác hoặc đóng ngăn trong lúc chờ thì tiêu điểm không bị kéo về. Bấm hoặc Enter nhiều lần khi đang xử lý chỉ có một yêu cầu.
- **AC10. Giảm chuyển động.** Với `prefers-reduced-motion: reduce`, đổi bộ lọc và đổi trang ở `/products` cuộn ngay tới đúng chỗ; form chọn ngày và bảng bộ lọc trên điện thoại mở không có hiệu ứng. Khi không bật thì cuộn mượt và hiệu ứng như cũ.
- **AC11. Test và cổng.** Có test giao diện cho AC1 đến AC9; test AC1, AC5 (trang 404, trang lỗi) và AC7 đỏ trên `c54c9cd`. jsdom không bỏ tiêu điểm khi nút bị `disabled`, nên AC7 đến AC9 phải kiểm thêm trên trình duyệt thật, và test phải mô phỏng việc mất tiêu điểm. `format:check`, `lint`, `npm test`, `test:server`, `build`, `test:smoke` đạt. UAT ở 390 và 1440 px, không tràn ngang.

Nếu PR quá lớn để đọc trong một summary, tách AC8 trước, rồi AC10.

Rủi ro: `useApiAction` (`src/components/api-actions.ts`) dùng chung với Admin, nên sửa ở đó sẽ đổi cả Admin; cần cách chỉ áp dụng cho khu khách. Đưa tiêu điểm tới vùng `role="alert"` có thể làm trình đọc màn hình đọc câu lỗi hai lần, nên chỉ dùng khi nút bị khóa.

Ngoài phạm vi: BL-27, BL-28, BL-29. Nút "Thử lại" riêng của `src/app/error.tsx`: khi thành công cả trang bị thay, và trang này chỉ hiện khi layout của khu khách lỗi.

Câu hỏi cho chủ shop: không có câu nào chặn hạng mục này.

### BL-28: tiêu chí nghiệm thu

Gộp BL-29 và BL-50 vì cùng một quy tắc: app giữ điều đã biết và chỉ hiện dữ liệu cho đúng tài khoản. Sửa BL-28 và BL-29 mà bỏ BL-50 sẽ làm dữ liệu của khách trước ở lại lâu hơn. Quy tắc và UAT: `docs/feature.md`, mục "Giữ dữ liệu khi tải lại, đúng người khi đổi tài khoản".

Phạm vi: `/cart`, ngăn đặt thuê ở `/products/[slug]`, `/account`, `/account/orders`. Contract `catalog.list`, `session.get`, `session.logout`, `availability.quote`, `orders.create`, `orders.list` giữ nguyên; không đổi service, bảng, cookie, CSRF hay khóa `rental-store.selection.v1`. Không sửa `src/components/admin`, `src/app/admin`.

Đối chiếu trên `51eea95`, dùng `ApiProvider`, `CatalogDataProvider`, `SelectionProvider` thật và sự kiện `focus` của cửa sổ, chưa kiểm trên trình duyệt:

- **BL-28 đúng.** Thêm hoặc ẩn một sản phẩm không có trong giỏ: form bị dựng lại; địa chỉ, cách nhận, báo giá, mã đơn mất; ngày còn. Danh sách không đổi thì không mất gì.
- **Món duy nhất trong giỏ bị ẩn.** Cả form và mã đơn vừa gửi biến mất.
- **Giá đổi (mới).** Giá của món trong giỏ đổi từ danh sách mới thì báo giá cũ vẫn hiện và vẫn gửi được.
- **Thiết bị không cho đọc lưu trữ (mới).** Danh sách đổi thì mất cả giỏ, vì kho lựa chọn mới bắt đầu từ trống.
- **BL-29 đúng, nhưng khác mô tả cũ.** `/account/orders` không hiện form đăng nhập mà trống hẳn, cả khi lần tải phiên đầu tiên lỗi. Ở `/cart` báo giá cũng ẩn cho tới khi tải lại được.
- **BL-50 đúng.** Sau khi A đăng xuất và sau khi B đăng nhập, địa chỉ và mã đơn của A còn trên màn hình. Nút sao chép tin nhắn dùng tên và số điện thoại trong đơn đó (`booking-confirmation.tsx`, `store-details.ts`).

Tiêu chí, phần giỏ thuê:

- **AC1. Danh sách đổi.** Ở `/cart`, danh sách mới thêm, ẩn, đổi thứ tự hoặc sửa sản phẩm không có trong giỏ: ngày, ghi chú, cách nhận, địa chỉ, báo giá, mã đơn vừa gửi và tiêu điểm còn nguyên. Không có lúc nào hiện "Đang tải…" hay câu giỏ trống. Yêu cầu đang chờ khi danh sách đổi vẫn hiện kết quả; gửi lại sau lỗi dùng cùng `Idempotency-Key`.
- **AC2. Món trong giỏ bị ẩn.** Món đó rời giỏ, báo giá cũ mất, form còn nguyên phần đã nhập và nói cần kiểm tra lịch lại. Hết món thì hiện câu giỏ trống, nhưng xác nhận đơn vừa gửi vẫn còn; có món trở lại thì phần đã nhập vẫn còn.
- **AC3. Món trong giỏ đổi thông tin.** Tên, giá hoặc số ngày mỗi block của món đã báo giá đổi thì không gửi được bằng báo giá cũ, kể cả báo giá về sau khi danh sách đổi. Form nói cần kiểm tra lịch lại, và kiểm tra xong thì gửi được. Lần tải danh sách đầu tiên hoặc lần tải lại lỗi không tính là đổi. Đơn đã gửi không đổi.
- **AC4. Lựa chọn trên thiết bị.** Danh sách đổi không tự ghi `localStorage`. Thêm và bỏ món ngay sau khi danh sách đổi vẫn được lưu. Đồng bộ giữa hai tab vẫn chạy. Khi thiết bị không cho lưu, giỏ và yêu thích trong lần mở này còn các món vẫn đang cho thuê.

Tiêu chí, phần tài khoản:

- **AC5. Tải lại phiên lỗi.** Lỗi mạng, 429, 5xx hoặc phản hồi hỏng khi đã biết khách đang đăng nhập: đơn, chữ đang tìm, liên hệ đang sửa, menu tài khoản, báo giá và form ở `/cart` còn nguyên. Hiện lỗi và nút "Tải lại tài khoản" ở `/account`, `/account/orders`, `/cart`; không hiện form đăng nhập. Khi đã biết khách chưa đăng nhập thì form đăng nhập và chữ đang nhập còn nguyên.
- **AC6. Chưa biết phiên.** Lần tải đầu tiên lỗi: hiện lỗi và "Tải lại tài khoản", không có form đăng nhập, không nói chưa đăng nhập hay chưa có đơn. `/account/orders` luôn có một trong bốn trạng thái: đang tải tài khoản, lỗi, chưa đăng nhập kèm lối tới `/account`, hoặc danh sách đơn. Ở `/account/orders`, bấm "Tải lại tài khoản" bằng Enter và thành công thì tiêu điểm tới vùng đơn.
- **AC7. Danh sách đơn.** Tìm không khớp thì nói không có đơn phù hợp và có nút xóa tìm kiếm; bấm xong tiêu điểm về ô tìm. "Chưa có phiếu thuê" chỉ hiện khi server trả danh sách trống. Đang làm mới hoặc làm mới lỗi thì các đơn đã tải vẫn hiện, kèm trạng thái chờ hoặc lỗi.

Tiêu chí, phần đúng người:

- **AC8. Đăng xuất.** Ngay khi `session.logout` thành công, kể cả khi lần tải phiên sau đó lỗi: tên, số điện thoại, đơn, báo giá, xác nhận đơn, ghi chú, cách nhận và địa chỉ không còn trong DOM và không trở lại từ bộ nhớ. Đăng xuất bị từ chối thì không báo đã đăng xuất. Ngoại lệ: `session.logout` trả 401 nghĩa là phiên đã hết, nên coi như đăng xuất xong. Lỗi từ 500 trở lên hoặc không có phản hồi thì chưa rõ kết quả: ẩn dữ liệu riêng tư, báo cho tab khác và kiểm lại; chỉ hiện lại khi xác nhận khách vẫn đang đăng nhập.
- **AC9. Phiên hết hạn.** Mọi 401 trừ 401 của `session.logout` (xem AC8), gồm 401 từ `session.get`, và `session.get` trả hồ sơ trống: dữ liệu tài khoản, đơn, báo giá, xác nhận đơn mất ngay, hiện lối đăng nhập. Ngày, ghi chú, cách nhận và địa chỉ đang nhập còn, theo quy tắc đã duyệt ở BL-02 và BL-24. Cùng khách đăng nhập lại thì gửi tiếp được: báo giá chưa gửi thành công hiện lại và gửi lại dùng cùng `Idempotency-Key`, nên không tạo đơn thứ hai. Báo giá hết hạn hoặc sản phẩm đã đổi thì kiểm tra lịch lại. Báo giá và khóa này không trở lại cho khách khác hoặc sau khi đăng xuất. Ngoại lệ: khách đăng xuất ở tab khác mà tab này chưa hề thấy, rồi chính khách đó đăng nhập lại, thì tab này có thể hiện lại dữ liệu của chính họ.
- **AC10. Khách khác.** Tài khoản đổi sang mã khác, kể cả đổi từ tab khác: không còn đơn, xác nhận, báo giá, ghi chú, cách nhận, địa chỉ hay ô liên hệ của khách trước, không có khung hình nào hiện lẫn. Nội dung khách vãng lai nhập trước khi đăng nhập vẫn được giữ; nội dung nhập khi chưa biết phiên thì mất nếu tab khác đã đổi tài khoản trước lần kiểm thành công đầu tiên, hoặc nếu trình duyệt chặn hay không ghi được dấu hiệu giữa các tab nên không loại trừ được việc đó. Giỏ và yêu thích là lựa chọn của thiết bị nên giữ nguyên.
- **AC11. Phản hồi về muộn.** Kết quả `orders.create`, `orders.list`, `availability.quote`, `profile.update` hoặc `session.get` của khách trước về sau khi đăng xuất hay đổi tài khoản không hiện ra và không khôi phục phiên. Đơn có `customerId` khác hồ sơ đang hiện thì không được hiện.
- **AC12. Lỗi mà không chắc còn đúng người.** Chỉ giữ dữ liệu theo AC5 khi không có dấu hiệu tài khoản đã đổi. Tab khác đã đăng nhập hoặc đăng xuất, đăng nhập xong mà tải phiên lỗi, 403 rồi tải phiên lỗi, hoặc trình duyệt không cho kiểm tra dấu hiệu giữa các tab: ẩn dữ liệu riêng tư và hiện lỗi như AC6. Dấu hiệu lưu trên thiết bị không chứa mã khách, tên, email hay token. Kiểm bằng hai tab thật.
- **AC13. Test và cổng.** Test giao diện dùng provider thật cho AC1 đến AC12; test của AC1, AC2, AC3, AC5, AC6, AC7, AC8, AC10 đỏ trên `51eea95`. Lỗi có chuỗi `PRIVATE` không lộ ra. `format:check`, `lint`, `npm test`, `test:server`, `build`, `test:smoke` đạt. UAT trên trình duyệt ở 390 và 1440 px bằng chuột và bàn phím, không tràn ngang.

Nếu PR quá lớn để đọc trong một summary, tách AC7 trước. Không tách AC8 đến AC12 khỏi AC1 và AC5.

Rủi ro: giữ hồ sơ khi lỗi là chỗ dễ lộ dữ liệu nhất, nên người duyệt code cần xem kỹ AC8 đến AC12. Server vẫn là nơi quyết định quyền: cookie và mã CSRF không khớp thì thao tác ghi bị từ chối. PR 17 đang mở và sửa `vi.json`, `tests/error-messages.test.jsx`, `docs/feature.md`, file này: dùng câu sẵn có trước, đặt câu mới cạnh câu liên quan, thêm test ở file khác.

Giới hạn: giá đổi sau khi báo giá mà trang chưa tải lại danh sách thì server vẫn nhận báo giá còn hạn, như hiện nay. Sau 401, người dùng chung máy còn thấy phần đang nhập cho tới khi có người đăng nhập tài khoản khác hoặc tải lại trang.

Ngoài phạm vi: BL-27 (tiêu điểm sau đăng nhập, đăng xuất, lưu liên hệ, đánh giá, lịch từng mẫu), giỏ riêng cho từng tài khoản.

Câu hỏi cho chủ shop: không có câu nào chặn hạng mục này.

### BL-51: tiêu chí nghiệm thu

Gộp phần trong một tab của BL-52. Quy tắc và UAT: `docs/feature.md`, mục "Gửi yêu cầu bị mất phản hồi và đăng xuất chậm".

Phạm vi: `/cart`, ngăn đặt thuê ở `/products/[slug]`, `/account`, `/account/orders`. Contract `orders.create` (`POST /api/v1/me/orders`) thêm trường không bắt buộc `unansweredQuoteIds`. Service `order-service.ts`; bảng `RentalQuote`, `QuoteLine`, `RentalOrder`, không migration. Không sửa `src/components/admin`, `src/app/admin`, `src/server/auth`, cookie, CSRF.

Đối chiếu trên `30da4fe`, dùng provider thật và handler thật với PostgreSQL 16 tạm:

- Mất phản hồi, kiểm tra lịch lại rồi gửi: khóa mới, báo giá mới, hai đơn `pending`. Rời `/cart` rồi quay lại cũng vậy; câu lỗi cũng mất.
- Mất phản hồi, sửa ghi chú rồi gửi bằng báo giá cũ: 409 "This quote already belongs to an order.", không nói mã đơn, và câu tiếng Việt khuyên kiểm tra lịch lại, tức là dẫn khách tới đơn thứ hai.
- Gửi lại nguyên nội dung với cùng khóa: vẫn một đơn.

Quyết định: đặt quy tắc ở server, app chỉ nhớ mã báo giá đã gửi.

- **Chỉ ở app, gửi lại cùng khóa:** chắc chắn, nhưng nếu lần đầu chưa tới server thì tạo đơn theo ngày hoặc món khách vừa bỏ.
- **Chỉ ở app, tìm trong danh sách đơn:** đơn trả cho khách không có mã báo giá nên phải đoán theo nội dung. Lần gửi đầu còn đang chạy thì chưa thấy đơn, vẫn thành hai đơn.
- **Server tự chặn đơn giống nhau:** chặn nhầm khách cố ý đặt hai đơn.
- **Chọn:** lần gửi sau kèm `unansweredQuoteIds`. Bản thử trong thư mục tạm chạy 180 cặp gửi cùng lúc: cặp nào cũng có đúng một đơn; 48 test integration cũ vẫn đạt.

Tiêu chí, phần server:

- **AC1. Đã có đơn.** Báo giá đang gửi, hoặc một báo giá trong `unansweredQuoteIds`, của chính khách đã có đơn: trả 409 `CONFLICT` kèm `fields.orderId`. Không tạo đơn, audit, thông báo hay bản ghi idempotency; không đổi báo giá nào. Gửi lại cùng khóa và cùng nội dung vẫn trả đơn cũ với 200. Kiểm tra này chạy trước kiểm tra hạn báo giá, giá và tồn.
- **AC2. Chưa có đơn.** Tạo đơn mới và làm các báo giá trong danh sách không bao giờ dùng được nữa, cùng một giao dịch. Tạo đơn lỗi thì các báo giá cũ còn nguyên. Lần gửi cũ tới sau bị từ chối và không tạo đơn, kể cả khi server nhận yêu cầu đó trước.
- **AC3. Cùng lúc.** Test integration gửi cùng lúc lần cũ và lần mới, ít nhất 25 cặp có độ trễ khác nhau: mỗi cặp có đúng một đơn, không có 5xx. Báo giá được khóa theo thứ tự ổn định, trước khi khóa sản phẩm.
- **AC4. Đúng chủ và đúng dữ liệu.** Mã báo giá của khách khác hoặc không tồn tại bị bỏ qua: không lộ mã đơn, không bị xóa, không cản tạo đơn. Tối đa 20 mã; quá số đó, sai kiểu hoặc trường lạ thì 400. Thiếu trường này thì như hiện nay.

Tiêu chí, phần gửi yêu cầu:

- **AC5. Không thành hai đơn.** Sau khi mất phản hồi (`NETWORK`, `TIMEOUT`, 5xx, phản hồi hỏng) hoặc rời trang khi đang gửi, mọi lối sau chỉ có đơn đầu: kiểm tra lịch lại; sửa ghi chú; đổi ngày hoặc món; rời `/cart` rồi quay lại; gửi từ ngăn đặt thuê. Mất phản hồi nhiều lần liên tiếp cũng vậy. Gửi lại nguyên nội dung vẫn dùng cùng `Idempotency-Key`.
- **AC6. Nói rõ.** Khi nhận AC1, app hiện trong vùng `role="status"`: shop đã nhận yêu cầu trước, mã đơn, ngày, trạng thái thật của đơn (không ghi chờ duyệt khi đơn đã đổi trạng thái), yêu cầu vừa rồi chưa được gửi, và muốn gửi thêm thì kiểm tra lịch lại. Không hiện thông báo gửi thành công. Tiêu điểm tới vùng này; phần đang nhập còn nguyên. Không tải được chi tiết đơn thì vẫn nói các ý trên với mã đơn và có liên kết `/account/orders`.
- **AC7. Đơn thứ hai cố ý.** Sau AC6, hoặc sau khi xác nhận đơn đã hiện, kiểm tra lịch rồi gửi thì tạo đơn mới dù nội dung giống hệt; không bị hỏi hay chặn thêm. Bấm đúp nút gửi ở AC6 không tạo đơn thứ hai.
- **AC8. Chưa tới server.** Lần đầu không tới server thì lần gửi sau tạo đúng một đơn theo nội dung mới, không báo có đơn trước.
- **AC9. Đúng người.** Đăng xuất thành công ở tab này hoặc khách khác đăng nhập thì danh sách bị quên và không gửi kèm cho khách sau. 401, đăng xuất ở tab khác hoặc đăng xuất không rõ kết quả rồi cùng khách đăng nhập lại thì vẫn nhớ. Danh sách không ghi vào `localStorage` hay `sessionStorage`. AC8 đến AC12 của BL-28 vẫn đạt.

Tiêu chí, phần tài khoản:

- **AC10. Đăng xuất chậm.** Đăng nhập hoặc đăng ký khi `session.logout` của tab này chưa có kết quả: form báo đang xử lý, yêu cầu đăng nhập chỉ gửi sau khi đăng xuất xong, lỗi hoặc hết giờ, và chỉ gửi một lần. Kết quả đăng xuất 204, 401, 504 hoặc hết giờ đều cho khách vào được. Đăng nhập thành công rồi thì không còn "Đã đăng xuất", kể cả khi lần tải phiên sau đó lỗi. Đăng xuất không bị hủy giữa chừng.
- **AC11. Tìm đơn.** Ô tìm chỉ có khoảng trắng hiện đủ đơn. Mã, tên hoặc trạng thái có khoảng trắng hai đầu vẫn khớp. Chữ trong ô không tự đổi.
- **AC12. Test và cổng.** Test giao diện dùng provider thật cho AC5 đến AC11 và test integration cho AC1 đến AC4; test của AC1, AC5, AC6, AC10, AC11 đỏ trên `30da4fe`. Câu mới có trong `vi.json`. `format:check`, `lint`, `npm test`, `test:server`, `test:integration`, `build`, `test:smoke` đạt. UAT trên trình duyệt ở 390 và 1440 px bằng chuột và bàn phím, không tràn ngang.

Lưu ý khi làm, thấy từ bản thử: không làm báo giá hết hạn bằng cách lùi `expiresAt`. Ràng buộc `quote_dates_money` của DB từ chối, và yêu cầu đến trước đang chờ vẫn dùng giờ cũ để so. Xóa báo giá chưa có đơn thì đạt AC2; `QuoteLine` xóa theo.

Giới hạn: tải lại trang (BL-53) và hai tab (BL-54). Nếu shop đã xác nhận đơn đầu và món đó hết, bước kiểm tra lịch báo hết đồ trước khi khách biết đơn đầu đã tới.

Câu hỏi cho chủ shop: không có câu nào chặn hạng mục này. BL-54 cần chủ shop duyệt phạm vi xác thực.

### BL-53: tiêu chí nghiệm thu

Quy tắc và UAT: `docs/feature.md`, mục "Gửi yêu cầu bị mất phản hồi và đăng xuất chậm".

Phạm vi: `/cart`, ngăn đặt thuê ở `/products/[slug]`. App: `customer-account.ts`, `booking-confirmation.tsx`, `rental-request.tsx`. Server: chỉ câu trả lời khi gửi lại cùng khóa của `orders.create` (`order-service.ts`, `unit-of-work.ts`). Contract, bảng, cookie và CSRF giữ nguyên, không migration. Không sửa `src/components/admin`, `src/app/admin`, `src/server/auth`.

Đối chiếu trên `c6937df`, bản build thật, Chromium và PostgreSQL 16 tạm. Server đã có đơn đầu, sau đó khách nhập lại, kiểm tra lịch rồi gửi:

- Tải lại sau khi mất phản hồi, tải lại khi đang gửi, đóng trang rồi mở trang mới, hoặc gửi từ tab thứ hai: hai đơn, không có câu báo đơn trước.
- Đăng xuất rồi cùng khách đăng nhập lại: hai đơn, đúng giới hạn đã ghi ở BL-51.
- Gửi lại y nguyên sau khi đơn đã `confirmed`: màn hình vẫn ghi "Chờ shop duyệt". `mutation` trả bản lưu của lần đầu, và `booking-confirmation.tsx` ghi cứng câu này.

Quyết định: lưu mã báo giá đã gửi trong `localStorage`, dùng lại nguyên quy tắc server của BL-51.

- **Chỉ ở server, tìm đơn chờ gần đây của khách:** server không biết khách đã thấy đơn đó chưa, nên báo nhầm khách cố ý đặt đơn thứ hai, và không chặn được lần gửi cũ còn trên đường. Muốn biết thì phải thêm bước xác nhận đã xem; trang mở từ trước không gửi bước này.
- **`sessionStorage`:** mất khi đóng trang và không thấy ở tab khác.
- **Lưu kèm mã khách, hoặc lưu cả yêu cầu:** để lại dữ liệu của khách trên máy dùng chung.
- **Chọn:** chỉ lưu mã báo giá và thời điểm gửi. Mã này không mở được báo giá hay đơn, và server bỏ qua mã không thuộc khách đang đăng nhập (AC4 của BL-51). Bản thử trong thư mục tạm: bốn trường hợp ở dòng đầu còn đúng một đơn, đơn thứ hai cố ý sau đó vẫn tạo được.

Tiêu chí, phần nhớ lần gửi:

- **AC1. Không thành hai đơn.** Sau khi mất phản hồi hoặc trong lúc đang gửi, mỗi lối sau chỉ có đơn đầu và hiện câu báo ở AC6 của BL-51: tải lại trang; đóng trang rồi mở trang mới; gửi từ tab khác đã mở sẵn; phiên hết hạn, tải lại rồi cùng khách đăng nhập lại. Mã được lưu trước khi yêu cầu rời trình duyệt.
- **AC2. Chưa tới server.** Lần đầu không tới server, tải lại rồi gửi: đúng một đơn theo nội dung mới, không báo có đơn trước.
- **AC3. Đơn thứ hai cố ý.** Mã rời thiết bị khi mã đơn đã hiện trên trang. Sau đó tải lại hoặc sang tab khác, kiểm tra lịch rồi gửi thì tạo đơn mới, không có câu báo. Phản hồi về khi khách đã rời form thì chưa tính là đã hiện.
- **AC4. Chỉ lưu mã.** Khóa mới có phiên bản, mỗi mục chỉ có mã báo giá và thời điểm gửi. Không có mã khách, tên, số điện thoại, email, ghi chú, địa chỉ, ngày, món, mã đơn hay khóa chống gửi trùng. Hết mục thì xóa khóa.
- **AC5. Đúng người.** Đăng xuất xong ở tab này (204 hoặc 401) thì xóa cả khóa. Đăng xuất chưa rõ kết quả hoặc phiên hết hạn thì giữ. Khi trang thấy tài khoản đổi sang khách khác, trang bỏ các mã nó đã gửi cho khách trước và không đụng mã do tab khác lưu. Khách khác đăng nhập sau khi tải lại: có đúng một đơn của mình, không thấy mã đơn hay nội dung nào của khách trước, kể cả khi mã cũ được gửi kèm.
- **AC6. Giới hạn danh sách.** Mục quá 7 ngày bị bỏ qua và bị xóa ở lần ghi kế tiếp. Mỗi lần gửi kèm tối đa 20 mã mới nhất, không lặp, không có mã đang gửi, gồm cả mã trong bộ nhớ của trang. Dữ liệu hỏng, sai kiểu hoặc mã server sẽ từ chối thì bị bỏ qua, không làm hỏng lần gửi.
- **AC7. Thiết bị không cho lưu.** Bộ nhớ bị chặn hoặc đầy, khi đọc, ghi hoặc xóa: gửi vẫn chạy, không có lỗi mới, và trong lần mở trang vẫn đúng như BL-51.

Tiêu chí, phần trạng thái đơn:

- **AC8. Trạng thái thật.** Gửi lại cùng khóa và cùng nội dung sau khi shop đổi trạng thái: server trả 200 với cùng mã đơn và trạng thái hiện tại theo cách khách được xem (`cleaning` hiện "Đã trả"); không có thêm đơn, audit, thông báo hay bản ghi idempotency. Màn hình hiện trạng thái đó, không còn câu nào nói đang chờ duyệt. Đơn còn `pending` thì hiện như cũ. Các thao tác khác dùng `mutation` không đổi.
- **AC9. Test và cổng.** Test giao diện với provider thật cho AC1 đến AC8, dựng lại provider để thay cho tải lại trang, và test integration cho AC8. Test của AC1 và AC8 đỏ trên `c6937df`. Sáu test "BL-51 AC9" chỉ bỏ câu kiểm tra không có mã báo giá trong bộ nhớ thiết bị, thay bằng AC4 và AC5; danh sách gửi kèm trong các test đó giữ nguyên. `format:check`, `lint`, `npm test`, `test:server`, `test:integration`, `build`, `test:smoke` đạt. UAT trên trình duyệt ở 390 và 1440 px bằng chuột và bàn phím, không tràn ngang.

Lưu ý khi làm:

- Đọc lại thiết bị ngay trước mỗi lần ghi, và chỉ thêm hoặc bỏ đúng mã liên quan. Ghi đè bằng danh sách trong bộ nhớ sẽ xóa mã của tab khác.
- Đơn trả lại ở AC8 phải qua `mapCustomerOrder`; `mapOrder` để lộ `cleaning`. Hàm trong `serializable` có thể chạy nhiều lần, nên không dùng biến bên ngoài để đoán đây là lần gửi lại.

Giới hạn: tab khác còn nhớ một mã đã được trả lời thì có thể báo đơn trước thêm một lần. Sau khi tải lại, app không biết mã đã lưu của ai: khách khác gửi xong thì mã cũ bị bỏ, và khách trước quay lại có thể gửi thành hai đơn. Đăng xuất rồi đăng nhập lại, đổi thiết bị, xóa dữ liệu trình duyệt, chặn lưu trữ hoặc quá 7 ngày cũng vậy. Trang mở từ trước khi có bản này chỉ nhớ trong bộ nhớ.

Câu hỏi cho chủ shop: không có câu nào chặn hạng mục này.

### BL-27 và BL-21: tiêu chí nghiệm thu

Quy tắc và UAT: `docs/feature.md`, mục "Tiêu điểm khi nút vừa dùng biến mất", "Chữ tiếng Việt trong khu khách" (bước 6) và "Gửi yêu cầu bị mất phản hồi và đăng xuất chậm" (bước 14).

Phạm vi: `/account`, `/account/orders`, `/cart`, `/wishlist`, `/products`, `/products/[slug]`, ngăn đặt thuê, menu điện thoại. Chỉ `src/components/store`, `site-header.tsx`, trang của các tuyến này và trang chủ (mô tả), `vi.json`, test. Contract, service, bảng, cookie không đổi. Không sửa `src/server`, `src/components/admin`, `src/app/admin`. `api-actions.ts`, `action-notice.tsx`, `ui/button.tsx` dùng chung với Admin: sửa thì hành vi Admin phải y nguyên.

Đối chiếu trên `e9d60ba`, bản build thật, Chromium, PostgreSQL 16 tạm, chỉ bàn phím. Tiêu điểm rơi về `body`:

| Thao tác                                                                                | Nơi                                                                                                               |
| --------------------------------------------------------------------------------------- | ----------------------------------------------------------------------------------------------------------------- |
| Đăng nhập, đăng ký, đăng xuất thành công                                                | `/account`, `/cart`; đăng nhập, đăng xuất cả ở `/account/orders`. Trong ngăn đặt thuê thì tiêu điểm về khung ngăn |
| Đăng nhập được nhưng tải phiên lỗi 503                                                  | `/account`                                                                                                        |
| Lưu liên hệ lần đầu (form thu lại)                                                      | `/account`, `/cart`                                                                                               |
| "Làm mới" đơn; gửi đánh giá thành công                                                  | `/account/orders`                                                                                                 |
| Báo giá hết hạn khi tiêu điểm ở nút gửi                                                 | `/cart`                                                                                                           |
| Lịch: về tháng này; "Thử lại" (lỗi tiếp hoặc được); quay lại cửa sổ khi đang ở một ngày | `/products/[slug]`                                                                                                |
| "Thêm vào giỏ thuê"                                                                     | `/products/[slug]`                                                                                                |
| "Sau" tới trang cuối, "Trước" về trang đầu                                              | `/products`                                                                                                       |
| Đóng thông báo nổi                                                                      | mọi trang khách                                                                                                   |

Sai cách khác: ở `/cart`, lưu liên hệ chậm rồi bấm "Kiểm tra lịch thuê" thì tiêu điểm bị kéo về nút "Lưu liên hệ" khi lưu xong.

Đã đúng, không sửa: đăng nhập sai, lưu liên hệ lại, lưu hoặc đăng xuất lỗi 503, phiên hết hạn khi lưu, "Tải lại tài khoản", chuyển giữa đăng nhập và đăng ký, xóa tìm kiếm, đánh giá lỗi, chọn ngày, "Cập nhật lịch trống", đóng ảnh lớn (thư viện chỉ có một ảnh, không có nút chuyển), gỡ bộ lọc, xóa từng món, món cuối và cả giỏ, bỏ yêu thích, tra lịch nhanh.

- **AC1. Tài khoản.** Đăng nhập, đăng ký, đăng xuất thành công, bằng nút hoặc Enter trong ô, ở bốn nơi trên: tiêu điểm tới vùng "Thông tin tài khoản". Đăng nhập được mà chưa tải được phiên: tới vùng đang có lỗi và "Tải lại tài khoản", kể cả ở `/account/orders`.
- **AC2. Lưu liên hệ.** Form thu lại sau khi lưu: tiêu điểm tới dòng "Sửa thông tin liên hệ". Form còn mở: tiêu điểm ở nút hoặc ô vừa dùng như hiện nay.
- **AC3. Nút hết dùng được.** "Đã có trong giỏ thuê", "Trước", "Sau", "Tháng trước", "Tháng sau": tiêu điểm ở lại nút, nút có `aria-disabled` hoặc cách tương đương, nhìn vẫn như bị khóa. Enter, Space hoặc bấm chuột lần nữa không đổi trang, tháng, giỏ và không cuộn.
- **AC4. Lịch.** "Thử lại": tiêu điểm ở vùng lịch, dù lần tải lỗi hay được. Quay lại cửa sổ: tiêu điểm giữ ở ngày đang đứng; sau khi tải mà ngày đó hết đồ hoặc lịch lỗi thì tới vùng lịch. Trong lúc tải, bấm vào ngày không đổi ngày đã chọn và trạng thái vẫn là "chưa kiểm tra". Số điểm dừng Tab của lưới ngày không tăng.
- **AC5. Đơn thuê.** "Làm mới" xong, lỗi hay được: tiêu điểm ở nút này. Đánh giá gửi xong: ở dòng trạng thái đánh giá của đúng đơn. Báo giá hết hạn khi tiêu điểm ở nút gửi: ở câu báo hết hạn.
- **AC6. Thông báo nổi.** Đóng bằng bàn phím: tiêu điểm về phần tử đứng trước khi vào thông báo nếu còn dùng được, nếu không thì `store-main`. Thông báo tự hiện không lấy tiêu điểm.
- **AC7. Không giành.** Khách đã sang chỗ khác khi đang chờ thì tiêu điểm ở nguyên đó. Có yêu cầu mới hơn đang chạy hoặc đã xong thì yêu cầu cũ không đổi tiêu điểm, cả khi `document.activeElement` là `body` vì nút mới đang khóa.
- **AC8. Chữ.** Các câu ở bảng dưới đổi đúng như ghi. Trên menu điện thoại, `/cart`, `/wishlist`, `/products` và phiếu thuê trống, chữ do ứng dụng viết không gọi chung các món là trang phục.
- **AC9. Gửi lại đơn đã đóng.** Gửi lại y nguyên khi đơn đầu đã `rejected` hoặc `cancelled`: `role="status"` có tiêu đề "Yêu cầu này đã bị từ chối." hoặc "Yêu cầu này đã hủy.", mã đơn, nhãn trạng thái, ngày và câu "Muốn thuê, hãy kiểm tra lịch thuê rồi gửi yêu cầu mới."; không có dấu tích xanh, không có "Đã nhận yêu cầu của bạn.". Tiêu điểm tới vùng này. Sau đó kiểm tra lịch rồi gửi thì có đơn mới. Các trạng thái khác hiện như cũ. Chỉ sửa `booking-confirmation.tsx` và `vi.json`.
- **AC10. Test và cổng.** Test giao diện với provider thật cho AC1 đến AC9; test của AC1 đến AC9 đỏ trên `e9d60ba`, trừ phần chỉ giữ hành vi cũ. Test "hides its list of looks until the names are known" trong `focus-recovery.test.jsx` gửi thật một lần kiểm tra lịch thay cho câu kiểm tra luôn đúng `of("availability.quote").length === 0`. `format:check`, `lint`, `npm test`, `test:server`, `build`, `test:smoke` và `check-translations.mjs` đạt. UAT ở 390 và 1440 px, không tràn ngang, giảm chuyển động giữ nguyên; đóng thông báo và form ở Admin không đổi.

Câu phải đổi. Giữ nguyên khóa tiếng Anh, chỉ đổi giá trị trong `vi.json`, trừ hai dòng cuối viết thẳng trong trang:

| Khóa hoặc nơi                                                                               | Câu mới                                                                                   |
| ------------------------------------------------------------------------------------------- | ----------------------------------------------------------------------------------------- |
| `Find your next look.` (mô tả ẩn của menu điện thoại)                                       | Tìm sản phẩm cho kế hoạch tiếp theo.                                                      |
| `Review the looks you are considering. No item is reserved.`                                | Kiểm tra sản phẩm, chọn ngày và gửi yêu cầu. Sản phẩm chỉ được giữ khi cửa hàng xác nhận. |
| `{count} selected look`, `{count} selected looks`                                           | {count} sản phẩm đã chọn                                                                  |
| `Your selection` (đầu cột tạm tính; ngay dưới đã có "Sản phẩm đã chọn")                     | Tóm tắt giỏ thuê                                                                          |
| `Clear your rental bag?`                                                                    | Xóa tất cả sản phẩm trong giỏ?                                                            |
| `A little room for your next look.`                                                         | Giỏ đang chờ món bạn thích.                                                               |
| `Your rental bag is empty. Explore the collection and save a piece you would like to wear.` | Giỏ thuê đang trống. Khám phá bộ sưu tập và chọn món bạn thích nhé.                       |
| `Loading your saved looks…`                                                                 | Đang tải sản phẩm đã lưu…                                                                 |
| `Saved looks` (nhãn vùng yêu thích)                                                         | Sản phẩm đã lưu                                                                           |
| `{count} saved look`, `{count} saved looks`                                                 | {count} sản phẩm yêu thích                                                                |
| `Tap the heart on a look to collect your favourites here.`                                  | Chạm biểu tượng trái tim để lưu sản phẩm yêu thích vào đây.                               |
| `Search looks` (nhãn ô tìm)                                                                 | Tìm sản phẩm                                                                              |
| `Try another word or remove an applied filter above to explore the collection.`             | Thử từ khóa khác hoặc bỏ bớt bộ lọc để xem thêm sản phẩm.                                 |
| `Choose your looks and send a request from your rental bag.`                                | Chọn sản phẩm yêu thích rồi gửi yêu cầu từ giỏ thuê nhé.                                  |
| Mô tả `/wishlist`                                                                           | Lưu các sản phẩm yêu thích để dễ tìm lại khi cần.                                         |
| `metadata.description` của trang chủ                                                        | Khám phá trang phục và phụ kiện, xem lịch trống và gửi yêu cầu thuê để Elmee xác nhận.    |

Giữ nguyên:

- Chỉ nói về quần áo: `Featured outfits`, "Bộ trang phục Luna" và "Chọn mẫu trang phục" ở băng ảnh trang chủ (ba mẫu quần áo); "Danh mục trang phục nổi bật" ở trang chủ; phần số đo và câu hỏi size ở trang chi tiết (phụ kiện đã có câu riêng).
- Đã nêu cả hai hoặc là câu của thương hiệu: tiêu đề và mô tả gốc "trang phục và phụ kiện", tiêu đề tab trang chủ, "Tủ đồ Elmee", "Một bộ đồ đẹp. Một kế hoạch mới.".
- Từ dùng được cho cả hai: "mẫu", "món", "đồ".
- Dữ liệu shop: tên bộ sưu tập như "Trang phục dự tiệc". Khóa dịch không còn nơi dùng, khu Admin và `/layout-preview` cũng để nguyên.

Lưu ý khi làm:

- Sau đăng nhập và đăng xuất, `SessionPanel` ở `/account/orders` trả `null` khi `known` là `false`, rồi dựng lại phần tử mới. Phần tử lấy trước lúc gửi đã rời trang; phải tìm lại nơi đến sau khi phiên đã rõ. Nếu phiên không tải được, nơi đến là khung đơn thuê chứa `AccountStatus`.
- `AuthSignIn` bị gỡ khi thành công nên hiệu ứng khôi phục trong `useApiAction` của nó không chạy tới. Nơi giữ việc chuyển tiêu điểm phải còn trên trang.
- `useApiAction` có một bản cho mỗi form, nên AC7 cần biết yêu cầu nào mới nhất trên toàn trang khách. Đặt phần này ở `api-provider.tsx`, không ở `api-actions.ts`.
- Đổi `disabled` sang `aria-disabled` thì nút vẫn nhận bấm: phải chặn trong hàm xử lý, và CSS theo `:disabled` (`shell.css`, `store.css`, `booking.css`, `.ui-button`) không còn áp dụng. Không sửa CSS làm đổi nút Admin.
- Trong ngăn đặt thuê, Radix tự đưa tiêu điểm về khung ngăn khi phần tử biến mất; chuyển tiêu điểm sau bước đó.
- `account-data.test.jsx:251` cấm chữ "Đang tải trang phục"; đổi cùng câu mới, nếu không câu kiểm tra luôn đúng.

Câu hỏi cho chủ shop: không có câu nào chặn hạng mục này.

### BL-14: tiêu chí nghiệm thu

Quy tắc và UAT: `docs/feature.md`, mục "10. Google và chia sẻ liên kết" và "Giỏ, dữ liệu đang nhập và khi có lỗi". Cách đặt biến: `docs/setup.md`, mục "Mở site cho Google".

Phạm vi: `next.config.ts`, `src/app/layout.tsx`, `robots.ts`, `sitemap.ts` (mới), metadata của các trang trong `(store)`, một file quy tắc thuần trong `src/lib`, một ảnh trong `public/images`, `.env.example`, `scripts/smoke-test.mjs`, test. Phần tiêu điểm: `rental-request.tsx`, `rental-bag.tsx`, `saved-looks.tsx`, `saved-region.tsx`, `focus.tsx`. Chỉ đọc `Product` và `ProductImage` qua `storeProducts()`. Contract, bảng, cookie giữ nguyên, không migration. Không sửa `src/components/admin`, `src/app/admin`, `src/server/auth`.

Đối chiếu trên `38344c7`, bản build thật, PostgreSQL 16 tạm:

| Trang                                               | Hiện tại                                                                                                               |
| --------------------------------------------------- | ---------------------------------------------------------------------------------------------------------------------- |
| `/`, `/feedback`                                    | Tiêu đề và mô tả riêng; không canonical, không Open Graph                                                              |
| `/products/[slug]`                                  | Tên và mô tả của sản phẩm, cắt giữa chữ ở 160 ký tự; với trình duyệt và `User-Agent: Zalo`, tiêu đề nằm ngoài `<head>` |
| `/products`, `/availability`, `/rental-guide`       | Tiêu đề riêng, mô tả chung của layout gốc                                                                              |
| `/cart`, `/wishlist`, `/account`, `/account/orders` | Tiêu đề riêng, được phép lập chỉ mục                                                                                   |
| `/admin`, `/admin/login`                            | Đã có `noindex, nofollow`, không cần sửa                                                                               |
| Sản phẩm không có hoặc nháp                         | 200 kèm noindex: không bị lập chỉ mục. Đổi sang 404 làm ở BL-56                                                        |

Tiêu chí:

- **AC1. Mặc định đóng.** Thiếu một trong ba điều kiện: `ALLOW_SEARCH_INDEXING` đúng bằng `true`; `APP_ORIGIN` là origin HTTPS hợp lệ, không có đường dẫn hay `/` cuối; `VERCEL_ENV` không có hoặc bằng `production`. Khi đó mọi phản hồi có `X-Robots-Tag: noindex`, `/robots.txt` trả 200, không có `Disallow` và không có Sitemap, `/sitemap.xml` trả 200, không có `<loc>` và không truy vấn DB.
- **AC2. Khi mở.** Sáu loại trang công khai không có noindex ở header lẫn thẻ. `/robots.txt` cho đọc `/`, không có `Disallow`, và chỉ tới `<APP_ORIGIN>/sitemap.xml`.
- **AC3. Luôn đóng.** Kể cả khi mở, `/cart`, `/wishlist`, `/account`, `/account/orders`, `/admin/*`, trang 404, sản phẩm không có hoặc nháp có noindex; `/api/*` và `/media/<id>` có `X-Robots-Tag: noindex`. Ảnh sản phẩm `/media/product/...` và `/images/...` không bị chặn.
- **AC4. Sơ đồ site.** Khi mở, có đúng `/`, `/products`, `/availability`, `/rental-guide`, `/feedback` và mỗi sản phẩm mà `storeProducts()` trả về, đều là địa chỉ tuyệt đối theo `APP_ORIGIN`. Không có sản phẩm nháp, ẩn hay thiếu dữ liệu. Ẩn sản phẩm thì lần tải kế tiếp đã mất. Không ghi `lastmod`.
- **AC5. Mất DB.** Thiếu `DATABASE_URL`, DB từ chối hoặc không trả lời: `/sitemap.xml` trả 200 với năm trang cố định trong 10 giây, log chỉ có tên và mã lỗi, lần tải sau khi DB trở lại có đủ sản phẩm. `npm run build` đạt khi không có DB và không có biến nào.
- **AC6. Thẻ của trang.** Khi `APP_ORIGIN` hợp lệ, mỗi trang công khai có canonical tuyệt đối của chính nó (không có tham số URL), `og:title`, `og:description`, `og:url` trùng canonical, `og:site_name` là Elmee, `og:locale` là `vi_VN`, `og:image` tuyệt đối kèm chữ thay thế, và `twitter:card`. Trang riêng tư, 404 và sản phẩm không có thì không có canonical.
- **AC7. Nội dung.** Mô tả mới dùng đúng ba câu dưới đây. Sản phẩm dùng tên, mô tả và ảnh bìa của nó; mô tả dài cắt ở ranh giới từ, tối đa 160 ký tự gồm dấu "…"; mô tả trống dùng câu chung. Ảnh bìa không phải đường dẫn trong site (`productPhotoPathFromUrl` có thể trả nguyên địa chỉ kho ảnh) thì dùng ảnh chung. Không có giá trong thẻ.
- **AC8. Địa chỉ thiếu hoặc sai.** Trang vẫn trả 200, không có canonical, `og:url`, `og:image`; không thẻ nào chứa `localhost`, địa chỉ Vercel hay host của yêu cầu. Tiêu đề và mô tả vẫn đủ.
- **AC9. Ảnh và công cụ xem trước.** Ảnh chung 1200 × 630 px, tối đa 300 KB, theo quy tắc trong `docs/feature.md`; bản bàn giao kèm ảnh để chủ shop xem. Với `User-Agent` không có trong danh sách của Next (thử `Zalo`), tiêu đề và thẻ chia sẻ của trang sản phẩm nằm trong `<head>`. Bấm mở sản phẩm từ `/wishlist` khi DB chậm vẫn hiện "Đang tải…"; từ `/products` thì như trước, trang cũ ở lại tới khi có kết quả. Bản thử thêm khung chờ riêng cho trang sản phẩm làm mọi lần mở nháy khoảng 300 ms dù DB nhanh, nên đã bỏ.
- **AC10. Tiêu điểm (BL-55).** Danh sách tải lại khi quay lại cửa sổ. Báo giá mất hiệu lực khi tiêu điểm ở nút gửi: tới câu "sản phẩm trong báo giá đã đổi". Món bị ẩn khi tiêu điểm ở dòng của món đó, hoặc giỏ trống hẳn khi tiêu điểm ở form: tới vùng `rental-bag`. Ở `/wishlist`: tới vùng `saved-looks`. Tiêu điểm ở chỗ khác thì giữ nguyên.
- **AC11. Test và cổng.** Test server cho AC1 đến AC8 ở cả trạng thái mở và đóng; test giao diện với provider thật cho AC10, đỏ trên `38344c7`. Smoke kiểm `/robots.txt`, `/sitemap.xml` và noindex theo trạng thái đóng, tự đặt các biến nó cần. `format:check`, `lint`, `npm test`, `test:server`, `build`, `test:smoke` và `check-translations.mjs` đạt. Giao diện các trang ở 390 và 1440 px không đổi.

| Trang           | Mô tả                                                                                                  |
| --------------- | ------------------------------------------------------------------------------------------------------ |
| `/products`     | Xem trang phục và phụ kiện cho thuê tại Elmee, lọc theo dịp và tra lịch trống.                         |
| `/availability` | Chọn ngày nhận và ngày trả để xem sản phẩm còn trống. Cửa hàng xác nhận từng yêu cầu trước khi giữ đồ. |
| `/rental-guide` | Cách đo để chọn đúng size, sáu bước thuê đồ và những mốc thời gian nàng cần nhớ.                       |

Lưu ý khi làm:

- Đừng thêm `Disallow` cho `/api`, `/cart`, `/account`, `/admin`: Google sẽ không thấy noindex, và `/products` dựng ra trống vì sản phẩm tải qua `/api/v1/products`.
- Next gộp metadata theo từng khóa ở mức ngoài cùng: trang tự khai `openGraph` thì mất toàn bộ `openGraph` của layout. Không đặt canonical ở layout gốc, vì mọi trang con sẽ nhận canonical của trang chủ.
- Không dùng file `opengraph-image`: khi thiếu `metadataBase`, Next tự ghép `localhost:3000` hoặc địa chỉ Vercel vào ảnh. Trên bản xem trước, Next cũng thay `metadataBase` cho ảnh có đường dẫn tương đối, nên dùng địa chỉ tuyệt đối.
- `serverOrigin()` báo lỗi khi thiếu biến và nằm sau `server-only`, nên `next.config.ts` không dùng được. Quy tắc mới phải là hàm thuần nhận biến môi trường, không báo lỗi.
- `headers()`, `robots.ts` và các trang tĩnh lấy biến lúc build; trang sản phẩm và sơ đồ site lấy lúc chạy. `sitemap.ts` cần `force-dynamic`, nếu không bản build không có DB bị lưu lại.
- `storeProducts()` gọi `connection()`; `try/catch` quanh nó trong trang dựng tĩnh sẽ nuốt tín hiệu của Next. `connectionTimeoutMillis` chỉ giới hạn lúc kết nối, chưa giới hạn truy vấn treo.
- Đặt `htmlLimitedBots` là thay cả danh sách mặc định, không phải thêm vào.
- Phản hồi có nhiều header cùng tên từ `headers()` thì quy tắc sau thắng.
- Khi gỡ khối báo giá, phần tử đang giữ tiêu điểm đã rời trang lúc hiệu ứng chạy; `useDisabledHandoff` hiện chỉ xử lý nút bị khóa. `useFocusHandoff` là mẫu cho nút bị gỡ. Khi khách tự bấm "Xóa", `restoreFocus` vẫn là đường chính.

Giới hạn: chưa xác minh được `User-Agent` thật của Zalo và chưa thử được xem trước trên Zalo, Facebook khi site còn sau trang đăng nhập Vercel (BL-11). Nếu tắt biến hệ thống của Vercel thì app không nhận ra bản xem trước, nên chỉ đặt `ALLOW_SEARCH_INDEXING` ở môi trường Production. Ảnh chia sẻ đã được Zalo hoặc Facebook lưu có thể còn hiện sau khi sản phẩm bị ẩn. Không gồm dữ liệu có cấu trúc và Google Search Console.

Câu hỏi cho chủ shop, không chặn phần code:

1. Khi nào mở site cho Google, và dùng địa chỉ nào lâu dài? Chưa trả lời thì site tiếp tục đóng với tìm kiếm.
2. Có muốn khách vào được bản công khai ngay không? Hiện Vercel đòi đăng nhập (BL-11).

### BL-20: tiêu chí nghiệm thu

Quy tắc, nguồn quyết định và UAT: `docs/feature.md`, mục "Admin xây lại, giai đoạn 1". Thứ tự migration: `docs/setup.md`, mục "Đưa trạng thái giặt/kiểm đồ lên bản chạy thật".

Phạm vi: `/admin`, `/admin/orders`, `/admin/availability`, `/admin/products`; phần đọc tồn, danh mục và đơn ở khu khách; contract `admin.orders.list`, `admin.orders.transition`, `admin.products.list`, `admin.products.save`, `admin.availability.save`, `catalog.list`, `catalog.get`; service `stock.ts`, `order-service.ts`, `admin-service.ts`, `admin-read-service.ts`, `mappers.ts`; bảng `RentalOrder` (enum `RentalStatus`), `OrderLine`, `InventoryBlock`, `Product`, `AuditEvent`; route mới `GET /api/health`.

**Tồn kho và trạng thái đơn**

- **AC1.** Đơn `renting` có ngày trả trước hôm nay (Asia/Ho_Chi_Minh) giữ tồn từ ngày nhận trở đi, không có ngày kết thúc: lịch khách, báo giá, gửi yêu cầu, duyệt đơn và lịch kho Admin đều tính như nhau. Đơn hẹn trả đúng hôm nay chưa quá hạn. Khi staff bấm "Đã nhận trả" (`returned`), tồn được nhả ngay ở lần đọc kế tiếp.
- **AC2.** Các bước hợp lệ: `renting` → `returned` hoặc `cleaning`; `returned` → `completed` hoặc `cleaning`; `cleaning` → `completed`. Bước khác bị từ chối với `CONFLICT`. Đơn `cleaning` giữ tồn không có ngày kết thúc, `returned` và `completed` không giữ. Đơn `pending` vẫn không giữ gì.
- **AC3.** Admin hiện nút hoặc lựa chọn theo việc đang làm: "Đã nhận trả", "Đã nhận trả, cần giặt/kiểm đồ", "Sẵn sàng cho thuê". Nhãn trạng thái là "Đang giặt/kiểm đồ".
- **AC4.** Khách thấy "Đã trả" cho đơn `cleaning` ở nhãn đơn, tìm kiếm và "Cập nhật đơn". Lịch sử khách xem không có chữ "Đang giặt/kiểm đồ": bước `renting` → `cleaning` hiện "Đã trả", bước `returned` → `cleaning` không hiện. Admin vẫn thấy lịch sử đầy đủ.
- **AC5.** Đơn `confirmed` chưa qua ngày trả mà lượng đang giữ làm thiếu đồ có cảnh báo nêu tên món, ở danh sách và chi tiết đơn Admin. Cảnh báo tự hết khi đủ đồ sau khi tải lại. Hệ thống không tự hủy hay đổi đơn. Khách không nhận cảnh báo này qua giao diện hay API.

**Khách không đến lấy**

- **AC6.** Nút "Khách không đến lấy" chỉ có ở đơn `confirmed` có ngày nhận trước hôm nay. Bấm nút hủy đơn, nhả ngày và ghi "Khách không đến lấy" vào lịch sử. Gửi thẳng API với đơn chưa quá ngày nhận, trạng thái khác, hoặc `status` khác `cancelled` bị từ chối và đơn không đổi. Không có tác vụ tự động hủy.
- **AC7.** Đơn `cleaning` có hàng việc "Đang giặt/kiểm đồ". Các đơn quá ngày lấy có hàng việc riêng ở `/admin` và bộ lọc tương ứng ở `/admin/orders?queue=...`, số đếm hai nơi khớp nhau. Đơn đó không nằm cùng lúc ở "Nhận trả hôm nay". Khách đến muộn thì staff vẫn chuyển sang "Đang thuê" được.

**Khóa lịch và số lượng**

- **AC8.** Khóa đã bắt đầu được kéo dài, kết thúc sớm hoặc sửa lý do mà giữ ngày bắt đầu cũ, từ form `/admin/availability`. Khóa mới, hoặc khóa đổi sang ngày bắt đầu khác hay sản phẩm khác, không được bắt đầu trong quá khứ. Kéo dài đè lên lượng đang giữ vẫn bị từ chối.
- **AC9.** Khóa và đơn đã kết thúc trước hôm nay không cản giảm số lượng. Đơn quá hạn và đơn `cleaning` vẫn cản. Sửa sản phẩm mà không giảm số lượng, và sửa khóa chỉ làm nhả tồn, luôn lưu được kể cả khi tồn đang thiếu.

**Dữ liệu thiếu, log và kiểm tra sống**

- **AC10.** Với một sản phẩm công khai có danh mục hoặc dịp mặc lạ, hoặc không có ảnh: `/products`, `/`, `/availability` và `catalog.list` vẫn hiện các sản phẩm khác, không hiện sản phẩm này; `/products/[slug]` và `catalog.get` trả không tìm thấy. `/admin/products` vẫn mở, đánh dấu "cần sửa", không vỡ ảnh. Form không tự chọn thay danh mục sai; staff chọn lại, lưu, rồi sản phẩm hiện trở lại.
- **AC11.** Ở production, mỗi lỗi server (HTTP 5xx) của API ghi đúng một dòng JSON gồm thao tác, bước, mã lỗi và mã yêu cầu. Dòng log không có dữ liệu gửi lên, tên, số điện thoại, email, cookie, URL DB, câu lỗi gốc hay stack. Lỗi 4xx không ghi.
- **AC12.** Mọi phản hồi do handler của ứng dụng tạo, thành công hay lỗi, của `/api/v1/*`, `/api/auth/*`, `/api/admin/auth/*`, `/api/health` và các tuyến tải/đọc ảnh có `X-Request-Id`. Với lỗi 5xx, mã này trùng mã trong log. Phương thức hoặc đường dẫn mà Next.js tự từ chối trước khi vào handler không tính.
- **AC13.** `GET /api/health` trả 200 `{"status":"ok"}` khi DB dùng được và đã có migration; trả 503 `{"status":"unavailable"}` khi mất DB, thiếu cấu hình hoặc chưa áp dụng migration `20261223000000_order_cleaning_status`. Phản hồi không nêu nguyên nhân và không được cache.

**Migration, test và nghiệm thu**

- **AC14.** Chỉ có một migration mới, chỉ thêm giá trị enum. Chạy `db:default` hai lần trên PostgreSQL tạm đều đạt và dữ liệu cũ giữ nguyên. Không DB vận hành nào bị chạm.
- **AC15.** Mỗi lỗi đã tái hiện có test tự động đỏ trên code cũ và xanh trên code mới: đồ quá hạn báo trống, khóa đã bắt đầu, giảm số lượng bị quá khứ cản, một sản phẩm làm hỏng danh sách, đơn quá ngày lấy bị sót, production không có log. Có thêm test cho AC2, AC4, AC6, AC12, AC13, ranh giới ngày Việt Nam, và phiên khách không gọi được thao tác Admin mới.
- **AC16.** `format:check`, `lint`, `npm test`, `test:server`, `test:integration` (PostgreSQL tạm), `build`, `test:smoke` đạt. UAT trong `docs/feature.md` đạt ở 390 và 1440 px bằng chuột và bàn phím: không tràn ngang, focus thấy rõ, lỗi giữ nguyên dữ liệu đã nhập.

Quy tắc phải giữ: kiểm quyền, Origin, CSRF, version, idempotency, khóa bản ghi và audit; một món cuối không được duyệt cho hai đơn; tiền và ảnh chụp liên hệ trên đơn không đổi; không thêm thanh toán.

Giới hạn: sản phẩm thiếu dữ liệu bị ẩn nhưng vẫn báo giá được nếu khách đã có sẵn trong túi. Khóa lịch dài tối đa 367 ngày tính từ ngày bắt đầu ban đầu. Không gồm đặt lại mật khẩu qua email (giai đoạn 5, BL-12), phân trang (BL-13), thông báo cho khách hoặc tự hủy đơn. Đồ `cleaning` giữ tới khi staff bấm, nên quên bấm thì món đó tiếp tục báo hết. `test:integration` chạy trong CI từ PR 8 (BL-03). AC11 không tính lỗi khi server dựng trang, phần đó vẫn theo log của Next.js.

Câu hỏi cho chủ shop, không chặn phần code:

1. Bản công khai đang nối DB nào, và ai chạy migration trước khi merge (BL-11)? Câu này chặn việc merge, không chặn việc làm. Đã xong: chủ shop đã chạy migration.
2. Ghi chú staff nhập khi đổi trạng thái hiện cả cho khách, như trước nay. Có muốn tách ghi chú nội bộ không? Nếu có, làm thành hạng mục riêng.

### BL-30: tiêu chí nghiệm thu

Quy tắc và UAT: `docs/feature.md`, mục "Admin xây lại, giai đoạn 2". Kế hoạch chủ shop đã duyệt: "Khung quản trị mới. Kiểm quyền ở server, tách khỏi khu khách, API phân trang, giữ nội dung đang nhập. Xong khi 3.000 đơn mở dưới 100 KB dữ liệu." Hạng mục này gồm luôn BL-13 và BL-18.

Phạm vi: mọi trang `/admin`; contract `admin.orders.list`, `admin.orders.get` (mới), `admin.orders.summary` (mới), `admin.customers.list`, `admin.reviews.list`; `admin-read-service.ts`, `src/server/auth`, `src/components/admin`, provider ở layout gốc. Chỉ đọc bảng `RentalOrder`, `OrderLine`, `Product`, `InventoryBlock`, `User`, `CustomerReview`, `StaffProfile`, `Session`. Không migration, không đổi thao tác ghi hay cách đăng nhập.

**API phân trang**

- **AC1.** `admin.orders.list` nhận `page`, `query`, `queue`, `status`, `dateKind`, `from`, `to`, `customerId`, trả `{ items, total, page, pageSize }` với 20 đơn mỗi trang. Mỗi đơn chỉ có mã, liên hệ, ngày nhận/trả, trạng thái và cảnh báo thiếu đồ. Server lọc và tìm theo mã, tên không phân biệt dấu (gồm "đ"), hoặc chữ số của số điện thoại. Đơn mới nhất đứng trước, thứ tự cố định khi trùng giờ tạo: đi hết các trang thấy mỗi đơn đúng một lần. Trang vượt quá trả trang cuối; không có kết quả trả trang 1 rỗng. Tham số sai trả 400 `VALIDATION`.
- **AC2.** `admin.orders.get` trả một đơn đầy đủ gồm dòng đồ, lịch sử và cảnh báo thiếu đồ; mã không có trả `NOT_FOUND`. `admin.orders.summary` trả ngày hôm nay theo Asia/Ho_Chi_Minh, tổng chính xác của sáu hàng việc và tối đa 4 đơn đầu mỗi hàng. Tổng khớp `total` của `admin.orders.list` cùng `queue`. Đơn mở từ liên kết vẫn hiện dù không nằm ở trang đang xem.
- **AC3.** `admin.customers.list` (`page`, `query`) và `admin.reviews.list` (`page`, `moderation`) phân trang, giữ thứ tự và xử lý trang vượt quá như AC1. Lịch sử của một khách dùng `admin.orders.list` với `customerId`, có phân trang và cần `orders:manage`. Nhân viên chỉ có `customers:read` vẫn tra khách được nhưng không thấy lịch sử.
- **AC4.** Test tự động trên PostgreSQL có ít nhất 3.000 đơn và khoảng 1.000 khách: tổng JSON API khi mở lần lượt Tổng quan, Đơn thuê, Khách hàng đều dưới 100 KB (102.400 byte, chưa nén) mỗi trang. Dữ liệu test có tên tiếng Việt và đơn nhiều món. Thời gian phản hồi dưới 1 giây trên máy phát triển chỉ ghi để tham khảo.

**Quyền và tách khu**

- **AC5.** Mọi trang `/admin`, trừ `/admin/login`, kiểm phiên nhân viên và quyền của trang ở server trước khi dựng nội dung. Không có phiên thì chuyển tới `/admin/login`. Thiếu quyền thì hiện "Không có quyền truy cập", HTML không chứa nội dung trang. Lỗi DB thì hiện trang lỗi, không hiện nội dung. Cookie khách không được tính là phiên nhân viên. API vẫn tự kiểm quyền như cũ và là ranh giới thật.
- **AC6.** Admin có provider phiên, thông báo và form đăng nhập riêng. Mở và dùng `/admin` không gửi yêu cầu nào tới API khách, không nạp phiên khách, danh mục hay lựa chọn thuê. Hai khu chỉ dùng chung ngôn ngữ, UI trung tính và một hook thao tác nhỏ. Test tự động đỏ khi mã Admin import từ phần khách ngoài danh sách này, hoặc ngược lại.
- **AC7.** (BL-18) Test integration lần lượt gọi mọi thao tác `admin.*`, kể cả thao tác không còn route: nhân viên có mọi quyền trừ quyền cần thiết bị 403; phiên khách và người chưa đăng nhập bị từ chối. Thêm một thao tác `admin.*` mà không khai quyền làm test đỏ.
- **AC8.** Nhân viên còn quyền cũ `payments:write` trong DB đăng nhập được và trang Nhân viên mở được. API không trả quyền đã ngừng dùng. Người chỉ còn quyền đã ngừng dùng thì đăng nhập được nhưng thấy "Không có quyền truy cập".

**Giữ nội dung và vị trí đang làm**

- **AC9.** Kiểm lại phiên bị lỗi mạng, hết giờ hoặc 503 thì giữ phiên và form đang mở. Phiên hết hạn thật thì hiện form đăng nhập, form đang nhập bị ẩn (cả với bàn phím và trình đọc màn hình) và hiện lại nguyên nội dung khi đúng tài khoản đó đăng nhập lại. Tài khoản khác đăng nhập hoặc bấm Đăng xuất thì nội dung đó bị bỏ.
- **AC10.** Form sản phẩm có thay đổi chưa lưu hỏi lại trước khi rời qua menu Admin, "Về danh sách", đóng hoặc tải lại tab. Chọn ở lại thì nội dung còn nguyên. Form chưa sửa hoặc đã lưu thì không hỏi.
- **AC11.** Lưu xong ở Sản phẩm, Feedback, Nhân viên, Đơn thuê giữ nguyên từ khóa, bộ lọc và trang. Tải lại dữ liệu không chớp mất nội dung đang hiện. Xử lý xong dòng cuối của trang cuối thì về trang cuối còn dữ liệu.
- **AC12.** Từ khóa, bộ lọc, trang và đơn đang mở ở Đơn thuê, Khách hàng, Feedback nằm trong URL. Nút Back đóng đơn đang mở và trở về đúng danh sách; tải lại hoặc mở liên kết đã gửi thấy đúng phần đó. Đổi bộ lọc về trang 1. Đường dẫn đơn vẫn là `/admin/orders?order=...`; liên kết `?queue=...` từ Tổng quan vẫn chạy.
- **AC13.** Lỗi lạ ở mọi trang Admin hiện câu tiếng Việt, không hiện câu gốc. Bỏ miễn trừ `isFrozenAdmin` trong `tests/translations.test.mjs` và test vẫn đạt.

**Không hồi quy và nghiệm thu**

- **AC14.** Quy tắc của BL-20 giữ nguyên: "Khách không đến lấy", các bước giặt/kiểm đồ, cảnh báo thiếu đồ, sáu hàng việc, hàng "Nhận trả hôm nay" không lặp đơn quá ngày lấy. Khu khách không đổi hành vi.
- **AC15.** Ở 390 và 1440 px, chuột và bàn phím đều dùng được; đổi trang thì focus tới đầu danh sách mới, đóng đơn thì focus về nơi vừa mở; không tràn ngang; giảm chuyển động vẫn được tôn trọng.
- **AC16.** `format:check`, `lint`, `npm test`, `test:server`, `test:integration`, `build`, `test:smoke` đạt và CI xanh. Mỗi hành vi ở AC5, AC6, AC8, AC9, AC10 có test tự động.

Quy tắc phải giữ: phiên và cookie tách riêng, Origin, CSRF, version, idempotency, audit; đơn `pending` không giữ tồn; không thêm thanh toán.

Giới hạn, nói rõ khi bàn giao:

- Danh sách sản phẩm, khóa lịch và nhân viên vẫn tải trọn. Sản phẩm và nhân viên bị giới hạn bởi quy mô cửa hàng, nhưng khóa lịch tích lũy theo thời gian nên giai đoạn 4 phải phân trang hoặc giới hạn theo ngày.
- `admin.payments.list` và `admin.content.list` không có route nên giữ nguyên, chỉ được kiểm quyền ở AC7.
- Nội dung chưa lưu chỉ nằm trong tab đang mở. Phiên hết hạn rồi tải lại trang hoặc sang trang khác thì mất. Hỏi lại ở AC10 chưa gồm nút Back của trình duyệt.
- Từ khóa tìm kiếm nằm trong URL, nên tên hoặc số điện thoại vừa tìm có thể còn trong lịch sử trình duyệt, liên kết đã gửi và log truy cập của nơi chạy web.
- Hàng việc và tổng là số lúc tải, không tự cập nhật.
- Đăng nhập từ trang bị chuyển hướng thì về đúng trang đó, nhưng không giữ bộ lọc hay đơn trong liên kết ban đầu.
- Mở đơn từ Tổng quan rồi bấm Back thì focus về đầu trang Tổng quan, không về đúng dòng vừa bấm.

Câu hỏi cho chủ shop: không có câu nào chặn hạng mục này.

### BL-31: tiêu chí nghiệm thu

Quy tắc và UAT: `docs/feature.md`, mục "Admin xây lại, giai đoạn 3". Kế hoạch chủ shop đã duyệt: "Đơn thuê và Tổng quan. Xong khi một đơn đi hết từ chờ duyệt đến hoàn tất ở 390 và 1440 px, dùng được bằng bàn phím." Ngày 23/12/2026 chủ shop yêu cầu thêm: dùng skill ECC để thiết kế lại UI/UX các trang quản trị.

Phạm vi: `src/components/admin`, `src/app/admin`, `admin.css`, nhãn trong `order-workflow.ts` và `vi.json`. Ở server chỉ thêm tên người xử lý vào `admin.orders.get` và `admin.orders.transition` (`mappers.ts`, `prisma-repository.ts`, `order-service.ts`, `admin-read-service.ts`), đọc `AuditEvent` và `User`. Không migration, không đổi bước chuyển, tồn, thao tác ghi, quyền hay cách đăng nhập.

**Đơn thuê (`/admin/orders?order=...`)**

- **AC1.** Không còn ô chọn trạng thái. Mỗi bước trong `orderTransitions` là một nút nói việc sẽ làm. Mỗi lúc có một nút chính: Duyệt đơn (chờ duyệt), Giao đồ (đã xác nhận), Đã nhận trả (đang thuê), Hoàn tất (đã trả), Sẵn sàng cho thuê (giặt/kiểm). Bước còn lại là nút phụ. Đơn đã kết thúc không có nút. Một test so nút của từng trạng thái với `orderTransitions`.
- **AC2.** Bấm một bước mở vùng xác nhận tại chỗ, chưa gửi gì. Vùng này ghi tên bước, kết quả, ô ghi chú, nút "Quay lại" và nút xác nhận mang tên bước. "Quay lại" đưa focus về nút vừa bấm. Đổi sang bước khác không mất ghi chú đã nhập. Bấm xác nhận hai lần chỉ tạo một lần chuyển.
- **AC3.** Ghi chú vẫn bắt buộc ở mọi bước, tối đa 1.000 ký tự; để trống hoặc chỉ có dấu cách thì báo tiếng Việt tại ô và không gửi. Dòng dưới ô nói đúng cho từng bước: khách đọc được ghi chú, trừ bước chuyển sang giặt/kiểm và bước "Sẵn sàng cho thuê" từ giặt/kiểm. Không điền sẵn ghi chú thay nhân viên.
- **AC4.** Từ chối, Hủy đơn và "Khách không đến lấy" có kiểu nút riêng, nói rõ không hoàn tác được, và đặt focus đầu tiên vào nút an toàn: giữ phím Enter không làm mất đơn. Các bước khác đặt focus vào ô ghi chú. "Khách không đến lấy" giữ điều kiện và câu ghi chú cố định của BL-20.
- **AC5.** Lưu xong thì nhãn, thanh tiến trình, nút và lịch sử đổi theo phản hồi, có thông báo thành công, focus về tiêu đề đơn. Lỗi (hết đồ, ngày nhận đã qua, đơn vừa được người khác đổi, mất mạng) hiện tiếng Việt trong vùng xác nhận và giữ ghi chú.
- **AC6.** Thanh tiến trình là danh sách có thứ tự: Chờ duyệt, Đã xác nhận, Đang thuê, Đã trả, Hoàn tất. Bước hiện tại có `aria-current="step"` và chữ, không chỉ màu. Giặt/kiểm là nhánh giữa Đã trả và Hoàn tất, chỉ hiện khi đơn có qua. Đơn từ chối hoặc hủy hiện điểm kết thúc đó và chỉ đánh dấu bước có trong lịch sử.
- **AC7.** Mỗi mục lịch sử hiện người xử lý: tên hiện tại của tài khoản nhân viên, hoặc "Khách hàng" khi `scope` là khách. Tài khoản không có tên thì ghi "Nhân viên", không đoán tên. Tên mới có ngay sau khi chuyển bước, không cần tải lại.
- **AC8.** Test integration xác nhận tên nhân viên không có trong JSON của `orders.create`, `orders.list`, `orders.get`, `orders.change`, và truy vấn cho khách không đọc tên đó. Phản hồi Admin không thêm email hay số điện thoại nhân viên.

**Tổng quan (`/admin`)**

- **AC9.** Hàng việc đứng đầu trang. "Trả quá hạn" và "Quá ngày lấy" đứng trước, khi có đơn thì nổi bật bằng chữ, biểu tượng và số ngày trễ tính từ ngày hôm nay của server, không chỉ bằng màu. Mỗi dòng mở đúng đơn; mỗi hàng có tổng và liên kết tới danh sách đã lọc. Hàng trống gom gọn, không chiếm khung riêng. Khi mọi hàng trống thì nói rõ không có việc cần xử lý. Nhân viên không có quyền đơn thấy lối vào các khu mình được dùng, không thấy số liệu đơn.

**Giao diện mọi trang Admin**

- **AC10.** Khung, đăng nhập, Tổng quan, Đơn thuê, Sản phẩm, Lịch kho, Khách hàng, Feedback, Nhân viên, không có quyền, chưa sẵn sàng, không tìm thấy và lỗi dùng chung token sakura và một bộ thành phần: đầu trang, khung, thanh lọc, bảng, form, nhãn trạng thái, trạng thái trống, thông báo. Bản bàn giao ghi skill ECC nào đã áp dụng và quyết định nào lấy từ đó.
- **AC11.** Menu có biểu tượng kèm chữ và đánh dấu trang đang mở. Ở 390 px có thanh trên gọn và nút mở menu có nhãn, `aria-expanded`; mở bằng bàn phím, đóng bằng Escape thì focus về nút. Menu chỉ hiện trang được phép, vẫn có tên người đăng nhập và Đăng xuất, và vẫn hỏi lại khi form chưa lưu.
- **AC12.** Ở 320, 390, 768 và 1440 px trang không tràn ngang; bảng hẹp vẫn có nhãn từng ô. Nút, liên kết đứng riêng và ô nhập cao ít nhất 40 px. Chữ có tương phản ít nhất 4,5:1, viền ô nhập và focus ít nhất 3:1. Focus luôn thấy rõ. Giảm chuyển động tắt mọi hiệu ứng mới.
- **AC13.** Sản phẩm, Lịch kho, Khách hàng, Feedback, Nhân viên chỉ đổi cách trình bày: trường, giá trị gửi, thao tác API, quyền và quy tắc giữ nguyên. Test hành vi hiện có chỉ được sửa cách tìm phần tử, không bỏ điều kiện kiểm.

**Đăng nhập lại và không hồi quy**

- **AC14.** Phiên hết hạn khi đang làm thì focus tới ô email. Đăng nhập xong thì focus tới nội dung trang. Mở `/admin/login?from=<trang>` khi server xác nhận phiên còn hạn thì tới thẳng trang đó; `from` không có trong `adminNavigation` thì về Tổng quan. Không lặp chuyển hướng khi server báo hết phiên.
- **AC15.** Không trang khách nào đổi giao diện: ảnh chụp trước và sau của trang chủ, `/products`, một trang chi tiết, `/cart`, `/account` ở 390 và 1440 px khớp nhau. `/layout-preview` vẫn mở được. Các tiêu chí của BL-30 về phân trang, URL, giữ nội dung, hỏi khi rời, kiểm quyền ở server và lỗi tiếng Việt vẫn đạt.
- **AC16.** Một đơn đi từ chờ duyệt đến hoàn tất ở 390 và 1440 px, một lượt bằng chuột và một lượt chỉ bằng bàn phím, có qua giặt/kiểm ở một lượt. `format:check`, `lint`, `npm test`, `test:server`, `test:integration`, `build`, `test:smoke` đạt và CI xanh.

Quy tắc phải giữ: phiên và cookie tách riêng, Origin, CSRF, version, idempotency, audit; đơn chờ duyệt không giữ tồn; duyệt đơn kiểm tồn ở server; khách thấy đơn giặt/kiểm là "Đã trả"; không thêm thanh toán, giá hay liên hệ.

Ngoài phạm vi, thuộc giai đoạn 4 và 5: lịch kho theo tháng dạng mới, trang riêng từng khách, tên người thuê ở Feedback, mời nhân viên, đặt lại mật khẩu.

Giới hạn, nói rõ khi bàn giao:

- Tên người xử lý là tên hiện tại của tài khoản, không phải tên lúc xử lý.
- Hệ thống không có bước lùi: bấm nhầm bước nào cũng không quay lại được trong Admin.
- Đơn chờ duyệt đã qua ngày nhận thì server không cho duyệt; nhân viên chỉ từ chối hoặc hủy được.
- Tổng quan hiện tối đa 4 đơn mới tạo nhất mỗi hàng, nên đơn trễ lâu nhất có thể chỉ thấy trong danh sách.

Câu hỏi cho chủ shop, không chặn hạng mục này:

1. Ghi chú hiện bắt buộc ở mọi bước, kể cả bước bình thường, và khách đọc được. Có muốn cho bỏ trống ở bước bình thường, hoặc tách ghi chú nội bộ không? Cả hai cần đổi server nên làm thành hạng mục riêng.

### BL-40: tiêu chí nghiệm thu

Quy tắc và UAT: `docs/feature.md`, mục "Thông báo đơn thuê qua email, bước 1". Không đổi giao diện, API contract, quyền, tồn hay bước chuyển đơn.

- **AC1.** Không có `EMAIL_SMTP_HOST`: không ghi bảng thông báo, không gửi, mọi luồng đơn như trước.
- **AC2.** Mỗi sự kiện trong quy tắc tạo đúng thư cho đúng người nhận. Giao đồ, nhận trả, giặt/kiểm, hoàn tất không tạo thư.
- **AC3.** Thư lưu cùng giao dịch với đơn. Giao dịch bị hủy thì không có thư; gửi lại cùng khóa idempotency không tạo thêm; hai lượt gửi cùng lúc không gửi trùng.
- **AC4.** Dịch vụ email lỗi, treo hoặc cấu hình sai: đơn vẫn lưu và người dùng nhận phản hồi như thường. Thử lại đúng số lần rồi dừng. Bật email khi DB chưa có migration thì đơn vẫn chạy.
- **AC5.** Thư và log không có tên khách, số điện thoại, ghi chú, mật khẩu SMTP. Log và bảng không có địa chỉ email. HTML đã escape. Kết nối tới máy chủ ngoài luôn mã hóa.
- **AC6.** Đổi dịch vụ chỉ bằng biến môi trường. `.env.example` giải thích từng biến, không chứa secret. `npm run email:test` kiểm được cấu hình.
- **AC7.** Các cổng format, lint, test, test server, integration, build, smoke đạt và CI xanh.

### BL-60: tiêu chí nghiệm thu

Quy tắc và UAT: `docs/feature.md`, mục "5. Giá thuê theo ngày". Cách bật: `docs/setup.md`, mục "Bật giá thuê theo ngày". Không migration, không đổi API contract, công thức trong `pricing.ts` hay tên chế độ `per-block`.

File: `src/server/rental/service.ts` (câu của báo giá), `rental-request.tsx`, `rental-bag.tsx`, `product-card.tsx`, `products/[slug]/page.tsx`, `admin-products.tsx`, một hàm nhãn đơn vị trong `src/lib/catalog.ts`, `fixtures.json`, `vi.json`, `.env.example`, test.

- **AC1. Tiền.** Test server và integration có sản phẩm `rentalDays` 1: cùng ngày, hôm sau, ba ngày, và số lượng 2, đúng bảng trong quy tắc. Các test hiện có với `rentalDays` 3 giữ nguyên kết quả.
- **AC2. Câu của báo giá.** `policyLabel` mới: "Thuê {n} ngày, tính cả ngày nhận và ngày trả, theo giá niêm yết. Chưa gồm tiền cọc và phí giao hàng." Đúng cho cả giá một ngày và giá nhiều ngày. Phản hồi API và màn hình khách không có tên phiên bản, "block" hay "gói". `policyVersion` vẫn lưu trong DB.
- **AC3. Đơn vị giá.** `rentalDays` 1 hiện "/ ngày", số khác hiện "/ N ngày", dùng chung một hàm ở thẻ sản phẩm, trang chi tiết (hai chỗ), giỏ, danh sách món đã chọn trong form và bảng Admin.
- **AC4. Tạm tính trong giỏ.** Mọi món có giá một ngày: ghi rõ là tổng cho một ngày thuê. Có món giá nhiều ngày: không hiện số cộng, vẫn có câu chọn ngày để xem báo giá.
- **AC5. Sản phẩm mới.** Form chỉ có "Giá thuê một ngày (đồng)", gửi `rentalDays` 1. Ví dụ dưới ô tính cho 1 và 2 ngày và khớp báo giá thật.
- **AC6. Sản phẩm giá nhiều ngày.** Form ghi giá đang cho mấy ngày và có nút đổi sang giá một ngày. Lưu mà không bấm nút thì `price` và `rentalDays` giữ nguyên. Bấm nút thì ô giá trống, bắt buộc, nhận tiêu điểm và form được coi là có thay đổi. Danh sách Admin báo số sản phẩm cần đổi. Không có script hay migration nào sửa giá.
- **AC7. Dữ liệu cũ.** Đổi giá, số ngày hoặc `RENTAL_PRICING_VERSION` không đổi tiền của `RentalOrder`, `OrderLine`. Báo giá chưa gửi của phiên bản khác bị từ chối như hiện nay.
- **AC8. Dữ liệu mẫu.** Lệnh nạp luôn ghi `rentalDays` 1. Trang xem trước giữ thẻ mẫu cho 3 ngày và ghi là giá mẫu. Chạy lại lệnh nạp không sửa sản phẩm đã có.
- **AC9. Cấu hình.** `.env.example` giải thích hai biến theo giá một ngày. Thiếu một biến thì vẫn chặn báo giá.
- **AC10. Cổng.** Format, lint, test, test server, integration, build, smoke đạt. Kiểm tra 390 và 1440 px bằng chuột và bàn phím ở cả hai khu.

Lưu ý khi làm: đừng thêm chế độ tính mới, vì nhân thẳng giá 3 ngày với số ngày sẽ tăng tiền gấp ba. Đừng cho sửa `rentalDays` mà giữ giá cũ. Giá trị `rentalDays` lấy từ state, vì ô nhập không còn trong form. `tests/admin-ui.test.jsx` đang kiểm ô "Cho mấy ngày" và ví dụ cũ, sửa theo quy tắc mới.

### BL-61: tiêu chí nghiệm thu

Quy tắc và UAT: `docs/feature.md`, mục "4. Đơn thuê" và "Trang chủ và nội dung chính sách". File: `store-details.ts`, `rental-orders.tsx`, `rental-request.tsx`, `rental-bag.tsx`, `account/page.tsx`, `vi.json`, test. Không migration, không đổi contract hay nội dung ghi chú đã lưu.

- **AC1.** Đơn có dòng bắt đầu bằng đúng tiền tố mà `requestNotes` ghi khi khách chọn ship hiện "Khách đề nghị giao hàng, shop xác nhận khu vực và phí". Đơn khác hiện "Nhận–trả tại cửa hàng".
- **AC2.** Tiền tố nằm ở một hằng số dùng cho cả lúc ghi và lúc đọc. Test đi từ `requestNotes` tới thẻ đơn, gồm trường hợp có dòng tư vấn size đứng trước, đơn cũ và ghi chú trống.
- **AC3.** Câu đầu form trong giỏ và khung thuê: "Nhân viên sẽ xem yêu cầu của bạn trước khi xác nhận." Phần chọn cách nhận giữ nguyên. Mục "What should I check before renting?" trong giỏ (`rental-bag.tsx`) bỏ chữ "tại cửa hàng" khỏi câu về cách nhận và trả.
- **AC4.** Mô tả `/account`: "Cập nhật thông tin liên hệ và theo dõi các yêu cầu thuê của bạn." Không còn chữ hứa gửi yêu cầu đổi hoặc hủy trong khu khách. Không mở `orders.change`.
- **AC5.** Không câu nào nói shop đã nhận giao, giao miễn phí hay có kênh liên hệ chưa cấu hình. Các cổng đạt.

Giới hạn: khách tự gõ đúng tiền tố đó trong ghi chú thì đơn của chính họ cũng hiện là đề nghị giao.

### BL-62: tiêu chí nghiệm thu

Quy tắc và UAT: cùng mục với BL-61. File: `hero-carousel.tsx`, CSS của thẻ banner, `products/page.tsx`, ba file mới trong `public/images`, `vi.json`, test, `scripts/smoke-test.mjs`.

- **AC1.** Banner không có số tiền, "/ 3 ngày", size, chất liệu hay tên mẫu, kể cả trong `aria-label`. Mỗi ảnh có loại trang phục, gợi ý dịp và chữ "Ảnh minh họa".
- **AC2.** Giữ ba ảnh, thứ tự, 7 giây, nút chọn ảnh, tạm dừng khi ẩn tab và kiểu giảm chuyển động. Vùng ngoài đổi từ `role="img"` sang `role="group"`, để trình đọc màn hình thấy các nút bên trong.
- **AC3.** `/products` không yêu cầu `sakura-*.png`. Ba ảnh WebP khung 2:3, 800 × 1200 px, tổng tối đa 250 KB ở mọi chiều rộng.
- **AC4.** Đường cắt và vị trí ba người mẫu không lệch so với `38344c7` ở 320, 390, 959, 960 và 1440 px.
- **AC5.** Giữ ba file PNG gốc: banner, smoke test và `ProductImage` của dữ liệu mẫu đang trỏ tới. Các cổng đạt.

Lưu ý: giữ `width="400" height="600"` của `<image>`, vì đường cắt dùng hệ tọa độ đó. Thử nén bằng sharp, WebP chất lượng 75, khung 800 × 1200: 105 KB, 31 KB và 29 KB. Không đổi tên, ẩn hay thay Funky Bird.

### BL-63: tiêu chí nghiệm thu

Quy tắc và UAT: `docs/feature.md`, mục "6. Tài khoản và mật khẩu". Vận hành: `docs/setup.md`, mục "4. Tài khoản" và "Bật email". Không migration.

Đường đi: `POST /api/auth/{change-password,forgot-password,reset-password}` và cùng ba tên dưới `/api/admin/auth/` → `handleAuth` → `User`, `Session`, `VerificationToken`, `AuditEvent`. Trang: `/forgot-password`, `/reset-password`, `/admin/forgot-password`, `/admin/reset-password`. Form đổi mật khẩu nằm ở `/account` và ở một trang tài khoản trong khu quản trị mà mọi nhân viên mở được. Lệnh `staff:password-reset`.

- **AC1. Đổi mật khẩu.** Cần phiên đúng khu, Origin, CSRF, mật khẩu hiện tại và mật khẩu mới 15 đến 128 ký tự. Trong một giao dịch: đổi hash, xóa mọi phiên khác ở cả hai khu, xóa liên kết đặt lại, ghi nhật ký. Phiên đang dùng còn chạy. Tối đa 5 lần một phút cho mỗi tài khoản.
- **AC2. Xin liên kết.** Mọi email đúng dạng nhận cùng mã HTTP, nội dung và header. Tìm tài khoản, tạo liên kết và gửi thư chạy sau khi đã trả lời (`after()`), nên thời gian không phụ thuộc email. Chỉ gửi khi tài khoản đang hoạt động; khu quản trị cần `StaffProfile` đang hoạt động, khu khách cần tài khoản không có `StaffProfile`.
- **AC3. Liên kết.** 32 byte ngẫu nhiên, DB chỉ lưu SHA-256, `identifier` gồm mục đích, khu và mã người dùng, hạn 30 phút, tối đa 3 liên kết còn hạn mỗi tài khoản kể cả khi xin cùng lúc. Địa chỉ lấy từ `APP_ORIGIN`. Mã nằm sau dấu `#` để không vào log máy chủ, và trang xóa mã khỏi thanh địa chỉ sau khi đọc.
- **AC4. Đặt lại.** Mở trang không dùng mất liên kết. Mật khẩu không hợp lệ không làm mất liên kết. Hai yêu cầu cùng lúc với một mã: đúng một yêu cầu thành công. Hết hạn, đã dùng, sai mã, sai khu, tài khoản vừa bị khóa: cùng một lỗi. Thành công thì xóa mọi phiên ở cả hai khu và mọi liên kết còn lại, không tự đăng nhập.
- **AC5. Đua với đăng nhập.** Đăng nhập bằng mật khẩu cũ đang chạy khi mật khẩu đổi thì không tạo được phiên. Có test cho cả hai khu.
- **AC6. Hạn mức.** Xin và dùng liên kết có hạn mức riêng theo địa chỉ mạng, không ăn vào hạn mức đăng nhập. Bị giới hạn trả 429 như nhau với mọi email.
- **AC7. Thiếu email.** Không có hoặc sai cấu hình `EMAIL_*`: xin liên kết trả 503 trước khi tìm tài khoản, giao diện nói chưa gửi được thư. Đăng nhập, đổi mật khẩu và build vẫn chạy. SMTP lỗi: người dùng thấy câu trả lời thường, log chỉ có mã lỗi.
- **AC8. Thư.** Tiếng Việt, có liên kết, hạn dùng và câu bỏ qua nếu không phải mình yêu cầu. Không có tên, mật khẩu hay liên kết quản trị trong thư khách. Thư báo sau khi đổi không có liên kết đặt lại.
- **AC9. Nhật ký.** Một `AuditEvent` cho mỗi lần đổi hoặc đặt lại, kể cả bằng lệnh. Không có mật khẩu, mã, email trong nhật ký và log.
- **AC10. Lệnh cho người vận hành.** `staff:password-reset` chỉ nhận tài khoản có `StaffProfile`, hỏi mật khẩu ẩn hai lần, xóa phiên và liên kết, ghi nhật ký, không đổi quyền hay trạng thái khóa.
- **AC11. Giao diện.** Bốn trang và hai form dùng được bằng bàn phím ở 320, 390 và 1440 px, có nhãn, `autocomplete` đúng, lỗi trong `role="alert"`, tiêu điểm không rơi về `body`. Khu khách không có liên kết sang khu quản trị. Bốn trang có noindex kể cả khi site mở cho Google và không có trong sơ đồ site (theo cách làm của BL-14).

Lưu ý: `AdminShell` chỉ hiện form đăng nhập khi chưa có phiên, nên hai trang quản trị mới cần ngoại lệ như `/admin/login`; `adminPage` từ chối đường dẫn không có trong menu. Băm mật khẩu trước khi mở giao dịch để không giữ khóa lâu. Khóa dòng `User` khi tạo, khi dùng liên kết và khi tạo phiên. `staff.version` không đổi khi đổi mật khẩu, nên phần kiểm phiên bản lúc nhân viên đăng nhập không đủ cho AC5. Dùng `EMAIL_*` và `sendEmail`, không dùng bảng `OrderNotification` vì bảng đó gắn với đơn.

Giới hạn: form đăng ký vẫn cho biết email đã có tài khoản, như hiện nay. Email đăng ký chưa được xác minh, nên khách gõ nhầm email thì người giữ hộp thư đó có thể đặt lại mật khẩu. Không có hàng đợi gửi lại; khách không nhận được thư thì xin lại.

### BL-64: tiêu chí nghiệm thu

Quy tắc và UAT: `docs/feature.md`, mục "6. Tài khoản và mật khẩu". File: `src/server/http/security.ts`, `src/server/auth/handler.ts`, test. Dùng bảng `RateLimitBucket` hiện có, không migration. Làm trước BL-63 trong cùng đợt.

- **AC1.** Hạn mức `auth.account` tính theo cặp địa chỉ mạng và email, 5 lần một phút. `auth.credentials` giữ 20 lần một phút theo địa chỉ mạng.
- **AC2.** Test tái hiện: `TRUST_PROXY_IP=true`, địa chỉ A sai 5 lần, lần 6 nhận 429; địa chỉ B đăng nhập đúng cùng email nhận 200. Chạy ở cả hai khu. Test đỏ trên `38344c7`.
- **AC3.** Địa chỉ IPv6 tính theo dải `/64`, nếu không một người có thể đổi địa chỉ liên tục. Header trống hoặc sai dạng dùng chung một hạn mức, không gây lỗi 500.
- **AC4.** Bảng hạn mức chỉ có bản băm, không có email hay địa chỉ. Câu trả lời không cho biết email có tồn tại.
- **AC5.** Không bật `TRUST_PROXY_IP` thì chạy như hiện nay, và `docs/setup.md` nói rõ hậu quả.

Giới hạn: người ở cùng một mạng với chủ shop vẫn chặn được trong một phút. Người có rất nhiều địa chỉ dò được nhiều hơn 5 lần mỗi phút; mật khẩu tối thiểu 15 ký tự là lớp chặn chính. Tài liệu Vercel (https://vercel.com/docs/headers/request-headers, đọc ngày 24/12/2026) ghi rằng Vercel tự ghi đè `X-Forwarded-For` và không chuyển địa chỉ do người gửi đặt, nên bật `TRUST_PROXY_IP=true` ở đó là đúng.

### BL-65: tiêu chí nghiệm thu

Quy tắc và UAT: `docs/feature.md`, mục "8. Sản phẩm và ảnh". Vận hành: `docs/setup.md`, mục "8. Migration".

Đường đi: `admin.products.list` và `admin.products.save` → `input.ts` → `admin-service.ts` → bảng mới `ProductDetail`; trang khách đọc qua `storefront.ts`.

| Cột                               | Kiểu            | Nội dung                       |
| --------------------------------- | --------------- | ------------------------------ |
| `productId`                       | khóa chính, FK  | Một sản phẩm tối đa một dòng   |
| `sizeLabel`                       | chữ, tối đa 30  | Size in trên nhãn              |
| `bust`, `waist`, `hips`, `length` | chữ, tối đa 15  | cm, một số hoặc khoảng `82-86` |
| `material`                        | chữ, tối đa 200 | Chất liệu theo nhãn            |
| `care`                            | chữ, tối đa 500 | Cách bảo quản                  |

- **AC1. Migration** chỉ tạo bảng mới, mọi cột nội dung được phép trống, không sửa `Product`, không nạp dữ liệu. `db:default` chạy hai lần đạt.
- **AC2. DB chưa migrate.** Danh mục, trang chi tiết, báo giá, gửi đơn, danh sách và lưu sản phẩm Admin chạy như trước. Có test xóa bảng rồi chạy lại các luồng đó. Form không gửi phần này và báo chưa dùng được. Gọi thẳng API có gửi thì trả 503 và không lưu nửa chừng.
- **AC3. Kiểm dữ liệu** ở form và server: số từ 1 đến 300, tối đa một chữ số thập phân, khoảng có số đầu không lớn hơn số cuối, nhận dấu `-`, `–` và `—`, lưu thành `-`. Ô trống lưu là trống. Sai thì báo tiếng Việt và giữ form; sửa ô nào thì bỏ dấu báo sai của ô đó.
- **AC4. Lưu** cùng giao dịch, `version`, idempotency, quyền `catalog:manage` và nhật ký của sản phẩm. Yêu cầu không có phần này thì giữ số đã lưu; xóa hết các ô thì trang khách trở về câu chưa cung cấp.
- **AC5. Trang khách** chỉ hiện ô có dữ liệu, có đơn vị cm và câu số đo của món đồ. Nhóm trống hết giữ câu hiện tại. Chỉ có size trên nhãn thì hiện size đó, vẫn nói shop chưa cung cấp số đo và không bảo khách đối chiếu số đo. Chữ của shop hiện nguyên văn, HTML là chữ.
- **AC6. Phụ kiện** không hiện ngực, eo, mông ở cả hai khu; số đã lưu không bị xóa khi đổi danh mục.
- **AC7.** API danh mục công khai không đổi. Tồn, giá, giỏ, báo giá không đọc bảng này. Các cổng đạt, kiểm tra 390 và 1440 px.

Lưu ý: không thêm cột vào `Product`. Prisma đọc mọi cột của model, nên code mới trên DB cũ sẽ làm hỏng cả danh mục và gửi đơn. Không `include` quan hệ mới trong truy vấn dùng chung. Trong giao dịch, kiểm bảng bằng `to_regclass` như `outbox.ts`, vì bắt lỗi truy vấn thì giao dịch đã hỏng.

### BL-66: việc của chủ shop

Đây là danh sách việc cần hỏi, không phải tư vấn pháp lý. Lượt lập kế hoạch này chưa đối chiếu văn bản gốc.

1. Hỏi Sở Công Thương xem web có phải thông báo trước khi mở theo Điều 23 Nghị định 248/2026/NĐ-CP không, hồ sơ gồm gì, làm ở đâu. Web cho khách gửi yêu cầu thuê nhưng không thanh toán trên web; nói rõ điều này khi hỏi.
2. Cung cấp tên cá nhân hoặc đơn vị chủ sở hữu, địa chỉ, cách liên hệ và mã số nếu có, để đăng công khai.
3. Duyệt nội dung chính sách riêng tư và điều khoản thuê, gồm bảng đền bù mà trang chủ nói đã công khai. Liên quan BL-06: hai liên kết ở chân trang đang dẫn tới trang không có.

Nhóm phát triển không tự viết nội dung pháp lý. Khi có đủ nội dung thì làm trang ở BL-06.

### BL-56: tiêu chí nghiệm thu

Quy tắc và UAT: `docs/feature.md`, mục "10. Google và chia sẻ liên kết". Đường đi: `products/[slug]/page.tsx` → `storefront.ts` → bảng `Product`. Không đổi API, bảng hay câu chữ chính sách.

- **AC1. Không có hoặc đang ẩn.** Trả 404, có noindex, tiêu đề "Không tìm thấy sản phẩm — Elmee". Hai trường hợp giống hệt nhau.
- **AC2. Mất DB.** `/products/<slug>` trả 500, không phải 200 hay 404, để công cụ tìm kiếm quay lại sau thay vì gỡ trang. Khách thấy lỗi tiếng Việt, tab có tiêu đề, "Thử lại" mở được sản phẩm khi DB trở lại.
- **AC3. Báo đang mở.** Bấm sản phẩm ở danh mục, giỏ, yêu thích, tra lịch, sản phẩm liên quan: liên kết mờ đi ngay. Quá 300 ms thì hiện "Đang mở sản phẩm…", trình đọc màn hình đọc được. Mở nhanh thì không hiện khung chờ hay thông báo.
- **AC4. Trang khác.** `/feedback` giữ "Đang tải…". Các trang dựng tĩnh mở như trước.
- **AC5. Test.** Smoke kiểm 500 khi không có DB và 404 khi có. Test giao diện cho hai mốc của AC3. Xem ở 390 và 1440 px.

Giới hạn: Next dựng phần thân của trang 404 và 500 này bằng JavaScript, nên tắt JavaScript thì thân trang trống. Mã HTTP, tiêu đề 404 và noindex vẫn đúng. Khung "Đang tải…" cả trang khi mở sản phẩm từ giỏ và yêu thích được thay bằng AC3, vì khung đó buộc Next gửi mã 200 trước.

### BL-57: tiêu chí nghiệm thu

Quy tắc và UAT: `docs/feature.md`, mục "Tìm và lọc sản phẩm" và "10. Google và chia sẻ liên kết". Đường đi: `products/page.tsx` → `catalogForHtml` trong `storefront.ts` → `catalog.tsx`; danh sách của trình duyệt vẫn qua `catalog.list`.

- **AC1. HTML.** `/products` có liên kết và tên của mọi sản phẩm đang hiển thị: sáu thẻ đầu, phần còn lại trong `<noscript>`. Tắt JavaScript vẫn thấy và mở được. Sản phẩm ẩn không có trong HTML.
- **AC2. Giá mới.** Trang dựng theo từng yêu cầu, không lưu đệm. Trình duyệt vẫn tải lại danh sách và thay bản trong HTML. Báo giá, giỏ, yêu thích chỉ dùng danh sách của trình duyệt.
- **AC3. Tìm, lọc, xếp** tại chỗ như trước, dùng được ngay với bản trong HTML. Riêng ô tìm chờ danh sách của trình duyệt vì cần mô tả: hiện "Đang tải…", không báo sai là không có.
- **AC4. Lỗi.** Mất DB hoặc quá 3 giây: trang vẫn 200, "Đang tải…" rồi lỗi và "Thử lại" như trước. Chỉ lần tải của trình duyệt lỗi: giữ danh sách, vẫn báo lỗi.
- **AC5. Không làm hai lần.** Chuyển trang trong web không đọc DB cho HTML, vì trình duyệt đã có danh sách. Mở `/products` từ menu vẫn hiện ngay.
- **AC6. Dữ liệu và dung lượng.** HTML chỉ có trường của thẻ sản phẩm, không có mô tả, số lượng hay mã nội bộ. Không lệch khi hydrate.

Giới hạn: tải trang trực tiếp đọc danh sách hai lần, một cho HTML và một cho lần làm mới. `/products` không còn là trang tĩnh nên mỗi lần tải chạy server.

### BL-32: tiêu chí nghiệm thu

Đường đi: `orders.*` → `order-service.ts`, `service.ts` → `mapCustomerOrder`. Không đổi bảng, trạng thái hay ghi chú khách được đọc.

- **AC1. Khách.** Tạo, gửi lại, danh sách, xem, hủy và `orders.change` không có mã nhân viên trong lịch sử. Lỗi trùng đơn chỉ trả mã đơn của khách.
- **AC2. Quản trị** vẫn nhận `actorId`, tên và phạm vi người làm.
- **AC3. Ghi chú** của nhân viên khách vẫn đọc như `docs/feature.md`, mục 4.
- **AC4. Tab đang mở.** Mã cũ bắt buộc `actorId` là chữ, nên phản hồi cho khách giữ trường này với giá trị rỗng. Mã mới nhận cả khi thiếu trường. Bỏ hẳn trường ở một bản sau, khi không còn tab cũ.

### BL-67: tiêu chí nghiệm thu

Phần 1. Quy tắc và UAT: `docs/feature.md`, "Khách hủy yêu cầu". Thao tác mới `orders.cancel`, `POST /api/v1/me/orders/cancel`, vào `{ orderId, version, idempotencyKey }`, ra đơn của khách → `order-service.ts` → bảng `RentalOrder`, `AuditEvent`. Không migration. Không dùng lại `orders.change`.

- **AC1. Server.** Chỉ phiên khách, đúng chủ đơn, đúng `version`, đơn đang `pending`. Đơn chuyển sang `cancelled` trong một giao dịch có CSRF, chống gửi trùng và nhật ký phạm vi khách.
- **AC2. Từ chối.** Đơn người khác và đơn không có: `NOT_FOUND`, như nhau. Bảy trạng thái còn lại: `CONFLICT`, không ghi gì. Đơn bị nhân viên đổi trước: `CONFLICT`. Chưa đăng nhập: 401. Phiên quản trị: `FORBIDDEN`. Trường thừa: 400.
- **AC3. Chạy đua.** Duyệt và hủy cùng lúc: đúng một thao tác thành công. Gửi lại cùng khóa trả đơn đã hủy, không ghi thêm.
- **AC4. Nút.** Chỉ đơn chờ duyệt có "Hủy yêu cầu", cùng câu đổi ngày là hủy rồi gửi lại. Bấm thì hiện phần xác nhận tại chỗ với "Giữ yêu cầu" và "Xác nhận hủy". Đơn đã xác nhận có câu nhắn shop, không có nút.
- **AC5. Sau khi bấm.** Thành công: thẻ đơn đổi trạng thái, có thông báo, tiêu điểm tới kết quả. Lỗi: giữ phần xác nhận. `CONFLICT`: tải lại danh sách, nói đơn vừa thay đổi. Mất phản hồi rồi bấm lại không báo sai.
- **AC6. Lịch sử và thư.** Cả hai khu thấy khách tự hủy, dùng cùng `action` "Cancelled" để thanh tiến trình đúng. Không thêm thư: mẫu `customer.order_cancelled` nói có lời nhắn của shop nên không dùng ở đây. Thư "chờ duyệt" chưa gửi tự bỏ qua, như `outbox.ts` đang làm.
- **AC7.** Không câu nào trên web nói về tiền cọc khi hủy.

### BL-69: tiêu chí nghiệm thu

Quy tắc và UAT: `docs/feature.md`, mục "2. Trang khách" và "4. Đơn thuê". Không đổi quy tắc kinh doanh, giá, API hay database. File: `store-details.ts`, `rental-dates.ts`, các component khu khách, `store.css`, `admin-shell.tsx`, test.

- **AC1. Size từ giỏ.** Size đã chọn của từng món trong giỏ, trừ phụ kiện, hiện trên form và nằm trong ghi chú đơn, cùng câu chữ với trang sản phẩm. Món không còn trong giỏ thì không có size.
- **AC2. Giới hạn 1000 ký tự.** Lời nhắn 600 và địa chỉ 200 ký tự luôn còn nguyên và đơn gửi được. Thiếu chỗ thì gộp món theo size, rồi rút ngắn tên món. Vẫn không đủ thì ghi rõ để shop hỏi lại. Form hiện đúng phần sẽ gửi.
- **AC3. Không gửi trùng.** Gửi lại cùng nội dung dùng cùng mã, kể cả khi shop đổi thứ tự sản phẩm.
- **AC4. Ngày** trong khu khách và tin nhắn viết 25/12/2026. Chưa chọn ngày thì tin nhắn không có ngày. Giá trị API và ô nhập không đổi.
- **AC5. Ô đồng ý** cỡ thường, nằm cạnh câu, bấm vào câu cũng chọn được, vùng bấm cao ít nhất 44 px.
- **AC6. Đăng xuất Admin** đưa tiêu điểm tới ô Email. Mở trang lần đầu thì không kéo tiêu điểm.

### BL-70: tiêu chí nghiệm thu

Phần 1. Quy tắc và UAT: `docs/feature.md`, "Giao đồ trước ngày nhận". Đường đi: `admin.orders.transition` → `order-service.ts`, `stock.ts`. **Không migration.** Thời điểm giao đã có trong `AuditEvent` ("On rental", `createdAt`), nhưng không cần đọc: đồ đang ở ngoài thì chắc chắn bận từ hôm nay.

- **AC1. Giữ đồ.** Đơn `renting` và `cleaning` giữ từ ngày sớm hơn giữa `pickupDate` và hôm nay. Ngày kết thúc như cũ. Quy tắc nằm một chỗ trong `allocationSources`, gồm cả điều kiện truy vấn, để lịch khách, tra danh mục, báo giá, duyệt đơn, tạm ngưng, giảm số lượng và "Có thể thiếu đồ" cùng đúng.
- **AC2. Khi giao sớm.** Trong cùng giao dịch, sau khi khóa đơn và sản phẩm, kiểm đủ đồ từ hôm nay tới hôm trước `pickupDate`, bỏ chính đơn này ra. Thiếu thì `UNAVAILABLE` với câu nói rõ vướng những ngày trước ngày nhận; trạng thái, `version`, nhật ký không đổi. Không kiểm lại ngày đã đặt.
- **AC3. Giao đúng ngày hoặc trễ** không thêm kiểm tra nào.
- **AC4. Test tích hợp**, số lượng 1 và 2: trống thì giao được và hôm nay báo hết; vướng đơn đã xác nhận, lịch tạm ngưng, đơn quá hạn, đồ đang giặt thì từ chối; đơn chờ duyệt không cản; giao sớm rồi giặt/kiểm trước ngày nhận vẫn giữ; `returned` nhả hết; giao sớm chạy đua với duyệt đơn khác thì không vượt số lượng.
- **AC5.** Giờ Việt Nam ở ranh giới nửa đêm. Kiểm tra và phép tính giữ đồ dùng cùng một "hôm nay".
- **AC6.** `pickupDate`, `returnDate`, `total` của đơn không đổi.

Giới hạn: lịch quản trị không phải sổ lịch sử. Ngày đã qua giữa hôm giao sớm và hôm nay có thể hiện trống, như đơn đã trả hiện nay. Không ảnh hưởng ngày khách đặt được.

### BL-71: tiêu chí nghiệm thu

Phần 1. Mỗi điểm có test gọi thẳng service hoặc HTTP, và không ghi gì khi từ chối. Không migration.

| Điểm                                           | Bằng chứng trên `df80d10`                                                                                                 | Phải thành |
| ---------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------- | ---------- |
| Sản phẩm thiếu dữ liệu, đã bị ẩn khỏi danh mục | `service.ts:244-248`, `order-service.ts:150-160` chỉ xem `visibility`; `mapCatalog` (`mappers.ts:264`) mới loại món thiếu | AC1        |
| Giá, tên đổi sau báo giá                       | `order-service.ts:150-165` không so lại; chỉ trình duyệt biết báo giá đã cũ                                               | AC2        |
| Giá nhiều ngày cho sản phẩm mới                | `input.ts:143` nhận 1 đến 366, `admin-service.ts:131-149` lưu nguyên                                                      | AC3        |
| Số điện thoại không có số, ví dụ `--------`    | `input.ts:92-95`, `order-service.ts:124`                                                                                  | AC4        |
| Ký tự NUL trong chữ                            | `input.ts:20,117`, `auth/handler.ts:43`: PostgreSQL không lưu được nên khách nhận 503 thay vì 400                         | AC5        |
| Đề nghị giao hàng mà không có địa chỉ          | `rental-request.tsx:287` chặn; `order-service.ts:182` lưu nguyên ghi chú                                                  | AC6        |

- **AC1.** Báo giá, gửi đơn, lịch từng món và tra danh mục coi món bị loại khỏi danh mục như món đang ẩn. Dùng chung một điều kiện với danh mục. Nhân viên vẫn thấy và sửa được.
- **AC2.** Khi gửi đơn, tính lại tiền bằng giá hiện tại và so tên, tiền từng dòng. Khác thì `QUOTE_EXPIRED` với câu kiểm tra lịch lại. Đơn đã gửi không đổi. Kiểm tra "báo giá đã có đơn" vẫn đứng trước.
- **AC3.** Sản phẩm mới chỉ nhận `rentalDays` 1. Sản phẩm cũ nhận 1 hoặc đúng số đang lưu.
- **AC4.** Cần ít nhất 8 chữ số, vẫn nhận `+`, dấu cách, ngoặc, gạch nối. Quy tắc nằm ở `src/lib/contact-details.ts`, hai phần dùng đúng nội dung này:

  ```ts
  /** The store must be able to call it, so digits count and separators do not. */
  export const isContactPhone = (value: string) =>
    /^\+?[\d ()-]{8,20}$/.test(value.trim()) &&
    value.replace(/\D/g, "").length >= 8;
  ```

- **AC5.** Mọi ô chữ và mã trong `input.ts`, và tên khi đăng ký, từ chối NUL bằng `VALIDATION`.
- **AC6.** Ghi chú có dòng đề nghị giao hàng (tiền tố ở `store-details.ts`) mà sau tiền tố không có địa chỉ, sau khi bỏ khoảng trắng, thì `VALIDATION`. Không đổi cách lưu ghi chú, đơn cũ vẫn đọc như trước.

**Bảng rà soát `df80d10`.** Mọi thao tác ghi dưới đây, trừ báo giá, có kiểm nguồn gửi và CSRF (`http/handler.ts:148-151`), hạn mức (`:153`), kiểu dữ liệu và trường thừa (`:175`), quyền đọc từ database (`unit-of-work.ts:47-74`). Báo giá công khai không cần CSRF nhưng có ba lớp còn lại.

| Nút                                             | Thao tác                           | Giao diện hiện nay                                                                                        | Server hiện nay                                                                                              | Còn hở                     |
| ----------------------------------------------- | ---------------------------------- | --------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------ | -------------------------- |
| Kiểm tra lịch thuê                              | `availability.quote`               | Bật khi thiếu ngày, địa chỉ (`rental-request.tsx:220`)                                                    | Ngày, trùng món, đang hiển thị, kho, giá tự tính (`service.ts:234-298`)                                      | BL-71 AC1, BL-72           |
| Gửi yêu cầu                                     | `orders.create`                    | Khóa nhưng không nói thiếu hồ sơ, địa chỉ (`rental-request.tsx:280-288`)                                  | Chủ báo giá, hạn, hồ sơ, ngày, kho, bản giá (`order-service.ts:105-166`)                                     | BL-71 AC1, AC2, AC6, BL-72 |
| Tra lịch nhanh                                  | `availability.check`               | Bật khi thiếu ngày (`quick-booking.tsx:181`)                                                              | Ngày (`service.ts:199-233`)                                                                                  | BL-71 AC1, BL-72           |
| Lưu liên hệ                                     | `profile.update`                   | Không kiểm dạng số (`session-panel.tsx:152-162`)                                                          | Tên, dạng số (`input.ts:90-96`)                                                                              | BL-71 AC4, BL-72           |
| Gửi đánh giá                                    | `reviews.create`                   | Bật khi chưa viết (`review-form.tsx:94`)                                                                  | Chủ đơn, đã hoàn tất, một lần, ảnh của mình (`service.ts:37-69`)                                             | BL-72                      |
| Tải ảnh đánh giá                                | `/me/reviews/media`                | Chỉ kiểm số ảnh và cỡ (`review-form.tsx:27`)                                                              | Chủ đơn, hoàn tất, loại, cỡ, 3 ảnh (`media.ts:60-201`)                                                       | BL-72                      |
| Các nút chuyển bước đơn                         | `admin.orders.transition`          | Duyệt vẫn bật khi quá ngày; ghi chú trống báo sau khi bấm (`admin-order-steps.tsx:171-177,201-218,288`)   | Bước hợp lệ, ghi chú, `version`, ngày và kho khi duyệt, điều kiện không đến lấy (`order-service.ts:260-318`) | BL-70, BL-72               |
| Lưu sản phẩm                                    | `admin.products.save`              | Báo thiếu sau khi bấm (`admin-products.tsx:409-463,863`)                                                  | Mọi ô, ảnh đã tải, số đang giữ, `version` (`admin-service.ts:40-182`)                                        | BL-71 AC3, BL-72           |
| Thêm ảnh phụ, tải ảnh                           | `/admin/products/media`            | Bật khi chưa có đường dẫn (`admin-products.tsx:738-766`)                                                  | Quyền, đường dẫn, loại, cỡ (`media.ts`)                                                                      | BL-72                      |
| Lưu lịch tạm ngưng                              | `admin.availability.save`          | "Đến hết ngày" chọn được trước "Từ ngày" (`admin-availability.tsx:452-458,473`)                           | Ngày, kho, lý do, `version` (`admin-service.ts:183-267`)                                                     | BL-72                      |
| Cho thuê lại                                    | `admin.availability.remove`        | Đúng                                                                                                      | `version` (`admin-service.ts:268-293`)                                                                       | Không                      |
| Lưu quyết định                                  | `admin.reviews.moderate`           | Bật khi chưa chọn, thiếu lý do (`admin-reviews.tsx:164`)                                                  | Đồng ý đăng, đơn hoàn tất, lý do (`admin-service.ts:344-378`)                                                | BL-72                      |
| Lưu quyền                                       | `admin.staff.update`               | Đúng, ẩn với chủ shop                                                                                     | Chỉ chủ shop, không tự sửa mình, không giao quyền phân quyền (`admin-service.ts:379-418`)                    | Không                      |
| Đăng nhập, đăng ký, mật khẩu                    | `/api/auth/*`, `/api/admin/auth/*` | Mật khẩu ngắn báo sau khi gửi; đặt lại bấm được khi chưa đọc xong liên kết (`password-forms.tsx:134,190`) | Độ dài, hạn mức, liên kết, phiên (`auth/handler.ts`, `password-service.ts`)                                  | BL-72                      |
| Giỏ, yêu thích, lọc, phân trang, lịch từng ngày | Không ghi server                   | Khóa đúng (`selection-actions.tsx`, `catalog.tsx:600-618`, `availability-calendar.tsx:209-240`)           | Không cần                                                                                                    | Không                      |

Đã kiểm và không hở: tiền do server tính; báo giá của khách khác không dùng được; ngày quá khứ bị chặn lúc báo giá, gửi và duyệt; nhân viên không nhảy bước; khách không xem được trạng thái giặt/kiểm. API nhận số lượng tới 100 mỗi món trong khi web luôn gửi 1: vẫn đúng kho, đúng giá và shop duyệt tay, nên giữ nguyên.

### BL-72: tiêu chí nghiệm thu

Phần 2. Quy tắc và UAT: `docs/feature.md`, "Nút chưa dùng được". Kỹ thuật: `docs/structure.md`, "Khóa nút". Không đổi server, API hay database.

- **AC1. Nút dùng chung.** Mở rộng `LockableButton` cho `type="submit"`: khi khóa thì có `aria-disabled`, bấm bị chặn bằng `preventDefault`, vẫn nhận tiêu điểm. Admin dùng cùng hành vi mà không import mã khu khách; chuyển nút ra `components/ui` nếu cần. `disabled` thật chỉ dùng lúc đang gửi như hiện nay.
- **AC2. Lý do** là chữ thường nhìn thấy cạnh nút, nối bằng `aria-describedby`, một việc một lúc theo thứ tự ô trên form. Không dùng `role="alert"` cho mỗi phím gõ. Mở khóa thì câu biến mất và không kéo tiêu điểm.
- **AC3. Chặn cả Enter.** `onSubmit` kiểm lại cùng điều kiện. Bỏ `aria-disabled` bằng F12 rồi bấm cũng không gửi yêu cầu.
- **AC4. Không khóa nhầm.** Điều kiện tính từ giá trị ô hiện tại, nghe cả `input` và `change`. Bấm nút đang khóa thì đọc lại giá trị thật trong ô; đủ thì mở khóa và gửi. Có test đặt giá trị ô mà không phát sự kiện, như trình quản lý mật khẩu. Giới hạn đã biết, chỉ khi ô địa chỉ được điền mà không có sự kiện nào: nút "Gửi yêu cầu" không đọc lại, và ở màn hình rộng có thể phải bấm "Kiểm tra lịch thuê" hai lần. Gõ bình thường không gặp.
- **AC5. Đăng nhập, đăng ký, mật khẩu** không khóa vì ô trống hay mật khẩu ngắn; `required` và `minLength={15}` của trình duyệt chặn gửi. Không đặt `maxLength` cho mật khẩu, vì nó cắt mật khẩu dán vào mà không báo. Nút đặt lại mật khẩu khóa tới khi đọc xong liên kết.
- **AC6. Từng nút:**

| Nút                                | Khóa khi                                                                                                       |
| ---------------------------------- | -------------------------------------------------------------------------------------------------------------- |
| Kiểm tra lịch thuê, tra lịch nhanh | Thiếu ngày, ngày quá khứ, ngày trả trước ngày nhận, quá 367 ngày. Form thuê thêm: chọn giao mà chưa có địa chỉ |
| Gửi yêu cầu                        | Chưa đăng nhập, thiếu tên, số điện thoại chưa đúng, thiếu địa chỉ giao, báo giá hết hạn                        |
| Lưu liên hệ                        | Thiếu tên, số chưa đúng theo `isContactPhone`                                                                  |
| Gửi đánh giá                       | Chưa viết nội dung, quá 3 ảnh, ảnh quá 4 MB hoặc sai loại                                                      |
| Duyệt đơn                          | Ngày nhận đã qua theo giờ Việt Nam                                                                             |
| Xác nhận chuyển bước               | Chưa có ghi chú, trừ "Khách không đến lấy"                                                                     |
| Lưu quyết định đánh giá            | Chưa chọn quyết định hoặc chưa có lý do                                                                        |
| Lưu lịch tạm ngưng                 | Thiếu ô, ngày kết thúc trước ngày bắt đầu, số món ngoài 1 đến 100                                              |
| Lưu sản phẩm                       | Thiếu ô bắt buộc hoặc ảnh. Ô số đo sai vẫn báo sau khi bấm như hiện nay                                        |
| Thêm ảnh phụ                       | Chưa có đường dẫn hợp lệ                                                                                       |

- **AC7. Giao sớm.** "Giao đồ" vẫn mở. Khi hôm nay trước ngày nhận, phần xác nhận ghi ngày nhận, nói đồ được giữ từ hôm nay và chỉ đưa đồ sau khi web báo đã giao.
- **AC8.** Không khóa nút "Lưu" chỉ vì chưa đổi gì. Không đổi các nút đã đúng trong bảng BL-71.
- **AC9.** Kiểm tra 390 và 1440 px, bàn phím, tự điền của trình duyệt cho đăng nhập và liên hệ, giảm chuyển động. Chữ lý do tương phản tối thiểu 4,5:1.

### BL-73: tiêu chí nghiệm thu

Phần 2. File: `home-rental-policy.tsx`, `vi.json`.

- **AC1.** Bước 1 không còn "số lượng" ở cả câu gốc và câu dịch. Phần còn lại của câu giữ nguyên.
- **AC2.** Câu và giá liên quan ưu đãi 20%, banner không giá, câu 3 mẫu thử và câu giấy tờ tùy thân không đổi.

### BL-67, BL-70 đến BL-73: chia việc và test

| Phần                 | File sản phẩm                                                                                                                                                                                                                                                                                                                                                                                                |
| -------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| 1. Server và hủy đơn | `contracts.ts`, `api/http.ts`, `response-validation.ts`, `action-feedback.ts`, `contact-details.ts` (mới), `store-details.ts`, `order-workflow.ts`, `input.ts`, `order-service.ts`, `service.ts`, `admin-service.ts`, `stock.ts`, `mappers.ts`, `auth/handler.ts`, `rental-orders.tsx`                                                                                                                       |
| 2. Khóa nút và chữ   | `focus.tsx`, `components/ui/button.tsx` hoặc file cạnh nó, `rental-request.tsx`, `rental-dates.ts` (thêm giới hạn 367 ngày để form biết trước), `rental-date-fields.tsx`, `quick-booking.tsx`, `session-panel.tsx`, `review-form.tsx`, `password-forms.tsx`, `auth-sign-in.tsx`, `home-rental-policy.tsx`, `admin-order-steps.tsx`, `admin-reviews.tsx`, `admin-availability.tsx`, `admin-products.tsx`, CSS |

Chung hai phần chỉ có `vi.json` (phần 1 thêm cạnh "Order not found.", phần 2 sửa câu bước 1 và thêm ở chỗ khác) và `contact-details.ts` với nội dung đã chốt ở trên. Phần 1 dùng `LockableButton` hiện có, không sửa `focus.tsx`.

Test phải đổi, không được xóa mà không thay:

- **Phần 1.** `action-feedback.test.jsx` thêm `orders.cancel` vào danh sách. `rental-contracts.test.ts` "repository puts owner…" đổi theo điều kiện truy vấn mới. `rental-service.test.ts` "a new product keeps every field…" tạo với `rentalDays: 3` rồi sửa thành 2, phải đổi. Các test giao đơn ngày 2030, 2031 (`review photos…`, `availability check matches…`) nay giữ đồ từ hôm nay, chạy lại và chỉ sửa dữ liệu mẫu nếu vướng. `admin-boundary.test.jsx` giữ nguyên: `orders.change` vẫn không có đường gọi.
- **Phần 2.** `api-interactions.test.jsx:100,151` (gửi khi thiếu hồ sơ, thiếu địa chỉ) và `focus-recovery.test.jsx:424` (báo giá hết hạn) chuyển sang `aria-disabled` và kiểm lý do. Các form được điền thiếu rồi bấm trong test phải điền đủ hoặc kiểm nút khóa. Giữ nguyên chỗ kiểm lúc đang gửi hoặc đang tải (`error-messages.test.jsx:403`) và lịch từng ngày (`fashion-booking.test.jsx`). `admin-orders-ui.test.jsx:111` đang chờ lỗi ghi chú sau khi bấm, đổi thành nút khóa kèm lý do.

Hai phần xong thì gộp lại rồi QA chạy mọi UAT và gọi thẳng API cho từng dòng còn hở.

### Đợt quản trị: BL-35 đến BL-39 và BL-55

Sáu mục đi chung một bản bàn giao với [BL-82](#bl-82-hai-vai-trò) và [BL-80](#bl-80-mời-nhân-viên) để chủ shop duyệt một lần. Các tiêu chí dưới đây viết trước BL-82: "chủ shop" với nghĩa vai trò nay là Admin, và ca "thiếu một quyền lẻ" không còn trên giao diện vì Staff có đủ quyền; server vẫn giữ các điều kiện đó. Quy tắc và UAT: `docs/feature.md`, mục "3. Trang quản trị" và "9. Feedback".

Không được phá: cách tính tồn trong `stock.ts` (đơn chờ và đã trả không giữ, quá hạn và giặt/kiểm giữ không có ngày kết thúc); quyền đọc từ database ở mỗi yêu cầu; nhật ký chỉ thêm; khách không nhận được trường mới nào của quản trị. Không migration, không đổi cookie, phiên hay cách đăng nhập.

Hình dạng contract đã chốt để hai người làm song song. `Page` và `InventoryBlock` như hiện có.

```ts
export interface StockOrder extends RentalDates {
  id: string;
  contactName: string;
  status: OrderStatus;
  quantity: number;
  /** Days that count in the calendar. No end while overdue or being cleaned. */
  heldFrom: string;
  heldTo: string | null;
}
export interface AdminStockSnapshot {
  products: AdminStockProduct[];
  productSlug: string | null;
  days: AdminStockDay[];
  /** Absent when the caller may not manage orders. */
  orders?: StockOrder[];
  blocks: InventoryBlock[];
}
export interface AdminReview extends CustomerReview {
  items: string[];
  /** Absent when the caller may neither view customers nor manage orders. */
  customerName?: string;
}
export const activityKinds = [
  "product",
  "availability",
  "review",
  "staff",
] as const;
export type ActivityKind = (typeof activityKinds)[number];
export interface ActivityEntry {
  id: string;
  at: string;
  kind: ActivityKind;
  /** The stored action; the page translates it. */
  action: string;
  /** Product name, staff name or order id. Empty when no longer known. */
  subject: string;
  note: string;
  /** Empty when the account has no name or an operator's command did it. */
  actorName: string;
}
// "admin.customers.get": { customerId: string } -> Profile
// "admin.reviews.list": like today -> Page<AdminReview>
// "admin.activity.list": { page?: number; kind?: ActivityKind } -> Page<ActivityEntry>
// "admin.availability.list" is removed: the stock snapshot carries the blocks.
```

#### BL-35: Lịch kho

`/admin/availability` → `admin.availability.stock` → `admin-read-service.ts`, `stock.ts` → `OrderLine`, `RentalOrder`, `InventoryBlock`.

- **AC1. Theo tuần.** Bảy cột từ thứ Hai, ngày 1 nằm đúng thứ. Mỗi ô có ngày và số còn lại, hôm nay và ngày hết đồ có dấu hiệu ngoài màu. Đọc được ở 320, 390 và 1440 px, không cuộn ngang.
- **AC2. Chi tiết ngày.** Bấm hoặc Enter ở một ô: bên dưới hiện ba số của ngày và từng mục đang giữ. Tên đọc của ô có ngày đầy đủ và số còn lại. Mở trang thì chọn sẵn hôm nay, tháng khác thì ngày 1.
- **AC3. Khớp số.** Với mọi ngày trong tháng, tổng `quantity` của `orders` giữ ngày đó bằng `reserved`, của `blocks` bằng `blocked`. Cả hai lấy từ cùng lần đọc `allocationSources`, không viết lại quy tắc giữ đồ. Thử: đã xác nhận, giao sớm, quá hạn, giặt/kiểm.
- **AC4. Quyền.** Thiếu `orders:manage` thì phản hồi API không có trường `orders`; trang chỉ ghi số món khách đặt. Có quyền thì mỗi đơn có mã, tên, trạng thái, ngày thuê, số món và liên kết `/admin/orders?order=<mã>`.
- **AC5. Địa chỉ.** `product`, `month`, `day` nằm trong URL. Giá trị sai được bỏ qua, không báo lỗi trắng trang. Chọn một ngày thì ghi cả sản phẩm đang xem, không tải lại lịch. Back từ đơn về đúng ngày.
- **AC6. Tạm ngưng theo tháng.** Danh sách "Đang tạm ngưng trong tháng" lấy từ `blocks` của tháng và sản phẩm đang xem. Trang không còn tải lịch của tháng hay món khác. Bỏ `admin.availability.list` ở mọi lớp.
- **AC7. Như cũ.** Thêm, sửa, kéo dài lịch đang chạy, cho thuê lại, câu lý do khóa nút và báo xung đột không đổi. Lưu xong thì lịch và danh sách cùng mới. Tải lại lịch bị lỗi, kể cả sau khi đăng nhập lại, thì form đang mở và chữ đã gõ còn nguyên; "Thử lại" không đóng form.

Giới hạn: ngày đã qua chỉ tính đơn còn đang giữ đồ, như số hiện nay. Tab Lịch kho mở từ trước bản này phải tải lại.

#### BL-36: Trang từng khách

`/admin/customers?customer=<mã>&history=<trang>`, cùng kiểu với `/admin/orders?order=<mã>` → `admin.customers.get` (mới, `customers:read`) và `admin.orders.list` có `customerId` (`orders:manage`) → `User`, `RentalOrder`.

- **AC1. Địa chỉ.** Mở khách từ danh sách đổi URL. Tải lại, mở ở tab khác: đúng khách, đúng trang lịch sử. Back về đúng `query`, `page` và tiêu điểm ở khách vừa mở.
- **AC2. Nội dung.** Tên, số điện thoại gọi được, tổng số đơn, 20 đơn mỗi trang mới nhất trước, mỗi đơn có mã mở được, ngày và trạng thái. Không có email.
- **AC3. Quyền.** Chỉ có `customers:read`: thấy tên, số điện thoại và câu nói cần quyền đơn; không gọi `admin.orders.list`. Chỉ có `orders:manage`: không vào được trang khách.
- **AC4. Phạm vi.** `admin.customers.get` dùng cùng điều kiện với danh sách. Mã không có, hoặc là nhân viên chưa từng thuê, trả `NOT_FOUND`; mã sai dạng (quá dài, `%00`) trả `VALIDATION`. Cả hai trường hợp trang báo "Không tìm thấy khách hàng." và có nút về danh sách.

#### BL-37: Đánh giá có tên khách và món

`/admin/reviews` → `admin.reviews.list` → `CustomerReview`, `RentalOrder`, `OrderLine`.

- **AC1.** Mỗi đánh giá hiện tên các món theo đơn đã chụp lại. Ai có `reviews:moderate` cũng thấy.
- **AC2.** Tên khách là tên trên đơn. API chỉ trả `customerName` khi người gọi có thêm `customers:read` hoặc `orders:manage`. Mã đơn là liên kết chỉ khi có `orders:manage`.
- **AC3.** Phản hồi của `reviews.create`, `admin.reviews.moderate` và trang `/feedback` không có hai trường mới. Lưu quyết định, giữ phần đang gõ ở đánh giá khác và phân trang như cũ.

#### BL-38: Nhật ký hoạt động

`/admin/activity` (mới, tên "Nhật ký") → `admin.activity.list` → `AuditEvent`, `User`, `Product`, `InventoryBlock`, `CustomerReview`. Mục menu và `operationPermission` khai `staff:manage`; service kiểm thêm `isOwner`, như `admin.staff.update`.

- **AC1. Chỉ chủ shop.** Nhân viên có mọi quyền khác: không thấy mục menu, mở trang bị từ chối, API trả 403. Người có `staff:manage` mà không phải chủ shop: API trả 403 với câu "Chỉ chủ shop xem được nhật ký." (thêm vào `vi.json`).
- **AC2. Danh sách.** Sự kiện `scope` quản trị của `product`, `inventory-block`, `review`, `staff`; mới nhất trước, cùng giờ thì theo mã; 20 dòng mỗi trang; lọc theo loại; `page` và `kind` trong URL. Giờ Việt Nam. Không có sự kiện của khách, đơn, mật khẩu hay ảnh.
- **AC3. Ghi rõ hơn từ nay.** Lưu sản phẩm ghi cũ → mới của tên, giá kèm đơn vị, số món, ẩn/hiện, và "đổi nội dung khác" cho phần còn lại; tạo mới ghi "Thêm mới" cùng giá và số món. Tạm ngưng ghi tên món, số món, ngày, lý do; sửa thì có cũ → mới. Quyền ghi quyền thêm, quyền bớt, khóa hay mở. Đánh giá ghi hành động duyệt hoặc từ chối riêng, ghi chú vẫn là lý do. Ghi trong cùng giao dịch.
- **AC4. Độ dài.** Ghi chú tối đa 1.000 ký tự: phần thay đổi trước, lý do cắt sau. Lý do dài 1.000 ký tự vẫn lưu được lịch tạm ngưng.
- **AC5. Dữ liệu cũ.** Dòng cũ vẫn hiện bằng tiếng Việt; ghi chú cũ về nhân viên chỉ dịch ở server. Tên món có đoạn giống nhãn ghi chú ("Áo · Số món: 9") vẫn hiện đủ. Hành động lạ ghi "Thao tác khác". Lịch tạm ngưng đã xóa trước bản này thì không rõ món nào, và trang nói vậy. Tài khoản tạo bằng lệnh ghi "Người vận hành", không ghi tên nhân viên đó là người làm.
- **AC6.** Bảng chỉ thêm, không migration, không thao tác sửa hay xóa. Địa chỉ kho ảnh và email không xuất hiện.

#### BL-39: Trở lại đúng trang sau khi đăng nhập

Đường đi: trang quản trị → `adminPage` → `/admin/login?from=` → `returnPath` trong `admin-shell.tsx`. Chỉ đổi nơi quay về; phiên, cookie và kiểm quyền giữ nguyên.

- **AC1.** Chưa đăng nhập mở `/admin/orders?order=<mã>`, đăng nhập: vào đúng đơn. Tương tự với bộ lọc của các trang quản trị khác.
- **AC2. An toàn.** Chỉ nhận khi đường dẫn trùng đúng một trang trong `adminNavigation` hoặc `/admin/account`. `https://…`, `//…`, `/admin/../…`, `\\…`, `/account` và chuỗi quá 1.000 ký tự đều về `/admin`. Trang đích vẫn kiểm quyền như thường.

#### BL-55: Tiêu điểm khi đóng thông báo ở Admin

- **AC1.** Đóng bằng Enter, Space hoặc chuột: tiêu điểm về phần tử trước đó nếu còn dùng được, không thì `admin-main`. Không bao giờ là `body`.
- **AC2.** Người dùng đã sang chỗ khác thì không kéo về. Khu khách giữ nguyên, vẫn về `store-main`.
- **AC3.** Admin không import file trong `components/store` (`tests/admin-frame.test.jsx` kiểm). Phần dùng chung chuyển sang `components/ui`, `focus.tsx` xuất lại.

#### Chia việc

| Phần              | File                                                                                                                                                                                                                                                                                                                                                                  |
| ----------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| 1. API và server  | `contracts.ts`, `api/http.ts`, `response-validation.ts`, `input.ts`, `unit-of-work.ts`, `stock.ts`, `admin-read-service.ts`, `admin-service.ts`, `mappers.ts`, `models.ts`; `tests/api-contract.test.jsx`, `tests/server/*`, `tests/integration/rental-service.test.ts`; `docs/structure.md`                                                                          |
| 2. Trang quản trị | `access.ts`, `admin-page.tsx`, `src/app/admin/*/page.tsx` (thêm `activity`), `admin-availability.tsx`, `admin-customers.tsx`, `admin-reviews.tsx`, `admin-activity.tsx` (mới), `admin-icons.ts`, `admin-provider.tsx`, `admin-shell.tsx`, `action-notice.tsx`, `store/focus.tsx`, `components/ui/*` (phần tiêu điểm), `admin.css`, `vi.json`; các test `.jsx` còn lại |

Hai phần không chung file. Phần 1 đưa contract trên vào trước, trong một commit riêng, để phần 2 lấy về rồi biên dịch được. Phần 1 cần câu mới cho người dùng thì báo phần 2 thêm vào `vi.json`.

Test phải đổi, không xóa mà không thay:

- **Phần 1.** `adminInputs` trong `rental-service.test.ts` bỏ `admin.availability.list`, thêm hai thao tác mới. Thêm ca: khớp số AC3 của BL-35; ba kiểu quyền của BL-35 và BL-37; `staff:manage` không phải chủ shop ở BL-38; ghi chú 1.000 ký tự.
- **Phần 2.** `admin-m1.test.jsx:328` và `locked-buttons.test.jsx:531` đang giả lập `admin.availability.list`; chuyển lịch vào `blocks` của `admin.availability.stock`, giữ nguyên ý kiểm. `admin-frame.test.jsx:482` và `admin-orders-ui.test.jsx:321` kiểm `from`, thêm ca có tham số và ca địa chỉ lạ.

Gộp xong thì chạy mọi cổng, integration và UAT ở 390, 1440 px bằng chuột và bàn phím.

### BL-82: hai vai trò

Quy tắc và UAT: `docs/feature.md`, mục 1 và 3. Đường đi: `StaffProfile.isOwner` → `src/server/auth/policy.ts` → phiên, danh sách nhân viên, trang và API. Bảng vai trò → quyền ở `src/lib/access.ts`.

Bất biến: không migration, không bỏ cột; mỗi thao tác `admin.*` vẫn kiểm một quyền ở server; tài khoản đã khóa không có quyền gì; không ai có quyền từ dữ liệu gửi lên.

- **AC1. Hai vai trò.** Admin làm mọi việc. Staff có đủ đơn thuê, sản phẩm, lịch kho, khách, đánh giá; không vào được Nhân viên và Nhật ký, kể cả gọi thẳng API.
- **AC2. Một nơi quyết định.** Quyền tính từ vai trò, không đọc cột `permissions`. Cột vẫn được ghi đủ quyền của vai trò để quay lại mã cũ được. Nhân viên cũ có quyền hẹp thành Staff đầy đủ ngay: chủ ý.
- **AC3. Khóa và mở.** `admin.staff.update` chỉ nhận `active`; gửi thêm `permissions` bị từ chối. Không ai khóa được Admin ở đây.
- **AC4. Trang Nhân viên.** Hiện email, vai trò, trạng thái, nút khóa hoặc mở. Email chỉ có trong `admin.staff.list`, không có trong phản hồi khác hay Nhật ký. Không còn ô chọn quyền. Mục menu tên "Nhân viên". "Chủ shop" với nghĩa vai trò đổi thành "Admin" ở mọi câu nhân viên đọc, gồm ghi chú cũ trong Nhật ký.
- **AC5. Lệnh tạo tài khoản.** `--role admin|staff` (`owner` vẫn hiểu là `admin`), bỏ `--permissions`. Đã có Admin thì từ chối và nêu `--replace-admin`. Có cờ này: khóa Admin cũ, bỏ vai trò Admin, xóa phiên và liên kết mật khẩu, ghi nhật ký, tạo Admin mới, tất cả trong một giao dịch.
- **AC6. Tài khoản mẫu.** Ba tài khoản `admin@`, `staff@`, `customer@example.com`. Bốn địa chỉ mẫu cũ bị khóa nếu đang có, bản xem trước nói rõ. Có Admin không phải mẫu thì bỏ qua Admin mẫu. Không đụng tài khoản khác.
- **AC7. Test.** Mọi thao tác `admin.*` đã khai được thử với Admin, Staff, Staff đã khóa và khách.

### BL-80: mời nhân viên

Quy tắc và UAT: `docs/feature.md`, mục 3 và 6. `/admin/team` → `admin.staff.invite`, `admin.staff.resend` → `admin-service.ts`, `password-service.ts` → `User`, `StaffProfile`, `VerificationToken`. Không migration, không mật khẩu tạm.

- **AC1. Mời.** Chỉ Admin. Nhập tên và email; tài khoản luôn là Staff. Tài khoản chưa có mật khẩu nên chưa đăng nhập được, danh sách ghi "Chưa đặt mật khẩu". Mời xong thì hai ô trống, nhập được người tiếp theo. API chỉ trả đúng/sai, không trả mã băm.
- **AC2. Thư.** Liên kết `/admin/reset-password#…` dùng một lần trong 24 giờ, thư ghi rõ thời hạn. Thư gửi sau khi lưu xong. Web không hiện liên kết.
- **AC3. Email.** Email đã có tài khoản, kể cả khách, bị từ chối. Chưa [bật email](../../docs/setup.md#bật-email) thì nút khóa kèm lý do và server cũng từ chối. Gửi lỗi thì Admin được báo đúng như vậy và gửi lại được.
- **AC4. Gửi lại.** Chỉ cho nhân viên đang hoạt động và chưa từng đặt mật khẩu. Liên kết cũ hết dùng khi có liên kết mới.
- **AC5. Thu hồi.** Khóa tài khoản thì mọi liên kết hết dùng, mở lại cũng không sống lại.
- **AC6. "Quên mật khẩu"** dùng được cho người được mời: nhận liên kết 30 phút như mọi nhân viên và đặt mật khẩu đầu tiên bằng liên kết đó.
- **AC7.** Quyền, CSRF, nguồn gửi, chống gửi trùng, hạn mức và nhật ký như thao tác nhân viên khác. Liên kết và mã không nằm trong nhật ký, log, bản ghi chống trùng hay phản hồi. `staff:provision` vẫn dùng được.

Giới hạn: phụ thuộc email của shop (BL-63). Không gồm xác minh hai bước, đổi email hay xóa tài khoản.

### BL-81: tiêu chí nghiệm thu

Đợt riêng, sau đợt quản trị, vì sửa cùng file. Không đổi gì người dùng thấy.

- **AC1.** Gỡ sáu thao tác `orders.change`, `admin.orders.resolve`, `admin.payments.list`, `admin.payments.record`, `admin.content.list`, `admin.content.save` khỏi contract, kiểm dữ liệu vào và ra, quyền, service, mapper và phần đọc `payments` trong `orderRelations`.
- **AC2. Giữ dữ liệu.** Không migration. Các bảng `OrderChange`, `PaymentEntry`, `EditorialContent`, `ContentProduct`, enum và trigger còn nguyên; `sql-models.test.ts` giữ nguyên. Hai quyền cũ vẫn đọc được mà không cấp gì.
- **AC3. Giữ quy tắc.** Đơn cũ còn yêu cầu thay đổi đang chờ vẫn bị chặn chuyển bước như hiện nay (`admin.orders.transition` trong `order-service.ts`). Nhân viên chưa có cách gỡ trên web; khách vẫn hủy được khi đơn còn chờ duyệt. Gỡ mã không làm khác đi. Trước khi mở bán, người vận hành đếm `OrderChange` đang chờ trong database thật; có thì mở mục riêng.
- **AC4.** Gọi các đường dẫn cũ vẫn 404. Mọi cổng và integration đạt; chỉ bỏ ca test của mã đã gỡ. Sửa đoạn "vẫn còn, nhưng không có đường gọi" trong `docs/structure.md`.

### BL-91: tiêu chí nghiệm thu

Không đổi chính sách, giá, kho, contract API hay quy tắc đăng nhập.

- **AC1 (D3).** Phiên hết hạn khi bấm "Gửi đánh giá": hiện câu báo hết phiên, tiêu điểm ở ô Email. Đúng khách đó đăng nhập lại thì điểm, lời, ô đồng ý và ảnh còn nguyên. Khách khác không bao giờ thấy.
- **AC2 (D3, D4).** Tải ảnh đánh giá hoặc ảnh sản phẩm gặp 401: form đăng nhập hiện ngay. Form sản phẩm còn nguyên sau khi đăng nhập lại.
- **AC3 (D2, D5).** Sai mật khẩu ở `/admin/login`, hoặc lưu sản phẩm bị 409: tiêu điểm về chỗ vừa dùng, không về `body`.
- **AC4 (D1).** Viền tiêu điểm trong story `/feedback` là màu sáng trên nền tối.
- **AC5 (D6).** Số ở "5 Không" và ô lọc không có kết quả đạt ít nhất 4,5:1.
- **AC6 (D7).** Trang sản phẩm không nhảy bậc tiêu đề; hình thức giữ nguyên.

### BL-92 và BL-93: tiêu chí nghiệm thu

Chỉ đổi cách trình bày. Không đổi quyền, dữ liệu ghi vào nhật ký hay contract API.

- **BL-92.** Mọi dòng ở `/admin/team` có cùng các cột: tên và email, vai trò, trạng thái, thao tác. Dòng Admin ghi lý do không khóa được thay cho nút. Từ 320 px trở lên, tên và email dài không tràn, email ngắn không bị ngắt giữa chữ; viền tiêu điểm không bị cắt. Khóa, mở, gửi lại thư mời và báo lỗi như cũ.
- **BL-93.** Đầu `/admin/activity` nói trang dùng để làm gì, ghi việc nào, và việc xử lý đơn xem ở đâu. Các dòng xếp theo ngày Việt Nam; mỗi dòng là một câu gồm giờ, ai, đã làm gì, với món, đơn hoặc người nào. Dòng cũ và việc lạ vẫn đọc được bằng tiếng Việt.

### BL-94: tiêu chí nghiệm thu

Không đổi giá, kho, lịch, trạng thái đơn hay quyền. Size vẫn là lời tư vấn. Quy tắc và UAT: `feature.md`, "Trang chi tiết sản phẩm và bảng size".

- **AC1.** `/rental-guide` không còn phần size; menu và chân trang ghi "Hướng dẫn thuê". Phần quy trình, mốc thời gian và hỏi đáp giữ nguyên chữ.
- **AC2.** Trang sản phẩm hiện mọi ảnh theo thứ tự shop đặt, đổi được bằng chuột, bàn phím và vuốt. Một ảnh thì không có nút thừa.
- **AC3.** Quần áo có bảng size; nút chọn size lấy tên từ bảng. Chưa có bảng riêng thì hiện bảng mẫu có ghi rõ là mẫu. Phụ kiện không có.
- **AC4.** Admin và Staff lập, thêm, sửa, bỏ size và quay về bảng mẫu trong form sản phẩm. Server kiểm lại tên, số đo, số dòng, `version`, quyền; lưu cùng giao dịch với sản phẩm.
- **AC5.** Chọn được nhiều ảnh phụ một lần, đúng thứ tự, tối đa 8 ảnh mỗi sản phẩm.
- **AC6.** Trước khi chạy migration `20261227000000_product_sizes`, danh mục, đặt thuê và lưu sản phẩm vẫn chạy. Số đo đã nhập trước đây không mất.
- **AC7.** 320, 390, 768, 1440 px không cuộn ngang.

## Tên mục cũ trong tài liệu

Ngày 23/12/2026, ba file trong `docs/` được viết lại theo khu vực. Các hạng mục đã xong bên dưới vẫn trích tên mục và số bước UAT cũ. Muốn đọc nguyên văn, dùng `git log -- docs/feature.md` rồi mở bản trước lần viết lại. Quy tắc còn hiệu lực nằm ở:

| Mục cũ được trích                                                                                                                                        | Mục mới                                                                     |
| -------------------------------------------------------------------------------------------------------------------------------------------------------- | --------------------------------------------------------------------------- |
| Lỗi và thông báo bằng tiếng Việt; Chữ tiếng Việt trong khu khách; Trạng thái danh mục khi tải; Lỗi tải và lỗi gửi…; Tiêu điểm…; Giữ dữ liệu khi tải lại… | `feature.md`, "Giỏ, dữ liệu đang nhập và khi có lỗi"; `structure.md`, mục 7 |
| Tra lịch cả danh mục trong một yêu cầu                                                                                                                   | `feature.md`, "Tra lịch"                                                    |
| Nhiều khách gửi yêu cầu cùng lúc; Gửi yêu cầu bị mất phản hồi và đăng xuất chậm                                                                          | `feature.md`, "Khách gửi yêu cầu"; `structure.md`, mục 3                    |
| Admin xây lại, giai đoạn 1, 2, 3; Câu chữ và form Admin                                                                                                  | `feature.md`, mục 1, 3 và 4                                                 |
| Soạn mô tả sản phẩm và ô chọn Admin                                                                                                                      | `feature.md`, mục 8                                                         |
| Thông báo đơn thuê qua email, bước 1                                                                                                                     | `feature.md`, mục 7                                                         |
| Cổng chất lượng trước khi merge; Test nghiệp vụ PostgreSQL trong CI                                                                                      | `setup.md`, mục 11                                                          |
| Đưa trạng thái giặt/kiểm đồ lên bản chạy thật                                                                                                            | `setup.md`, mục 8                                                           |

## 3. Chỉ chủ shop cung cấp được

1. Đã trả lời 27/12/2026: dùng Facebook, Instagram, TikTok; bỏ Zalo và hotline (BL-07).
2. Đã trả lời 24/12/2026: giá theo một ngày (BL-60). Cách đếm cả ngày nhận và ngày trả đã chốt cùng ngày. Shop tự nhập lại giá một ngày cho sản phẩm cũ.
3. Nội dung hợp đồng thuê và chính sách riêng tư, hoặc đồng ý tạm gỡ hai liên kết (BL-06).
4. Giấy phép web thương mại của Funky Bird. Chủ shop chọn giữ font này ngày 24/12/2026 (BL-09).
5. Đã trả lời 22/12/2026: phụ kiện là sản phẩm thường (BL-10). Còn cần danh sách, ảnh, giá.
6. Xác nhận Vercel có phải nơi chạy chính thức và có tự triển khai từ `main` không; tên miền, PostgreSQL vận hành, kho ảnh và người giữ secret (BL-11).
7. Sản phẩm thật: tên, ảnh, số lượng, số đo.
8. Đã trả lời: cần đổi và đặt lại mật khẩu qua email (BL-63). Đã chốt gửi bằng Gmail của shop; còn cần chủ shop điền các biến `EMAIL_*`.
9. Ngày mở site cho Google và địa chỉ dùng lâu dài (BL-14, không chặn hạng mục).
10. Có bật bắt buộc CI xanh (`verify`, `integration`) trước khi merge vào `main` trong cài đặt GitHub không (BL-03, không chặn hạng mục).
11. Đã trả lời 24/12/2026: khách tự hủy khi đơn chờ duyệt (BL-67). Cách xử lý tiền cọc khi hủy chưa chốt; web không nói gì về việc này.
12. Kết quả hỏi Sở Công Thương, thông tin chủ sở hữu, nội dung chính sách riêng tư và điều khoản (BL-66).
13. Số đo, chất liệu và cách bảo quản của từng sản phẩm (BL-65, không chặn phần code).
