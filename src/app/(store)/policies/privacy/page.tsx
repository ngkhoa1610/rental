import type { ReactNode } from "react";
import { publicMetadata } from "@/lib/site-metadata";
import { contactPages } from "@/lib/store-details";

export const metadata = publicMetadata({
  path: "/policies/privacy",
  title: "Chính sách bảo mật — Elmee",
  description:
    "Elmee thu thập thông tin nào, dùng vào việc gì, giữ bao lâu và cách bạn xem, sửa hoặc yêu cầu xóa.",
});

const contactLinks = [
  ["Facebook", contactPages.facebook],
  ["Instagram", contactPages.instagram],
  ["TikTok", contactPages.tiktok],
] as const;

const collected = [
  [
    "Tài khoản",
    "Tên, email, số điện thoại và mật khẩu. Mật khẩu chỉ được lưu ở dạng đã mã hóa một chiều, shop không đọc được.",
  ],
  [
    "Đơn thuê",
    "Tên và số điện thoại lúc gửi yêu cầu, món đồ, ngày thuê, size bạn chọn, ghi chú và địa chỉ giao hàng nếu bạn nhập.",
  ],
  [
    "Feedback",
    "Đánh giá và ảnh bạn từng gửi qua web; tin nhắn hoặc ảnh mặc đồ bạn đồng ý cho shop đăng.",
  ],
  [
    "Truy cập",
    "Địa chỉ mạng, để chặn việc dò mật khẩu và gửi yêu cầu dồn dập. Nhà cung cấp máy chủ cũng có thể ghi nhật ký truy cập.",
  ],
] as const;

/**
 * Sample text, waiting for the owner's approval. It describes what the code does:
 * change it together with stored data, cookies, hosting region or email service.
 */
const sections: readonly { id: string; title: string; body: ReactNode }[] = [
  {
    id: "thu-thap",
    title: "Thông tin thu thập",
    body: (
      <>
        <p>Bạn xem đồ và tra lịch mà không cần tài khoản. Elmee chỉ lưu:</p>
        <dl className="store-guide-terms">
          {collected.map(([term, detail]) => (
            <div key={term}>
              <dt>{term}</dt>
              <dd>{detail}</dd>
            </div>
          ))}
        </dl>
        <p className="store-guide-note">
          Web không thu tiền và không hỏi số thẻ, tài khoản ngân hàng hay giấy
          tờ tùy thân. Đừng gửi những thông tin này trong ghi chú đơn thuê.
        </p>
      </>
    ),
  },
  {
    id: "muc-dich",
    title: "Mục đích sử dụng",
    body: (
      <>
        <ul>
          <li>Tạo tài khoản, đăng nhập và lấy lại mật khẩu.</li>
          <li>Kiểm tra lịch, duyệt đơn, giao và nhận lại đồ.</li>
          <li>Liên hệ và gửi email về đơn thuê của bạn.</li>
          <li>Giữ an toàn cho web và giải quyết khiếu nại.</li>
        </ul>
        <p>
          Elmee không bán thông tin của bạn và không dùng thông tin đơn thuê để
          gửi quảng cáo. Ảnh và tin nhắn của bạn chỉ được đăng ở Góc feedback
          khi bạn đồng ý; bạn có thể yêu cầu gỡ bất cứ lúc nào.
        </p>
      </>
    ),
  },
  {
    id: "luu-tru",
    title: "Thời gian lưu trữ",
    body: (
      <ul>
        <li>
          Tài khoản và đơn thuê: trong lúc bạn còn dùng tài khoản, tới khi bạn
          yêu cầu xóa.
        </li>
        <li>
          Feedback: tới khi shop gỡ xuống hoặc bạn yêu cầu xóa. Đánh giá đã gỡ
          khỏi trang vẫn được lưu nội bộ tới khi bạn yêu cầu xóa.
        </li>
        <li>Lần đăng nhập: hết hạn sau 7 ngày.</li>
        <li>
          Phần pháp luật buộc phải giữ, hoặc cần để giải quyết một đơn hay tranh
          chấp chưa xong, được giữ tới khi hết lý do đó.
        </li>
      </ul>
    ),
  },
  {
    id: "ai-tiep-can",
    title: "Ai được tiếp cận",
    body: (
      <>
        <ul>
          <li>Người của shop, để xử lý đơn thuê và hỗ trợ bạn.</li>
          <li>
            Nhà cung cấp máy chủ, cơ sở dữ liệu và email, chỉ để web hoạt động.
            Máy chủ và cơ sở dữ liệu hiện đặt tại Singapore.
          </li>
          <li>Cơ quan nhà nước có thẩm quyền, khi pháp luật yêu cầu.</li>
        </ul>
        <p>
          Khi bạn nhắn shop qua Facebook, Instagram hoặc TikTok, chính sách của
          các nền tảng đó cũng được áp dụng.
        </p>
      </>
    ),
  },
  {
    id: "bao-ve",
    title: "Cách bảo vệ",
    body: (
      <ul>
        <li>Kết nối tới web được mã hóa bằng HTTPS.</li>
        <li>Mỗi khách chỉ xem được đơn của mình.</li>
        <li>
          Chỉ người của shop có tài khoản quản trị mới mở được thông tin đơn và
          khách. Tài khoản bị khóa thì mất quyền xem ngay.
        </li>
        <li>
          Nếu xảy ra sự cố lộ thông tin, Elmee sẽ xử lý và thông báo theo quy
          định pháp luật.
        </li>
      </ul>
    ),
  },
  {
    id: "cookie",
    title: "Cookie và thiết bị",
    body: (
      <p>
        Web dùng cookie để giữ bạn đăng nhập. Giỏ thuê và danh sách yêu thích
        nằm trên trình duyệt của bạn; xóa dữ liệu trình duyệt là mất. Web không
        có cookie quảng cáo hay công cụ theo dõi của bên khác.
      </p>
    ),
  },
  {
    id: "quyen-cua-ban",
    title: "Quyền của bạn",
    body: (
      <>
        <p>
          Bạn tự xem và sửa tên, số điện thoại ở trang Tài khoản. Bạn cũng có
          thể nhắn shop để:
        </p>
        <ul>
          <li>Xem, sửa hoặc nhận bản sao thông tin của mình.</li>
          <li>Rút lại sự đồng ý, hạn chế hoặc phản đối việc sử dụng.</li>
          <li>Xóa tài khoản và thông tin cá nhân.</li>
        </ul>
        <p>
          Elmee trả lời trong 2 ngày làm việc và thực hiện trong 10 ngày với yêu
          cầu xem hoặc sửa, 15 ngày với yêu cầu rút đồng ý, hạn chế hoặc phản
          đối, 20 ngày với yêu cầu xóa. Nếu cần thêm thời gian, shop sẽ báo lý
          do. Shop có thể hỏi vài thông tin để chắc rằng người yêu cầu đúng là
          bạn.
        </p>
      </>
    ),
  },
  {
    id: "lien-he",
    title: "Liên hệ, khiếu nại",
    body: (
      <>
        <p>
          Nhắn cho Elmee qua{" "}
          {contactLinks.map(([name, href], index) => (
            <span key={name}>
              {index === 0 ? "" : index === 2 ? " hoặc " : ", "}
              <a href={href} target="_blank" rel="noopener noreferrer">
                {name}
              </a>
            </span>
          ))}
          , ghi rõ điều bạn cần và email của tài khoản. Khiếu nại về thông tin
          cá nhân được nhận và trả lời theo cùng thời hạn ở mục Quyền của bạn.
          Nếu chưa hài lòng, bạn có quyền khiếu nại tới cơ quan nhà nước có thẩm
          quyền.
        </p>
        <p>
          Khi chính sách thay đổi, Elmee cập nhật trang này và ngày ở đầu trang.
        </p>
      </>
    ),
  },
];

export default function PrivacyPolicyPage() {
  return (
    <div className="store-guide">
      <header className="store-page-heading">
        <h1>Chính sách bảo mật</h1>
        <p>
          Elmee giữ thông tin nào của bạn, để làm gì, và bạn quyết định được
          những gì. Cập nhật ngày 28/12/2026.
        </p>
        <p className="store-guide-note">
          Đây là bản mẫu, Elmee đang hoàn thiện nội dung chính thức.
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

        <div className="store-guide-content store-policy-content">
          {sections.map(({ id, title, body }) => (
            <section key={id} id={id} aria-labelledby={`${id}-title`}>
              <h2 id={`${id}-title`}>{title}</h2>
              {body}
            </section>
          ))}
        </div>
      </div>
    </div>
  );
}
