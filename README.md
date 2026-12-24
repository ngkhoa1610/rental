# Elmee — web cho thuê trang phục

Khách xem đồ, tra lịch và gửi yêu cầu thuê. Nhân viên duyệt đơn, quản lý sản phẩm và lịch kho ở khu riêng. Thanh toán và tiền cọc diễn ra ngoài app.

## Đọc gì trước?

| Bạn muốn                                                        | Đọc                                                            |
| --------------------------------------------------------------- | -------------------------------------------------------------- |
| Hiểu web làm được gì, quy tắc đơn và giá, việc còn chờ chủ shop | [docs/feature.md](docs/feature.md)                             |
| Chạy trên máy, đưa lên Vercel và Render, xử lý lỗi              | [docs/setup.md](docs/setup.md)                                 |
| Sửa mã nguồn                                                    | [docs/structure.md](docs/structure.md), [AGENTS.md](AGENTS.md) |

## Xem nhanh

Cần Node.js 22.18 trở lên. Không cần database:

```bash
npm ci
npm run dev
```

Mở <http://localhost:3000/layout-preview>. Đây là trang mẫu. Để đăng nhập và gửi đơn, làm theo [Chạy đủ tính năng trên máy](docs/setup.md#3-chạy-đủ-tính-năng-trên-máy).

`npm run check` chạy các cổng kiểm tra chính. Danh sách đầy đủ ở [Test và cổng chất lượng](docs/setup.md#11-test-và-cổng-chất-lượng).

Làm việc bằng Claude Code: cài plugin theo [mục này](docs/setup.md#plugin-claude-code), rồi xem [vòng phát triển 5 agent](docs/structure.md#9-vòng-phát-triển-5-agent).
