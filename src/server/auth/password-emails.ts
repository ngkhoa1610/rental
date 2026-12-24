import "server-only";
import type { ApiScope } from "@/lib/access";
import type { EmailContent } from "@/server/email/mailer";

/** Minutes a reset link lives; the email says so too. */
export const resetMinutes = 30;

/** Hours an invitation lives: long enough to be read the next morning. */
export const inviteHours = 24;

const account: Record<ApiScope, string> = {
  customer: "tài khoản Elmee",
  admin: "tài khoản quản trị Elmee",
};

/** Fixed sentences and our own link only: nothing here comes from a visitor. */
function email(
  subject: string,
  before: string[],
  link?: { label: string; href: string },
  after: string[] = [],
): EmailContent {
  const paragraphs = (texts: string[]) =>
    texts.map((text) => `<p>${text}</p>`).join("");
  return {
    subject,
    text: [
      ...before,
      ...(link ? [`${link.label}:\n${link.href}`] : []),
      ...after,
    ].join("\n\n"),
    html: `<div style="font-family:Arial,sans-serif;font-size:16px;line-height:1.5;color:#2b2020;max-width:560px"><h1 style="font-size:20px;color:#660000">${subject}</h1>${paragraphs(before)}${link ? `<p><a href="${link.href}" style="color:#660000">${link.label}</a></p>` : ""}${paragraphs(after)}</div>`,
  };
}

export const resetLinkEmail = (scope: ApiScope, href: string) =>
  email(
    `Đặt lại mật khẩu ${account[scope]}`,
    [`Có người vừa xin đặt lại mật khẩu cho ${account[scope]} dùng email này.`],
    { label: "Đặt mật khẩu mới", href },
    [
      `Liên kết dùng được một lần và hết hạn sau ${resetMinutes} phút.`,
      "Nếu bạn không yêu cầu, hãy bỏ qua thư này. Mật khẩu của bạn không đổi.",
    ],
  );

export const invitationEmail = (href: string) =>
  email(
    "Lời mời làm nhân viên trên trang quản trị Elmee",
    [
      "Admin của Elmee vừa tạo tài khoản nhân viên dùng email này. Hãy đặt mật khẩu để bắt đầu.",
    ],
    { label: "Đặt mật khẩu", href },
    [
      `Liên kết dùng được một lần và hết hạn sau ${inviteHours} giờ. Nếu đã hết hạn, hãy bấm "Quên mật khẩu?" ở trang đăng nhập quản trị để nhận liên kết mới.`,
      "Nếu bạn không làm việc cho Elmee, hãy bỏ qua thư này.",
    ],
  );

/** Staff may just have chosen their first password. */
const changed: Record<ApiScope, string> = {
  customer: "vừa được đổi",
  admin: "vừa được đặt hoặc đổi",
};
export const passwordChangedEmail = (scope: ApiScope) =>
  email(`Mật khẩu ${account[scope]} ${changed[scope]}`, [
    `Mật khẩu ${account[scope]} dùng email này ${changed[scope]}. Những nơi khác đang đăng nhập đã bị đăng xuất.`,
    `Nếu không phải bạn đổi, hãy tự mở trang đăng nhập của Elmee và chọn "Quên mật khẩu?" ngay.`,
  ]);
