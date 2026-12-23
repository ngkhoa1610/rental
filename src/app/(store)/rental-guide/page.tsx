import { ContactOptions } from "@/components/store/contact-options";
import { rentalSteps } from "@/components/store/home-rental-policy";
import { RentalFaq } from "@/components/store/rental-faq";
import { publicMetadata } from "@/lib/site-metadata";

export const metadata = publicMetadata({
  path: "/rental-guide",
  title: "Size & hướng dẫn thuê — Elmee",
  description:
    "Cách đo để chọn đúng size, sáu bước thuê đồ và những mốc thời gian nàng cần nhớ.",
});

const sections = [
  { id: "chon-size", title: "Chọn size" },
  { id: "cac-buoc-thue", title: "Các bước thuê" },
  { id: "moc-can-nho", title: "Mốc cần nhớ" },
  { id: "hoi-dap", title: "Hỏi đáp" },
] as const;

const measurements = [
  ["Ngực", "Vòng qua phần đầy nhất của ngực"],
  ["Eo", "Vòng quanh eo tự nhiên"],
  ["Mông", "Vòng qua phần đầy nhất của mông"],
] as const;

/** Same terms as the home page policy, process and FAQ. Change them together. */
const keyTerms = [
  [
    "1 giờ",
    "Thời hạn báo lỗi, tính từ khi nhận đồ. Elmee không tiếp nhận khiếu nại báo sau thời hạn này.",
  ],
  [
    "24 giờ",
    "Thời hạn hoàn cọc, tính từ khi Elmee nhận lại đồ. Nếu đồ có vấn đề, chính sách đền bù được áp dụng.",
  ],
  [
    "10 km",
    "Phạm vi hỗ trợ phí giao một chiều cho đơn từ 500.000đ. Các trường hợp khác, khách chịu phí giao hai chiều.",
  ],
  [
    "3 mẫu",
    "Số mẫu Elmee mang tới tận nhà để thử trong 1 tiếng, dành cho khách thuê lần đầu.",
  ],
] as const;

export default function RentalGuidePage() {
  return (
    <div className="store-guide">
      <header className="store-page-heading">
        <h1>Size & hướng dẫn thuê</h1>
        <p>
          Cách đo để chọn đúng size, sáu bước thuê đồ và những mốc thời gian
          nàng cần nhớ.
        </p>
      </header>

      <div className="store-guide-layout">
        <nav className="store-guide-nav" aria-label="Nội dung trang">
          <ul>
            {sections.map(({ id, title }) => (
              <li key={id}>
                <a href={`#${id}`}>{title}</a>
              </li>
            ))}
          </ul>
        </nav>

        <div className="store-guide-content">
          <section id="chon-size" aria-labelledby="chon-size-title">
            <h2 id="chon-size-title">Chọn size</h2>
            <p>
              Dùng thước dây mềm, giữ ngang và vừa sát người, không kéo siết.
            </p>
            <table>
              <caption className="sr-only">Cách đo ba vòng</caption>
              <thead>
                <tr>
                  <th scope="col">Số đo</th>
                  <th scope="col">Cách đo</th>
                </tr>
              </thead>
              <tbody>
                {measurements.map(([name, how]) => (
                  <tr key={name}>
                    <th scope="row">{name}</th>
                    <td>{how}</td>
                  </tr>
                ))}
              </tbody>
            </table>
            <p>
              So ba số đo này với số đo của mẫu nàng chọn. Size thường mặc chỉ
              để tham khảo, chưa bảo đảm độ vừa. Nếu phân vân, nàng gửi số đo để
              Elmee tư vấn.
            </p>
            <ContactOptions label="Ask Elmee about fit" />
          </section>

          <section id="cac-buoc-thue" aria-labelledby="cac-buoc-thue-title">
            <h2 id="cac-buoc-thue-title">Các bước thuê</h2>
            <ol className="store-guide-steps">
              {rentalSteps.map(({ title, copy }, index) => (
                <li key={index}>
                  <h3>{title}</h3>
                  <p>{copy}</p>
                </li>
              ))}
            </ol>
            <p className="store-guide-note">
              Không gửi ảnh hoặc số giấy tờ tùy thân trong ghi chú đơn thuê.
            </p>
          </section>

          <section id="moc-can-nho" aria-labelledby="moc-can-nho-title">
            <h2 id="moc-can-nho-title">Mốc cần nhớ</h2>
            <dl className="store-guide-terms">
              {keyTerms.map(([term, detail]) => (
                <div key={term}>
                  <dt>{term}</dt>
                  <dd>{detail}</dd>
                </div>
              ))}
            </dl>
          </section>

          <section id="hoi-dap" aria-labelledby="hoi-dap-title">
            <h2 id="hoi-dap-title">Hỏi đáp</h2>
            <RentalFaq />
          </section>
        </div>
      </div>
    </div>
  );
}
