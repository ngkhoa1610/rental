import "server-only";
import type { ApiScope } from "@/lib/access";
import type { EmailContent } from "@/server/email/mailer";

/** Minutes a reset link lives; the email says so too. */
export const resetMinutes = 30;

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

export const passwordChangedEmail = (scope: ApiScope) =>
  email(`Mật khẩu ${account[scope]} vừa được đổi`, [
    `Mật khẩu ${account[scope]} dùng email này vừa được đổi. Những nơi khác đang đăng nhập đã bị đăng xuất.`,
    `Nếu không phải bạn đổi, hãy tự mở trang đăng nhập của Elmee và chọn "Quên mật khẩu?" ngay.`,
  ]);
