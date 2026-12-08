# Nghiên cứu UI cho nhánh làm lại Elmee

Phạm vi là bố cục, phân cấp thông tin và luồng tương tác trên cửa hàng và admin. Đề xuất dựa trên source hiện tại, tài liệu sản phẩm tham chiếu và phần nội dung trang có thể đọc được. Chưa chấm điểm thị giác của các website tham chiếu trên thiết bị thật. Pickle trang chủ và ảnh trong bản PDF Rent the Runway không tải được qua công cụ nghiên cứu.

## Đối chiếu tham chiếu

| Nguồn                                                                                                                                                      | Quan sát                                                                             | Ứng dụng đề xuất cho Elmee                                                                                            |
| ---------------------------------------------------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------ | --------------------------------------------------------------------------------------------------------------------- |
| [Nuuly, danh mục đầm](https://www.nuuly.com/rent/browse/dresses?curation=occasion-dresses)                                                                 | Danh mục có nhóm theo dịp và trạng thái có thể thuê, bên cạnh bộ lọc và số kết quả.  | Đưa dịp đã có dữ liệu vào đầu danh mục. Tách lọc theo sở thích khỏi kiểm tra khoảng ngày.                             |
| [Rent the Runway, thuê một lần](https://www.renttherunway.com/content/one-time-rentals?show_reserve=true)                                                  | Ngày thuê và các nhóm trang phục theo nhu cầu xuất hiện sớm trên trang thuê một lần. | Cho khách vào danh mục hoặc xem lịch theo mục đích chuyến thăm. Giữ giá và kỳ thuê do Elmee công bố.                  |
| [Pickle, quy trình thuê](https://www.shoponpickle.com/how-it-works)                                                                                        | Tách các bước tìm món, chọn kỳ thuê, chọn cách nhận và chờ duyệt.                    | Trang chủ tóm tắt xem mẫu, xem lịch và gửi yêu cầu. Chính sách chi tiết ở hướng dẫn, xác nhận vẫn do Elmee thực hiện. |
| [The Volte, giải thích lịch còn trống](https://help.thevolte.com/en/articles/12063691-how-do-i-know-if-a-dress-is-available-and-if-it-ll-reach-me-on-time) | Ngày không đặt được có trạng thái riêng trong lịch sản phẩm.                         | Hiển thị ngày có thể chọn, ngày kín và lý do khi khoảng thuê không hợp lệ, với chữ và ký hiệu bổ trợ màu.             |
| [Baymard, nghiên cứu danh mục và bộ lọc](https://baymard.com/research/ecommerce-product-lists)                                                             | Nghiên cứu chỉ ra điểm vướng khi khách không kết hợp được các tiêu chí lọc.          | Hiện chip đang áp dụng, số kết quả và khôi phục bộ lọc, kiểm tra kỹ trên điện thoại.                                  |

Tránh đưa mô hình thành viên, giao nhanh, phí, size dự phòng hoặc tính năng thuê từ nhiều người cho thuê vào thiết kế Elmee. Size là tư vấn, khả dụng được xác minh theo ngày và số lượng, yêu cầu đang chờ không giữ tồn, xác nhận mới giữ tồn theo quy tắc hiện có và thanh toán ở ngoài hệ thống.

## Hướng thiết kế gốc

- Giữ nền giấy sáng, accent đỏ rượu Sakura hiện có và Geist cho chữ đọc. Dùng serif hiện có ở tiêu đề định hướng, hạn chế trên màn hình thao tác.
- Trang chủ ưu tiên một CTA xem trang phục, kèm lối vào xem lịch. Ảnh biên tập trải rộng, chính sách tóm tắt phía sau. Dùng sắc độ nền và khoảng trống để chuyển đoạn.
- Danh mục ưu tiên ảnh, tên và giá theo kỳ thuê. Bộ lọc giữ trạng thái, hiện rõ tiêu chí đã chọn và hỗ trợ bỏ lọc trực tiếp.
- Chi tiết ưu tiên ảnh và thông tin món, sau đó chọn ngày và số lượng để kiểm tra. Nút gửi hiển thị đúng trạng thái có thể gửi yêu cầu. Biên nhận phân biệt yêu cầu đang chờ và đơn đã xác nhận.
- Admin giữ không gian và điều hướng riêng. Tổng quan đưa việc cần xử lý lên trước, danh sách đơn theo trạng thái, chi tiết cho thấy ngữ cảnh và thao tác kế tiếp theo quyền.
- Kiểm tra loading, empty, error có đường thử lại, validation, success, khả năng đọc focus, reduced motion và nút chạm 44 px. Text dùng khóa dịch hiện có.

### Bố cục dự kiến

```text
1440: [Brand / nav] → [Copy + CTA | Editorial image] → [Tóm tắt] → [FAQ]
      [Danh mục: bộ lọc | grid] → [Chi tiết: ảnh | ngày + số lượng + trạng thái]
768:  [Brand / nav] → [Copy] [Image] → [Bộ lọc theo nhóm] → [Grid]
390:  [Brand] → [CTA] → [Image] → [Bộ lọc mở dạng sheet] → [Grid hai cột]
Admin rộng: [Sidebar | Hàng việc cần xử lý / Bảng đơn | Ngữ cảnh khi mở chi tiết]
Admin hẹp: [Điều hướng] → [Hàng việc] → [Chọn đơn] → [Chi tiết + thao tác]
```

Ưu tiên thiết kế danh mục, chi tiết và luồng chọn ngày cùng một lượt vì chúng cùng quyết định khách có gửi được yêu cầu. Tiếp theo là trang chủ, tài khoản, đơn của khách và luồng vận hành admin. Các bố cục trên là đề xuất, chưa triển khai.
