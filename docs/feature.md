# Elmee làm được gì

Tài liệu này mô tả hành vi **đang chạy** của web cho thuê Elmee. Cách cài và vận hành nằm ở [setup.md](setup.md). Bản đồ mã nguồn nằm ở [structure.md](structure.md).

- [1. Tổng quan trong một trang](#1-tổng-quan-trong-một-trang)
- [2. Trang khách](#2-trang-khách)
- [3. Trang quản trị](#3-trang-quản-trị)
- [4. Đơn thuê](#4-đơn-thuê)
- [5. Giá thuê theo ngày](#5-giá-thuê-theo-ngày)
- [6. Tài khoản và mật khẩu](#6-tài-khoản-và-mật-khẩu)
- [7. Email](#7-email)
- [8. Sản phẩm và ảnh](#8-sản-phẩm-và-ảnh)
- [9. Feedback](#9-feedback)
- [10. Google và chia sẻ liên kết](#10-google-và-chia-sẻ-liên-kết)
- [11. Còn chờ chủ shop](#11-còn-chờ-chủ-shop)

## 1. Tổng quan trong một trang

**Ai dùng?** Khách xem đồ, tra lịch và gửi yêu cầu thuê. Nhân viên duyệt đơn và quản lý sản phẩm, lịch kho, khách, đánh giá. Người của shop có đúng hai vai trò: **Admin**, mỗi shop một người, làm được mọi việc; **Staff** (nhân viên), làm mọi việc trừ quản lý nhân viên, danh mục và dịp mặc, đăng feedback và xem Nhật ký.

**Hành trình thuê**

1. Khách chọn đồ và ngày, rồi bấm kiểm tra lịch. Web trả lời còn hay hết, kèm báo giá có hạn.
2. Khách đăng nhập, có tên và số điện thoại, rồi gửi yêu cầu. Đơn ở trạng thái "Chờ duyệt".
3. Nhân viên duyệt. Từ lúc này web mới giữ đồ.
4. Nhân viên bấm khi giao đồ, khi nhận lại đồ và khi đồ sẵn sàng cho lượt sau.

**Đường đi của đơn**

```mermaid
stateDiagram-v2
  [*] --> pending: Khách gửi yêu cầu
  pending --> confirmed: Duyệt đơn
  pending --> rejected: Từ chối
  pending --> cancelled: Khách hoặc nhân viên hủy
  confirmed --> renting: Giao đồ
  confirmed --> cancelled: Hủy, hoặc khách không đến lấy
  renting --> returned: Đã nhận trả
  renting --> cleaning: Nhận trả, cần giặt/kiểm
  returned --> completed: Hoàn tất
  returned --> cleaning: Chuyển sang giặt/kiểm
  cleaning --> completed: Sẵn sàng cho thuê
```

**Trạng thái nào giữ đồ?**

| Trạng thái                | Tên trên màn hình                     | Giữ đồ trong lịch                                      |
| ------------------------- | ------------------------------------- | ------------------------------------------------------ |
| `pending`                 | Chờ duyệt                             | Không                                                  |
| `confirmed`               | Đã xác nhận                           | Từ ngày nhận tới ngày trả, tính cả hai ngày            |
| `renting`                 | Đang thuê                             | Như trên                                               |
| `renting` đã quá ngày trả | Đang thuê, có cảnh báo quá hạn        | Từ ngày nhận, **không có ngày kết thúc**, tới khi trả  |
| `returned`                | Đã trả                                | Không                                                  |
| `cleaning`                | Đang giặt/kiểm đồ (khách thấy Đã trả) | Từ ngày nhận, **không có ngày kết thúc**, tới khi xong |
| `completed`               | Hoàn tất                              | Không                                                  |
| `rejected`, `cancelled`   | Từ chối, Đã hủy                       | Không                                                  |

**Giao trước ngày nhận.** Đơn `renting` hoặc `cleaning` có ngày nhận còn ở phía trước thì giữ đồ từ **hôm nay**, không đợi tới ngày nhận. Xem [mục 4](#giao-đồ-trước-ngày-nhận).

Lịch "Tạm ngưng cho thuê" do nhân viên đặt cũng trừ vào số món còn lại.

**Việc nằm ngoài app.** Thanh toán, tiền cọc, phí ship, hoàn tiền và tư vấn size diễn ra giữa shop và khách. App không thu tiền, không ghi sổ tiền và không có kênh nhắn tin. Khách tự hủy được yêu cầu còn chờ duyệt; đơn đã xác nhận thì nhắn shop, nhân viên hủy trong quản trị.

**Quy ước chung.** Giao diện chỉ có tiếng Việt. "Hôm nay" luôn tính theo giờ Việt Nam. Sản phẩm không có biến thể: size chỉ là lời tư vấn, kho đếm theo sản phẩm.

## 2. Trang khách

| Đường dẫn                             | Khách làm được gì                                                          |
| ------------------------------------- | -------------------------------------------------------------------------- |
| `/`                                   | Xem giới thiệu, chính sách 5 Không, sáu bước thuê, hỏi đáp, ưu đãi         |
| `/products`                           | Tìm, lọc (có lọc theo ngày thuê), sắp xếp sản phẩm                         |
| `/products/<tên>`                     | Xem mọi ảnh, bảng size, mô tả, chất liệu, lịch từng ngày; gửi yêu cầu thuê |
| `/availability`                       | Tra những món còn trống trong khoảng ngày                                  |
| `/cart`, `/wishlist`                  | Xem giỏ thuê và gửi yêu cầu cho cả giỏ; xem đồ đã thích                    |
| `/account`, `/account/orders`         | Đăng ký, đăng nhập, sửa liên hệ, đổi mật khẩu; xem đơn                     |
| `/forgot-password`, `/reset-password` | Lấy lại mật khẩu                                                           |
| `/rental-guide`, `/feedback`          | Đọc quy trình thuê; xem ảnh, tin nhắn, đánh giá của khách                  |
| `/policies/privacy`                   | Đọc chính sách bảo mật                                                     |

Trong khu khách không có liên kết hay thông tin nào dẫn sang khu quản trị.

**Menu.** Menu đầu trang và bảng menu trên điện thoại có bốn mục: Nhà Elmee, Tủ đồ Elmee, Hướng dẫn thuê, Góc feedback. Thanh dưới trên điện thoại có Nhà Elmee, Sản phẩm và Menu. Theo yêu cầu của chủ shop (25/12/2026), menu không có mục thuê phụ kiện và tra lịch trống. Trang `/availability` vẫn hoạt động và mở được từ "Xem lịch trống" ở chân trang.

**UAT:** mở trang chủ trên máy tính và điện thoại, không thấy hai mục đó trong menu. Bấm "Xem lịch trống" ở chân trang: trang tra lịch mở bình thường.

**Thanh ngày thuê.** Trên màn hình từ 901 px, mọi khách thấy một thanh kính bo tròn nổi ở giữa cạnh dưới, thay cho dòng phụ dưới menu (chủ shop yêu cầu 02/01/2027, không lặp lại hồ sơ và giỏ thuê đã có ở đầu trang).

- **Chọn ngày một lần.** Nút "Chọn ngày thuê" mở hai ô ngày nhận và ngày trả. Đây cũng là ngày trong form thuê và trang sản phẩm: đổi ở một chỗ thì chỗ kia đổi theo. Tải lại trang thì phải chọn lại.
- **Món nào còn trống.** Thanh cho biết số món còn trống; ở trang sản phẩm là món đang xem, ở giỏ và yêu thích là các món trong đó. Thẻ sản phẩm ở mọi trang ghi "Còn trống" hoặc "Kín lịch", kể cả trên điện thoại.
- Kết quả chỉ để tham khảo, không giữ đồ. Form thuê vẫn kiểm tra lại. Kết quả quá 1 phút được hỏi lại khi khách chuyển trang hoặc quay lại tab. Tra lỗi thì thanh nói rõ và có nút "Thử lại", không tự hỏi lại trong 1 phút.
- Lối tắt còn lại: Yêu thích, Đơn hẹn của bạn (khi đã đăng nhập), Tư vấn nhanh. Di chuột hoặc đi tới bằng phím Tab thì hiện tên.
- Dưới 901 px không có thanh; các lối tắt nằm trong bảng Menu. Số món trong giỏ luôn hiện ở nút giỏ trên đầu trang.

**UAT, ở 390, 1024 và 1440 px:** ở trang chủ, chọn ngày trên thanh: thanh ghi ngày và số món còn trống. Mở `/products`: thẻ sản phẩm có nhãn đúng. Mở một món kín lịch: thanh ghi "Món này đã kín lịch", form thuê có sẵn ngày đó. Bấm "Xóa ngày": nhãn biến mất. Ở 390 px không có thanh, chọn ngày ở `/products` thì thẻ vẫn có nhãn.

### Trang chủ và nội dung chính sách

- Ba ảnh đầu trang là ảnh minh họa. Ảnh tự đổi sau 7 giây và có nút dừng. Banner không ghi giá hay tên mẫu.
- Lời hứa của shop nằm sẵn trong mã nguồn: 5 Không, sáu bước, hỏi đáp, ba ưu đãi và mốc thời gian ở trang hướng dẫn. Chỉ sửa khi chủ shop yêu cầu. Trang chủ và `/rental-guide` phải nói giống nhau.
- **App không tự áp dụng ưu đãi nào.** Chủ shop chốt 24/12/2026: giữ nguyên câu "giảm 20%" và cách tính giá. Báo giá vì vậy không trừ 20%, dù câu ưu đãi ghi áp dụng tự động.
- Bước 1 trên trang chủ không nhắc "số lượng", vì form luôn gửi một món mỗi mẫu.
- Nút liên hệ mở Facebook, Instagram và TikTok của shop. Chủ shop chốt 27/12/2026: không dùng Zalo và hotline.

### Chính sách bảo mật và hợp đồng thuê

- `/policies/privacy` mở từ chân trang. Nội dung là **bản mẫu** do nhóm phát triển viết theo đúng dữ liệu web đang lưu và tám mục mà Điều 5 Nghị định 248/2026/NĐ-CP yêu cầu; thời hạn trả lời khách lấy theo Điều 5 Nghị định 356/2025/NĐ-CP. Đây không phải tư vấn pháp lý.
- Trang ghi rõ là bản mẫu. Chỉ bỏ dòng đó khi chủ shop đã duyệt nội dung.
- Đổi dữ liệu lưu, cookie, nơi đặt máy chủ hay dịch vụ email thì sửa trang này cùng lúc, kèm ngày cập nhật.
- Web chưa có nút xóa tài khoản. Khách nhắn shop, và việc xóa hiện phải làm trực tiếp trên database.
- Theo quyết định của chủ shop (28/12/2026), web chỉ nhận đơn. Hợp đồng thuê, nếu có, ký trực tiếp bên ngoài; web không có trang hay liên kết hợp đồng.

**UAT, ở 390 và 1440 px:** bấm "Chính sách bảo mật" ở chân trang: trang mở, có dòng ghi bản mẫu và tám mục. Bấm một mục trong danh sách: tới đúng phần. Chân trang không còn "Hợp đồng thuê đồ"; `/policies/contract` trả 404. Ở 320 px trang không cuộn ngang.

### Tìm và lọc sản phẩm

- Khách tìm theo tên, mô tả, danh mục, bộ sưu tập, dịp; có dấu hay không dấu đều được. Có thể lọc và xếp theo giá. Mỗi trang có 6 món.
- **Lọc theo ngày thuê** (chủ shop yêu cầu 02/01/2027: lọc thẳng vào danh sách chính, không tạo khối sản phẩm thứ hai):
  - Giao diện thanh tra ngày giữ nguyên. Chọn ngày, bấm "Kiểm tra lịch thuê" thì trang đưa khách tới danh sách chính, chỉ còn mẫu trống **mọi ngày** trong khoảng đó. Lọc ngày dùng chung với tìm kiếm, danh mục, dịp, bộ sưu tập, xếp giá, số đếm và phân trang. Ô "Danh mục" trên thanh và ở bộ lọc là một.
  - Ngày đang lọc hiện thành một thẻ trong "bộ lọc đang áp dụng". Bỏ thẻ hoặc bấm "Xóa bộ lọc" thì hiện lại đủ mẫu; ngày trong thanh và form thuê vẫn còn. Đổi ngày thì phải bấm kiểm tra lại.
  - Đang tra: danh sách mờ đi, không ghi số lượng. Tra lỗi: hiện **đủ** mẫu, không gắn nhãn trống, có câu báo dưới thanh. Mẫu chưa tra được thì không nằm trong danh sách đã lọc và có câu báo.
  - Chỉ để tham khảo, không giữ đồ; báo giá và gửi yêu cầu vẫn kiểm tra lại. Cách tính tồn kho không đổi.
- Tìm, lọc và chuyển trang diễn ra tại chỗ, không đổi địa chỉ trang.
- Danh sách có ngay khi trang mở, rồi trình duyệt tải lại để lấy giá mới nhất. Tìm theo chữ chờ lần tải này xong.
- Bấm mở một sản phẩm thì liên kết mờ đi ngay. Chờ quá 0,3 giây thì hiện "Đang mở sản phẩm…".
- Bộ lọc danh mục và dịp mặc chỉ có những mục đang có sản phẩm hiển thị, theo tên và thứ tự shop đặt ở trang [Danh mục](#danh-mục) và [Dịp mặc](#dịp-mặc). Danh sách này đến cùng sản phẩm.
- Phụ kiện là sản phẩm bình thường thuộc một danh mục loại "Phụ kiện", cùng cách tính lịch và giá. Chữ dành cho phụ kiện không gọi món đó là trang phục và không hỏi size mặc.
- Chỉ sản phẩm "Đang hiển thị" có trong danh mục. Danh mục trống khi shop chưa có sản phẩm là đúng.

**UAT lọc theo ngày, ở 390, 768 và 1440 px:** có một mẫu đã kín lịch. Mở `/products`, chọn ngày trùng lịch đó, bấm "Kiểm tra lịch thuê": chỉ có một danh sách, mẫu kín lịch biến mất, số đếm giảm. Lọc thêm danh mục: hai bộ lọc cùng có tác dụng. Bỏ thẻ ngày: mẫu đó hiện lại. Chọn ngày ngay sau lịch kín: mẫu đó có trong danh sách. Ngắt mạng rồi kiểm tra: hiện đủ mẫu kèm câu báo.

### Trang chi tiết sản phẩm và bảng size

Theo yêu cầu của chủ shop (26/12/2026), web không còn phần xem size chung. Mỗi món quần áo có bảng size riêng ngay trong trang của nó.

- **Ảnh.** Khách xem mọi ảnh shop đã đăng, ảnh đại diện trước. Đổi ảnh bằng ảnh nhỏ, nút mũi tên, phím mũi tên hoặc vuốt; "Xem ảnh đầy đủ" cũng lướt được. Chỉ có một ảnh thì không có các nút này.
- **Bảng size** nằm dưới ảnh, kèm cách đo ba vòng. Nút chọn size trong khung thuê lấy đúng tên size của bảng, thêm "Cần tư vấn". Size đang chọn được tô trong bảng.
- **Bảng mẫu.** Món chưa có bảng riêng, hoặc bảng còn y nguyên bảng mẫu, thì hiện bảng S, M, L mẫu và **luôn ghi rõ đó là bảng mẫu**, chưa phải số đo của món. Số mẫu do nhóm phát triển đặt để shop sửa.
- Size vẫn chỉ là lời tư vấn: không đổi tồn kho, giá hay lịch. Đơn ghi "Size khách chọn (cần shop xác nhận)".
- Số đo nhập trước khi có bảng size thành một dòng của món đó, tới khi shop lưu bảng mới.
- Phụ kiện không có bảng size và nút chọn size; có chiều dài thì hiện ở "Kích thước".

**UAT, ở 390 và 1440 px:**

1. Mở món có ba ảnh: đi qua đủ ba ảnh bằng chuột, bàn phím và vuốt. Mở ảnh đầy đủ, bấm phím mũi tên: sang ảnh kế. Đóng: tiêu điểm về nút vừa bấm.
2. Ở quản trị, bấm "Lập bảng size riêng từ bảng mẫu", bỏ S, thêm XL, sửa số, lưu. Trang khách có đúng các size đó ở bảng và ở nút chọn, không còn chữ "mẫu". Chọn XL rồi gửi yêu cầu: ghi chú đơn có XL.
3. Bấm "Dùng bảng mẫu" rồi lưu: trang khách trở lại bảng mẫu, có ghi rõ.
4. Nhập hai size trùng tên hoặc số đo "abc": không lưu, ô sai được đánh dấu, phần khác còn nguyên.
5. Mở một phụ kiện: không có bảng size.

### Tra lịch

- Ngày nhận không ở quá khứ. Ngày trả có thể trùng ngày nhận hoặc hôm sau. Một lần thuê tối đa 367 ngày.
- Tra cả danh mục chỉ dùng một yêu cầu và cho biết món nào còn. Tra lịch không giữ đồ.
- Lịch từng sản phẩm hiện còn hay hết theo ngày. Khoảng ngày có một ngày hết đồ, hoặc ngày chưa tải được, thì không chọn được.
- Tra cả danh mục không cần cấu hình giá. Kiểm tra lịch trong form thuê thì cần, vì có báo giá.

### Nút chưa dùng được

Áp dụng cho cả khu khách và khu quản trị.

- **Khi nào khóa.** Nút bị khóa khi còn thiếu thông tin bắt buộc, hoặc khi trang đã biết chắc server sẽ từ chối. Đủ điều kiện thì nút mở ngay, không cần tải lại trang.
- **Luôn nói lý do.** Cạnh nút có một câu ngắn nói việc còn thiếu đầu tiên, ví dụ "Chọn ngày nhận và ngày trả." Trình đọc màn hình đọc câu này cùng tên nút. Không chỉ dựa vào màu mờ.
- **Giữ tiêu điểm.** Nút bị khóa vẫn nhận được tiêu điểm bàn phím, bấm chuột hay Enter đều không gửi gì.
- **Không khóa nhầm.** Nút tính từ giá trị đang có trong ô, kể cả giá trị do trình duyệt tự điền.
- **Ngoại lệ: đăng nhập, đăng ký và các form mật khẩu.** Nút không khóa vì ô trống, do trình quản lý mật khẩu có thể điền mà trang không biết. Bấm khi còn thiếu thì trình duyệt chỉ vào ô thiếu và không gửi.
- **Điều chỉ server biết** như vừa hết đồ thì nút vẫn mở, server từ chối kèm lý do.
- **Server luôn kiểm lại.** Sửa trang bằng F12 hay gọi thẳng API không làm được gì hơn giao diện. Khóa nút chỉ để tiện dùng, không phải lớp bảo vệ.

**UAT:**

1. Mở form thuê khi chưa chọn ngày: "Kiểm tra lịch thuê" bị khóa, có lý do. Chọn đủ ngày: nút mở.
2. Có báo giá nhưng hồ sơ thiếu số điện thoại: nút gửi bị khóa và nói thiếu số điện thoại. Lưu số: nút mở, không mất ghi chú.
3. Dùng F12 bỏ thuộc tính khóa rồi bấm, hoặc gọi thẳng API: không có đơn mới, server trả lỗi.
4. Dùng phím Tab tới nút bị khóa: tiêu điểm dừng ở nút, trình đọc màn hình đọc lý do.
5. Để trình duyệt tự điền email và mật khẩu rồi bấm Đăng nhập ngay: vào được.

### Giỏ, dữ liệu đang nhập và khi có lỗi

Đây là các quy tắc giữ cho khách không mất việc đang làm. Chúng áp dụng cho mọi trang khách.

- **Giỏ và yêu thích lưu trên thiết bị**, không gắn với tài khoản. Mỗi sản phẩm trong giỏ được gửi với số lượng 1.
- **Lỗi tải không được nói sai.** Chưa tải được thì báo lỗi và có nút "Thử lại", không nói "đang trống" hay "chưa có đơn".
- **Lỗi gửi giữ nguyên nội dung đang nhập.** Mọi lỗi hiện bằng tiếng Việt, không lộ chi tiết hệ thống.
- **Sản phẩm vừa đổi** tên, giá hoặc bị ẩn thì báo giá cũ hết dùng, cả ở server. Khách kiểm tra lịch lại.
- **Đăng xuất** xóa ngay ghi chú, địa chỉ, size, báo giá và đơn đang hiện. **Phiên hết hạn** thì web nói rõ và giữ phần đang nhập cho đúng khách đó đăng nhập lại. Tải lại trang thì mất phần này. Khách khác không thấy gì của khách trước.
- **Bàn phím.** Mọi thao tác làm được bằng bàn phím. Nút vừa bấm biến mất thì tiêu điểm chuyển tới kết quả, không rơi về đầu trang. App không kéo tiêu điểm khi khách đã sang chỗ khác.
- **Giảm chuyển động.** Khi máy khách bật chế độ này, hiệu ứng ngừng và nội dung vẫn đủ.

**UAT, ở 390 và 1440 px:**

1. Tìm "vay" không dấu, lọc và xếp theo giá: kết quả đúng, địa chỉ trang không đổi.
2. Tra lịch nhận và trả cùng ngày: thấy đúng các món còn. Ngày trong quá khứ bị chặn.
3. Thêm món vào giỏ, tải lại trang: món còn đó. Ngắt mạng, tải lại dữ liệu: thấy lỗi và "Thử lại".
4. Nhập ghi chú và địa chỉ, đăng xuất, đăng nhập khách khác: không thấy nội dung cũ.
5. Làm bước 1 đến 3 bằng bàn phím và khi bật giảm chuyển động. Ở 320 px trang không cuộn ngang.

## 3. Trang quản trị

Admin và Staff vào bằng `/admin/login`. Không có quyền thì trang chỉ báo không có quyền, và API cũng từ chối.

| Trang                 | Ai vào được | Làm được gì                                                                              |
| --------------------- | ----------- | ---------------------------------------------------------------------------------------- |
| `/admin`              | Cả hai      | Dashboard: cần lo ngay, lịch 7 ngày; Admin thấy thêm tình hình shop                      |
| `/admin/orders`       | Cả hai      | Tìm, lọc, xem và chuyển bước đơn                                                         |
| `/admin/products`     | Cả hai      | Thêm, sửa, ẩn hoặc hiện sản phẩm, ảnh, giá, số lượng                                     |
| `/admin/categories`   | Chỉ Admin   | Thêm, sửa, xếp thứ tự, xóa danh mục sản phẩm                                             |
| `/admin/occasions`    | Chỉ Admin   | Thêm, sửa, xếp thứ tự, xóa dịp mặc                                                       |
| `/admin/availability` | Cả hai      | Xem số món còn từng ngày và ai đang giữ; tạm ngưng hoặc mở lại                           |
| `/admin/customers`    | Cả hai      | Tra khách theo tên, số điện thoại; mở trang từng khách và lịch sử thuê                   |
| `/admin/reviews`      | Cả hai      | Duyệt hoặc gỡ đánh giá cũ                                                                |
| `/admin/feedback`     | Chỉ Admin   | Thêm, sửa, ẩn, hiện, xóa feedback ở Góc feedback                                         |
| `/admin/team`         | Chỉ Admin   | Mời nhân viên, khóa hoặc mở tài khoản                                                    |
| `/admin/activity`     | Chỉ Admin   | Xem ai đã đổi sản phẩm, danh mục, dịp mặc, lịch tạm ngưng, đánh giá, feedback, nhân viên |
| `/admin/account`      | Cả hai      | Đổi mật khẩu của mình                                                                    |

**Tổng quan** là một trang, xếp theo thứ tự chủ shop muốn biết: shop đang thế nào, việc gì cần xử lý, mấy ngày tới có gì, món nào chạy. Bố cục theo các trang tổng quan quen dùng (Shopify, Stripe, Sapo, Booqable): hàng số chính, một biểu đồ so với kỳ trước, danh sách việc bên cạnh. Chỉ dùng số liệu có trong app. Trên trang chỉ có từ khóa và con số; rê chuột hoặc chuyển tiêu điểm tới thì hiện chú thích, phím Esc để ẩn. Từ có gạch chân chấm thì chạm cũng hiện.

- _Kết quả,_ chỉ Admin. Máy chủ không gửi phần này và danh sách sản phẩm cho Staff.
  - Chọn 7 hoặc 30 ngày; lựa chọn nằm trong địa chỉ trang. Kỳ này gồm hôm nay và các ngày trước đó theo lịch Việt Nam. Kỳ trước dài bằng kỳ này và dừng ở cùng giờ với lúc xem, để ngày đang chạy dở không bị so với cả một ngày.
  - Ba số: giá trị đơn, đơn mới, đơn hủy hoặc từ chối (tính theo lúc hủy hoặc từ chối), kèm tăng hoặc giảm bao nhiêu so với kỳ trước. Bấm số nào thì biểu đồ vẽ số đó.
  - Biểu đồ có đường liền là kỳ này, đường đứt là kỳ trước. Rê chuột, chạm hoặc dùng phím mũi tên để xem từng ngày.
  - Giá trị đơn là tổng tiền thuê của các đơn mới, kể cả đơn chờ duyệt, trừ đơn đã hủy hoặc từ chối. Đây không phải tiền đã thu, vì thanh toán nằm ngoài app; dòng dưới biểu đồ luôn ghi rõ điều đó.
- _Cần xử lý:_ mỗi việc một dòng gồm tên và số, bấm vào mở đúng danh sách đó. Số còn việc gấp có màu đỏ đô, số 0 thì nhạt.
  - _Thiếu đồ:_ đơn đã xác nhận, nhận đồ trong 7 ngày kể từ hôm nay, mà số món trong kho không đủ vì đồ chưa về, đang giặt/kiểm hoặc đang tạm ngưng. Cùng cách tính với cảnh báo "Có thể thiếu đồ" ở đơn. Khi hai đơn tranh nhau một món thì cả hai đều hiện.
  - _Trả trễ, Chưa lấy, Chờ duyệt, Đang giặt/kiểm_ và _Đánh giá mới_ (đánh giá chờ duyệt).
  - Danh sách mở ra xếp việc gấp lên trước: ngày nhận gần nhất, trễ lâu nhất hoặc đợi lâu nhất. Loại giao hôm nay, nhận trả hôm nay và danh sách không lọc theo loại thì xếp mới nhất trước.
- _Lịch giao nhận:_ số đơn giao và nhận trả từng ngày trong 7 ngày, tính cả hôm nay. Chỉ gồm đơn đã xác nhận và đang thuê, không gồm đơn chờ duyệt và đơn trễ. Bấm số của hôm nay để mở đúng các đơn đó.
- _Sản phẩm,_ chỉ Admin, chọn một trong hai danh sách; bấm một món để mở lịch kho của món đó.
  - _Thuê nhiều:_ 3 sản phẩm được lấy nhiều nhất trong 30 ngày qua. Đơn chưa giao hoặc đã hủy không tính; 30 ngày tính theo ngày nhận của đơn.
  - _Lâu chưa thuê:_ sản phẩm đang hiện, còn món, đã tạo quá 30 ngày, mà 30 ngày qua không ai lấy và hiện không có đơn nào đang chờ, đã xác nhận hay đang thuê. Hiện 3 món lâu nhất; món chưa ai thuê đứng trước.

**Giao diện.** Dùng bảng màu của trang khách: nền kem, chữ nâu đậm, đường kẻ màu cát và một màu đỏ đô; menu là mảng đỏ đô bên trái để phân biệt với trang khách. Các phần cách nhau bằng đường kẻ mảnh và khoảng trống, không đóng khung từng phần. Con số quan trọng nhất to nhất. Không dùng thêm màu khác, không gradient. Đỏ đô dành cho nút chính, liên kết, mục đang chọn và việc cần để ý; lỗi có thêm câu báo rõ. Trạng thái là chữ kèm một chấm nhỏ: rỗng viền đỏ là chờ duyệt, đặc nâu là đang diễn ra, nhạt là đã xong, đỏ là trễ hoặc thiếu đồ. Trên điện thoại, mỗi dòng bảng là tên kèm các ô xếp đôi. Bộ lọc ít dùng, như ngày của đơn, và form đổi quyết định của đánh giá đã duyệt hoặc từ chối nằm trong mục mở ra. Bấm tên sản phẩm để sửa.

**Tải nhẹ.** Trang quản trị chỉ tải thứ đang cần:

- Ảnh trong danh sách là bản thu nhỏ, và chỉ tải khi sắp cuộn tới. Ảnh shop đã tải lên có bản rộng 160 px, thêm `?w=160` vào địa chỉ; ảnh feedback có thêm bản 640 px cho các cụm ở `/feedback`. Cỡ khác bị từ chối. Máy chủ vẫn kiểm tra ai được xem ở mỗi lần mở, kể cả khi trình duyệt đã có sẵn ảnh.
- Mở lại Tổng quan, Đơn thuê, Khách hàng hoặc Nhật ký thì thấy ngay nội dung lần trước, rồi tự cập nhật. Mỗi lần gửi một thay đổi, kể cả khi không nhận được trả lời, cũng như khi đăng xuất hoặc đổi người, nội dung cũ bị bỏ và danh sách đang mở tự tải lại. Nội dung này chỉ nằm trong tab đang mở.
- Menu không tải sẵn các trang khác. Rê chuột hoặc chuyển tiêu điểm tới liên kết thì trình duyệt mới chuẩn bị trang đó. Đang chờ trang thì mục trong menu có vòng xoay.
- Danh sách sản phẩm vẽ 30 dòng một, cuộn gần cuối thì vẽ tiếp; tìm và lọc vẫn trên toàn bộ. Ô soạn mô tả chỉ tải khi mở form sản phẩm; tải lỗi thì chỉ ô đó báo và có nút "Thử lại", phần đã nhập vẫn còn.
- Chưa có dữ liệu thì hiện khung chờ, trang không nhảy khi dữ liệu tới.
- Máy chủ web chạy cùng vùng với database (`vercel.json`), vì mỗi trang quản trị hỏi database hàng chục lượt, lượt này xong mới tới lượt sau.

**Danh sách** đơn và khách có 20 dòng mỗi trang. Mỗi đơn có ảnh và tên món đầu tiên theo tên (tên lúc đặt, ảnh hiện tại của sản phẩm) và số món còn lại. Đơn đã xác nhận quá ngày nhận ghi "Quá ngày lấy N ngày", đơn đang thuê quá ngày trả ghi "Trả trễ N ngày". Tìm đơn theo mã, tên hoặc số điện thoại, không cần dấu. Bộ lọc, số trang và đơn đang mở nằm trong địa chỉ trang, nên nút Back và tải lại mở đúng chỗ.

**Lịch kho** hiện một tháng của một sản phẩm, xếp theo tuần, bắt đầu từ thứ Hai. Mỗi ngày ghi số món còn lại. Chọn một ngày thì bên dưới hiện khách đặt, tạm ngưng, còn lại, và từng đơn, từng lịch tạm ngưng đang giữ đồ hôm đó.

- Tổng số món của các đơn và lịch trong danh sách luôn khớp với số của ngày. Đồ quá hạn hoặc đang giặt/kiểm ghi "tới khi xong", không ghi ngày kết thúc.
- Sản phẩm, tháng và ngày đang chọn nằm trong địa chỉ trang, nên mở đơn rồi bấm Back sẽ về đúng ngày.
- Danh sách tạm ngưng chỉ gồm lịch có ngày nằm trong tháng đang xem.
- Đơn đã trả, hoàn tất hoặc hủy không còn giữ đồ, nên xem lại ngày đã qua không thấy các đơn đó.

Lịch tạm ngưng cần sản phẩm, số món, khoảng ngày và lý do. Không thể ngưng nhiều hơn số còn trống. Lịch đã bắt đầu thì giữ được ngày bắt đầu cũ khi sửa. Thao tác chỉ làm nhả đồ luôn lưu được.

**Trang từng khách** mở từ danh sách và có địa chỉ riêng: tên, số điện thoại và các đơn đã gửi, 20 đơn mỗi trang, mới nhất trước. Trang không hiện email. Bấm Back về đúng trang và từ khóa đang tìm.

**Nhật ký** ghi ai đã lưu sản phẩm, thêm, sửa hoặc xóa danh mục và dịp mặc, đặt hoặc bỏ lịch tạm ngưng, duyệt đánh giá, lưu hoặc xóa feedback, mời, khóa hoặc mở nhân viên, và lúc nào. Mới nhất đứng trước, 20 dòng mỗi trang, lọc được theo loại việc. Đầu trang nói nhật ký dùng để làm gì và việc xử lý đơn xem ở đâu. Các dòng xếp theo ngày, mỗi dòng là một câu: giờ, ai, đã làm gì, với món, đơn hoặc người nào.

- Chỉ Admin xem được. Không ai sửa hay xóa được nhật ký.
- Mỗi dòng nói rõ đã đổi gì: giá, số món, ẩn hay hiện (cũ → mới), khóa hay mở tài khoản, tạm ngưng món nào, bao nhiêu, ngày nào. Đổi mô tả, ảnh, số đo thì chỉ ghi "đổi nội dung khác".
- Việc làm trước khi có tính năng này vẫn hiện, nhưng không có chi tiết cũ → mới.
- Lịch sử từng đơn xem ở trang đơn. Việc đổi mật khẩu và tải ảnh không nằm trong nhật ký này.

**Nhân viên.** Trang ghi email, vai trò, trạng thái của từng người, để Admin nhận ra địa chỉ mời bị gõ nhầm. Admin mời, khóa và mở lại Staff; không ai khóa được Admin ở đây. Khóa một tài khoản thì phiên quản trị của người đó kết thúc và mọi liên kết mật khẩu hết dùng. Tài khoản mẫu cũ đã bị lệnh ngừng dùng thì không mở lại được trên web; trang nói rõ lý do.

- **Mời.** Admin nhập tên và email. Người được mời nhận thư có liên kết đặt mật khẩu, dùng một lần trong 24 giờ, rồi đăng nhập với vai trò Staff. Web không hiện liên kết cho Admin. Email đã có tài khoản, kể cả tài khoản khách, bị từ chối.
- **Chưa đặt mật khẩu.** Danh sách ghi rõ người nào chưa đặt, kèm nút "Gửi lại thư mời". Gửi lại thì liên kết cũ hết dùng. Gửi thư lỗi thì web báo tài khoản đã tạo nhưng thư chưa đi.
- **Chưa bật email** thì nút mời và nút gửi lại bị khóa kèm lý do. Khi đó tạo tài khoản bằng [lệnh](setup.md#tài-khoản-thật).
- Thay Admin hoặc lấy lại quyền Admin chỉ làm được bằng lệnh. Người cũ bị khóa; Admin mới có thể mở lại, khi đó người cũ là Staff.

**Khi đang làm dở.** Phiên hết hạn thì form được giấu đi và trở lại khi đúng người đó đăng nhập lại. Hai người cùng sửa một mục thì người lưu sau nhận báo lỗi, không ghi đè. Form sản phẩm chưa lưu sẽ hỏi trước khi rời trang. Đóng thông báo kết quả thì tiêu điểm bàn phím về chỗ đang làm, không rơi về đầu trang.

**Mở liên kết khi chưa đăng nhập.** Nhân viên bấm liên kết trong thư báo đơn mà chưa đăng nhập thì đăng nhập xong sẽ vào đúng đơn đó. Trang quản trị khác cũng giữ bộ lọc trong địa chỉ. Địa chỉ không phải trang quản trị đã biết thì về Tổng quan.

**Từ ngữ.** Giao diện nói bằng lời của shop: "Tạm ngưng cho thuê", "Đang ẩn", "Giá thuê một ngày". Không dùng "block", "slug", "khóa lịch".

**UAT, ở 390 và 1440 px:**

1. Ở Tổng quan, bấm từng dòng của "Cần xử lý": số ghi ở đó bằng số đơn của danh sách mở từ nó. Số hôm nay của "Lịch giao nhận" mở đúng bấy nhiêu đơn. Một món chưa về mà khách khác lấy ngày mai thì đơn của khách đó nằm trong "Thiếu đồ". Admin bấm "30 ngày", bấm "Đơn mới": ba số và biểu đồ đổi theo, tổng các ngày trên biểu đồ bằng con số ở trên; tải lại vẫn là 30 ngày. Staff chỉ thấy "Cần xử lý" và "Lịch giao nhận", không thấy giá trị đơn.
2. Đăng nhập Staff: thấy đủ trang trừ Danh mục, Dịp mặc, Feedback, Nhân viên và Nhật ký. Mở thẳng `/admin/team`: báo không có quyền.
3. Tạm ngưng một món rồi cho thuê lại: số còn lại ở lịch đổi đúng, trang khách cũng đổi.
4. Mở một mục ở hai tab, lưu lần lượt: tab sau báo lỗi và giữ nội dung.
5. Tài khoản khách không vào được trang quản trị nào.
6. Lịch kho của món số lượng 2 có một đơn đã xác nhận và một lịch tạm ngưng trùng ngày: ngày đó còn 0, bên dưới có đúng hai mục. Mở đơn rồi bấm Back: đúng tháng, đúng ngày.
7. Mở một khách có hơn 20 đơn, sang trang 2, tải lại: vẫn khách đó, trang 2.
8. Staff đổi giá một món, Admin khóa một người: Admin thấy hai dòng trong Nhật ký với đúng người, giá cũ, giá mới và việc khóa. Trang Nhân viên: mọi người thẳng cột vai trò, trạng thái, thao tác; dòng Admin không có nút. Staff không thấy mục Nhật ký và không mở được trang.
9. Đăng xuất, bấm liên kết đơn trong thư, đăng nhập: vào đúng đơn.
10. Khóa một nhân viên, đóng thông báo bằng Enter: tiêu điểm không về đầu trang.
11. Mời một người, mở thư, đặt mật khẩu, đăng nhập: vào được với vai trò Staff. Mở lại liên kết: bị từ chối.
12. Mời một người rồi khóa ngay: liên kết không dùng được, mở lại tài khoản cũng vậy. Bấm "Gửi lại thư mời": liên kết mới dùng được. Thao tác sau bị lỗi: chỉ còn câu lỗi, không còn câu thành công trước đó.
13. Đi qua mọi trang: các phần cách nhau bằng đường kẻ, không tràn ngang; chú thích ở Tổng quan hiện khi rê chuột hoặc chuyển tiêu điểm (từ có gạch chân chấm thì chạm cũng hiện), và ẩn khi bấm Esc; chạm một ngày trên biểu đồ thì số của ngày đó hiện tới khi chạm chỗ khác; menu, nút và ô chọn dùng được bằng bàn phím và thấy rõ viền tiêu điểm, cả trên menu sậm.
14. Mở Tổng quan, Đơn thuê, Sản phẩm với bộ nhớ đệm tắt: tổng dung lượng ảnh mỗi trang dưới 500 KB. Vào một đơn rồi về danh sách: danh sách hiện ngay. Duyệt một đơn rồi về danh sách: thấy trạng thái mới, không thấy trạng thái cũ.

## 4. Đơn thuê

### Khách gửi yêu cầu

- Khách chưa đăng nhập vẫn kiểm tra lịch được. Muốn gửi yêu cầu thì phải đăng nhập và có tên, số điện thoại. Báo giá lấy lúc chưa đăng nhập không dùng để gửi: đăng nhập xong, khách kiểm tra lịch lại.
- Báo giá có hạn, mặc định 1 giờ. Hết hạn thì kiểm tra lịch lại.
- Khách chọn thử và lấy tại shop, hoặc đề nghị giao kèm địa chỉ. Đề nghị giao và size đã chọn của từng món, kể cả khi gửi từ giỏ, được ghi vào ghi chú của đơn. Ghi chú, size và địa chỉ cộng lại tối đa 1.000 ký tự; quá dài thì tên món được rút ngắn, hoặc đơn ghi rõ để shop hỏi lại size. Shop xác nhận khu vực và phí ở ngoài app.
- Đơn lưu tên, số điện thoại, tên món và tiền tại lúc gửi. Sửa hồ sơ hay giá sau đó không đổi đơn cũ.
- Nhiều khách có thể cùng gửi yêu cầu cho món cuối, vì đơn chờ duyệt không giữ đồ. Khi duyệt, chỉ duyệt được trong số còn lại.

**Không gửi trùng.** Mạng đứt sau khi shop đã nhận đơn thì khách bấm gửi lại không tạo đơn thứ hai. Web hiện mã và trạng thái của đơn trước, và nói yêu cầu vừa bấm chưa được gửi. Muốn gửi thêm, khách kiểm tra lịch rồi gửi lần nữa. Trình duyệt nhớ mã báo giá đã gửi tối đa 7 ngày, kể cả khi tải lại trang; không nhớ thông tin khách. Đăng xuất, đổi thiết bị hoặc xóa dữ liệu trình duyệt thì không còn nhớ.

### Khách hủy yêu cầu

- Đơn "Chờ duyệt" có nút "Hủy yêu cầu". Khách xác nhận một lần rồi đơn chuyển sang "Đã hủy", không hoàn tác được.
- Muốn đổi ngày thì hủy yêu cầu này rồi gửi yêu cầu mới. Web nói rõ điều đó cạnh nút.
- Đơn "Đã xác nhận" không có nút hủy. Trang nói: muốn hủy hoặc đổi ngày thì nhắn shop.
- Khách chỉ hủy được đơn của mình. Shop vừa duyệt trước thì yêu cầu hủy bị từ chối, và khách thấy trạng thái mới.
- Lịch sử ghi khách đã tự hủy. Web không gửi email cho lần hủy này.

### Khách xem đơn

`/account/orders` hiện mọi đơn của khách, gồm trạng thái, tiền, cách nhận và lịch sử. Khách đọc được ghi chú của nhân viên, trừ ghi chú khi đưa đồ vào hoặc ra khỏi giặt/kiểm. Khách không thấy tên nhân viên trên trang, và dữ liệu gửi cho khách không có mã nhân viên.

### Nhân viên chuyển bước

- Mỗi trạng thái có một nút chính và các nút phụ, theo [sơ đồ ở mục 1](#1-tổng-quan-trong-một-trang). Bấm nút, đọc phần xác nhận, nhập ghi chú rồi xác nhận.
- Mọi bước cần ghi chú, tối đa 1.000 ký tự. Riêng "Khách không đến lấy" dùng câu có sẵn.
- **Duyệt đơn** kiểm tra lại ngày và số món. Ngày nhận đã qua hoặc hết đồ thì không duyệt được, đơn vẫn chờ.
- Đơn chờ duyệt đã qua ngày nhận thì nút "Duyệt đơn" bị khóa kèm lý do.
- **"Khách không đến lấy"** chỉ có ở đơn đã xác nhận và đã qua ngày nhận. Nút này hủy đơn và nhả lịch. App không tự hủy.
- **Giặt/kiểm đồ** là bước tùy chọn. Đồ chỉ cho thuê lại sau khi nhân viên bấm "Sẵn sàng cho thuê".
- Từ chối, hủy và hoàn tất là điểm cuối, không quay lại được.
- Đơn đã xác nhận có nhãn "Có thể thiếu đồ" khi đồ bị giữ ở nơi khác, ví dụ lượt trước trả trễ.
- Lịch sử đơn trong quản trị ghi ai làm gì, lúc nào.

### Giao đồ trước ngày nhận

- Nhân viên giao sớm được khi đồ còn trống mọi ngày từ hôm nay tới hôm trước ngày nhận.
- Những ngày đó đã có đơn đã xác nhận, đơn đang thuê, đồ đang giặt/kiểm hoặc lịch tạm ngưng chiếm hết thì web từ chối và đơn giữ nguyên "Đã xác nhận". Nhân viên chỉ đưa đồ cho khách sau khi web báo đã giao. Muốn giao, xử lý đơn hoặc lịch đang vướng trước.
- Giao xong, đồ được giữ từ hôm nay tới hết ngày trả. Khách nhận lại sớm rồi đưa vào giặt/kiểm thì đồ cũng được giữ từ hôm nay.
- Ngày thuê và tiền trên đơn không đổi. Phần xác nhận nhắc nhân viên rằng hôm nay chưa tới ngày nhận.
- Giao đúng ngày hoặc trễ thì như cũ. Nhãn "Có thể thiếu đồ" vẫn dùng cho đơn đã xác nhận bị thiếu đồ vì lý do khác.
- "Hôm nay" tính theo giờ Việt Nam.

**UAT, dùng DB thử nghiệm có một sản phẩm số lượng 1:**

1. Khách gửi yêu cầu: đơn "Chờ duyệt", lịch chưa đổi. Duyệt: lịch hết đúng những ngày đó.
2. Hai khách gửi cùng món, cùng ngày. Duyệt cả hai: chỉ một đơn được xác nhận.
3. Giao đồ, nhận trả, giặt/kiểm, sẵn sàng. Lịch chỉ trống lại ở bước cuối; khách thấy "Đã trả" trong lúc giặt/kiểm.
4. Có đơn đang thuê quá hạn: mọi ngày sắp tới báo hết. Bấm "Đã nhận trả": lịch trống.
5. Gửi yêu cầu rồi ngắt mạng trước khi có trả lời. Nối mạng, kiểm tra lịch và gửi lại: chỉ có một đơn, thấy mã đơn đó.
6. Từ chối một đơn: khách thấy trạng thái và ghi chú.
7. Khách hủy một yêu cầu chờ duyệt: đơn "Đã hủy" ở cả hai khu. Mở đơn ở hai trình duyệt, nhân viên duyệt trước rồi khách bấm hủy: bị từ chối, khách thấy "Đã xác nhận" và lời nhắn shop.
8. Đơn đã duyệt nhận sau 5 ngày, bấm "Giao đồ" hôm nay: từ hôm nay tới ngày trả lịch báo hết. Nhận trả, đưa vào giặt/kiểm: vẫn hết. Sẵn sàng: lịch trống.
9. Như bước 8, nhưng có đơn khác đã duyệt vào ngày mai: "Giao đồ" bị từ chối, cả hai đơn giữ nguyên.

## 5. Giá thuê theo ngày

Tiền một món = giá một ngày + 30.000đ × số ngày thuê thêm, rồi nhân số lượng. Ngày nhận và ngày trả đều tính. Chủ shop chốt cách đếm ngày 24/12/2026 và mức 30.000đ ngày 28/12/2026.

| Nhận và trả              | Số ngày | Giá 100.000đ một ngày |
| ------------------------ | ------- | --------------------- |
| Cùng ngày                | 1       | 100.000đ              |
| Nhận hôm nay, trả mai    | 2       | 130.000đ              |
| Nhận thứ Hai, trả thứ Tư | 3       | 160.000đ              |

Số 100.000đ chỉ là ví dụ, không phải giá của shop. Mức 30.000đ như nhau cho mọi món, nằm ở `extraDayPrice` trong `src/lib/catalog.ts`. Trang sản phẩm và form gửi yêu cầu đều ghi mức này.

- Sản phẩm mới luôn dùng giá một ngày. Server cũng từ chối giá nhiều ngày cho sản phẩm mới, và không cho đổi giá một ngày sang nhiều ngày.
- Sản phẩm cũ có thể còn giá cho nhiều ngày, ví dụ "/ 3 ngày". Giá đó trả cho cả 3 ngày đầu, từ ngày thứ tư cộng 30.000đ mỗi ngày. Trang Sản phẩm báo còn bao nhiêu món như vậy. Muốn đổi, bấm "Đổi sang giá một ngày" rồi nhập giá mới. App không tự chia giá cũ; chủ shop đã chốt shop tự nhập lại.
- Báo giá ghi rõ: "Chưa gồm tiền cọc và phí giao hàng." App không cộng cọc, ship, phí trễ và không trừ ưu đãi.
- Giỏ chỉ cộng tiền một ngày khi mọi món đều có giá một ngày.
- Chưa [bật giá](setup.md#bật-giá-thuê-theo-ngày) thì khách xem được đồ và tra lịch, nhưng không có báo giá và không gửi được đơn.
- Đổi phiên bản giá làm hết hạn báo giá chưa gửi. Tiền của đơn đã gửi không đổi.

**UAT:** với một món giá một ngày, kiểm tra cùng ngày, hôm sau và ba ngày: tiền đúng như bảng. Đổi giá món đó: đơn cũ giữ tiền cũ.

## 6. Tài khoản và mật khẩu

- Khách tự đăng ký bằng tên, email, mật khẩu. Tài khoản Staff do Admin mời ở `/admin/team`, hoặc do người vận hành tạo bằng lệnh như tài khoản Admin.
- Phiên khách kéo dài 7 ngày, phiên quản trị 8 giờ. Hai khu có đăng nhập riêng; đăng nhập khu này không mở khu kia.
- Mật khẩu mới dài từ 15 đến 128 ký tự.

**Trang đăng nhập.** Chỉ là cách trình bày, không đổi quy tắc đăng nhập, quyền hay giới hạn thử.

- Khách chưa đăng nhập mở `/account` hoặc `/account/orders` thấy ảnh và thẻ treo có form. Đăng nhập xong, đúng trang đó hiện nội dung của khách. Trang quên và đặt lại mật khẩu dùng cùng khung.
- Thẻ đăng nhập lắc nhẹ khi mở trang, khi bấm gửi, khi đổi giữa đăng nhập và tạo tài khoản, và khi bấm vào chỗ trống trên thẻ. Lúc gõ chữ thẻ đứng yên. Máy bật giảm chuyển động thì thẻ không lắc.
- Khách đăng nhập hoặc tạo tài khoản thành công thì nghe tiếng chuông cửa nhẹ, dưới 2 giây. Bấm vào chuông treo cạnh form cũng nghe được. Trình duyệt chặn âm thanh thì web im lặng, việc đăng nhập không bị ảnh hưởng. Khu quản trị không có chuông.
- Khu quản trị có khung riêng: ảnh và form, không có menu khi chưa đăng nhập. Không khu nào dẫn sang khu kia.
- Mọi ô mật khẩu có nút hiện hoặc ẩn chữ đã gõ. Mặc định luôn ẩn.
- Form trong giỏ thuê và bảng đặt thuê là cùng một form, không có ảnh, để khách không rời việc đang làm.

**Đổi mật khẩu.** Khách đổi ở `/account`, nhân viên ở `/admin/account`. Cần nhập mật khẩu hiện tại. Đổi xong, mọi nơi khác đang đăng nhập đều bị đăng xuất.

**Quên mật khẩu.** Nhập email ở trang quên mật khẩu của đúng khu. Web luôn trả lời như nhau, không cho biết email có tài khoản hay không. Liên kết dùng một lần trong 30 phút; mỗi tài khoản có tối đa 3 liên kết còn hạn. Mở liên kết chưa làm mất nó, chỉ lưu mật khẩu mới dùng nó. Đặt xong thì tài khoản bị đăng xuất ở mọi nơi và phải đăng nhập lại.

- Nhân viên được mời mà chưa đặt mật khẩu cũng dùng được trang này: liên kết 30 phút đó đặt mật khẩu đầu tiên. Thư mời hết hạn thì không cần chờ Admin.
- Tính năng cần [bật email](setup.md#bật-email). Chưa bật thì trang nói chưa gửi được thư. Người vận hành vẫn đặt lại được cho nhân viên bằng [lệnh](setup.md#4-tài-khoản); khách thì chưa có cách khác.
- Email đăng ký chưa được xác minh. Khách gõ nhầm email thì người giữ hộp thư đó có thể đặt lại mật khẩu.

**Chống thử mật khẩu.** Mỗi cặp địa chỉ mạng và email được thử 5 lần một phút, mỗi địa chỉ mạng 20 lần một phút. Người lạ ở mạng khác không khóa được tài khoản của Admin. Điều này chỉ đúng khi [`TRUST_PROXY_IP`](setup.md#5-biến-môi-trường) đặt đúng.

**UAT:**

1. Đăng nhập ở hai trình duyệt, đổi mật khẩu ở một nơi: nơi kia bị đăng xuất.
2. Xin liên kết cho email có và không có tài khoản: cùng một câu trả lời.
3. Dùng liên kết hai lần: lần hai bị từ chối. Mật khẩu 14 ký tự bị từ chối và liên kết vẫn dùng được.
4. Thử sai 5 lần: lần 6 báo thử quá nhiều. Một phút sau vào được.
5. Ở 320, 390, 820 và 1440 px, mở trang đăng nhập khách và quản trị: không cuộn ngang, dây treo không che mặt người trong ảnh. Nhập sai: thấy lỗi ngay trên nút, email và mật khẩu còn nguyên.
6. Bấm nút hình con mắt cạnh ô mật khẩu bằng chuột và bằng bàn phím: chữ hiện ra, bấm lại thì ẩn.

## 7. Email

Email là tùy chọn. Tắt email thì đơn vẫn chạy bình thường.

| Khi nào                         | Ai nhận                              | Nội dung                                |
| ------------------------------- | ------------------------------------ | --------------------------------------- |
| Khách gửi yêu cầu               | Khách, và các email shop đã cấu hình | Mã đơn, ngày, tên món, liên kết xem đơn |
| Shop xác nhận, từ chối, hủy đơn | Khách                                | Như trên; ghi chú của shop đọc trên web |
| Quên hoặc vừa đổi mật khẩu      | Chủ tài khoản                        | Liên kết đặt lại, hoặc lời báo          |

- Thư về đơn không chứa tên, số điện thoại, ghi chú hay tiền.
- Gửi thư lỗi không làm hỏng đơn. App thử lại sau 1, 5, 30 và 120 phút, tối đa 5 lần, rồi bỏ sau 24 giờ. Việc thử lại chạy khi có người gửi hoặc lưu gì đó trên web, nên thư có thể tới muộn lúc vắng khách.
- Mỗi ngày, một tài khoản tạo tối đa 5 thư "đã nhận yêu cầu" cho khách và 20 thư báo đơn mới cho shop. Đơn vượt mức vẫn được nhận, chỉ không có thư.
- Chưa có email cho giao đồ, nhận trả, nhắc lịch; chưa có SMS hay Zalo.

**UAT:** gửi một yêu cầu rồi duyệt: khách nhận hai thư, shop nhận một thư, liên kết mở đúng đơn. Tắt email rồi gửi yêu cầu: đơn vẫn được nhận.

## 8. Sản phẩm và ảnh

| Nhóm trong form       | Quy tắc                                                                                                                                                                              |
| --------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| Thông tin             | Tên, danh mục, bộ sưu tập, dịp, mô tả tối đa 5.000 ký tự có tiêu đề, đậm, nghiêng, danh sách                                                                                         |
| Bảng size             | Không bắt buộc, chỉ có ở quần áo. Tối đa 10 size, mỗi size có tên riêng và số đo ngực, eo, mông, dài. Chưa lập thì khách thấy bảng mẫu                                               |
| Chất liệu và bảo quản | Không bắt buộc. Phụ kiện có thêm ô chiều dài                                                                                                                                         |
| Ảnh                   | Tối đa 8 ảnh, chọn được nhiều ảnh một lần, ảnh đầu là ảnh đại diện. JPEG, PNG hoặc WebP, tối đa 4 MB và 16 triệu điểm ảnh mỗi ảnh. Ảnh cần mô tả; ảnh phụ được điền sẵn mô tả để sửa |
| Giá thuê và số lượng  | Giá một ngày. Số lượng từ 0 đến 100, không giảm được dưới số đang giữ cho khách                                                                                                      |
| Trang sản phẩm        | Đường dẫn tự điền theo tên và **không đổi được sau khi tạo**. Chọn "Đang ẩn" hoặc "Đang hiển thị"                                                                                    |

- Danh mục do shop quản lý, xem [bên dưới](#danh-mục). Dịp cũng do shop quản lý, xem [Dịp mặc](#dịp-mặc); một sản phẩm có thể thuộc nhiều dịp hoặc không dịp nào.
- App không xóa hẳn sản phẩm, vì đơn cũ còn cần. Muốn ngừng cho thuê thì chuyển sang "Đang ẩn".
- Số đo tính bằng cm, đo trên món đồ, không phải trên người. Nhập một số như `82` hoặc một khoảng như `82-86`. Ô trống ở bảng size hiện dấu gạch; cột trống hết thì khách không thấy cột đó.
- Mô tả chỉ nhận định dạng đơn giản. HTML và liên kết dán vào chỉ hiện thành chữ.
- Sản phẩm thiếu dữ liệu bắt buộc bị ẩn khỏi trang khách và có nhãn "Cần bổ sung thông tin" trong quản trị.
- Tải ảnh sản phẩm cần [kho ảnh](setup.md#kho-ảnh-sản-phẩm). Ảnh của sản phẩm đang ẩn chỉ người của shop đã đăng nhập khu quản trị xem được. Bỏ ảnh khỏi sản phẩm không xóa file trong kho ảnh.

**UAT:** thêm một sản phẩm đủ thông tin và ba ảnh, đổi thứ tự, lưu, mở lại: đúng như đã nhập. Hiện sản phẩm: khách xem được cả ba ảnh, bảng size và mô tả đúng định dạng. Ẩn: khách không mở được trang và ảnh.

### Danh mục

`/admin/categories` (BL-99). Trước đây năm danh mục nằm cố định trong mã.

- Mỗi danh mục có **tên** (tối đa 40 ký tự, có ít nhất một chữ hoặc số, không trùng, không phân biệt hoa thường), **loại** và **vị trí**. Tối đa 50 danh mục.
- **Loại "Quần áo"**: trang sản phẩm có phần chọn size và bảng size. **Loại "Phụ kiện"**: không có size, chỉ có kích thước món đồ. Đổi loại áp dụng cho mọi sản phẩm trong danh mục; bảng size đã nhập vẫn được giữ.
- Đổi tên hoặc vị trí thì trang khách đổi theo, không cần sửa từng sản phẩm. Khách chỉ thấy danh mục có ít nhất một sản phẩm đang hiển thị.
- Xóa danh mục trống thì chỉ cần xác nhận. Còn sản phẩm, kể cả đang ẩn, thì mở trang chuyển sản phẩm: chọn danh mục mới cho từng món, hoặc chọn nhiều món hay tất cả rồi áp dụng một lượt. Đủ mọi món mới bấm được "Chuyển và xóa danh mục"; chuyển và xóa cùng xong hoặc cùng không. Nhật ký ghi từng sản phẩm đã chuyển.
- Chỉ Admin quản lý danh mục, theo quyết định của chủ shop 28/12/2026. Nhân viên vẫn chọn danh mục cho sản phẩm. Hai người cùng sửa thì người lưu sau thấy lỗi. Nhật ký ghi tên và loại, cũ → mới.
- Năm danh mục cũ (Váy, Đồ bộ, Áo, Áo khoác, Phụ kiện) có sẵn sau khi cập nhật database và sửa, xóa được như mọi danh mục.

**UAT danh mục, ở 390 và 1440 px:** thêm "Giày", loại Phụ kiện, đứng đầu. `/products` chưa có "Giày". Thêm một sản phẩm vào "Giày" và cho hiển thị: bộ lọc có "Giày" ở đầu, trang sản phẩm không có size. Đổi tên thành "Giày dép": trang khách đổi theo. Xóa "Giày dép": trang chuyển sản phẩm mở ra, nút cuối trang còn khóa. Chọn tất cả, chọn Váy, áp dụng, đổi riêng một món sang Áo rồi bấm nút: danh mục mất, từng món ở đúng danh mục mới. Thêm "VÁY": báo đã có danh mục tên này.

### Dịp mặc

`/admin/occasions` (BL-100), chỉ Admin. Trước đây năm dịp nằm cố định trong mã.

- Cùng cách làm với danh mục: tên tối đa 40 ký tự, không trùng trong các dịp, xếp thứ tự được, tối đa 50 dịp. Dịp không có loại.
- Trong form sản phẩm, đánh dấu các dịp phù hợp. Bộ lọc của khách chỉ có dịp đang có sản phẩm hiển thị, theo tên và thứ tự shop đặt.
- Xóa dịp đang có sản phẩm thì mở trang chọn cho từng món hoặc nhiều món một lượt: thay bằng dịp khác, hoặc chỉ bỏ dịp này. Món đã có sẵn dịp thay thế thì chỉ bỏ dịp cũ.
- Năm dịp cũ (Hẹn hò, Dự tiệc cưới, Dự tiệc, Du lịch, Cuối tuần) có sẵn sau khi cập nhật database. Trước đó trang chỉ xem được.

**UAT dịp mặc, ở 390 và 1440 px:** thêm "Kỷ yếu", đứng đầu, đánh dấu cho hai sản phẩm: bộ lọc của khách có "Kỷ yếu" ở đầu với số 2. Xóa "Kỷ yếu": thay một món bằng "Du lịch", món kia chỉ bỏ: bộ lọc hết "Kỷ yếu", món đầu có "Du lịch".

## 9. Feedback

`/feedback` gộp hai nguồn:

- **Admin đăng** ở `/admin/feedback`: mỗi khách một bộ ảnh, gồm ảnh chụp đoạn chat và ảnh khách mặc đồ thuê. Mới đăng đứng trước.
- **Đánh giá cũ của khách:** từ 28/12/2026, theo quyết định của chủ shop, khách không còn gửi đánh giá từ đơn thuê; chỉ Admin đăng feedback. Đánh giá đã gửi trước đó vẫn ở `/admin/reviews`: đã duyệt thì vẫn hiện, shop vẫn duyệt hoặc gỡ được. Trong đơn, khách chỉ còn thấy trạng thái đánh giá cũ của mình.

**Quản lý feedback** (BL-97), chỉ Admin:

- Thêm, xem, sửa, ẩn hoặc hiện, xóa. Mỗi feedback có tên gợi nhớ, trạng thái và 1 đến 10 ảnh xếp thứ tự được. Tên gợi nhớ chỉ Admin thấy, không gửi ra trang khách.
- Feedback mới mặc định ẩn. Chọn "Hiển thị cho khách" thì `/feedback` có ngay.
- Ảnh JPEG, PNG hoặc WebP, mỗi ảnh tối đa 4 MB. Máy chủ vẽ lại ảnh và bỏ thông tin ẩn như vị trí chụp. Ảnh của feedback đang ẩn chỉ Admin mở được; đoán địa chỉ thì thấy 404.
- Bỏ một ảnh rồi lưu, hoặc xóa cả feedback, là xóa hẳn ảnh khỏi database. Xóa phải xác nhận và không lấy lại được. Muốn cất tạm thì ẩn.
- Ảnh đã tải lên nhưng không lưu vào feedback nào bị dọn sau 24 giờ, ở lần tải ảnh kế tiếp.
- Hai tab cùng sửa thì tab lưu sau báo lỗi. Nhật ký ghi ai thêm, sửa, xóa và số ảnh, không ghi tên gợi nhớ.

Trang là một card to giống tờ giấy note: mép trên răng cưa, có dòng kẻ ngang, đáy chạm footer. Bên trong mỗi khách là một cụm ảnh: ảnh mặc đồ đè lên nhau, đoạn chat ở trên cùng. Đánh giá gửi từ đơn thuê hiện bằng chữ, kèm ảnh nếu có. Rê chuột hoặc dùng phím Tab tới một cụm thì các ảnh xòe ra như tay cầm bài; màn hình cảm ứng thì ảnh xòe sẵn một chút. Máy tính có 3 cụm mỗi hàng, máy tính bảng và điện thoại 2. Các cụm nằm lệch cao thấp, nghiêng và to nhỏ khác nhau như thả ngẫu nhiên, nhưng mỗi lần mở trang vẫn giống nhau.

**Hiệu ứng nền** (BL-103): cánh hoa anh đào, bông hoa nhỏ và nét vẽ tay kiểu graffiti (tim, sao, xoắn, mặt cười) rơi chậm khắp bề ngang trang, phía sau tờ giấy. Giấy hơi trong nên hình mờ đi khi bay qua sau giấy và rõ ở hai lề. Vị trí, cỡ, tốc độ và độ đung đưa là ngẫu nhiên, mỗi lần mở trang một khác. Theo góp ý của chủ shop (02/01/2027), hình thuộc về trang nên trôi đi khi cuộn, không bám theo màn hình. Không chặn bấm, không nằm trên footer.

**Hiệu ứng chữ:** câu "Mặc xong rồi, nàng thấy sao?" là chi tiết nhỏ (15 px), chữ viết tay tròn màu hồng đậm, hiện dần từ trái sang phải như đang gõ một lần khi mở trang. Sau đó cứ 5 giây một vệt sáng hồng lướt qua chữ, trái tim nhỏ ở cuối câu đập nhẹ; chữ không di chuyển nên luôn đọc được. Máy đang bật giảm chuyển động thì hình và chữ đều đứng yên.

**UAT hiệu ứng, ở 390 và 1440 px:** mở `/feedback`, hình rơi chậm rải đều cả trang, không dồn về hai lề, mờ khi ở sau giấy, không nằm trên ảnh hay chữ, trang không cuộn ngang. Cuộn trang: hình trôi đi cùng tờ giấy. Cuộn tới cuối: footer không có hình. Câu chữ gõ ra một lần, rồi vệt sáng lướt qua và trái tim đập nhẹ. Bật giảm chuyển động: hình vẫn có, mọi thứ đứng yên.

Bấm vào một cụm thì mở kiểu story: nền tối, mỗi lần một ảnh, đoạn chat trước rồi tới ảnh mặc đồ, vạch tiến trình ở trên. Sau 6 giây tự sang ảnh sau, đánh giá dài thì chờ lâu hơn; hết ảnh của khách này thì sang khách kế, hết khách cuối thì đóng. Chạm nửa phải hoặc vuốt trái để tới, chạm nửa trái hoặc vuốt phải để lùi, giữ tay hoặc bấm nút tạm dừng để dừng. Bàn phím dùng phím mũi tên. Bấm ra ngoài, nút X hoặc Esc để đóng. Máy đang bật giảm chuyển động thì không tự sang ảnh.

**Nội dung mẫu:** khi chưa có feedback thật, trang bày 5 cụm minh họa. Mỗi cụm có nhãn "Mẫu" và đầu card ghi rõ đây không phải lời của khách. Tên, ảnh đại diện và lời trong ảnh chat mẫu đều là tự đặt. Các cụm mẫu tự ẩn khi có feedback thật đầu tiên, hoặc khi site [mở với Google](setup.md#mở-site-cho-google).

Đánh giá chỉ công khai khi khách đồng ý **và** nhân viên duyệt. Khách không đồng ý thì không duyệt được. Quyết định nào cũng cần lý do và có thể đổi lại.

Khi duyệt, người của shop thấy tên khách, các món trong đơn và liên kết mở đơn. `/feedback` không đổi: không có tên khách.

**UAT quản lý feedback, ở 390 và 1440 px:** Admin thêm một feedback có một ảnh chat và hai ảnh mặc đồ, để ẩn: `/feedback` chưa có, mở thẳng địa chỉ ảnh khi chưa đăng nhập thấy 404. Đổi sang hiển thị: trang khách có một cụm ba ảnh, không còn cụm mẫu, không có tên gợi nhớ. Bỏ một ảnh, đổi thứ tự, lưu, mở lại: đúng như đã sửa; địa chỉ ảnh đã bỏ trả 404. Xóa: phải xác nhận, trang khách không còn cụm đó. Staff không thấy mục Feedback, mở thẳng trang hay gọi API đều bị từ chối.

**UAT trang khách:** đơn hoàn tất không có form đánh giá; gửi thẳng tới API đánh giá cũ thì nhận 404. Từ chối một đánh giá cũ đã duyệt: trang không còn hiện. Khi chưa có feedback thật, mọi cụm đều có nhãn "Mẫu", kể cả khi phóng to; đặt `ALLOW_SEARCH_INDEXING=true` và `APP_ORIGIN` là tên miền HTTPS thì không còn cụm mẫu. Rê chuột vào một cụm: ảnh xòe ra. Mở một cụm rồi lướt tới, lùi, giữ để dừng và đóng, bằng chuột, bằng cảm ứng và bằng bàn phím: đóng xong vẫn ở đúng chỗ cũ trên trang.

## 10. Google và chia sẻ liên kết

- Mặc định web **đóng** với Google. Chủ shop [mở khi sẵn sàng](setup.md#mở-site-cho-google). Bản xem trước trên Vercel luôn đóng.
- Khi mở, Google thấy trang chủ, sản phẩm, lịch trống, hướng dẫn, feedback, chính sách bảo mật và từng sản phẩm đang hiển thị. Giỏ, yêu thích, tài khoản, đặt lại mật khẩu và quản trị luôn đóng.
- Gửi liên kết sản phẩm qua Zalo hay Facebook sẽ hiện tên, mô tả và ảnh của món đó. Trang khác dùng ảnh chung. Ảnh, tiêu đề chia sẻ hoạt động kể cả khi đóng với Google.
- Sản phẩm không có hoặc đang ẩn trả mã HTTP 404 kèm lệnh không cho Google ghi nhận. Mất database thì trang sản phẩm trả 500, để Google quay lại sau thay vì gỡ trang.
- Trang `/products` có sẵn liên kết tới mọi sản phẩm đang hiển thị, kể cả khi trình duyệt tắt JavaScript.

**UAT:** khi đóng, header của mọi trang có `X-Robots-Tag: noindex`. Khi mở, `/sitemap.xml` có đủ sản phẩm đang hiển thị, không có sản phẩm ẩn; `/cart` vẫn có noindex. Mở một sản phẩm đang ẩn: mã 404. Xem mã nguồn `/products`: có tên và liên kết sản phẩm, không có sản phẩm ẩn.

## 11. Còn chờ chủ shop

Nhóm phát triển không tự đặt giá, chính sách hay thông tin liên hệ. Chi tiết từng mã nằm trong [backlog](../.claude/workflow/backlog.md); mã đã xong phần code nằm trong [done.md](../.claude/workflow/done.md).

| Việc cần trả lời hoặc cung cấp                                                                                                                                                                         | Vì sao cần                                                  | Mã           |
| ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ | ----------------------------------------------------------- | ------------ |
| Sản phẩm thật: tên, ảnh, số lượng, **giá một ngày**, số đo, chất liệu                                                                                                                                  | Chưa có thì web chưa cho thuê được                          | BL-60, BL-65 |
| Tên miền dùng lâu dài, gói database và sao lưu, ai giữ mật khẩu hệ thống                                                                                                                               | Cần để mở bán                                               | BL-11        |
| Địa chỉ Gmail của shop và mật khẩu ứng dụng, chủ shop tự điền vào [cấu hình](setup.md#bật-email)                                                                                                       | Đã chốt dùng Gmail của shop. Chưa có thì không gửi được thư | BL-63        |
| Duyệt nội dung mẫu ở `/policies/privacy`; bảng đền bù mà trang chủ nói đã công khai                                                                                                                    | Trang đang ghi là bản mẫu; web chưa có bảng đền bù          | BL-06, BL-66 |
| Hỏi Sở Công Thương về thủ tục trước khi mở web; tên, địa chỉ, mã số chủ sở hữu                                                                                                                         | Thủ tục pháp lý, nhóm phát triển không tự trả lời được      | BL-66        |
| Chính sách 5 Không nói ship 3 mẫu thử tận nơi cho khách; trang hướng dẫn nói chỉ dành cho khách thuê lần đầu. Câu nào đúng?                                                                            | Hai trang nói khác nhau                                     | Chưa có mã   |
| Trang chủ ghi "không cọc giữ giấy tờ cá nhân", nhưng một ưu đãi cùng trang yêu cầu thẻ sinh viên và CCCD. Có đúng ý shop không?                                                                        | Hai câu dễ bị hiểu là trái nhau                             | Chưa có mã   |
| Quyền dùng font trên web: Funky Bird ghi **chỉ dùng cá nhân**; Sofia Sans VN chưa rõ giấy phép. Chủ shop chọn giữ Funky Bird (24/12/2026), nên cần mua giấy phép web thương mại trước khi mở cho khách | Web bán hàng là mục đích thương mại                         | BL-09        |
| Có cần nhắc ngày nhận, ngày trả và gửi lại email theo giờ không                                                                                                                                        | Cần dịch vụ hẹn giờ                                         | BL-41        |
| Ngày mở web cho Google                                                                                                                                                                                 | Nên chốt tên miền trước                                     | BL-14        |
