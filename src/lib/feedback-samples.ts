import type { FeedbackContent } from "@/lib/feedback-wall";
import chat from "../assets/feedback/mau/tin-nhan.png";
import luna from "../../public/images/sakura-luna-set.png";
import muse from "../../public/images/sakura-muse-dress.png";
import soleil from "../../public/images/sakura-soleil-top.png";

/**
 * Nội dung minh họa để xem bố cục, KHÔNG phải lời khách. Mỗi thẻ có nhãn "Mẫu".
 * Tự ẩn khi Góc feedback có nội dung thật, hoặc khi site mở với Google.
 * Muốn gỡ ngay: đổi thành `export const feedbackSamples = null;`
 */
export const feedbackSamples: FeedbackContent | null = {
  photos: [
    { name: "mau-1", image: muse, caption: "Váy hồng đi tiệc cưới" },
    { name: "mau-2", image: luna, caption: "Suit hồng ngày tốt nghiệp" },
    { name: "mau-3", image: soleil, caption: "Áo lụa đi cà phê" },
  ],
  chats: [{ name: "mau-1", image: chat }],
  messages: [
    {
      text: "Váy lên dáng xinh lắm, cả buổi tiệc ai cũng hỏi mình thuê ở đâu.",
    },
    {
      text: "Mình phân vân giữa S và M, gửi số đo xong được tư vấn lấy S. Mặc vừa luôn.",
    },
    { text: "Đồ thơm, ủi phẳng, mở túi ra là mặc được ngay." },
    {
      text: "Áo dài chụp kỷ yếu lên hình đẹp hơn mình nghĩ. Cả nhóm bạn mình đang chọn mẫu cho tháng sau.",
    },
  ],
};
