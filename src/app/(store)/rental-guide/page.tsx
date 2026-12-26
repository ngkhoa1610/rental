import { rentalSteps } from "@/components/store/home-rental-policy";
import { RentalFaq } from "@/components/store/rental-faq";
import { publicMetadata } from "@/lib/site-metadata";

export const metadata = publicMetadata({
  path: "/rental-guide",
  title: "Hướng dẫn thuê — Elmee",
  description:
    "Sáu bước thuê đồ, những mốc thời gian nàng cần nhớ và câu hỏi thường gặp.",
});

const sections = [
  { id: "cac-buoc-thue", title: "Các bước thuê" },
  { id: "moc-can-nho", title: "Mốc cần nhớ" },
  { id: "hoi-dap", title: "Hỏi đáp" },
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
        <h1>Hướng dẫn thuê</h1>
        <p>
          Sáu bước thuê đồ, những mốc thời gian nàng cần nhớ và câu hỏi thường
          gặp. Bảng size nằm trong trang của từng sản phẩm.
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
