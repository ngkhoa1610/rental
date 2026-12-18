import type { CSSProperties } from "react";
import { LandingAccentLine } from "./landing-accent-line";
import { Gift, Scale, ShieldCheck, Sparkles, Truck } from "lucide-react";

const FIVE_NO_ITEMS = [
  {
    number: "01",
    title: "Không cọc giữ giấy tờ cá nhân",
    description:
      "Elmee muốn khách iu yên tâm thuê đồ mà không lo bị lộ thông tin cá nhân.",
    icon: ShieldCheck,
  },
  {
    number: "02",
    title: "Không cần đi xa để thử đồ",
    description:
      "Elmee ship 3 mẫu tận nơi để khách iu thoải mái thử đồ trong 1 tiếng.",
    icon: Truck,
  },
  {
    number: "03",
    title: "Không nhập váy giá rẻ, chất lượng thấp",
    description:
      "Elmee ưu tiên hàng brand chính hãng, hàng cao cấp lên form đẹp cho khách iu.",
    icon: Sparkles,
  },
  {
    number: "04",
    title: "Không tính tiền phụ kiện áo dài",
    description: "Thuê áo dài tại Elmee được tặng FREE 2 phụ kiện nhỏ đi kèm.",
    icon: Gift,
  },
  {
    number: "05",
    title: "Không bắt khách bù tiền vô lý",
    description:
      "Nếu lỗi không nằm trong bảng chính sách đền bù mà Elmee đã công khai trước khi thuê",
    icon: Scale,
  },
] as const;

export function FiveNoPolicySection() {
  return (
    <section
      id="chinh-sach-5-khong"
      aria-labelledby="five-no-heading"
      className="store-landing-five-no"
    >
      <div className="store-landing-five-no-aside">
        <div className="store-landing-five-no-intro">
          <span className="store-landing-five-no-kicker">
            <LandingAccentLine />
            <span>Cam kết từ Elmee</span>
          </span>
          <h2 id="five-no-heading">CHÍNH SÁCH 5 KHÔNG</h2>
          <p className="store-landing-five-no-lead">
            Mỗi chiếc váy hay tà áo dài trao tay đều đi kèm sự minh bạch và
            thoải mái để nàng an tâm diện đẹp trong mọi khoảnh khắc.
          </p>
        </div>
      </div>

      <ol className="store-landing-five-no-list" role="list">
        {FIVE_NO_ITEMS.map((item, idx) => {
          const Icon = item.icon;

          return (
            <li
              key={item.number}
              style={{ "--item-index": idx } as CSSProperties}
              className="store-landing-five-no-card"
            >
              <span className="store-landing-five-no-num">{item.number}</span>

              <span className="store-landing-five-no-icon" aria-hidden="true">
                <Icon />
              </span>

              <div className="store-landing-five-no-body">
                <h3>{item.title}</h3>
                <p>{item.description}</p>
              </div>
            </li>
          );
        })}
      </ol>
    </section>
  );
}
