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
| BL-06 | Trang chính sách bảo mật, bỏ hợp đồng thuê khỏi web | Chủ shop 28/12/2026: "tạo trang mẫu chính sách bảo mật và bỏ qua hợp đồng thuê vì chỉ đặt đơn trên web còn hợp đồng hay không thì gặp trực tiếp ở ngoài". Trước đó hai liên kết ở chân trang trả 404. Tiêu chí: `docs/feature.md`, mục "Chính sách bảo mật và hợp đồng thuê" | `awaiting-approval` |
| BL-09 | Giấy phép font Funky Bird | `docs/feature.md` mục 11 ghi `FunkyBird.otf` là PERSONAL USE ONLY; đang dùng ở logo, hero, FAQ. Mục này cũng yêu cầu kiểm tra quyền dùng web của `sofia-sans-vn-bold.ttf`, đang dùng ở trang chủ và `/products` | `needs-owner` |
| BL-11 | Triển khai và DB vận hành | Địa chỉ web đang chạy, chủ shop xác nhận 27/12/2026: https://rental-eta-blush.vercel.app, mở được không cần đăng nhập Vercel. Repo đã nối Vercel; Vercel dựng preview cho mỗi pull request và báo "Deployment has completed" trên commit `c6a5d40` của `main`. Merge vào `main` thì Vercel tự triển khai. Chưa xác nhận tên miền dùng lâu dài và biến môi trường trên Vercel. `database.yml` chỉ migrate Render thủ công, nên code mới có thể lên trước migration. | `needs-owner` |
| BL-17 | Khách vãng lai dùng chung một hạn mức yêu cầu | `security.ts:130-138`: khi `TRUST_PROXY_IP` không phải `true` (mặc định), mọi khách chưa đăng nhập có chung định danh `anonymous`. Cả cửa hàng cộng lại chỉ được 20 báo giá mỗi phút và 120 lần cho mỗi thao tác đọc. Bật biến này chỉ an toàn khi proxy đáng tin ghi đè `x-forwarded-for`, nên phụ thuộc nơi chạy ở BL-11. Cách đặt: `docs/setup.md`, mục "Bật giá thuê theo ngày" | `needs-owner` (đặt biến trên Vercel) |
| BL-54 | Đăng xuất và đăng nhập ở hai tab | `src/server/http/handler.ts`, nhánh `session.logout`, luôn gửi `Set-Cookie` xóa cookie theo tên chung. Đăng xuất chậm ở tab một, đăng nhập ở tab hai thì phiên mới có thể mất cookie; phải đăng nhập lại, không lộ dữ liệu. Server không biết trình duyệt đã có cookie mới chưa, nên phải đổi cách đặt tên hoặc cách xóa cookie. Đây là thay đổi xác thực, `AGENTS.md` yêu cầu duyệt phạm vi riêng | `needs-owner` |
| BL-99 | Quản lý danh mục sản phẩm | Chủ shop 28/12/2026: "Trong model còn có các categories đang đc tạo default/ hard code, hãy tạo thêm crud cho các categories". Năm danh mục cố định trong `src/lib/catalog.ts`. Tiêu chí: `docs/feature.md`, "Danh mục" | `awaiting-approval` |
| BL-100 | Quản lý dịp mặc | Chủ shop 29/12/2026: "Có hãy làm cho dịp mặc luôn". Làm như BL-99, cùng PR 43. Tiêu chí: `docs/feature.md`, "Dịp mặc" | `awaiting-approval` |
| BL-101 | Bộ cài VPS trước khi thuê máy | Chủ shop 31/12/2026: "Triển khai Việc cần xong trước khi thuê vps trong luồng mới". Bộ thử `deploy/` chưa cài được máy trống, chưa tự đóng gói, thiếu lệnh tạo Admin, thư thử, cảnh báo tiếng Việt. Tiêu chí: `docs/setup.md`, mục 13 | `awaiting-approval` |
| BL-102 | Thanh ngày thuê dạng kính thay dòng phụ dưới menu | Chủ shop 02/01/2027: "fix dòng sub header này", "thêm 1 sidebar tròn trong hơi giống theme glass của iphone", có tooltip; sau đó: "xuống góc dưới ở giữa", "giống thanh điều hướng của đt"; rồi "hơi thừa vì lặp lại profile và cart", "cần nó có ý nghĩa hơn". Tiêu chí: `docs/feature.md`, mục 2, "Thanh ngày thuê" | `awaiting-approval` |
| BL-103 | Hiệu ứng nền Góc feedback | Chủ shop 02/01/2027: "thêm hiệu ứng background cho page feedback nhé - hiệu ứng background nhẹ nhàng chill chill dễ thương". Tiêu chí: `docs/feature.md`, mục 9, "Hiệu ứng nền" | `awaiting-approval` |
| BL-104 | Lọc ngày trống ngay trong danh sách sản phẩm | Chủ shop 02/01/2027: "filter theo ngày trống bị cấn, nó tạo ra 1 đống card đã filter ở trên page chính thay vì áp filter date vào chung trong page chính luôn"; rồi "gộp logic filter chứ giữ nguyên UI". Tiêu chí: `docs/feature.md`, mục 2, "Tìm và lọc sản phẩm" | `awaiting-approval` |
| BL-105 | Test tự động mọi luồng, tự xóa dữ liệu và báo cáo | Chủ shop 02/01/2027: "tạo 1 bộ automation test, để test tất cả các flow đang có của web app và clear dữ liệu sau khi test xong và báo cáo lại". Tiêu chí ở mục BL-105 | `awaiting-approval` |
| BL-41 | Thông báo, bước 2: lịch thử lại và nhắc ngày nhận, ngày trả | Bước 1 chỉ thử lại khi có thao tác ghi kế tiếp. Nhắc lịch cần một bộ hẹn giờ, phụ thuộc nơi chạy | `needs-owner` |
| BL-66 | Thủ tục và thông tin pháp lý trước khi mở bán | Chủ shop yêu cầu ghi lại 24/12/2026. Chi tiết ở mục BL-66. Không phải tư vấn pháp lý | `needs-owner` |

Hạng mục đã xong, kèm tiêu chí nghiệm thu, nằm ở [done.md](done.md). Khi một hạng mục vào `main`, chuyển hàng và tiêu chí của nó sang đó.

Mã mới: lấy số lớn nhất trong hai file này và trong các pull request đang mở, cộng một.

Bảng hạng mục có `prettier-ignore` để sửa một hàng chỉ đổi một dòng. Mỗi hàng viết liền, một dấu cách mỗi bên, không căn cột.

### BL-105: test tự động mọi luồng

1. `npm run test:e2e` mở bản build bằng trình duyệt và đi hết luồng khách, quản trị ở `docs/feature.md`, ở 1440 và 390 px.
2. Chỉ dùng database, hộp thư và kho ảnh tạm trên máy. Không có cách trỏ vào database hay web thật.
3. Chạy xong, có lỗi hay bị ngắt giữa chừng đều xóa hết dữ liệu thử và tự kiểm tra đã xóa. Còn sót thì báo lỗi.
4. Có báo cáo tiếng Việt: luồng nào đạt, lỗi ở bước nào kèm ảnh, phần dọn dữ liệu.
5. Cố tình làm hỏng giá, kho, quyền, sản phẩm ẩn hoặc phiên đăng nhập thì test đỏ.
6. Chạy trong CI cho mỗi pull request. Trên `main`, chạy trước khi đưa gói VPS lên GitHub; Vercel triển khai ngay khi merge nên web thật dựa vào lượt chạy của pull request.

### BL-66: việc của chủ shop

Đây là danh sách việc cần hỏi, không phải tư vấn pháp lý. Lượt lập kế hoạch này chưa đối chiếu văn bản gốc.

1. Hỏi Sở Công Thương xem web có phải thông báo trước khi mở theo Điều 23 Nghị định 248/2026/NĐ-CP không, hồ sơ gồm gì, làm ở đâu. Web cho khách gửi yêu cầu thuê nhưng không thanh toán trên web; nói rõ điều này khi hỏi.
2. Cung cấp tên cá nhân hoặc đơn vị chủ sở hữu, địa chỉ, cách liên hệ và mã số nếu có, để đăng công khai.
3. Duyệt nội dung mẫu ở `/policies/privacy` (BL-06), rồi mới bỏ dòng ghi bản mẫu. Cung cấp bảng đền bù mà trang chủ nói đã công khai.
4. Máy chủ và database đang ở Singapore. Hỏi xem shop có phải lập hồ sơ chuyển dữ liệu cá nhân ra nước ngoài theo Điều 20 Luật 91/2025/QH15 không.

Theo yêu cầu của chủ shop, nhóm phát triển viết bản mẫu chính sách bảo mật; chủ shop chịu trách nhiệm duyệt nội dung chính thức.

## 3. Chỉ chủ shop cung cấp được

1. Đã trả lời 27/12/2026: dùng Facebook, Instagram, TikTok; bỏ Zalo và hotline (BL-07).
2. Đã trả lời 24/12/2026: giá theo một ngày (BL-60). Cách đếm cả ngày nhận và ngày trả đã chốt cùng ngày. Shop tự nhập lại giá một ngày cho sản phẩm cũ.
3. Đã trả lời 28/12/2026: web không xử lý hợp đồng thuê. Còn duyệt nội dung mẫu của chính sách bảo mật (BL-06).
4. Giấy phép web thương mại của Funky Bird. Chủ shop chọn giữ font này ngày 24/12/2026 (BL-09).
5. Đã trả lời 22/12/2026: phụ kiện là sản phẩm thường (BL-10). Còn cần danh sách, ảnh, giá.
6. Tên miền dùng lâu dài, PostgreSQL vận hành, kho ảnh và người giữ secret (BL-11).
7. Sản phẩm thật: tên, ảnh, số lượng, số đo.
8. Đã trả lời: cần đổi và đặt lại mật khẩu qua email (BL-63). Đã chốt gửi bằng Gmail của shop; còn cần chủ shop điền các biến `EMAIL_*`.
9. Ngày mở site cho Google và địa chỉ dùng lâu dài (BL-14, không chặn hạng mục).
10. Có bật bắt buộc CI xanh (`verify`, `integration`) trước khi merge vào `main` trong cài đặt GitHub không (BL-03, không chặn hạng mục).
11. Đã trả lời 24/12/2026: khách tự hủy khi đơn chờ duyệt (BL-67). Cách xử lý tiền cọc khi hủy chưa chốt; web không nói gì về việc này.
12. Kết quả hỏi Sở Công Thương, thông tin chủ sở hữu, bảng đền bù (BL-66).
13. Số đo, chất liệu và cách bảo quản của từng sản phẩm (BL-65, không chặn phần code).
