# Feature — website làm được gì và dữ liệu đi đâu

## Sản phẩm mẫu cho /products

Chỉ nạp sản phẩm và ảnh minh họa vào DB phát triển hoặc thử nghiệm. Không nạp tài khoản, đơn hay chính sách giá. Kiểm tra trên DB trống đã migrate, chạy hai lần phải có đúng sáu sản phẩm công khai và sáu ảnh. Sửa một sản phẩm rồi chạy lại để kiểm tra dữ liệu đã sửa được giữ nguyên.

Trang chủ phân tách các phần bằng nền và khoảng cách. Kiểm tra ranh giới hero, quy trình, FAQ và ưu đãi ở 390, 768 và 1440 px.

Rà lại hệ thống khoảng cách giữa các phần và bố cục banner trang chủ. Kiểm tra hình ảnh, thứ tự thao tác, tiêu đề và liên kết ở 390, 768 và 1440 px.

Các dải nền trang chủ chạy sát hai mép. Chữ và nút dùng lề nội dung. Kiểm tra hero, quy trình, FAQ và ưu đãi ở 390, 768 và 1440 px để xác nhận hình ảnh tới mép, nội dung dễ đọc và trang không cuộn ngang.

Banner trang chủ luân phiên ba ảnh trang phục minh họa và có nút chọn từng ảnh. Header khu khách hiển thị hai biểu tượng riêng Tài khoản và Giỏ thuê cho cả khách và người đã đăng nhập. Hai biểu tượng dẫn đến `/account` và `/cart`, có tên truy cập tiếng Việt và luôn hiển thị trên điện thoại và desktop. Các tiện ích cá nhân tiếp tục xuất hiện khi có phiên khách.

Nghiệm thu header tại `/` ở 390, 768 và 1440 px. Kiểm tra cả hai biểu tượng dùng nét đỏ đô của theme. Dùng Tab và Enter để mở từng liên kết, kiểm tra viền focus, vùng chạm tối thiểu 44 × 44 px, giao diện khi bật giảm chuyển động và sự hiện diện của hai biểu tượng trước và sau đăng nhập.

Trang chủ dùng chuyển động nhẹ khi cuộn đến quy trình thuê và phản hồi trực tiếp khi tương tác. Kiểm tra ở 390, 768 và 1440 px với bàn phím và chế độ giảm chuyển động.

## Trang chủ và chính sách thuê Elmee

Header khu khách dùng menu chữ cho điều hướng desktop. Trên điện thoại, thanh điều hướng hiển thị nhãn dưới từng biểu tượng và có menu mở rộng. Header và điều hướng điện thoại dùng nền hồng nhạt `#f4e6e2`, viền `#d6bcb6` và điểm nhấn đỏ đô `#660000`. Footer dùng nền đỏ đô đậm. Cụm biểu trưng ELMEE và THUÊ LÀ MÊ là liên kết về trang chủ. Trang `/` dùng `background_main.jpg` làm nền giấy chung dưới hero, quy trình, FAQ và ưu đãi.

Nghiệm thu ở 390, 768 và 1440 px. Kiểm tra biểu trưng hiển thị trọn vẹn, hai dòng chữ nằm sát cạnh biểu trưng và cả cụm nhận focus như một liên kết về `/`. Kiểm tra các nền nối sát nhau, vân giấy hiện nhẹ, chữ dễ đọc và trang không cuộn ngang. Dùng bàn phím mở một câu hỏi và liên kết tới ưu đãi khi bật giảm chuyển động.

**Quy tắc.** Trang chủ trình bày ba ưu đãi và sáu bước thuê theo tài liệu Elmee cung cấp. Phạm vi này thay thế giới hạn cũ về việc hiển thị khối ưu đãi trên trang chủ đối với các chương trình Elmee đã cung cấp. Mỗi đơn áp dụng một chương trình ưu đãi tốt nhất. Elmee xác nhận điều kiện, đặt cọc, thanh toán và hoàn cọc ngoài website. Khách vẫn xem mẫu, tra lịch và gửi yêu cầu qua luồng hiện có. Yêu cầu đang chờ không giữ tồn. Nguồn tham khảo bố cục và điều hướng là [FAO Camera](https://faocamera.vn/).

**Bố cục.** Trang chủ luân phiên ba ảnh minh họa và trình bày quy trình theo infographic sáu bước. Danh sách và thẻ sản phẩm nằm ở trang danh mục; nút xem mẫu dẫn đến `/products`, nút tra lịch dẫn đến `/availability`.

Thử nghiệm `/products` từ 960 px đặt tìm kiếm, sắp xếp, danh mục, dịp mặc và bộ sưu tập ở cột trái bám khi cuộn trong danh sách. Hiện đồng thời cả ba nhóm, dùng nút sắp xếp trực tiếp và không tạo vùng cuộn riêng. Ở 1366 × 768, chọn kết hợp nhiều nhóm và bấm lần nữa để bỏ chọn. Màn hình nhỏ dùng nút mở bộ lọc. Tra lịch vẫn nằm trên danh sách. Kiểm tra cuộn đến cuối, lọc không có kết quả, xóa lọc và mở đóng bằng bàn phím mà không đổi URL.

Trên `/products`, chỉ dòng phụ trên tiêu đề và tiêu đề phụ trong bộ lọc dùng Sofia Sans VN Bold. Tên sản phẩm dùng Geist 500, tiêu đề chính và nút chính dùng Geist 600, mô tả dùng Geist 400, giá dùng Geist 700. Kiểm tra ở 390 và 1440 px, nhãn ngày và nhóm lọc tối thiểu 12 px ở cỡ mặc định, chữ không tràn và không có Funky Bird trong nội dung danh sách.

Thẻ sản phẩm trong danh sách và kết quả tra lịch trên `/products` có bóng nhẹ bao cả ảnh và thông tin. Kiểm tra ở 390 và 1440 px để xác nhận bóng không bị cắt, tiêu điểm bàn phím vẫn rõ và thẻ không dịch chuyển khi rê chuột.

Trên `/products`, từ 960 px đặt ba standee lệch chân, mẫu giữa đứng thẳng và hai mẫu ngoài nghiêng nhẹ sang hai bên, với nét nhấn truyện tranh phía trên nút kiểm tra lịch thuê. Dưới 960 px giữ một standee Soleil bên phải tiêu đề. Ảnh chỉ để trang trí. Rê chuột vào cụm để phóng nhẹ cả ba ảnh cùng lúc, bung tia và làm sao lấp lánh. Di chuyển giữa các ảnh không đổi lớp hoặc kích hoạt lại hiệu ứng. Rời cụm để trở về bố cục ban đầu. Khi bật giảm chuyển động, chỉ đổi màu và độ đậm của họa tiết. Ở 320, 390, 768, 959, 960 và 1440 px, kiểm tra ảnh không che chữ, không gây cuộn ngang và không cản thao tác mở lịch bằng chuột hoặc bàn phím. Giữ nguyên tìm kiếm, lọc, sắp xếp, phân trang và lưu yêu thích.

**Phụ kiện là sản phẩm.** Phụ kiện dùng chung model `Product`, form Admin, giá, tồn kho và luồng thuê với trang phục, phân biệt bằng danh mục “Phụ kiện”. Khách xem và lọc phụ kiện trong `/products`. Trang `/accessories` đã gỡ và trả 404, không có mục menu hay liên kết trỏ tới. UAT: trong Admin tạo một sản phẩm thuộc danh mục Phụ kiện và công khai, mở `/products`, lọc Phụ kiện và thấy đúng sản phẩm đó, mở chi tiết rồi tra lịch theo danh mục Phụ kiện. Khi chưa có phụ kiện nào, mục lọc hiện mờ với số 0. Mở `/accessories` để kiểm tra trang không tìm thấy.

Mở một trang phục và kiểm tra chỉ “Tủ đồ Elmee” được đánh dấu đang xem trong menu chính và menu mở rộng trên điện thoại. Kiểm tra các nhãn và nội dung tiếng Việt giữ nguyên sau khi chuyển sang khóa dịch tiếng Anh.

**UAT.** Ở 390, 768 và 1440 px, kiểm tra ranh giới giữa các phần, thứ tự và nội dung sáu bước, ba ưu đãi và bố cục khi bật giảm chuyển động. Dùng bàn phím mở danh mục, tra lịch và liên kết ưu đãi. Trang chủ không hiển thị thẻ sản phẩm hay biểu mẫu tra lịch.

## Lưu ảnh sản phẩm trên dịch vụ storage

**Util dùng chung.** Lớp lưu trữ nhận cấu hình kết nối, ghi tệp theo khóa đối tượng và đọc theo khóa hoặc URL gốc thuộc đúng cấu hình. UAT: dùng cùng giao diện lưu và đọc một tệp có khóa ngoài `products/` trên hai adapter thử nghiệm. Xác nhận URL khác tài khoản bị từ chối trước khi có yêu cầu mạng.

**Quy tắc.** Ảnh đại diện và ảnh phụ mới được chuẩn hóa rồi tải lên dịch vụ riêng tư được chọn qua `PRODUCT_IMAGE_STORAGE_URL`. Sau khi tải thành công, thao tác lưu gắn URL gốc vào `ProductImage` theo ID sản phẩm và thứ tự ảnh. Đường dẫn xem ảnh của ứng dụng kiểm tra quyền đối với ảnh nháp và chỉ phục vụ khách khi ảnh thuộc sản phẩm đang công khai. Ảnh hiện có và luồng ảnh phản hồi giữ cơ chế đọc hiện hành.

**UAT.** Với Cloudinary thử nghiệm, tạo sản phẩm và tải ảnh đại diện cùng ảnh phụ, lưu rồi mở lại để đối chiếu URL và thứ tự theo ID. Thử tải thất bại, gắn ảnh sang slug khác, xem ảnh trước khi công khai, công khai và chuyển lại về nháp. Kiểm tra ảnh cũ và ảnh phản hồi vẫn hiển thị đúng quyền.

## Phản hồi chuyển động trên cửa hàng

**Quy tắc.** Dùng chuyển động ngắn để nhấn bố cục và phản hồi thao tác trên khu khách. Nội dung, thao tác chính và trạng thái vẫn dùng được khi bật giảm chuyển động. UAT: ở 390 px, 768 px và 1440 px, kiểm tra thẻ, nút và khung tra lịch bằng chuột, bàn phím hoặc chạm. Bật giảm chuyển động để xác nhận hiệu ứng ngừng và đối chiếu luồng thuê hiện có.

## Nâng cấp giao diện hành trình thuê

- **Quy tắc.** Làm rõ thứ tự xem trang phục, tra lịch và gửi yêu cầu bằng bố cục, phân cấp chữ, màu và khoảng cách của ELMEE. Giữ điểm vào, thao tác hiện có, bộ lọc cục bộ, điều kiện ngày và số lượng, báo giá, trạng thái đơn và giới hạn nghiệp vụ.
- **UAT.** Ở 390 px, 768 px và 1440 px, kiểm tra bố cục trang chủ và danh mục, chiều rộng vùng tra lịch, khoảng cách điều khiển, chữ tiếng Việt và tiêu điểm bàn phím. Thử lọc danh mục, tra lịch cùng ngày với dữ liệu mẫu, mở chi tiết và tiếp tục theo luồng yêu cầu hiện có. Kiểm tra trạng thái trống/lỗi và chế độ giảm chuyển động.

## Plugin ECC và pstack cho Claude Code

- **Quy tắc:** repo dùng Claude Code với hai plugin khai báo trong `.claude/settings.json`. Quy tắc trong `AGENTS.md` và yêu cầu của người dùng đứng trước hướng dẫn của plugin. Hook của ECC chạy ở mức `minimal`. Thay đổi này chỉ thuộc công cụ phát triển, không đổi hành vi website.
- **UAT:** sau khi cài theo [setup.md](setup.md#plugin-claude-code), `claude plugin list` báo `ecc@ecc` và `pstack@pstack-claude` ở trạng thái enabled. Repo không còn tham chiếu tới vai trò, protocol hoặc validator của Codex.

## Khôi phục tuyến sản phẩm

- **Quy tắc:** `/products` hiển thị danh mục cùng công cụ tra lịch. `/products/[slug]` hiển thị chi tiết sản phẩm công khai hoặc trang không tìm thấy. Giữ các quy tắc thuê hiện hành khi khôi phục hai điểm vào.
- **UAT:** mở danh mục, tra lịch và lọc trên trang, sau đó mở một sản phẩm công khai để xem ảnh, giá và form thuê. Mở slug không tồn tại để kiểm tra trang lỗi.
- **Điều hướng mobile:** thanh xem lịch trên trang chi tiết phải nằm trên thanh điều hướng dưới. Ở 390 và 768 px, bấm “Xem lịch trống” và xác nhận trang cuộn tới form thuê, đồng thời thanh điều hướng vẫn sử dụng được.

Bảng ghi input, phản hồi và dữ liệu bền vững trong PostgreSQL. Tên bảng là model trong `prisma/schema.prisma`.

## Phạm vi đã chốt — tinh gọn luồng khách đặt thuê

**Quy tắc giới hạn:** khách duyệt/tìm sản phẩm, xem chi tiết, chọn số lượng/ngày, kiểm tra khả dụng và gửi yêu cầu; staff kiểm tra ngoài hệ thống rồi cập nhật trạng thái đơn. Không cung cấp thanh toán/ghi sổ thanh toán trong app, yêu cầu khách tự đổi ngày/hủy, trang lịch sử thuê riêng, trang public collection/lookbook, hoặc khối ưu đãi và lookbook/feedback minh họa trên trang chủ. Trang đơn của khách gộp mọi trạng thái để khách tra cứu; các URL đã bỏ không được còn trong menu. Không xóa migration/bảng cũ có thể chứa dữ liệu; chỉ ngắt khỏi luồng và API đang dùng. Trang feedback riêng giữ nguyên.

**UAT trước triển khai:** (1) khách có thể tìm sản phẩm, chọn ngày/số lượng, kiểm tra còn hàng, gửi yêu cầu và thấy mã đơn/trạng thái chờ duyệt; (2) trang `/account/orders` hiển thị cả đơn đang xử lý và đơn đã kết thúc, không có thanh toán hoặc yêu cầu đổi/hủy; (3) customer navigation không có history, collections hoặc lookbook; các route đó không hiển thị nội dung; (4) admin không còn trang/menu/endpoint ghi nhận thu/hoàn tiền nhưng vẫn xem và cập nhật trạng thái đơn; (5) trang chủ tập trung vào sản phẩm và đặt thuê, không có khu ưu đãi giả lập hay lưới cảm hứng lặp lại danh mục; (6) desktop/mobile giữ khả năng đọc, focus bàn phím và điều hướng tiếng Việt.

## Tông màu sáng và một ngôn ngữ — 14/11/2026

**Quy tắc giới hạn:** dùng nền trắng, điểm nhấn hồng sakura và vàng kem sáng; tránh sắc tím/mauve. Giữ chữ tối dễ đọc, màu nút chính đủ tương phản tối thiểu 4.5:1; giữ nguyên màu success/warning/error để không làm mờ trạng thái. Giao diện chỉ dùng tiếng Việt: bỏ công tắc VI/EN và bỏ lưu lựa chọn ngôn ngữ; giá trị English cũ trên thiết bị không được ảnh hưởng giao diện.

**UAT:** (1) trang chủ, danh mục, chi tiết sản phẩm và admin có nền trắng, điểm nhấn hồng/vàng pastel nhất quán, không ngả tím; (2) chữ thường trên nút/nền đạt tối thiểu 4.5:1, focus dễ thấy, màu trạng thái success/warning/error vẫn phân biệt; (3) không còn điều khiển VI/EN desktop/mobile/admin và `html lang` luôn là `vi`; (4) ở chiều rộng 390px nội dung không tràn ngang.

## Hành trình khách hàng

**Danh mục sau khởi tạo DB.** Khi chưa có sản phẩm `published`, danh mục rỗng là hợp lệ. Lệnh `db:default` không đưa dữ liệu xem trước vào cửa hàng.

| Tính năng và URL                                  | File sở hữu                                                                                                                | Input → output và luồng                                                                                                                                                                                                  | Database HTTP                                                                                                                                     |
| ------------------------------------------------- | -------------------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ | ------------------------------------------------------------------------------------------------------------------------------------------------- |
| Trang chủ `/`                                     | `(store)/page.tsx`, `home-rental-policy.tsx`, `rental-faq.tsx`                                                             | Xem giới thiệu, infographic sáu bước, FAQ và ưu đãi. Đi tới danh mục hoặc tra lịch bằng các nút trên trang.                                                                                                              | Nội dung trang chủ tĩnh. Các trang đích đọc dữ liệu thuê qua luồng hiện có.                                                                       |
| Danh mục `/products`, chi tiết `/products/[slug]` | `catalog.tsx`, `product-card.tsx`, `product-gallery.tsx`, `product-booking.tsx`, `src/lib/catalog.ts`                      | Tìm/lọc/sắp xếp tại trang, mở mẫu, xem ảnh/size tư vấn → chỉ sản phẩm published. Không tạo `/search`.                                                                                                                    | Đọc `Product` và `ProductImage` của sản phẩm công khai.                                                                                           |
| Lịch `/availability` và lịch trong PDP            | `availability-calendar.tsx`, `quick-booking.tsx`, `rental-date-fields.tsx`, `rental-calendar.ts`, `server/rental/stock.ts` | Chọn sản phẩm, ngày nhận/trả → số lượng còn ở thời điểm tra. Ngày quá khứ hoặc trả trước nhận bị chặn; cùng ngày/hôm sau hợp lệ. Đổi ngày kiểm lại.                                                                      | Đọc `Product`, `RentalOrder`/`OrderLine` đang giữ tồn (xem [giai đoạn 1](#admin-xây-lại-giai-đoạn-1)) và `InventoryBlock`; không giữ chỗ.         |
| Báo giá và yêu cầu thuê `/cart`, drawer ở PDP     | `rental-request.tsx`, `booking-drawer.tsx`, `booking-confirmation.tsx`, `server/rental/order-service.ts`, `pricing.ts`     | Sản phẩm/số lượng/ngày + ghi chú, liên hệ lấy từ hồ sơ → quote có hạn rồi mã đơn `pending`. Quote/create kiểm lại stock, giá và chủ đơn; gửi trùng có idempotency. Nhu cầu size/ship chỉ ở ghi chú và shop xác nhận sau. | `RentalQuote`, `QuoteLine`, `RentalOrder`, `OrderLine`, `AuditEvent`, `IdempotencyRecord`; snapshot liên hệ/giá để đơn cũ không đổi theo catalog. |
| Tài khoản `/account`, đơn `/account/orders`       | `session-panel.tsx`, `rental-orders.tsx`, `account-navigation.tsx`, `server/rental/service.ts`                             | Đăng ký, đăng nhập, sửa tên/SĐT, xem tất cả đơn của mình trên một trang. Khách liên hệ staff nếu cần thay đổi yêu cầu.                                                                                                   | `User`, `Session`, `RentalOrder`; update hồ sơ không sửa snapshot liên hệ của đơn cũ. Người khác biết ID cũng không đọc được đơn.                 |
| Yêu thích `/wishlist`, giỏ chọn mẫu `/cart`       | `saved-looks.tsx`, `rental-bag.tsx`, `selection-provider.tsx`, `src/lib/rental-selection.ts`                               | Thêm/bỏ mẫu, chọn số lượng → danh sách trên thiết bị. Đây là lựa chọn, không phải giữ tồn; thao tác không tự chuyển trang.                                                                                               | Không lưu wishlist/giỏ lên DB; localStorage có version và fallback bộ nhớ. Đơn chỉ ghi khi gửi yêu cầu thành công.                                |
| Feedback `/feedback`                              | `published-reviews.tsx`, `feedback-wall.tsx`, `src/lib/feedback-wall.ts`, `review-form.tsx`, `server/http/media.ts`        | Xem ảnh và tin nhắn shop đưa lên cùng đánh giá thật đã được đồng ý và duyệt; sau thuê hoàn tất khách gửi rating, câu chuyện, tối đa 3 ảnh → chờ duyệt.                                                                   | `CustomerReview`, `ReviewMedia`, `MediaAsset`, liên hệ `RentalOrder`; public chỉ approved + consent + completed. Ảnh WebP binary ở PostgreSQL.    |
| Hướng dẫn `/rental-guide`, liên hệ nhanh          | `contact-options.tsx`, `store-details.ts`, trang guide                                                                     | Đọc cách đo, sáu bước thuê, mốc thời gian và hỏi đáp và mở Zalo/Fanpage/Hotline đã cấu hình; thiếu thông tin thì báo đang cập nhật.                                                                                      | Không tự ghi DB hoặc gửi tin. Thông tin liên hệ là config công khai trong `store-details.ts`.                                                     |

## Hành trình quản trị — URL và quyền riêng

| Tính năng và URL                             | File sở hữu                                                                                   | Input → output và luồng                                                                                                                                                         | Database HTTP                                                                      |
| -------------------------------------------- | --------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ---------------------------------------------------------------------------------- |
| Đăng nhập `/admin/login`, dashboard `/admin` | `admin-shell.tsx`, `server/auth/*`, `admin-overview.tsx`                                      | Email và mật khẩu → phiên admin riêng. Quyền lấy từ `StaffProfile` mỗi thao tác. Phiên khách không dùng cho admin.                                                              | `User`, `Session`, `StaffProfile`; dashboard đọc dữ liệu theo quyền.               |
| Đơn `/admin/orders`                          | `admin-orders.tsx`, `server/rental/order-service.ts`                                          | Staff duyệt/từ chối, giao, nhận trả, hoàn tất và ghi chú trạng thái → trạng thái/version/audit. Kiểm tồn khi staff xác nhận. Staff tự kiểm tra/thỏa thuận thanh toán ngoài web. | `RentalOrder`, `OrderLine`, `AuditEvent`, `IdempotencyRecord`.                     |
| Sản phẩm `/admin/products`                   | `admin-products.tsx`, `admin-product-details.tsx`, `admin-service.ts`, `server/http/media.ts` | Tạo/sửa mô tả, số đo, chất liệu, cách bảo quản, giá thuê, số lượng, ẩn/hiện; upload ảnh → sản phẩm công khai khi published. Giảm lượng dưới mức đã giữ bị từ chối.              | `Product`, `ProductImage`, `ProductDetail`, audit/version. Không có biến thể size. |
| Khóa lịch `/admin/availability`              | `admin-availability.tsx`, `admin-service.ts`, `stock.ts`                                      | Khóa/mở số lượng theo khoảng bảo trì → lịch khách thay đổi sau lần đọc kế tiếp; không đè đơn đã giữ.                                                                            | `InventoryBlock`, audit/version.                                                   |
| Khách `/admin/customers`                     | `admin-customers.tsx`, `admin-read-service.ts`                                                | Tra cứu khách phục vụ đơn theo quyền `customers:read` → danh sách liên hệ.                                                                                                      | Đọc `User`, đơn liên quan; không ghi khi xem.                                      |
| Duyệt feedback `/admin/reviews`              | `admin-reviews.tsx`, `admin-service.ts`                                                       | Duyệt/từ chối review → public chỉ khi đơn completed và khách đã consent.                                                                                                        | `CustomerReview`, `ReviewMedia`, `MediaAsset`, audit.                              |
| Nhân viên `/admin/team`                      | `admin-team.tsx`, `admin-service.ts`, `server/auth/authorization.ts`                          | Owner cấp/thu hồi quyền, vô hiệu staff → áp dụng ngay ở request sau; cấm tự nâng quyền/cấp owner từ browser.                                                                    | `StaffProfile`, audit/version; owner đầu tiên được provision qua CLI máy chủ.      |

## API, trạng thái và phản hồi

`src/lib/api/contracts.ts` định nghĩa input/output; `src/lib/api/http.ts` ánh xạ operation đang dùng tới `/api/v1/*`. Các route tiền, yêu cầu đổi/hủy và quản lý editorial đã bị gỡ khỏi ánh xạ HTTP. Một số contract/service và bảng cũ còn trong source/migration để không phá lịch sử; không phải tính năng đang dùng. `src/server/rental/input.ts` kiểm input lúc chạy; `mappers.ts` không trả dữ liệu sổ tiền hoặc yêu cầu đổi/hủy cho API thật. `server/http/security.ts` kiểm session/scope, Origin, CSRF và rate limit; mutation chạy transaction với kiểm quyền/stock/version/idempotency. Ảnh upload JPEG/PNG/WebP tối đa 4 MB, tối đa 16 Mpx, được chuẩn hóa WebP; review tối đa 3 ảnh.

Đơn đi từ `pending → confirmed → renting → returned → completed`, với nhánh `rejected/cancelled` hợp lệ và bước tùy chọn `cleaning` sau khi nhận trả. Pending không giữ tồn; staff cập nhật trạng thái bằng admin. Thanh toán diễn ra bên ngoài app và không được hiển thị/ghi sổ trong luồng hiện tại. Lịch là snapshot, không phải kết nối realtime/push. Các nút submit có trạng thái đang xử lý, lỗi giữ form, thành công/toast sau commit; thao tác đọc lỗi hiện inline. Đường dẫn và nhiệm vụ khách/admin luôn tách nhau.

## Lỗi và thông báo bằng tiếng Việt

**Quy tắc giới hạn:** mọi lỗi và thông báo đã biết mà khách hoặc staff thấy từ API, kiểm tra form của ứng dụng và gợi ý dưới ô ngày đều là tiếng Việt. Server giữ câu tiếng Anh ổn định cùng mã lỗi; giao diện tra câu đó trong `src/lib/translations/vi.json`. Thêm câu mới thì phải thêm bản dịch, thiếu thì test tự động đỏ. Lỗi lạ hoặc lỗi nội bộ chỉ hiện "Có lỗi xảy ra. Vui lòng thử lại.", không hiện câu gốc hay chi tiết hệ thống. Quy tắc này áp dụng cả khi Admin đọc danh sách và lịch kho, theo [giai đoạn 2](#admin-xây-lại-giai-đoạn-2). Tra lịch nhanh chỉ hiện số mẫu còn trống khi đã thật sự kiểm tra. Danh sách sản phẩm đang tải thì nút tra lịch tạm khóa và ghi "Đang tải…"; tải lỗi thì bấm nút hiện lỗi của danh sách, giữ ngày đã chọn, và lỗi tự mất khi danh sách tải lại được. Không kiểm được mẫu nào thì chỉ hiện lỗi. Một số mẫu lỗi và không mẫu nào khác còn trống thì chỉ báo một số mẫu chưa kiểm tra được. Danh mục không có sản phẩm thì báo chưa tìm thấy món phù hợp, không nói hết đồ. Lỗi do thiếu cấu hình server hiện như dịch vụ tạm thời chưa sẵn sàng. Bản dịch không thêm giá, cọc, cách liên hệ, thời hạn hay cam kết của shop. Mã lỗi, HTTP status, form giữ dữ liệu khi lỗi và chống gửi trùng không đổi.

**UAT:** ở 390 và 1440 px, dùng DB thử nghiệm. (1) Mở `/products`, đọc gợi ý dưới ô ngày, rồi kiểm tra lịch trong form thuê của một mẫu khi chưa cấu hình chính sách giá. (2) Gửi yêu cầu cho mẫu vừa hết trong khoảng ngày đã chọn. (3) Gửi quá giới hạn trong một phút. (4) Để phiên hết hạn rồi gửi lại. (5) Ngắt mạng khi tải ảnh đánh giá. (6) Ở Admin, lưu một đơn đã được người khác cập nhật. (7) Giả lập một lỗi lạ ở khu khách. (8) Ngắt mạng rồi tra lịch nhanh. (9) Chặn riêng yêu cầu tải danh sách sản phẩm, tra lịch nhanh, rồi bỏ chặn và bấm "Thử lại" ở đầu trang. Mỗi trường hợp hiện một câu tiếng Việt, dữ liệu đã nhập còn nguyên, không có chữ tiếng Anh hay chi tiết hệ thống. Test tự động phải đỏ khi thử xóa một khóa dịch đang dùng.

## Chữ tiếng Việt trong khu khách

**Quy tắc giới hạn:** mọi chữ do ứng dụng viết mà khách thấy hoặc trình đọc màn hình đọc trong khu khách là tiếng Việt: tiêu đề tab, mô tả trang, nút, nhãn ẩn, chữ thay ảnh, gợi ý trong ô nhập, trang không tìm thấy và trang lỗi. Tiêu đề tab theo mẫu "Tên trang — Elmee". Thương hiệu trong khu khách là ELMEE; không còn "Rental Store" và không gọi trang đang chạy là "bản trải nghiệm". Tên thương hiệu, tên kênh và từ đã quen trong giao diện (Elmee, Local Brand Fashion, Zalo, Fanpage, Hotline, Email, Size, Freesize, Feedback, Menu, Check) được giữ. Dữ liệu shop hoặc khách tự nhập hiện nguyên văn. Trang chi tiết của phụ kiện không gọi món đó là trang phục, không hướng dẫn đo ngực, eo, hông và không hỏi size S/M/L; các bước chọn ngày, thêm giỏ và gửi yêu cầu giống sản phẩm khác. Chỗ nói chung về cả danh mục (menu, tìm kiếm, giỏ thuê, yêu thích, phiếu thuê) dùng "sản phẩm" hoặc "món". "Trang phục" chỉ dùng khi nói riêng về quần áo, hoặc đi cùng "phụ kiện". Không thêm kênh liên hệ, giá, chính sách hay cam kết của shop. Thiếu bản dịch thì test tự động đỏ. Khu Admin và trang `/layout-preview` nằm ngoài quy tắc này.

**UAT:** dùng DB thử nghiệm có một trang phục, một phụ kiện và một đơn của khách, ở 390 và 1440 px. (1) Mở lần lượt mọi trang khách, đọc tiêu đề tab. (2) Mở một đường dẫn sai và một sản phẩm không tồn tại. (3) Mở trang chi tiết của trang phục rồi của phụ kiện, so phần chọn size, số đo và nút hỏi shop. (4) Mở bảng liên hệ, form gửi yêu cầu và ảnh lớn; dùng bàn phím tới nút đóng và nghe hoặc đọc tên nút. (5) Mở đơn vừa gửi, xem tên thương hiệu và phần cập nhật đơn. (6) Chỉ để phụ kiện trong giỏ và yêu thích, rồi mở menu điện thoại, `/cart`, hộp xóa giỏ, `/wishlist`, cả khi hai trang trống, và ô tìm ở `/products`: không câu nào của ứng dụng gọi món là trang phục; tên bộ sưu tập shop nhập hiện nguyên văn. Không trang nào có câu tiếng Anh, "Rental Store" hay "bản trải nghiệm", không tràn ngang.

## Tra lịch cả danh mục trong một yêu cầu

**Quy tắc giới hạn:** form tra lịch nhanh ở `/products` và `/availability` kiểm tra mọi mẫu bằng một yêu cầu chỉ đọc, không phụ thuộc số lượng mẫu. Khách chưa đăng nhập dùng được. Kết quả là số lượng còn trống của từng sản phẩm công khai trong cả khoảng ngày, tính cả ngày nhận và ngày trả theo Asia/Ho_Chi_Minh, tối đa 367 ngày. Đơn chờ duyệt không giữ tồn; đơn đã xác nhận, đơn đang thuê và khóa lịch thì có. Mẫu được coi là còn trống khi còn ít nhất một món, giống kết quả báo giá cho một món. Tra lịch không tạo báo giá, không giữ chỗ, không trả giá hay thông tin đơn và khách. Khi chưa có chính sách giá, khách vẫn tra được lịch như ở lịch từng mẫu, còn bước báo giá vẫn bị chặn. Báo giá và gửi yêu cầu luôn kiểm tra lại tồn. Quy tắc hiện số mẫu ở mục trên giữ nguyên: mẫu không có trong kết quả là chưa kiểm tra được, không phải hết đồ.

**UAT:** dùng DB thử nghiệm có hơn 20 sản phẩm công khai, ở 390 và 1440 px. (1) Tra "Tất cả danh mục", rồi tra lại ít nhất 5 lần trong một phút: luôn có kết quả, không báo thao tác quá nhanh, mỗi lần chỉ có một yêu cầu mạng. (2) Tra ngày trùng một đơn chờ duyệt, một đơn đã xác nhận, một đơn đang thuê và một khóa lịch: chỉ ba trường hợp sau làm giảm số còn trống. (3) Tra khoảng có ngày nhận trùng ngày trả của đơn đã xác nhận: ngày đó vẫn tính là đang giữ. (4) Chọn từng danh mục và đối chiếu một mẫu trống, một mẫu hết với form thuê của mẫu đó. (5) Bỏ cấu hình giá rồi tra lại: vẫn có kết quả, form thuê báo chưa thể báo giá. (6) Ngắt mạng rồi tra: chỉ hiện lỗi tiếng Việt, không có số mẫu, ngày đã chọn còn nguyên. (7) Làm lại bước 1 chỉ bằng bàn phím.

## Trạng thái danh mục khi tải

**Quy tắc giới hạn:** `/products` phân biệt bốn trạng thái của danh sách sản phẩm: đang tải, tải lỗi, đã tải nhưng trống, đã tải và có sản phẩm. Chỉ khi đã tải xong mới được hiện số sản phẩm, số ở bộ lọc, câu danh mục trống hoặc câu không tìm thấy món phù hợp. Tải lỗi thì có nút "Thử lại" ngay tại vùng sản phẩm; từ khóa, bộ lọc và ngày đã chọn còn nguyên. Khi đã có danh sách mà lần tải lại bị lỗi, danh sách cũ vẫn hiện và dùng được kèm thông báo lỗi ở đầu trang, tra lịch vẫn chạy, giỏ thuê và yêu thích vẫn lưu trên thiết bị. Khi nhiều lần tải chồng nhau, lần bắt đầu sau cùng quyết định; phản hồi cũ về muộn bị bỏ qua. Biểu tượng chờ và hiệu ứng mở kết quả đứng yên khi khách bật giảm chuyển động, chữ báo trạng thái vẫn hiện. Kết quả tra lịch ở `/availability` có phần đầu, nút "Đóng" và nhãn còn trống rõ ràng như ở `/products`; đóng kết quả thì tiêu điểm về form tra lịch. Số đếm và câu danh mục trống dùng từ "sản phẩm" vì danh mục có cả phụ kiện. API, tồn kho và URL không đổi.

**UAT:** ở 390 và 1440 px, dùng DB thử nghiệm có cả trang phục và phụ kiện. (1) Làm chậm yêu cầu danh sách rồi mở `/products`, nhập từ khóa khi đang chờ: chỉ thấy trạng thái đang tải, không có số 0 hay câu báo trống. (2) Chặn yêu cầu danh sách rồi tải lại trang: vùng sản phẩm báo chưa tải được. Bỏ chặn, bấm "Thử lại" bằng bàn phím: danh sách hiện, từ khóa còn nguyên, tiêu điểm không mất. (3) Khi danh sách đã hiện, chặn yêu cầu danh sách rồi chuyển sang cửa sổ khác và quay lại: danh sách cũ còn nguyên, có thông báo lỗi. Tra lịch và thêm một món vào giỏ, bỏ chặn, bấm "Thử lại", rồi tải lại trang: món vẫn trong giỏ. (4) Giữ phản hồi đầu, quay lại cửa sổ để tải lần hai, rồi thả phản hồi đầu sau cùng: danh sách theo lần hai. (5) Dùng DB không có sản phẩm công khai: hiện "Chưa có sản phẩm trong danh mục". Có sản phẩm nhưng tìm từ không khớp: hiện "Chưa tìm thấy món phù hợp." (6) Bật giảm chuyển động rồi lặp lại bước 1 và tra lịch: biểu tượng chờ đứng yên, chữ vẫn hiện. (7) Tra lịch ở `/availability`: phần đầu, nút "Đóng" và nhãn trên ảnh rõ, không tràn ngang. Đóng bằng bàn phím: tiêu điểm về nút tra lịch, ngày còn nguyên.

## Nhiều khách gửi yêu cầu cùng lúc

**Quy tắc giới hạn:** khi nhiều khách báo giá hoặc gửi yêu cầu gần như cùng lúc, server tự thử lại các giao dịch đụng nhau, tối đa 8 lần và không bắt đầu lần mới sau 5 giây. Khách chỉ thấy lỗi khi có lý do thật (hết đồ, báo giá hết hạn, gửi quá nhanh) hoặc khi vẫn chưa xử lý được sau các lần thử. Trường hợp sau báo "Đang có nhiều yêu cầu cùng lúc. Vui lòng bấm gửi lại.", không ghi gì vào DB và giữ nguyên nội dung đang nhập. Bấm gửi lại với cùng nội dung không tạo đơn thứ hai. Đơn chờ duyệt vẫn không giữ tồn, nên nhiều khách có thể cùng gửi yêu cầu cho món cuối; khi staff duyệt cùng lúc thì chỉ duyệt được trong số lượng còn lại. Thao tác ghi của Admin dùng chung cách thử lại này; quyền, `version` và giao diện Admin không đổi.

**UAT:** dùng DB thử nghiệm. (1) Tám khách đã có báo giá gửi yêu cầu cùng lúc cho một sản phẩm còn đủ đồ, rồi cho tám sản phẩm khác nhau: mỗi khách nhận một mã đơn chờ duyệt. (2) Một khách gửi cùng yêu cầu nhiều lần cùng lúc: chỉ có một đơn. (3) Bốn khách gửi yêu cầu cho sản phẩm chỉ còn một món, trùng ngày: cả bốn đơn chờ duyệt. Duyệt cùng lúc thì chỉ một đơn được xác nhận. (4) Giả lập server vẫn bận sau các lần thử, ở 390 và 1440 px: câu báo tiếng Việt hiện dưới form; ngày, ghi chú, cách nhận và địa chỉ còn nguyên. Bấm gửi lại bằng bàn phím: có đúng một đơn. (5) Trong lúc nhiều khách gửi yêu cầu, staff duyệt một đơn khác: đơn được duyệt bình thường.

## Lỗi tải và lỗi gửi không làm mất chỗ đang dùng

**Quy tắc giới hạn:** ở khu khách, một lần tải hoặc gửi bị lỗi không được làm mất món đã lưu, dữ liệu đang nhập hay vị trí bàn phím, và không được báo điều app chưa biết. Khi chưa tải được danh sách sản phẩm lần nào, `/cart` và `/wishlist` báo chưa tải được và có nút "Thử lại" tại chỗ; không ghi "Đang tải…" mãi, không hiện số món và không nói giỏ hay yêu thích đang trống. Lựa chọn lưu trên thiết bị không bị ghi hay xóa trong lúc đó. Sau "Thử lại", tiêu điểm ở vùng nội dung vừa tải hoặc nội dung chính của trang, kể cả trang lỗi và trang 404. Gửi form bị lỗi thì tiêu điểm về nút hoặc ô vừa dùng; nếu nút đó còn bị khóa thì tới câu lỗi. App không kéo tiêu điểm về khi khách đã chuyển sang chỗ khác. Chuyển động do app tạo khi đổi bộ lọc, đổi trang và mở form trên điện thoại ngừng khi khách bật giảm chuyển động. Báo giá, tồn kho, chống gửi trùng và khu Admin không đổi.

**UAT:** ở 390 và 1440 px, dùng DB thử nghiệm. (1) Lưu hai món vào giỏ và một món vào yêu thích, chặn yêu cầu danh sách rồi mở lại `/cart` và `/wishlist`: thấy báo lỗi và "Thử lại", không có câu trống. Bấm "Thử lại" bằng bàn phím khi còn chặn, rồi bỏ chặn và bấm lại: đủ món cũ, tiêu điểm ở vùng nội dung. (2) Xóa dữ liệu trên thiết bị rồi làm lại bước 1: chỉ sau khi tải được mới báo trống. (3) Vẫn chặn, mở một đường dẫn sai và bấm "Thử lại" ở đầu trang: tiêu điểm ở nội dung chính. (4) Chặn danh sách rồi mở form thuê ở trang chi tiết: không có mục món đã chọn bị trống. (5) Ở `/cart` và ở ngăn đặt thuê, ngắt mạng rồi kiểm tra lịch và gửi yêu cầu bằng Enter: câu lỗi hiện, tiêu điểm ở nút vừa bấm, dữ liệu còn nguyên. Nối mạng, nhấn Enter: có đúng một đơn chờ duyệt. (6) Làm chậm yêu cầu gửi, chuyển tiêu điểm sang liên kết khác khi đang chờ: tiêu điểm ở nguyên đó. (7) Đăng nhập sai mật khẩu bằng Enter: tiêu điểm ở ô hoặc nút vừa dùng. (8) Bật giảm chuyển động, đổi bộ lọc, đổi trang, mở form chọn ngày và bộ lọc trên điện thoại: không có chuyển động.

## Tiêu điểm khi nút vừa dùng biến mất

**Quy tắc giới hạn:** ở khu khách, khi điều khiển đang giữ tiêu điểm biến mất hoặc bị khóa do thao tác của khách, tiêu điểm tới một chỗ có nghĩa, không rơi về đầu trang.

- **Tài khoản.** Đăng nhập, đăng ký, đăng xuất xong thì tiêu điểm tới vùng tài khoản đang hiện. Lưu liên hệ xong mà form thu lại thì tiêu điểm tới dòng "Sửa thông tin liên hệ".
- **Nút còn trên trang nhưng hết dùng được.** Thêm vào giỏ, sang trang cuối hoặc về trang đầu của danh mục, về tháng hiện tại của lịch: tiêu điểm ở lại nút đó, trình đọc màn hình biết nút không dùng được, bấm nữa không có tác dụng.
- **Lịch từng mẫu.** "Thử lại" đưa tiêu điểm tới vùng lịch. Quay lại cửa sổ khi đang ở một ngày thì lịch cập nhật mà tiêu điểm vẫn ở ngày đó; ngày đó không còn chọn được thì tiêu điểm tới vùng lịch. Không chọn được ngày khi lịch chưa tải xong.
- **Đơn thuê.** "Làm mới" xong thì tiêu điểm về nút này. Gửi đánh giá xong thì tiêu điểm tới dòng trạng thái đánh giá. Báo giá hết hạn khi tiêu điểm đang ở nút gửi thì tiêu điểm tới câu báo hết hạn.
- **Nội dung tự đổi.** Quay lại cửa sổ mà danh sách sản phẩm vừa đổi có thể gỡ đúng chỗ khách đang đứng ở `/cart` hoặc `/wishlist`. Báo giá mất hiệu lực thì tiêu điểm tới câu báo phải kiểm tra lịch lại. Món bị ẩn thì tới vùng giỏ thuê hoặc vùng yêu thích.
- **Thông báo nổi.** Đóng thông báo thì tiêu điểm về chỗ khách vừa rời; chỗ đó không còn thì tới nội dung chính. Đóng bằng chuột hoặc chạm thì trang không cuộn.
- **Không giành tiêu điểm.** Khách đã chuyển sang chỗ khác, hoặc vừa bắt đầu một yêu cầu khác, thì kết quả của yêu cầu trước không kéo tiêu điểm về.

Dữ liệu, API, chống gửi trùng, giảm chuyển động và khu Admin không đổi.

**UAT:** ở 390 và 1440 px, dùng DB thử nghiệm, chỉ dùng bàn phím. Sau mỗi bước, tiêu điểm nhìn thấy được, hoặc ở vùng chứa kết quả, và Tab đi tiếp từ đó.

1. Ở `/account`, `/account/orders`, `/cart` và ngăn đặt thuê: đăng nhập bằng nút rồi bằng Enter trong ô mật khẩu, đăng xuất. Đăng ký tài khoản mới, lưu liên hệ lần đầu.
2. Chặn yêu cầu tải phiên rồi đăng nhập: tiêu điểm ở vùng báo lỗi tài khoản. Bỏ chặn, bấm "Tải lại tài khoản".
3. Ở `/account/orders`, bấm "Làm mới". Gửi đánh giá cho một đơn hoàn tất.
4. Ở trang chi tiết, sang tháng sau rồi về tháng này. Đứng ở một ngày, chuyển cửa sổ rồi quay lại. Chặn yêu cầu lịch, bấm "Thử lại", bỏ chặn, bấm lại.
5. Bấm "Thêm vào giỏ thuê", rồi Enter lần nữa: giỏ có một món.
6. Ở danh mục trên sáu sản phẩm, sang tới trang cuối rồi về trang đầu.
7. Lưu liên hệ với phản hồi chậm, trong lúc chờ bấm "Kiểm tra lịch thuê": lưu xong không kéo tiêu điểm về form liên hệ.
8. Đóng thông báo nổi bằng nút của nó.
9. Lặp lại một lần gửi sai mật khẩu, xóa món khỏi giỏ, bỏ yêu thích và đóng kết quả tra lịch: kết quả như trước.
10. Ở `/cart`, kiểm tra lịch cho hai món rồi đứng ở nút gửi. Đổi giá một món trong Admin, quay lại cửa sổ: tiêu điểm ở câu báo sản phẩm trong báo giá đã đổi. Đứng ở nút "Xóa" của một món, ẩn món đó rồi quay lại: tiêu điểm ở vùng giỏ thuê. Ẩn cả món cuối: tiêu điểm vẫn ở vùng này. Làm tương tự với nút yêu thích ở `/wishlist`. Lặp lại khi đang đứng ở ô ghi chú: tiêu điểm và chữ đang gõ còn nguyên.

## Giữ dữ liệu khi tải lại, đúng người khi đổi tài khoản

**Quy tắc giới hạn:** ở khu khách, app giữ điều đã biết khi tải lại và chỉ hiện dữ liệu cho đúng tài khoản.

- **Danh sách sản phẩm đổi.** Shop thêm, ẩn hoặc sửa sản phẩm khác không làm mất phần đang nhập, báo giá hay mã đơn vừa hiện ở `/cart`. Món trong giỏ bị ẩn, hoặc đổi tên, giá, số ngày mỗi block, thì báo giá cũ không dùng được nữa và khách phải kiểm tra lịch lại. Đơn đã gửi không đổi.
- **Tải lại tài khoản lỗi.** App giữ trạng thái đăng nhập đã biết, báo lỗi và có nút "Tải lại tài khoản". App không coi lỗi là đã đăng xuất, và không nói chưa có đơn khi chưa tải được đơn. Tìm đơn không khớp khác với chưa có đơn nào.
- **Đăng xuất.** Dữ liệu tài khoản, đơn, báo giá, xác nhận đơn, ghi chú, cách nhận, địa chỉ và size đã chọn mất ngay. Bấm đăng xuất khi phiên đã hết cũng là đăng xuất xong, kể cả khi app vừa tự phát hiện phiên hết; nếu lúc đó khách khác đã đăng nhập thì không đụng tới khách đó. Nếu server lỗi hoặc không trả lời thì app ẩn dữ liệu riêng tư cho tới khi kiểm được khách còn đăng nhập hay không.
- **Phiên hết hạn.** Dữ liệu tài khoản, đơn, báo giá và xác nhận đơn mất ngay. Ngày, ghi chú, cách nhận, địa chỉ và size đã chọn được giữ để khách đăng nhập lại rồi gửi tiếp, trừ khi khách vừa bấm đăng xuất. Cùng khách đăng nhập lại thì báo giá chưa gửi thành công hiện lại, và gửi lại không tạo đơn thứ hai.
- **Khách khác đăng nhập.** Không thấy bất kỳ nội dung nào của khách trước, kể cả phản hồi về muộn hoặc khi đổi tài khoản ở tab khác. Nội dung nhập khi chưa biết tài khoản cũng mất nếu tài khoản đổi trong lúc đó, hoặc khi trình duyệt chặn hay hết chỗ lưu nên app không kiểm được việc này. Nếu tải lại lỗi mà app không chắc còn đúng người thì ẩn dữ liệu riêng tư.
- **Giữ nguyên.** Giỏ và yêu thích thuộc về thiết bị. API, tồn kho, giá, chống gửi trùng và khu Admin không đổi.

**UAT:** ở 390 và 1440 px, dùng DB thử nghiệm có hai khách A và B, làm bằng chuột rồi lặp lại bước 1, 4 và 5 bằng bàn phím.

1. Đăng nhập A, thêm một món vào giỏ, nhập ngày, ghi chú, địa chỉ giao rồi kiểm tra lịch. Trong Admin thêm một sản phẩm công khai, quay lại cửa sổ `/cart`: mọi thứ còn nguyên. Gửi yêu cầu, ẩn sản phẩm vừa thêm rồi quay lại: mã đơn vẫn hiện.
2. Kiểm tra lịch lại, đổi giá món đó trong Admin rồi quay lại: phải kiểm tra lại mới gửi được, báo giá mới có giá mới.
3. Gửi yêu cầu, ẩn món đó rồi quay lại: giỏ trống, mã đơn vừa gửi vẫn hiện.
4. Mở `/account/orders`, chặn yêu cầu tải phiên rồi quay lại cửa sổ: các đơn còn, có lỗi và "Tải lại tài khoản". Tải lại cả trang khi còn chặn: có lỗi và nút, không có form đăng nhập hay câu chưa có đơn. Bỏ chặn, bấm nút: đơn hiện ra.
5. Tìm một mã không tồn tại: báo không có đơn phù hợp. Xóa tìm kiếm: đủ đơn. Đăng nhập khách chưa có đơn: báo chưa có phiếu thuê.
6. Ở `/cart`, A nhập địa chỉ, ghi chú và gửi yêu cầu, rồi đăng xuất: các nội dung đó mất. Đăng nhập B: không thấy gì của A.
7. Cho phiên A hết hạn rồi gửi: hiện form đăng nhập, phần đang nhập còn. Đăng nhập lại A: gửi được một đơn. Làm lại nhưng đăng nhập B: phần của A không còn.
8. Mở `/account/orders` của A ở hai tab. Ở tab hai, đăng xuất rồi đăng nhập B. Chặn yêu cầu tải phiên ở tab một rồi quay lại tab này: không thấy đơn của A. Bỏ chặn và tải lại: chỉ thấy đơn của B.

## Gửi yêu cầu bị mất phản hồi và đăng xuất chậm

**Quy tắc giới hạn:** ở khu khách, một lần gửi yêu cầu mà app chưa hiện được mã đơn thì được coi là chưa rõ kết quả.

- **Không tự thành hai đơn.** App nhớ các lần gửi chưa rõ kết quả, kể cả khi khách kiểm tra lịch lại, sửa ghi chú, đổi ngày, rời `/cart` rồi quay lại, mở form ở trang chi tiết, tải lại trang, đóng trang rồi mở lại hoặc gửi từ tab khác của cùng trình duyệt. Lần gửi sau báo cho server biết các báo giá đó. Nếu một báo giá đã có đơn thì server không tạo đơn mới. Nếu chưa có thì server bỏ các báo giá đó và tạo đơn mới trong cùng giao dịch, nên lần gửi cũ tới muộn cũng không thành đơn.
- **Nhớ trên thiết bị.** App lưu mã báo giá và thời điểm gửi trong `localStorage`, không lưu gì về khách, nội dung yêu cầu hay đơn. Mã được lưu trước khi gửi, bỏ khi mã đơn đã hiện, và không dùng nữa sau 7 ngày. Mã không mở được báo giá hay đơn. Trình duyệt không cho lưu thì app chỉ nhớ trong lần mở trang, và vẫn gửi được.
- **Nói rõ, không chặn.** Khi yêu cầu trước đã tới shop, app hiện mã, ngày và trạng thái của đơn đó, nói yêu cầu vừa bấm chưa được gửi, và chỉ cách gửi thêm: kiểm tra lịch lại rồi gửi. Lần gửi đó tạo đơn thứ hai như thường. App không so hai đơn có giống nhau hay không, không gộp và không sửa đơn đã nhận. Gửi lại y nguyên thì hiện đơn đầu với trạng thái hiện tại, không ghi chờ duyệt khi shop đã đổi trạng thái. Đơn đầu đã bị từ chối hoặc đã hủy thì app nói rõ điều đó, không dùng dấu tích xanh hay câu "Đã nhận yêu cầu của bạn.", và chỉ cách gửi yêu cầu mới.
- **Đúng người.** Chỉ báo giá và đơn của chính khách được xét. Đăng xuất thành công ở tab này hoặc trang thấy khách khác đăng nhập thì app quên các lần gửi chưa rõ, cả trên thiết bị. Phiên hết hạn, đăng xuất ở tab khác hoặc đăng xuất không rõ kết quả rồi cùng khách đăng nhập lại trong trang đang mở thì còn nhớ. Sau khi tải lại, app không biết mã đã lưu là của ai, nên khách khác có thể gửi kèm mã cũ; server bỏ qua mã đó, và khách này không thấy gì của khách trước.
- **Đăng xuất chậm.** Khi yêu cầu đăng xuất chưa có kết quả, đăng nhập và đăng ký trong cùng tab chờ kết quả đó rồi mới gửi, nên phản hồi muộn không làm mất phiên mới. Đăng nhập được rồi thì không còn câu "Đã đăng xuất".
- **Tìm đơn.** Khoảng trắng ở đầu và cuối ô tìm được bỏ qua. Ô chỉ có khoảng trắng thì hiện đủ đơn.
- **Giữ nguyên.** Đơn chờ duyệt không giữ tồn. Giá, bước duyệt, email, cookie, mật khẩu, quyền và khu Admin không đổi. Không có migration.

**Giới hạn:** đăng xuất rồi đăng nhập lại, đổi thiết bị, xóa dữ liệu trình duyệt, quá 7 ngày, hoặc khách khác đã gửi yêu cầu trên cùng trình duyệt thì app quên lần gửi chưa rõ kết quả; khách xem lại ở `/account/orders`. Tự xem đơn ở `/account/orders` chưa tính là app đã báo, nên lần gửi sau vẫn có câu báo đơn trước một lần. Hai tab bấm gửi cách nhau dưới khoảng 5 phần nghìn giây vẫn có thể thành hai đơn, vì chưa tab nào kịp thấy mã của tab kia. Đăng xuất ở tab này và đăng nhập ở tab khác chưa được chờ nhau.

**UAT:** ở 390 và 1440 px, dùng DB thử nghiệm, làm bằng chuột rồi lặp lại bước 1 và 4 bằng bàn phím. "Mất phản hồi" nghĩa là server đã tạo đơn nhưng trình duyệt không nhận được trả lời.

1. Ở `/cart`, gửi yêu cầu và làm mất phản hồi. Kiểm tra lịch lại rồi gửi: thấy mã đơn đầu và câu nói yêu cầu vừa rồi chưa được gửi. `/account/orders` có một đơn.
2. Kiểm tra lịch và gửi lần nữa: có đơn thứ hai với mã khác, dù nội dung giống đơn đầu.
3. Làm lại bước 1 nhưng thay việc kiểm tra lịch lại bằng: bấm gửi lại ngay; sửa ghi chú rồi gửi; đổi ngày, kiểm tra lịch rồi gửi; sang trang khác rồi quay lại `/cart`; gửi món khác từ trang chi tiết. Mỗi lần chỉ có đơn đầu.
4. Ngắt mạng trước khi gửi để server không nhận được. Nối lại, đổi ngày, kiểm tra lịch rồi gửi: có đúng một đơn theo ngày mới.
5. Mất phản hồi ở khách A, đăng xuất, đăng nhập khách B rồi gửi: B có đơn của mình và không thấy mã đơn của A.
6. Mất phản hồi, staff duyệt đơn đó, rồi khách kiểm tra lịch và gửi lại: đơn đầu hiện "Đã xác nhận", không hiện chờ duyệt.
7. Làm chậm phản hồi đăng xuất, quay lại cửa sổ để form đăng nhập hiện ra rồi đăng nhập: nút báo đang xử lý, sau đó khách vào được và vẫn còn đăng nhập khi tải lại trang.
8. Ở `/account/orders`, gõ ba khoảng trắng: đủ đơn. Dán mã đơn có khoảng trắng hai đầu: thấy đúng đơn đó.
9. Mất phản hồi, tải lại trang, nhập lại, kiểm tra lịch rồi gửi: thấy câu báo với mã đơn đầu, chỉ có một đơn. Tải lại, kiểm tra lịch và gửi lần nữa: có đơn thứ hai. Làm lại phần đầu nhưng thay tải lại bằng: tải lại khi yêu cầu còn đang gửi; đóng trang rồi mở trang mới; gửi từ tab thứ hai.
10. Ngắt mạng trước khi gửi, nối lại, tải lại trang rồi gửi: có đúng một đơn, không có câu báo đơn trước.
11. Mất phản hồi ở khách A, xem bộ nhớ thiết bị: chỉ có mã báo giá và thời điểm. Đăng xuất: mục đó mất. Làm lại, cho phiên A hết hạn, tải lại, đăng nhập B rồi gửi: B có một đơn của mình và không thấy gì của A.
12. Chặn bộ nhớ của trình duyệt rồi làm lại bước 1: kết quả như bước 1.
13. Mất phản hồi, staff duyệt đơn đó, khách bấm gửi lại mà không sửa gì: đơn đầu hiện "Đã xác nhận", không có câu chờ duyệt.
14. Làm lại bước 13 nhưng staff từ chối đơn, rồi lần nữa với đơn đã hủy: thấy mã đơn và trạng thái đó, không có dấu tích xanh hay câu đã nhận yêu cầu. Kiểm tra lịch rồi gửi: có đơn mới chờ duyệt.

## Tìm kiếm trên Google và chia sẻ liên kết

**Quy tắc giới hạn:** trang công khai có thông tin đúng khi chia sẻ. Google chỉ được đưa site vào kết quả tìm kiếm khi chủ shop đã mở.

- **Mặc định đóng.** Site chỉ mở cho tìm kiếm khi đủ ba điều kiện: chủ shop bật `ALLOW_SEARCH_INDEXING=true`, `APP_ORIGIN` là địa chỉ HTTPS hợp lệ, và bản đang chạy không phải bản xem trước của Vercel. Thiếu một điều kiện thì mọi phản hồi báo không lập chỉ mục. Khách vẫn dùng site bình thường.
- **Địa chỉ của site.** Chỉ lấy từ `APP_ORIGIN`. Không viết sẵn địa chỉ trong code, không đoán từ yêu cầu hay từ biến của Vercel. Thiếu hoặc sai thì bỏ địa chỉ chính thức và ảnh chia sẻ; trang vẫn mở và build vẫn đạt.
- **Trang được tìm thấy.** Trang chủ, `/products`, từng sản phẩm công khai, `/availability`, `/rental-guide`, `/feedback`. Mỗi trang có tiêu đề, mô tả, địa chỉ chính thức và ảnh chia sẻ riêng của nó.
- **Trang không được tìm thấy.** `/cart`, `/wishlist`, `/account`, `/forgot-password`, `/reset-password`, `/admin`, `/api`, ảnh khách gửi, trang và sản phẩm không có hoặc đang ẩn. `robots.txt` không chặn các đường dẫn này, vì Google phải đọc được trang mới biết là không lập chỉ mục, và `/products` cần gọi API để hiện sản phẩm.
- **Sơ đồ site.** `/sitemap.xml` chỉ có các trang tìm được và sản phẩm khách đang xem được. Không có sản phẩm nháp. Mất DB thì vẫn trả các trang cố định. Khi đang đóng, sơ đồ trống và không đọc DB.
- **Ảnh chia sẻ.** Sản phẩm dùng ảnh bìa của nó. Trang khác dùng một ảnh chung làm từ nền giấy, màu của shop và font Geist, chỉ có chữ "Elmee" và "Thuê trang phục và phụ kiện". Không dùng Funky Bird hay Sofia Sans VN vì chưa rõ giấy phép. Không đưa giá, ưu đãi, liên hệ hay cam kết vào ảnh và mô tả.

**UAT:** dùng bản build thật và DB thử nghiệm có sản phẩm công khai và sản phẩm nháp. Cách đặt biến nằm ở [setup.md](setup.md#mở-site-cho-google).

1. Build và chạy khi chưa đặt `ALLOW_SEARCH_INDEXING`: mọi trang có `X-Robots-Tag: noindex`; `/robots.txt` trả 200, không có dòng Sitemap; `/sitemap.xml` trả 200, không có địa chỉ nào.
2. Đặt `ALLOW_SEARCH_INDEXING=true` và `APP_ORIGIN` HTTPS thử nghiệm, build lại: các trang tìm được không còn báo không lập chỉ mục, các trang riêng tư vẫn báo. `/robots.txt` chỉ tới sơ đồ site.
3. Mở `/sitemap.xml`: có năm trang cố định và đủ sản phẩm công khai. Ẩn một sản phẩm trong Admin rồi mở lại: sản phẩm đó mất.
4. Tắt DB, mở `/sitemap.xml`: còn năm trang cố định. Bật lại DB: đủ sản phẩm.
5. Thêm `VERCEL_ENV=preview`, build lại: kết quả như bước 1.
6. Xem nguồn trang chủ, danh mục, một sản phẩm, trang hướng dẫn: tiêu đề, mô tả, địa chỉ chính thức và ảnh chia sẻ đúng với trang. Mở địa chỉ ảnh trong cửa sổ ẩn danh: ảnh hiện. Mở một sản phẩm không có: không có địa chỉ chính thức hay ảnh chia sẻ.
7. Bỏ `APP_ORIGIN` rồi build lại: trang mở được, không có thẻ nào chứa `localhost`.
8. Khi site đã mở công khai: gửi liên kết trang chủ và một sản phẩm qua Zalo và Facebook, kiểm tra ảnh, tiêu đề và mô tả.

## Giá thuê theo ngày

**Chủ shop chốt 24/12/2026:** "cứ tính giá theo 1 ngày trước". Giá nhập trong Admin là giá của **một món, một ngày**. Thanh toán vẫn ở ngoài app.

**Quy tắc giới hạn.**

- **Tiền thuê** = giá một ngày × số ngày × số lượng, cộng theo từng sản phẩm.
- **Số ngày** giữ nguyên cách server đang tính: đếm theo ngày lịch Việt Nam, tính cả ngày nhận và ngày trả. Giờ nhận, giờ trả không làm đổi số ngày.

| Nhận  | Trả   | Số ngày | Một món giá 100.000đ/ngày | Hai món  |
| ----- | ----- | ------- | ------------------------- | -------- |
| 25/12 | 25/12 | 1       | 100.000đ                  | 200.000đ |
| 25/12 | 26/12 | 2       | 200.000đ                  | 400.000đ |
| 25/12 | 27/12 | 3       | 300.000đ                  | 600.000đ |

- **Sản phẩm mới** luôn có giá cho một ngày. Form Admin không hỏi "Cho mấy ngày" nữa.
- **Sản phẩm cũ có giá cho nhiều ngày** giữ nguyên giá, số ngày và cách tính tới khi shop sửa. Ví dụ giá cho 3 ngày: thuê 1 đến 3 ngày trả một lần giá, 4 đến 6 ngày trả hai lần. Khách vẫn thấy "/ 3 ngày". Hệ thống không tự chia giá, không tự đổi số ngày và không tự ẩn sản phẩm. Admin chỉ rõ sản phẩm nào cần đổi; khi đổi, ô giá để trống để shop nhập giá một ngày.
- **Chữ cho khách.** Giá ghi "/ ngày". Báo giá ghi số ngày đã tính. Khách không thấy chữ "block", "gói" hay tên phiên bản chính sách. Tiền cọc và phí giao không nằm trong báo giá, và báo giá nói rõ điều đó.
- **Báo giá và đơn đã có** giữ nguyên số tiền đã lưu, kể cả khi giá sản phẩm hoặc tên phiên bản đổi. Báo giá chưa gửi mà tên phiên bản đổi thì khách phải kiểm tra lịch lại, như hiện nay.
- Thiếu cấu hình giá thì vẫn không báo giá và không nhận đơn. Cách bật: [setup.md](setup.md#bật-giá-thuê-theo-ngày).

**UAT:** DB thử nghiệm, đã đặt cấu hình giá, có một sản phẩm giá một ngày và một sản phẩm cũ giá 3 ngày.

1. Trong Admin thêm sản phẩm: chỉ có ô giá một ngày, không có ô số ngày. Lưu, mở trang khách: danh mục, trang chi tiết, thanh dưới trên điện thoại và giỏ đều ghi "/ ngày".
2. Kiểm tra lịch ba khoảng ngày trong bảng trên: tiền đúng bảng. Báo giá ghi 1, 2 và 3 ngày, không có "block" hay tên phiên bản.
3. Gửi đơn, đổi giá sản phẩm trong Admin, mở lại đơn ở cả hai khu: tiền của đơn không đổi.
4. Mở sản phẩm giá 3 ngày trong Admin: thấy giá đang cho 3 ngày. Chỉ sửa tên rồi lưu: giá và số ngày giữ nguyên, khách vẫn thấy "/ 3 ngày", thuê 3 ngày vẫn trả một lần giá.
5. Bấm đổi sang giá một ngày: ô giá trống và bắt buộc nhập. Rời form mà không lưu: sản phẩm không đổi. Nhập giá, lưu: khách thấy "/ ngày".
6. Giỏ có cả hai loại sản phẩm: mỗi dòng ghi đúng đơn vị, không cộng giá niêm yết của hai đơn vị khác nhau thành một số.

## Lời nói đúng về giao nhận, đổi đơn và ảnh minh họa

**Quy tắc giới hạn.**

- **Giao nhận.** Đơn mà khách chọn "Đề nghị ship tận nơi" không ghi "Nhận–trả tại cửa hàng". Danh sách đơn ghi khách đã đề nghị giao hàng, shop xác nhận khu vực và phí. Câu này chỉ nói khách đã đề nghị, không nói shop đã nhận giao. Đơn khác giữ câu cũ. Câu đầu form trong giỏ không khẳng định nhận trả tại cửa hàng, vì ngay dưới đó khách chọn cách nhận.
- **Đổi hoặc hủy đơn.** Trang tài khoản không hứa khách gửi được yêu cầu thay đổi tại đó, vì chưa có nút nào làm việc này. Ai được đổi, hủy và tới lúc nào do chủ shop quyết định (BL-67).
- **Banner trang chủ.** Ba ảnh là ảnh minh họa và được ghi như vậy. Không có giá, size, chất liệu hay tên mẫu, vì đó không phải sản phẩm shop đang cho thuê. Giữ loại trang phục, gợi ý dịp, nút chọn ảnh, thời gian chuyển ảnh và kiểu giảm chuyển động.
- **Nút dừng banner.** Một nút có chữ dừng và chạy lại việc tự chuyển ảnh (BL-68). Khi đã dừng, ảnh chỉ đổi khi người dùng chọn. Bấm chạy lại thì ảnh đang xem có đủ 7 giây. Không lưu lựa chọn sang lần mở sau. Người bật giảm chuyển động không thấy nút này, vì ảnh vốn không tự đổi.
- **Ảnh trang trí ở `/products`.** Ba người mẫu giữ nguyên hình, vị trí và hiệu ứng, nhưng trình duyệt chỉ tải bản nhẹ.

**UAT:** ở 390 và 1440 px.

1. Gửi một đơn chọn ship kèm địa chỉ và một đơn chọn đến tiệm, mở `/account/orders`: mỗi đơn ghi đúng cách nhận khách đã chọn. Lời nhắn và địa chỉ vẫn hiện như trước.
2. Mở `/cart`, đổi qua lại hai cách nhận: không câu nào trái với lựa chọn.
3. Mở `/account`: không có câu hứa gửi yêu cầu đổi hay hủy.
4. Xem ba ảnh banner bằng chuột, bàn phím và trình đọc màn hình: có chữ ảnh minh họa, không có số tiền, size hay tên mẫu. Bấm "Dừng chuyển ảnh", chờ hơn 7 giây, chọn ảnh khác rồi chờ tiếp: ảnh không tự đổi. Bấm "Tiếp tục chuyển ảnh": sau 7 giây ảnh đổi. Bật giảm chuyển động: không có nút này.
5. Mở `/products` với bộ nhớ đệm trống: ba ảnh trang trí nặng tổng cộng dưới 250 KB và nhìn như cũ ở 320, 390, 959, 960 và 1440 px.

## Đổi và đặt lại mật khẩu

**Chủ shop đồng ý:** đặt lại qua email chốt 22/12/2026, làm cả khách và nhân viên chốt 24/12/2026.

**Quy tắc giới hạn.**

- **Đổi khi đang đăng nhập.** Nhập mật khẩu hiện tại và mật khẩu mới từ 15 đến 128 ký tự. Đổi xong, nơi đang dùng vẫn đăng nhập, mọi nơi khác bị đăng xuất ở cả hai khu.
- **Quên mật khẩu.** Khách và nhân viên có trang riêng, liên kết riêng. Trang khách không nhắc tới khu quản trị. Liên kết xin ở khu nào chỉ dùng được ở khu đó.
- **Không lộ ai có tài khoản.** Mọi email hợp lệ về dạng đều nhận cùng một câu trả lời: nếu có tài khoản, thư sẽ tới trong vài phút. Email không có tài khoản, tài khoản bị khóa, tài khoản nhân viên nhập ở trang khách và tài khoản khách nhập ở trang quản trị đều không có thư.
- **Liên kết** dùng một lần, hết hạn sau 30 phút. Mỗi tài khoản có tối đa 3 liên kết còn hạn; xin thêm thì không gửi thư mới, liên kết cũ vẫn dùng được. DB chỉ lưu bản băm. Mở liên kết chưa làm gì; chỉ khi bấm lưu mật khẩu mới thì liên kết mới bị dùng.
- **Đặt lại xong** thì mọi phiên của tài khoản ở cả hai khu kết thúc, các liên kết khác bị hủy, và người dùng tự đăng nhập lại.
- **Báo cho chủ tài khoản.** Sau khi mật khẩu đổi, gửi thư báo nếu email đang bật. Gửi lỗi không hủy việc đổi.
- **Nhật ký** ghi ai, khu nào, đổi hay đặt lại, lúc nào. Không ghi mật khẩu, liên kết hay email.
- **Chưa có dịch vụ email** thì trang quên mật khẩu nói chưa gửi được thư, giống nhau với mọi email. Đăng nhập và đổi mật khẩu vẫn chạy. Nhân viên và chủ shop lấy lại tài khoản bằng lệnh trên máy người vận hành, theo [setup.md](setup.md#đổi-và-đặt-lại-mật-khẩu).

**UAT:** DB thử nghiệm và hộp thư thử.

1. Khách đăng nhập ở hai trình duyệt, đổi mật khẩu ở một nơi: nơi đó còn đăng nhập, nơi kia bị đăng xuất. Mật khẩu cũ không vào được. Nhập sai mật khẩu hiện tại thì không đổi gì.
2. Xin đặt lại với email có và không có tài khoản: màn hình giống hệt nhau, chỉ email có tài khoản nhận thư.
3. Mở liên kết hai lần, đặt mật khẩu ở lần đầu: lần sau báo liên kết không dùng được. Thử liên kết quá 30 phút, liên kết bị sửa một ký tự và liên kết khách dùng ở trang quản trị: cùng một câu báo, mật khẩu không đổi. Mở liên kết bị cắt ngắn: trang nói cần liên kết trong thư và có chỗ xin liên kết mới, không hiện ô mật khẩu. Mở liên kết còn dùng được, bấm "Đến nội dung chính" rồi lưu: vẫn đặt được mật khẩu.
4. Nhập mật khẩu quá ngắn: có báo, liên kết vẫn dùng được.
5. Làm lại bước 1 đến 3 với nhân viên ở khu quản trị. Nhân viên bị khóa không nhận thư.
6. Bỏ cấu hình email: trang quên mật khẩu báo chưa gửi được thư. Người vận hành đặt lại bằng lệnh, nhân viên đăng nhập được, phiên cũ kết thúc.

## Giới hạn thử mật khẩu

**Quy tắc giới hạn:** người lạ biết email không chặn được chủ tài khoản đăng nhập từ nơi khác, nhưng vẫn không dò mật khẩu nhanh được. Mỗi địa chỉ mạng thử tối đa 5 lần một phút cho một email (tính chung cả hai khu) và 20 lần một phút cho mọi email ở mỗi khu. Một dải IPv6 `/64` tính là một địa chỉ. Không khóa tài khoản theo email. Đang bị giới hạn thì trả cùng một câu, dù email có tồn tại hay không.

Địa chỉ mạng chỉ đáng tin khi web chạy sau nền tảng tự ghi địa chỉ thật, nên phải bật `TRUST_PROXY_IP=true` trên Vercel ([setup.md](setup.md#7-danh-sách-biến-môi-trường-và-hậu-quả-khi-đổi)). Chưa bật thì mọi người chung một địa chỉ, và người lạ vẫn chặn được đăng nhập của cả shop.

Người có nhiều địa chỉ mạng vẫn thử được nhiều hơn 5 lần một phút cho một email. Phần còn chặn họ là mật khẩu tối thiểu 15 ký tự và 20 lần một phút của từng địa chỉ. Web không báo và không tự khóa khi việc này xảy ra, vì khóa theo email sẽ chặn chính chủ tài khoản.

**UAT:** từ địa chỉ A nhập sai mật khẩu của một email 5 lần: lần thứ 6 bị chặn. Từ địa chỉ B đăng nhập đúng email đó: vào được ngay. Từ A thử 20 email khác nhau: lần 21 bị chặn, B vẫn đăng nhập được.

## Số đo, chất liệu và bảo quản của sản phẩm

**Quy tắc giới hạn.**

- Admin có thêm các ô không bắt buộc: size trên nhãn, ngực, eo, mông, chiều dài, chất liệu, cách bảo quản. Số đo là số đo của món đồ, tính bằng cm, là một số hoặc một khoảng như `82-86`; gõ `–` hoặc `—` cũng được.
- Đây là thông tin tư vấn, không phải biến thể. Tồn kho, giá, giỏ và báo giá vẫn theo sản phẩm.
- Trang khách chỉ hiện ô shop đã nhập. Không đoán, không ghi "đang cập nhật" cho từng ô, không lấy số từ mô tả. Khi trống hết một nhóm thì giữ câu shop chưa cung cấp như hiện nay. Khi chỉ có size trên nhãn thì hiện size đó, vẫn nói shop chưa cung cấp số đo và không bảo khách đối chiếu số đo.
- Phụ kiện không hỏi và không hiện ngực, eo, mông. Đổi danh mục không xóa số đã lưu.
- Sản phẩm hiện có để trống tới khi shop nhập. Không nạp số đo mẫu.
- Web chạy bình thường khi DB chưa có bảng mới: khách thấy như hiện nay, Admin vẫn lưu được sản phẩm và thấy câu báo phần này chưa dùng được.

**UAT:** (1) Sản phẩm chưa nhập gì: trang chi tiết như hiện nay. (2) Nhập ngực, chiều dài và chất liệu: trang chi tiết hiện đúng ba ô đó, không có dòng trống. (3) Nhập `82-86`, `82`, chữ và số âm: hai cách đầu lưu được, hai cách sau báo lỗi và giữ form; sửa ô sai thì dấu báo của ô đó mất ngay. (4) Phụ kiện chỉ có chiều dài, chất liệu, bảo quản. (5) Xóa hết các ô rồi lưu: trở về câu chưa cung cấp. (6) Chạy với DB chưa migrate: danh mục, chi tiết, báo giá và lưu sản phẩm đều chạy; sau migrate, ô nhập xuất hiện mà không cần triển khai lại. (7) Chỉ nhập size trên nhãn: trang khách hiện size và câu shop chưa cung cấp số đo, không có câu đối chiếu số đo.

## Cần chốt trước khi dùng thật

Cách tính giá đã chốt theo ngày ([Giá thuê theo ngày](#giá-thuê-theo-ngày)); giá từng sản phẩm do shop nhập. Database vận hành và thông tin liên hệ thật chưa được cung cấp. Ảnh và giá ở trang xem bố cục không phải hàng/giá shop; không tự hứa giặt hấp, freeship, giữ giấy tờ hay chính sách đổi size chưa duyệt. Không có thông báo realtime. Test fixture PGlite và UI trước đây không thay thế UAT với PostgreSQL và cấu hình đăng nhập thật.

## Refactor nội bộ giữ nguyên hành vi — 21/11/2026

**Quy tắc giới hạn:** bỏ kiểu dự phòng và hàm phân nhóm đơn không có caller, dùng lại cách đọc tồn đang chạy thật cho adapter kiểm thử, và giảm biểu thức lồng trong tính tồn. Giữ nguyên UI, API/DTO, truy vấn về sở hữu và sản phẩm public, quy tắc tồn/ngày, phân quyền, transaction, schema và migration.

**UAT:** trên desktop/mobile, tra lịch và gửi yêu cầu với DB phát triển, sau đó xem đơn chờ duyệt và luồng xử lý đơn admin. Các kiểm thử service/API phải giữ điều kiện chỉ đơn confirmed/renting giữ tồn, ngày nhận/trả tính bao gồm cả hai đầu, và kiểm chủ đơn. Đối chiếu diff để xác nhận không có thay đổi trong UI hoặc migration.

## Checkpoint Git

Quy trình checkpoint trong `setup.md` chỉ áp dụng khi bàn giao thay đổi mã nguồn. Các luồng thuê, API và dữ liệu khách hàng giữ nguyên.

Phạm vi vận hành hiện hành nằm ở hai mốc Admin bên dưới. Admin và API được giữ. Phạm vi đăng nhập bằng email và mật khẩu nằm ở cuối tài liệu.

## Admin Mốc 1 — vận hành cửa hàng

| Luồng     | Thao tác được hỗ trợ                                                                 |
| --------- | ------------------------------------------------------------------------------------ |
| Tổng quan | Đọc hàng việc và mở danh sách hoặc chi tiết đơn tương ứng.                           |
| Đơn thuê  | Đọc đơn và các dòng, cập nhật trạng thái hợp lệ kèm ghi chú xử lý.                   |
| Sản phẩm  | Tạo, đọc, sửa thông tin và ảnh đại diện, chuyển về nháp để ngừng hiển thị công khai. |
| Lịch kho  | Đọc tồn theo ngày, tạo, đọc, sửa và gỡ khóa theo sản phẩm.                           |

**Phạm vi đã duyệt:** giữ Admin. Hoàn thiện Tổng quan, Đơn thuê, Sản phẩm với một ảnh đại diện và Lịch kho. Đơn chỉ đổi trạng thái theo luồng hiện hành. Sản phẩm ngừng cho thuê chuyển về nháp, giữ liên kết lịch sử. Lịch kho cho tạo, sửa và gỡ khóa. Phiên, quyền Admin và quy tắc tính tồn hiện hành tiếp tục áp dụng.

| Entity                  | Trường phục vụ vận hành                                                                                                                         | Trường do hệ thống quản lý                                                                                  |
| ----------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------- | ----------------------------------------------------------------------------------------------------------- |
| RentalOrder / OrderLine | Mã đơn, liên hệ lúc đặt, ngày nhận/trả, trạng thái, ngày tạo, tên mẫu, số lượng, tiền từng dòng/tổng, ghi chú khách và lịch sử xử lý            | ID liên kết khách, báo giá và sản phẩm, số khả dụng tại báo giá, version, thời gian cập nhật, dấu vết audit |
| Product / ProductImage  | Slug khi tạo, tên, mô tả, danh mục, bộ sưu tập, dịp sử dụng, giá thuê, số ngày của mức giá, số lượng, nháp/công khai, ảnh đại diện và mô tả ảnh | ID, version, thời gian tạo/cập nhật, thứ tự ảnh đại diện 0 và liên kết đơn                                  |
| ProductDetail           | Size trên nhãn, ngực, eo, mông, chiều dài, chất liệu, cách bảo quản; ô nào cũng được để trống                                                   | ID sản phẩm; tối đa một dòng cho mỗi sản phẩm, theo version và audit của sản phẩm                           |
| InventoryBlock          | Sản phẩm, ngày bắt đầu/kết thúc, lượng khóa, lý do                                                                                              | ID, version, người và thời gian tạo, audit                                                                  |

**UAT:** ở 1440px và 390px, mở hàng việc hôm nay từ dashboard, tìm đơn, xem chi tiết và chuyển trạng thái hợp lệ. Tạo/sửa sản phẩm, xem trước ảnh và chuyển nháp/công khai. Tạo/sửa/gỡ khóa, đối chiếu số đã giữ/đang khóa/còn trống ở cả hai đầu khoảng ngày. Đơn chờ duyệt chưa giữ tồn. Nhân viên chỉ có quyền lịch kho vẫn nhập/chọn sản phẩm được, còn phiên khách không truy cập API mới. Thử gửi dữ liệu cũ hoặc số lượng xung đột, giữ form và hiện lỗi.

**UAT theo trường:** mở lại sản phẩm sau khi lưu và đối chiếu từng trường trong bảng, gồm dịp sử dụng và mô tả ảnh. Khi sửa, slug vẫn định danh cùng sản phẩm và giữ liên kết với đơn cũ. Mở lại khóa để đối chiếu sản phẩm, hai ngày, số lượng và lý do. Sau khi đổi trạng thái đơn, kiểm tra liên hệ lúc đặt, ngày thuê và các dòng vẫn khớp với đơn ban đầu.

## Admin Mốc 2

**Phạm vi:** quản lý album trong Admin, tra cứu Khách hàng, duyệt Feedback và quản lý quyền Nhân sự qua các API hiện có. Khách hàng chỉ đọc hồ sơ liên hệ, lịch sử yêu cầu quyền đơn song song. Feedback hiển thị nội dung, ảnh, điểm, đồng ý công khai và trạng thái duyệt. Nhân sự hiển thị trạng thái và quyền tác vụ, giữ bảo vệ tài khoản quản trị.

**Quy tắc album:** vị trí đầu là ảnh đại diện, mỗi ảnh có mô tả thay thế. Cho thêm, đổi thứ tự, đặt làm đại diện và gỡ ảnh phụ. Mỗi album khi lưu có tối đa 8 ảnh khác nhau. Album cũ dài hơn vẫn đọc được và cần rút gọn khi lưu. Cập nhật ảnh trong giao dịch lưu sản phẩm, kiểm version, quyền và nguồn ảnh. Client cũ gửi ảnh đại diện theo contract hiện tại vẫn giữ ảnh phụ.

**UAT:** lưu ảnh đại diện và hai ảnh phụ, đổi ảnh đại diện, đổi thứ tự, sửa mô tả, gỡ một ảnh rồi mở lại. Kiểm thử quyền danh sách khách và xem lịch sử, lọc feedback và lưu quyết định hợp lệ, kiểm quyền và trạng thái nhân sự sau lưu. Chạy trên desktop và mobile.

## Admin xây lại, giai đoạn 1

**Chủ shop đã chốt ngày 22/12/2026:**

1. Đồ quá hạn được giữ cho tới khi staff bấm "Đã nhận trả".
2. Thêm một trạng thái giặt/kiểm đồ giữa hai lượt thuê.
3. Khách không đến lấy: staff cập nhật trạng thái và hủy đơn.

**Cách hiểu của nhóm phát triển.** Đã báo chủ shop và chưa có ý kiến khác; đây không phải lời của chủ shop.

- Đơn "Đang thuê" có ngày trả trước hôm nay theo Asia/Ho_Chi_Minh giữ tồn từ ngày nhận trở đi, không có ngày kết thúc. Đơn đã xác nhận bị thiếu đồ vì lượng đang giữ thì staff thấy cảnh báo.
- "Đang giặt/kiểm đồ" (`cleaning`) là bước tùy chọn. Khi nhận trả, staff chọn "Đã nhận trả" hoặc chuyển thẳng sang giặt/kiểm. Đơn đã trả có thể hoàn tất hoặc chuyển sang giặt/kiểm. Từ giặt/kiểm, staff bấm "Sẵn sàng cho thuê" để hoàn tất. Khách chỉ thấy "Đã trả".
- Nút "Khách không đến lấy" chỉ có ở đơn đã xác nhận và quá ngày nhận. Nút hủy đơn, nhả ngày và ghi lý do vào lịch sử. Hệ thống không tự hủy. Các đơn này có hàng việc riêng ở Tổng quan và Đơn thuê.
- Đồ đang giặt/kiểm giữ tồn tới khi staff bấm, nên cũng có hàng việc riêng để không bị quên. Ghi chú giặt/kiểm không hiện cho khách; các ghi chú đổi trạng thái khác vẫn hiện như trước, và form nói rõ điều này.

| Trạng thái đơn               | Giữ tồn                                    |
| ---------------------------- | ------------------------------------------ |
| `pending`                    | Không                                      |
| `confirmed`                  | Từ ngày nhận tới ngày trả, tính cả hai đầu |
| `renting`, chưa quá ngày trả | Từ ngày nhận tới ngày trả, tính cả hai đầu |
| `renting`, quá ngày trả      | Từ ngày nhận, tới khi staff nhận trả       |
| `cleaning`                   | Từ ngày nhận, tới khi staff bấm sẵn sàng   |
| `returned`, `completed`      | Không                                      |
| `rejected`, `cancelled`      | Không                                      |

**Quy tắc giới hạn khác.**

- Khóa lịch đã bắt đầu được kéo dài hoặc kết thúc mà giữ ngày bắt đầu cũ. Khóa và đơn đã qua không cản việc giảm số lượng. Thao tác chỉ làm nhả tồn luôn lưu được.
- Một sản phẩm có dữ liệu lưu chưa đủ không làm hỏng danh mục khách hay danh sách Admin. Khách không thấy sản phẩm đó, staff thấy nó được đánh dấu cần sửa.
- Lỗi server của API ghi một dòng JSON gồm thao tác, bước, mã lỗi và mã yêu cầu, không kèm dữ liệu gửi lên hay thông tin cá nhân. Phản hồi có `X-Request-Id` để đối chiếu.
- `GET /api/health` trả `ok`, hoặc 503 `unavailable`, kể cả khi DB chưa có migration mới.
- Giữ nguyên quyền, phiên tách riêng, version, chống gửi trùng, audit và tiền trên đơn. Không có thanh toán, tin nhắn cho khách hay đặt lại mật khẩu trong giai đoạn này.

**UAT.** Ở 390 và 1440 px, dùng DB thử nghiệm có một sản phẩm số lượng 1. Làm bằng chuột, rồi lặp lại thao tác chính bằng bàn phím.

1. Có đơn đang thuê hẹn trả hôm qua. Lịch khách báo hết từ hôm nay và các tháng sau, tra ngày bất kỳ sắp tới đều hết. Bấm "Đã nhận trả", tải lại lịch và thấy trống.
2. Có thêm một đơn đã xác nhận cho tuần sau trong khi đơn trên còn quá hạn. Admin cảnh báo đúng tên món ở đơn tuần sau. Nhận trả đơn quá hạn, tải lại và cảnh báo hết.
3. Chuyển đơn đang thuê sang giặt/kiểm. Lịch vẫn hết. Đăng nhập khách và thấy "Đã trả" ở nhãn và lịch sử. Bấm "Sẵn sàng cho thuê", đơn hoàn tất và lịch trống.
4. Nhận trả một đơn khác rồi hoàn tất ngay, không qua giặt/kiểm.
5. Có đơn đã xác nhận với ngày nhận hôm qua. Mở từ hàng việc riêng ở Tổng quan, bấm "Khách không đến lấy", thấy đơn hủy, lý do trong lịch sử và ngày được nhả. Đơn nhận hôm nay hoặc ngày mai không có nút này.
6. Kéo dài rồi kết thúc sớm một khóa bắt đầu từ tuần trước, ngày bắt đầu giữ nguyên. Kéo dài đè lên đơn đã giữ thì báo lỗi và form giữ dữ liệu.
7. Giảm số lượng sản phẩm chỉ còn đơn và khóa đã qua thì lưu được. Giảm khi có đơn quá hạn đang giữ thì bị từ chối.
8. Làm hỏng danh mục của một sản phẩm trong DB thử nghiệm. `/products` vẫn hiện các mẫu khác, Admin đánh dấu cần sửa. Chọn lại danh mục, lưu và thấy mẫu trở lại.
9. Ngắt DB thử nghiệm, gọi một API và `/api/health`. Cả hai trả 503, mã `X-Request-Id` khớp với dòng log, log không có thông tin cá nhân. Nối lại DB và `/api/health` trả `ok`.

## Admin xây lại, giai đoạn 2

**Chủ shop đã duyệt:** "Khung quản trị mới. Kiểm quyền ở server, tách khỏi khu khách, API phân trang, giữ nội dung đang nhập. Xong khi 3.000 đơn mở dưới 100 KB dữ liệu." Chủ shop cho bắt đầu ngày 23/12/2026.

**Quy tắc giới hạn.** Chi tiết bên dưới do nhóm phát triển chọn.

- **Danh sách.** Đơn, khách và feedback tải từng trang, mỗi trang đơn có 20 dòng. Server tìm, lọc và đếm. Tìm đơn theo mã, tên không cần dấu hoặc số điện thoại. Mới nhất đứng trước. Trang vượt quá thì về trang cuối. Chi tiết đơn chỉ tải khi mở. Tổng quan lấy số đếm chính xác của sáu hàng việc và tối đa 4 đơn đầu mỗi hàng, "hôm nay" theo Asia/Ho_Chi_Minh.
- **Dung lượng.** Với hơn 3.000 đơn và khoảng 1.000 khách, dữ liệu API khi mở Tổng quan, Đơn thuê hoặc Khách hàng dưới 100 KB mỗi trang.
- **Quyền.** Server kiểm phiên nhân viên và quyền trước khi dựng trang. Chưa đăng nhập thì chuyển tới `/admin/login`. Thiếu quyền thì chỉ thấy thông báo không có quyền. Mất DB thì hiện trang lỗi. API vẫn kiểm quyền ở từng yêu cầu. Lịch sử thuê của khách cần thêm quyền đơn. Quyền cũ đã ngừng dùng không còn làm hỏng đăng nhập hay trang Nhân viên.
- **Tách khu.** Admin dùng phiên, thông báo và form đăng nhập riêng. Trang Admin không tải phiên khách, danh mục khách hay túi đồ.
- **Giữ nội dung.** Lỗi mạng khi kiểm phiên không đóng form. Phiên hết hạn thì form được ẩn và trở lại khi đúng tài khoản đó đăng nhập lại; tài khoản khác hoặc đăng xuất thì bỏ. Form sản phẩm chưa lưu hỏi lại trước khi rời. Lưu xong vẫn ở đúng từ khóa, bộ lọc và trang.
- **Đường dẫn.** Từ khóa, bộ lọc, trang và đơn đang mở nằm trong URL của Admin, để nút Back, tải lại và liên kết gửi cho nhau mở đúng chỗ. Danh mục khách vẫn lọc tại chỗ, không đổi URL.
- **Giữ nguyên.** Quy tắc đơn và tồn của giai đoạn 1, cách đăng nhập, thao tác ghi và schema. Sản phẩm, khóa lịch và nhân viên vẫn tải trọn danh sách; khóa lịch sẽ dài dần nên cần xử lý ở giai đoạn 4.

**UAT.** Ở 390 và 1440 px, dùng DB thử nghiệm có hơn 3.000 đơn và khoảng 1.000 khách. Làm bằng chuột, rồi lặp lại thao tác chính bằng bàn phím.

1. Mở Tổng quan, Đơn thuê, Khách hàng với tab Network. Mỗi trang tải dưới 100 KB JSON và không gọi API khách.
2. So số đếm từng hàng việc ở Tổng quan với tổng ở danh sách mở từ hàng đó.
3. Ở Đơn thuê, tìm tên không dấu, một phần số điện thoại, rồi mã đơn. Lọc theo trạng thái và ngày, sang trang 2, mở một đơn, bấm Back: đơn đóng, vẫn ở trang 2 với bộ lọc cũ. Tải lại và thấy đúng phần đó. Sửa số trang trong URL thành 9999 và thấy trang cuối.
4. Chưa đăng nhập, mở `/admin/orders`: tới `/admin/login`. Lặp lại khi chỉ đăng nhập khách: vẫn tới `/admin/login`.
5. Đăng nhập nhân viên chỉ có quyền khách hàng, mở `/admin/orders`: thấy thông báo không có quyền, không có dữ liệu đơn. Mở Khách hàng: tra được khách, không xem được lịch sử thuê.
6. Đang sửa sản phẩm, ngắt mạng rồi nối lại: nội dung còn nguyên. Làm hết hạn phiên rồi lưu: hiện form đăng nhập. Đăng nhập lại cùng tài khoản: nội dung trở lại và lưu được. Lặp lại với tài khoản khác: nội dung cũ không hiện.
7. Sửa sản phẩm rồi bấm menu khác, "Về danh sách", tải lại tab: đều được hỏi. Ở lại thì nội dung còn nguyên. Sau khi lưu thì không bị hỏi.
8. Duyệt một feedback ở trang 2, lưu một sản phẩm và một nhân viên khi đang lọc: vẫn ở đúng trang và bộ lọc.
9. Thêm quyền cũ `payments:write` cho một nhân viên trong DB thử nghiệm: người đó đăng nhập được, trang Nhân viên mở được và không hiện quyền này.
10. Ngắt DB thử nghiệm rồi mở một trang Admin: hiện trang lỗi tiếng Việt, không có nội dung quản trị hay chi tiết hệ thống.
11. Làm lại các bước 1 đến 5 trong UAT của giai đoạn 1, rồi xem mẫu và gửi yêu cầu ở khu khách: kết quả như trước.

## Admin xây lại, giai đoạn 3

**Chủ shop đã duyệt:** "Đơn thuê và Tổng quan. Xong khi một đơn đi hết từ chờ duyệt đến hoàn tất ở 390 và 1440 px, dùng được bằng bàn phím." Ngày 23/12/2026 chủ shop cho bắt đầu và yêu cầu dùng skill ECC để thiết kế lại giao diện các trang quản trị. Yêu cầu này thay giới hạn cũ ở mục "Bố cục cửa hàng và quản trị" về việc giữ nhãn và thao tác Admin.

**Quy tắc giới hạn.** Chi tiết bên dưới do nhóm phát triển chọn.

- **Nút theo bước.** Mỗi trạng thái có một nút chính cho bước bình thường tiếp theo và nút phụ cho các bước khác mà quy trình cho phép. Bấm nút mở vùng xác nhận tại chỗ, bấm xác nhận mới gửi. Từ chối, hủy và khách không đến lấy nói rõ không hoàn tác được và đặt focus vào nút an toàn.
- **Ghi chú.** Bắt buộc ở mọi bước như trước. Khách đọc được ghi chú, trừ ghi chú khi chuyển sang giặt/kiểm và khi kết thúc giặt/kiểm. Vùng xác nhận nói đúng điều này cho từng bước. Riêng "Khách không đến lấy" dùng câu cố định.
- **Tiến trình.** Chờ duyệt → Đã xác nhận → Đang thuê → Đã trả → Hoàn tất. Giặt/kiểm, từ chối và hủy là nhánh. Bước không có trong lịch sử thì không đánh dấu là đã qua.
- **Người xử lý.** Lịch sử đơn trong Admin hiện tên nhân viên hoặc "Khách hàng", lấy từ dấu vết đã lưu. Tài khoản không có tên thì ghi "Nhân viên". API khách không trả tên nhân viên.
- **Tổng quan.** Việc trễ đứng trước, nổi bật bằng chữ và biểu tượng. Mỗi dòng mở đúng đơn, hàng trống thu gọn.
- **Giao diện.** Mọi trang Admin dùng chung token sakura và một bộ thành phần, ưu tiên gọn và dễ quét. Trên điện thoại có thanh trên và menu mở ra. Sản phẩm, Lịch kho, Khách hàng, Feedback và Nhân viên chỉ đổi cách trình bày.
- **Đăng nhập lại.** Phiên hết hạn thì focus tới form đăng nhập, đăng nhập xong thì focus tới nội dung. Người còn phiên mở trang đăng nhập có `from` thì tới đúng trang đó.
- **Trùng slug.** Thêm sản phẩm bằng slug đã có thì báo slug đã được dùng, giữ nguyên form và không ghi đè sản phẩm cũ. Admin không xóa hẳn sản phẩm vì đơn cũ còn tham chiếu; chuyển sang "Bản nháp" để ẩn.
- **Giữ nguyên.** Bước chuyển, tồn, quyền, cách đăng nhập, thao tác ghi, schema, giao diện khu khách và các quy tắc của giai đoạn 1 và 2.

**UAT.** Ở 390 và 1440 px, dùng DB thử nghiệm. Làm bằng chuột, rồi lặp lại các bước 1 đến 4 chỉ bằng bàn phím.

1. Từ Tổng quan mở một đơn chờ duyệt. Bấm "Duyệt đơn", để trống ghi chú rồi xác nhận: thấy lỗi tại ô. Nhập ghi chú, bấm "Quay lại": chưa có gì đổi. Mở lại và xác nhận: đơn đã xác nhận.
2. Giao đồ, nhận trả, chuyển sang giặt/kiểm, rồi "Sẵn sàng cho thuê". Sau mỗi bước, nhãn, tiến trình và lịch sử đổi, có tên người vừa làm. Làm một đơn khác không qua giặt/kiểm.
3. Từ chối một đơn, hủy một đơn, và đóng một đơn quá ngày lấy: focus nằm ở nút an toàn, giữ Enter không làm mất đơn. Tiến trình dừng đúng bước đã qua.
4. Mở cùng một đơn ở hai tab, chuyển bước ở tab thứ nhất rồi ở tab thứ hai: tab thứ hai báo lỗi tiếng Việt và giữ ghi chú. Duyệt một đơn không còn đủ đồ: báo hết đồ, đơn vẫn chờ duyệt.
5. Đăng nhập khách sở hữu đơn ở bước 2: thấy ghi chú duyệt, không thấy ghi chú giặt/kiểm, tên nhân viên hay trạng thái giặt/kiểm. Kiểm cả phản hồi trong tab Network.
6. Mở Tổng quan khi có đơn quá hạn và đơn quá ngày lấy, rồi khi không có việc nào. Mở bằng nhân viên chỉ có quyền lịch kho: không thấy số liệu đơn, vẫn có lối vào Lịch kho.
7. Mở mọi trang Admin, gồm đăng nhập, không có quyền, không tìm thấy và lỗi, ở 320, 390, 768 và 1440 px: không tràn ngang, focus thấy rõ, chữ đủ tương phản. Bật giảm chuyển động và mở menu điện thoại.
8. Tạo và sửa một sản phẩm, một khóa lịch, một quyết định feedback và quyền một nhân viên: trường và kết quả như trước.
9. Đang nhập ghi chú đơn thì cho hết phiên rồi xác nhận: focus tới form đăng nhập. Đăng nhập lại: focus về nội dung, ghi chú còn nguyên. Khi còn phiên, mở `/admin/login?from=/admin/products`: tới Sản phẩm.
10. Thêm một sản phẩm đủ các trường, một ảnh đại diện và hai ảnh phụ, mở lại thấy đúng như đã nhập. Đổi từng trường, thay, đổi thứ tự và gỡ ảnh. Thử tệp không phải ảnh, ảnh quá 4 MB, ảnh trùng và slug trùng. Ẩn sản phẩm: khách không mở được trang và ảnh.
11. So ảnh trang khách trước và sau thay đổi: không khác. Làm lại các bước 3, 5, 6 và 7 trong UAT của giai đoạn 2.

## Câu chữ và form Admin

**Chủ shop yêu cầu ngày 23/12/2026:** "Các word chưa chuẩn còn khó hiểu, mỗi block là gì? Và layout form hơi tệ".

**Quy tắc giới hạn.**

- **Từ ngữ.** Giao diện Admin nói bằng lời của shop, không dùng "block", "slug", "khóa lịch", "quyền tác vụ". Giá ghi kèm ví dụ tính sẵn giống cách server báo giá. Từ 24/12/2026 giá là giá một ngày, theo [Giá thuê theo ngày](#giá-thuê-theo-ngày). "Khóa lịch" gọi là "Tạm ngưng cho thuê", gỡ khóa gọi là "Cho thuê lại". Bản nháp gọi là "Đang ẩn".
- **Form sản phẩm.** Chia bốn nhóm: Thông tin, Ảnh, Giá thuê và số lượng, Trang sản phẩm. Hai cột từ 1100 px, một cột ở màn hình nhỏ hơn. Nút Lưu luôn trong tầm với. Nút chọn ảnh có chữ tiếng Việt và dùng được bằng bàn phím.
- **Đường dẫn.** Khi thêm sản phẩm, đường dẫn tự điền theo tên, bỏ dấu. Dừng tự điền khi nhân viên tự sửa đường dẫn, đang tải ảnh hoặc đã tải một ảnh lên. Không đổi được sau khi tạo.
- **Lịch kho.** Form tạm ngưng mở ngay đầu trang, không nằm dưới các ngày trong tháng.
- **Giữ nguyên.** Trường, giá trị gửi, giới hạn, API, quyền, cách tính giá, schema và khu khách.

**UAT.** Ở 390 và 1440 px: thêm một sản phẩm chỉ bằng bàn phím và một sản phẩm bằng chuột, đủ ảnh đại diện và ảnh phụ; đường dẫn tự điền đúng, tự sửa thì không bị ghi đè. Đổi giá thì ví dụ đổi theo và khớp báo giá thật. Sửa sản phẩm, đổi thứ tự và bỏ ảnh. Tạo, sửa và bỏ một lịch tạm ngưng. Đổi quyền một nhân viên, duyệt một đánh giá. Không tràn ngang ở 320 px, focus không bị thanh Lưu che.

## Soạn mô tả sản phẩm và ô chọn Admin

**Chủ shop yêu cầu ngày 23/12/2026:** mô tả "kiểu md docs để admin có thể thêm thắt tùy ý chỉnh sửa như Microsoft word (nhưng giới hạn char để không tràn db nhé)", và sửa "1 vài lỗi design khác về các box, dropdown".

**Quy tắc giới hạn.**

- **Soạn thảo.** Khung mô tả hiện đúng như khách sẽ thấy. Có: chữ thường, hai cỡ tiêu đề, đậm, nghiêng, danh sách chấm, danh sách số, xóa định dạng, hoàn tác, làm lại. Danh sách một cấp. Dán từ Word hoặc trang web giữ tiêu đề, đậm, nghiêng, danh sách; mỗi hàng của bảng thành một dòng. Chưa có ảnh, liên kết, bảng, màu và cỡ chữ tự do.
- **Lưu.** Mô tả lưu là văn bản Markdown trong cột `Product.description` đang có, không migration. Mô tả cũ giữ nguyên chữ; dòng bắt đầu bằng `-`, `#` hoặc `1.` hiện thành danh sách hay tiêu đề, dấu `*` trong "64\*66" vẫn là chữ. In nghiêng áp dụng cho cả từ. Dòng trống dư được bỏ khi lưu. Mở sản phẩm mà không sửa mô tả thì lưu lại đúng chuỗi cũ.
- **Giới hạn.** Tối đa 5.000 ký tự, tính cả ký hiệu định dạng, kiểm ở form và ở server. Quá giới hạn thì báo và không lưu, không tự cắt chữ.
- **An toàn.** Trang khách dựng mô tả thành phần tử React từ tập cú pháp trên. HTML và liên kết trong mô tả chỉ hiện là chữ. Tìm kiếm và thẻ mô tả trang dùng phần chữ, không có ký hiệu.
- **Ô chọn và box.** Mọi ô chọn Admin cùng kiểu, mũi tên cách viền; trình duyệt hỗ trợ thì danh sách mở ra cùng kiểu với trang, trình duyệt khác dùng danh sách của máy. Trên điện thoại, bộ lọc xếp theo cặp, không ô nào đứng lẻ nửa hàng; nhãn trong thẻ sản phẩm thẳng cột. Tháng ở Lịch kho chọn bằng hai ô Tháng và Năm, trong khoảng 5 năm trước và sau. Quyền nhân viên không còn khung lồng khung.

**UAT.** Ở 390 và 1440 px: soạn mô tả có tiêu đề, chữ đậm, nghiêng, hai loại danh sách, xuống dòng; lưu, mở lại thấy như cũ; trang khách hiện giống khung soạn. Dán từ Word hoặc trang web, dán `<script>`. Sửa sản phẩm có mô tả cũ một đoạn. Vượt 5.000 ký tự thì có báo. Chỉ dùng bàn phím vẫn soạn, chọn định dạng và rời khung được. Mở mọi ô chọn, đổi tháng và năm ở Lịch kho. Không tràn ngang ở 320 px.

## Thông báo đơn thuê qua email, bước 1

**Chủ shop yêu cầu 23/12/2026:** làm tính năng thông báo dần dần, biến môi trường dùng chung cho nhiều dịch vụ để đổi dịch vụ dễ. Người nhận, kênh và lúc gửi bên dưới do nhóm phát triển chọn cho bước đầu.

**Quy tắc giới hạn.**

- **Kênh.** Email qua SMTP. Thiếu `EMAIL_SMTP_HOST` thì tính năng tắt và web chạy như trước. Điền sai thì tắt gửi email và ghi một dòng log, không ảnh hưởng đơn.
- **Khách nhận khi:** shop nhận được yêu cầu, đơn được xác nhận, bị từ chối, bị hủy (gồm khách không đến lấy). Gửi tới email đăng nhập của khách.
- **Shop nhận khi:** có yêu cầu thuê mới. Gửi tới `NOTIFICATION_STAFF_EMAILS`; để trống thì shop không nhận.
- **Không gửi** ở bước giao đồ, nhận trả, giặt/kiểm và hoàn tất.
- **Nội dung.** Tiếng Việt, gồm mã đơn, ngày nhận, ngày trả, tên và số lượng sản phẩm, liên kết mở đơn. Không có tên khách, số điện thoại, ghi chú, giá hay câu nào về thanh toán. Email yêu cầu mới nói rõ sản phẩm chưa được giữ. Email khách không có liên kết quản trị.
- **Giới hạn.** Email đăng ký chưa được xác minh, nên mỗi tài khoản chỉ tạo tối đa 5 thư "đã nhận yêu cầu" cho khách và 20 thư báo shop trong 24 giờ. Quá mức thì đơn vẫn vào Admin, chỉ không có thư. Nhiều tài khoản vẫn có thể cộng dồn.
- **Đơn luôn đi trước.** Thư cần gửi được lưu cùng giao dịch với thay đổi của đơn, gửi sau khi đã trả lời người dùng. Gửi lỗi không làm hỏng đơn. Gửi lại cùng một yêu cầu không tạo thư thứ hai.
- **Thử lại.** Tối đa 5 lần, cách nhau ít nhất 1, 5, 30 và 120 phút, bỏ sau 24 giờ. Thư "đã nhận" và "đã xác nhận" không gửi nữa nếu đơn đã sang trạng thái khác. Bước này chưa có lịch chạy riêng: lượt thử lại chạy khi web nhận thao tác ghi kế tiếp.

**UAT.** Dùng DB thử nghiệm và hộp thư thử.

1. Để trống `EMAIL_SMTP_HOST`, gửi một yêu cầu thuê: đơn vào chờ duyệt, không có thư.
2. Điền cấu hình, chạy `npm run email:test -- <email của bạn>`: nhận được thư thử. Điền sai mật khẩu rồi chạy lại: báo lỗi, không in mật khẩu.
3. Gửi một yêu cầu thuê: khách và shop mỗi bên một thư, đúng mã đơn, ngày và sản phẩm. Liên kết của shop mở đúng đơn trong Admin, liên kết của khách mở danh sách đơn của họ.
4. Duyệt một đơn, từ chối một đơn, hủy một đơn: khách nhận đúng thư. Giao đồ và nhận trả: không có thư.
5. Tắt máy chủ email rồi gửi yêu cầu thuê: đơn vẫn thành công. Bật lại, sau hơn 1 phút thực hiện một thao tác khác: thư được gửi.

## Đăng nhập bằng email và mật khẩu

**Phạm vi:** khách tự đăng ký tài khoản mới, đăng nhập và đăng xuất. Admin đăng nhập riêng bằng tài khoản được cấp qua CLI và quyền lấy từ StaffProfile. Giữ Prisma, PostgreSQL và lịch sử migration. DB chưa có tài khoản nên không cần bước chuyển đổi tài khoản.

**UAT:** đăng ký khách, đăng xuất rồi đăng nhập lại, thử gửi yêu cầu thuê và tra cứu đơn. Cấp nhân sự qua CLI rồi duyệt đơn từ phiên Admin riêng. Kiểm mật khẩu sai, email trùng, Origin sai, CSRF, phiên hết hạn và từ chối dùng phiên khách cho Admin.

## Một luồng chạy ứng dụng và một trang xem bố cục

**Dữ liệu mẫu.** Bổ sung thẻ trang phục trong JSON của `/layout-preview` bằng ảnh và mức giá minh họa sẵn có. UAT: mở trang xem trước khi chạy dev và xác nhận các thẻ mới xuất hiện cùng danh mục mẫu hiện có mà không có yêu cầu API nghiệp vụ.

**Quy tắc:** `npm run dev` dùng cùng API và PostgreSQL như ứng dụng vận hành. Xóa bộ chọn chế độ, adapter giả lập và trình nạp DB QA. Giữ quyền và phiên khách/Admin tách riêng, hợp đồng API, schema và migration hiện hành. `/layout-preview` chỉ mở khi phát triển và nhận một object JSON qua props để hiển thị thẻ trang phục, chi tiết, lịch, đơn và phản hồi theo bố cục sakura hiện có. Trang fixture không đọc hoặc ghi API hay DB, không tạo phiên. Kiểm thử SQL có fixture cô lập phục vụ nghiệp vụ riêng với trang thử bố cục.

**UAT:** chạy `npm run dev` và mở `/layout-preview` ngay cả khi chưa cấu hình DB. Kiểm tra 1440 px và 390 px, bàn phím, tiếng Việt, reduced motion, không gọi API; kiểm tra production trả 404. Với DB phát triển có sẵn, mở storefront, đăng nhập email/mật khẩu và kiểm tra quyền từng khu, trạng thái đơn, sở hữu và tồn qua API thật.

## Đăng nhập mô phỏng trên trang xem bố cục

**Quy tắc giới hạn.** Trên `/layout-preview`, ai cũng xem được danh mục và lịch mẫu. Đăng nhập mô phỏng bằng tài khoản công khai trong `setup.md` để xem đơn và phản hồi mẫu của khách hoặc bảng đơn Admin mẫu. State chỉ nằm trong bộ nhớ trang và xóa khi đăng xuất hoặc tải lại. Preview chỉ chạy ở môi trường phát triển. Luồng xác thực và phân quyền của các trang nghiệp vụ vẫn dùng cơ chế hiện tại.

**UAT.** Thử email hoặc mật khẩu sai và kiểm thông báo lỗi. Nhập lần lượt hai cặp thông tin đúng, kiểm phần mẫu hiển thị đúng vai trò. Đăng xuất hoặc tải lại để trở về danh mục và lịch mẫu. Kiểm bàn phím, độ rộng 390 px và 1440 px, không phát sinh request API, cookie hoặc lưu trữ, và production trả 404 cho `/layout-preview`.

**Lối vào mặc định khi chưa có DB.** Với `npm run dev` và `DATABASE_URL` trống, trang chủ chuyển sang `/layout-preview` trước khi đọc danh mục. Tài khoản mẫu nhập tay chỉ mở dữ liệu mẫu theo vai trò trên trang này.

**UAT trang chủ.** Khởi động dev khi chưa đặt `DATABASE_URL` rồi mở `/`. Kiểm tra trình duyệt chuyển sang `/layout-preview` và đăng nhập được bằng cả hai tài khoản mẫu. Kiểm tra trang chủ vẫn mở luồng cửa hàng khi có cấu hình DB phát triển hoặc khi chạy bản production.

## Giao diện ELMEE cho khu khách

**Quy tắc giới hạn.** Áp dụng màu nhấn `#660000` đã xác minh cho khu khách. Nền giấy kem và vân giấy CSS là bản tạm trong lúc chờ thông số màu và tài nguyên nền từ Canva. Giữ font hiện tại đến khi xác định chính xác font và độ đậm của tiêu đề chính, tiêu đề phụ cùng nguồn font được phép dùng trên web. Giữ nguyên cấu trúc, nội dung, lề, khoảng cách, cỡ chữ, chiều cao dòng, ảnh và quy tắc thuê. Màu trạng thái tiếp tục biểu thị đúng kết quả nghiệp vụ.

**UAT.** So sánh ở 1440 px và 390 px trên trang khách và `/layout-preview`. Kiểm chữ tiếng Việt có dấu, nền giấy, nút và focus, ảnh mở rộng, bảng lịch và drawer gửi yêu cầu. Bảng Admin trong preview và các tuyến Admin vẫn dùng màu gốc. Dùng bàn phím để mở và đóng drawer, kiểm focus và chế độ giảm chuyển động.

## Bố cục cửa hàng và quản trị

**Quy tắc giới hạn.** Dùng nền giấy kem, màu nhấn `#660000` và font hiện có cho khu khách. Trang chủ đặt hai thao tác xem trang phục và kiểm tra ngày cạnh nhau, rồi đưa danh mục lên trước hướng dẫn. Thẻ ảnh và nội dung giá xếp theo chiều đọc. Bản xem trước đưa form mẫu lên trước danh mục. Bảng Admin dùng hàng kẻ rõ và giữ màu, nhãn và thao tác hiện có.

**UAT.** Ở 390 px, 768 px và 1440 px, kiểm tra vị trí thao tác, giá và thời lượng có thể đọc, trạng thái rỗng xuất hiện đúng lúc, tiêu điểm bàn phím và chế độ giảm chuyển động. Nhập tay hai tài khoản mẫu. Kiểm tra bảng Admin ở desktop và nhãn từng hàng ở mobile. Luồng thuê, quyền và dữ liệu dùng kiểm thử nghiệp vụ hiện có.

**Tìm kiếm và màu nền.** Thu gọn bộ lọc trang sản phẩm và đặt thanh tìm kiếm về bên phải trên màn hình rộng. Giữ các thao tác tìm kiếm, tra ngày và điều hướng bàn phím. Dùng nền giấy sáng hơn cho khu khách và bản xem trước, giữ điểm nhấn `#660000`.

**UAT tìm kiếm.** Ở 390 px, 768 px và 1440 px, kiểm tra thanh tìm kiếm gọn khi bộ lọc đóng. Khi mở bộ lọc, Tab qua các trường trước nút áp dụng rồi kiểm kết quả và thao tác xóa điều kiện.

## Tìm trang phục và tra lịch thuê

**Quy tắc giới hạn.** Trên `/products`, tìm theo từ khóa và tra theo ngày có hai biểu mẫu và hai vùng kết quả riêng. Mục tra lịch mở theo yêu cầu. Giữ nền giấy và màu nhấn ELMEE, dùng nút chính cho tra ngày và nút phụ cho bộ lọc. Ngày nhận và ngày trả đứng cạnh nhau khi đủ chỗ. Kết quả tra lịch lấy từ `availability.check` và tồn hiện có. Báo giá chỉ thực hiện trong form thuê.

**UAT.** Ở 390 px, 768 px và 1440 px, mở mục tra lịch bằng bàn phím. Kiểm thứ tự Tab từ ngày nhận, ngày trả, loại sản phẩm đến nút kiểm tra. Thử trả cùng ngày, ngày không hợp lệ, kết quả có hoặc hết đồ và đổi ngày sau khi kiểm tra. Nhập từ khóa, mở bộ lọc và áp dụng để xác nhận chỉ danh mục thay đổi. Kiểm tra tra lịch độc lập ở trang chủ và `/availability`.

## Chuyển giao diện sang Tailwind CSS

Dùng utility Tailwind cho bố cục, khoảng cách và kiểu chữ lặp lại. Giữ phạm vi khu khách và Admin, thứ tự ghi đè, màu sakura, điểm ngắt và trạng thái tương tác hiện có.

UAT ở 390 px và 1440 px: mở trang chủ, danh mục, tra lịch và giao diện Admin. Kiểm tra phím Tab, vòng focus, cuộn ngang và chế độ giảm chuyển động.

Phạm vi toàn bộ UI gồm layout gốc, khu khách, Admin, trang lỗi, các sheet và trang xem trước. Dùng utility trực tiếp cho phần tử và tái sử dụng các mẫu Tailwind cho nhiều nơi. Đối chiếu bố cục trước/sau trên fixture cô lập, ở 390 px và 1440 px, gồm cả menu, bảng Admin và biểu mẫu thuê.

## Chẩn đoán lỗi API khi phát triển

Khi API gặp lỗi server, chỉ ghi thao tác, bước xử lý, mã lỗi đã lọc và mã yêu cầu, ở cả dev và production theo [giai đoạn 1](#admin-xây-lại-giai-đoạn-1). Giữ nguyên nội dung phản hồi HTTP và giới hạn yêu cầu.

**UAT** Mô phỏng mất kết nối ở bước ghi bộ đếm cho cả hai GET. Kiểm tra HTTP 503, log đúng bước và không lộ URL, cookie hay chi tiết truy vấn. Khôi phục kết nối giả lập và kiểm tra HTTP 200.

## Kiểm tra migration trước khi dùng DB chung

CI phải chạy được hai lần khởi tạo liên tiếp trên PostgreSQL tạm, sau đó kiểm tra phiên khách và danh mục trống. Chỉ cho phép chạy migration Render bằng thao tác thủ công trên main sau khi CI đạt.

**UAT** Chạy workflow với tùy chọn migrate tắt. Hai GET phải trả 200 và bước Render phải được bỏ qua. Trên DB thử nghiệm thiếu RateLimitBucket, bước kiểm tra DB phải thất bại. Không tự seed dữ liệu.

## Trang Size & hướng dẫn thuê và Góc feedback

**Quy tắc.** `/rental-guide` là trang tĩnh gồm bốn phần: chọn size, các bước thuê, mốc cần nhớ, hỏi đáp. Nội dung chỉ dùng điều kiện đã công bố ở trang chủ. `/feedback` hiển thị ba nguồn: ảnh khách và ảnh chụp tin nhắn shop đặt trong `src/assets/feedback/`, tin nhắn chép bằng chữ trong `src/lib/feedback-wall.ts`, và đánh giá từ đơn hoàn tất đã được khách đồng ý và shop duyệt. Không tạo feedback giả. Khi chưa có nội dung, trang nói rõ là chưa có. Khi không đọc được database, ảnh và tin nhắn shop đưa lên vẫn hiển thị kèm thông báo.

**UAT.** Ở 320, 390, 768 và 1440 px, kiểm tra không cuộn ngang, chữ có dấu và tiêu điểm bàn phím. Trên trang hướng dẫn, bấm từng mục trong danh sách và mở từng câu hỏi. Trên Góc feedback, kiểm tra trạng thái trống, trạng thái có đủ ba nguồn, ảnh dọc dài và trạng thái mất database. Bật giảm chuyển động để xác nhận dấu ba chấm đứng yên và ảnh không đung đưa khi rê chuột. Cách thêm feedback nằm ở [setup.md](setup.md#thêm-feedback).

## Thử font Funky Bird trên trang chủ

Khi tải trang, các thẻ danh mục hiện lần lượt từ trái sang phải và khẽ đung đưa ở điểm kẹp, cùng nhịp với ELMEE và nội dung bên trái hero. Tải lại trên điện thoại và máy tính để kiểm tra intro chỉ chạy một lần, không làm xê dịch bố cục và vẫn lật được thẻ khi rê chuột. Khi bật giảm chuyển động, toàn bộ nội dung hiện ngay.

Tăng nhẹ độ co giãn của ELMEE và góc nghiêng lên 3,5°. Giữ bốn tên danh mục trên một dòng, cách nhau bằng dấu chấm như cũ. Mỗi chữ cái nằm trên một thẻ viền mờ với nét kẹp ngắn trên dây võng nhẹ. Tăng chiều cao 2 px, tăng chiều rộng và khoảng cách tối đa 1 px theo chỗ trống. Rê chuột để lật riêng thẻ đó, mặt sau giữ chữ đúng chiều. Thẻ chỉ lật khi rê chuột, 100 ms khi vào và 600 ms khi rời. Bấm không đổi trạng thái hoặc chuyển trang.

UAT ở 320, 390, 768 và 1440 px. Kiểm tra cả bốn tên trên một dòng, dấu tiếng Việt, khoảng cách từ và thứ tự đọc. Lướt nhanh qua nhiều chữ và kiểm tra thẻ tự lật về chậm hơn. Bấm không giữ thẻ. Kiểm tra thẻ đứng yên khi chạm hoặc giảm chuyển động.

Chỉ dùng Funky Bird cho dòng trên logo cửa hàng, ELMEE ở hero và riêng từ “Nàng” trong tiêu đề FAQ trang chủ. Chữ “Nàng” giữ cỡ ban đầu ở tiêu đề khi thu nhỏ phần còn lại, chữ đứng và có quầng sáng nhẹ. Tiêu đề FAQ bắt đầu bằng Nàng không có dấu nháy kép. Mỗi 10 giây, vệt sáng lướt qua Elmee và chữ Nàng ở tiêu đề nhún lên 0,1 em, nghiêng 3° và phóng to 5% ở đỉnh. Trong câu hỏi và câu trả lời, từ này dùng kiểu chữ của văn bản xung quanh và không có hiệu ứng riêng. ELMEE có bóng đỏ sẫm lan nhẹ theo nét chữ. Từng chữ ELMEE hiện lần lượt và co giãn nhẹ. Khi đứng yên, mỗi lần chỉ một chữ nghiêng rồi trở lại. Rê chuột lên chữ nào thì riêng chữ đó nảy nhẹ.

UAT ở 390, 768 và 1440 px. Kiểm tra dòng dưới logo và các tiêu đề khác giữ font cũ, mở FAQ bằng bàn phím, kiểm tra chỉ “Nàng” ở tiêu đề có kiểu chữ riêng và không tràn ngang. Kiểm tra lúc tải, lúc chờ và khi rê chuột qua từng chữ. Bật giảm chuyển động để xác nhận ELMEE và chữ Nàng ở tiêu đề đứng yên.

## Thử Sofia Sans VN cho tiêu đề trang chủ

Hàng “Cam kết từ Elmee” và đường nhấn Ưu đãi chiếm 95% chiều rộng khối tiêu đề. Chữ cam kết đi theo đầu đường Chính sách từ trái sang phải trong 1.040 ms. Đường Ưu đãi vẫn mở từ phải sang trái trong 900 ms. Cuộn đến từng khối trên màn hình hẹp và rộng, kiểm tra chữ không chồng đường và hiệu ứng không lặp khi quay lại. Khi giảm chuyển động, cả hai hiện ngay ở vị trí cuối.

Trong cột giới thiệu Chính sách, tiêu đề mở từ trái sang phải theo đường nhấn, mô tả trượt nhẹ từ trái vào và hiện dần. Tiêu đề hiện trong 650 ms, mô tả trong 550 ms. Mô tả bắt đầu sau tiêu đề 200 ms. Cuộn đến khối này, kiểm tra tiêu đề hiện trước mô tả, cả hai dừng đúng lề trái và giữ nguyên khi cuộn trở lại. Khi giảm chuyển động, chữ hiện ngay.

Các dòng 01–05 hiện dần từ dưới lên khi vào màn hình. Khi cả khối vào màn hình cùng lúc, kiểm tra dòng 01 bắt đầu cùng tiêu đề, các dòng kế tiếp cách nhau 65 ms và dòng 05 kết thúc sau 800 ms. Khi cuộn chậm trên điện thoại, mỗi dòng chờ đến lúc vào màn hình. Cuộn lại để xác nhận hiệu ứng chỉ chạy một lần. Khi giảm chuyển động, danh sách hiện ngay.

Dùng Bold cho bốn tiêu đề phần, tên danh mục, dòng phụ dưới ELMEE, nhãn Cam kết từ Elmee, tiêu đề cấp ba của chính sách, quy trình và ưu đãi, cùng câu hỏi FAQ. Tiêu đề chính sách và tên Elmee trong tiêu đề FAQ dùng Sofia Sans VN. Chỉ ELMEE ở hero, dòng trên logo và chữ Nàng ở tiêu đề FAQ dùng Funky Bird. Giữ nguyên font hero ELMEE, logo, văn bản mô tả, câu trả lời, nút và giá.

UAT ở 320, 390, 768, 1024 và 1440 px. Xác nhận bốn danh mục trên một dòng, đủ dấu tiếng Việt, kiểm tra riêng font của từng phần trong tiêu đề chính sách và FAQ. Mở từng câu trả lời và so sánh font nội dung trước và sau.

Logo ở đầu và cuối trang cửa hàng dùng chung hiệu ứng cho biểu tượng và cả hai dòng chữ. Rê vào từng phần hoặc dùng Tab để kiểm tra cả cụm đổi sang vàng kem, nhích lên 1 px cùng lúc và trở về khi rời. Khi giảm chuyển động, chỉ đổi màu.

Căn trái nhãn, tiêu đề và mô tả trong cột giới thiệu chính sách trên desktop và điện thoại. Từ 1024 px, kiểm tra mép cột phải của Chính sách, FAQ và Ưu đãi thẳng với mép ảnh hero. Cột số 01–05 bắt đầu đúng đầu đường kẻ. Tiêu đề và mô tả mỗi chính sách thẳng lề sau cột số. Chữ trong FAQ và Ưu đãi thẳng với tên mẫu trên ảnh, kể cả khi mở câu trả lời. Chỉ căn lề số và nội dung Chính sách, giữ nguyên cỡ chữ, kích thước hai cột và từng dòng. Giữ hai lề ngoài của Cách thuê đồ và ba cột bước thuê trên desktop. Dưới 1024 px, danh sách nằm dưới phần giới thiệu và giữ cùng lề trái. Hai đường nhấn dày 1,5 px, giữ màu đỏ đô trên 65% chiều dài. Đường Chính sách mờ dần về bên trái, đường Ưu đãi mờ dần về bên phải. Mỗi số 01–05 nằm giữa chiều cao của cả tiêu đề và mô tả tương ứng. Kiểm tra ở 320, 390 và 1440 px, kể cả khi xuống dòng hoặc rê chuột, các mục vẫn thẳng cột.

Giữ tiêu đề CHÍNH SÁCH 5 KHÔNG trên một dòng với Sofia Sans VN. Khi font tải chậm hoặc bị chặn, tiêu đề phải nằm trong cột và không gây cuộn ngang. Kiểm tra ở 320–1440 px với cả hai trạng thái tải font.

Tiêu đề CÁCH THUÊ ĐỒ dùng cùng kiểu chữ in hoa, cỡ chữ, khoảng cách chữ và hiệu ứng mở từ trái sang phải với CHÍNH SÁCH 5 KHÔNG. Toàn bộ tiêu đề CÁCH THUÊ ĐỒ dùng một màu đỏ đô. Khi cuộn tới, sáu bước 01–06 lần lượt trượt nhẹ lên và hiện dần như các dòng Chính sách. Kiểm tra các bước cùng vào màn hình bắt đầu cách nhau 65 ms, không lặp khi cuộn lại và hiện ngay khi bật giảm chuyển động. So sánh hai tiêu đề ở 320 px và desktop, kiểm tra chữ vẫn rõ khi bật tương phản cao. Kiểm tra liên kết hướng dẫn và nội dung các bước giữ nguyên, chữ hiện ngay khi bật giảm chuyển động.

Trên trang chủ, tiêu đề và mô tả Ưu đãi xuất hiện từ phải sang trái theo đường nhấn. Khi cuộn tới phần này, kiểm tra ba thẻ trượt lên theo thứ tự, cách nhau 65 ms nếu cùng vào màn hình. Cuộn lại để xác nhận hiệu ứng chỉ chạy một lần. Khi bật giảm chuyển động, toàn bộ nội dung hiện ngay.

Trang chủ chỉ chạy intro trên từng thành phần, giữ nền và nút hiển thị ổn định. Bấm “Sử dụng ưu đãi” để kiểm tra nội dung hiện ngay khi tới đích. Thử cả hai nút “Lướt xem tủ đồ” ở hero và Ưu đãi, xác nhận mở /products. Chọn ảnh hero gần cuối chu kỳ và kiểm tra ảnh đã chọn được giữ đủ 7 giây. Khi giảm chuyển động, ảnh chỉ đổi theo thao tác của khách.

Trên trang chủ, tiêu đề FAQ mở từ trái sang phải, mô tả trượt vào sau 200 ms. Ba câu hỏi trượt lên theo thứ tự khi vào màn hình, lệch 65 ms nếu xuất hiện cùng lúc. Cuộn lại để kiểm tra intro không lặp. Dùng Tab trong lúc hiệu ứng chạy để xác nhận câu hỏi được chọn hiện ngay. Giữ nguyên FAQ trang hướng dẫn thuê đồ.

Tiêu đề FAQ gồm hai dòng “Nàng thắc mắc”, “để Elmee giải đáp”. Chỉ Elmee trong tiêu đề có vệt sáng lướt qua, vẫn dùng Sofia Sans VN. Ở 320–1440 px, kiểm tra đủ hai dòng, không cắt dấu, không đổi câu trả lời. Khi giảm chuyển động, Elmee giữ màu đỏ đô tĩnh.
