import "./dom-setup.mjs";
import React from "react";
import assert from "node:assert/strict";
import { randomBytes } from "node:crypto";
import { afterEach, test } from "node:test";
import {
  act,
  cleanup,
  fireEvent,
  render,
  screen,
  waitFor,
} from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { PathnameContext } from "next/dist/shared/lib/hooks-client-context.shared-runtime.js";
import { AdminAccount } from "../src/components/admin/admin-password.tsx";
import { AdminResetPassword } from "../src/components/admin/admin-password.tsx";
import { AdminShell } from "../src/components/admin/admin-shell.tsx";
import { AdminSignIn } from "../src/components/admin/admin-sign-in.tsx";
import { AccountFrame } from "../src/components/store/auth-stage.tsx";
import { ForgotPassword } from "../src/components/password-forms.tsx";
import {
  AccountPassword,
  CustomerResetPassword,
} from "../src/components/store/account-password.tsx";
import { ApiProvider } from "../src/components/store/api-provider.tsx";
import { SessionPanel } from "../src/components/store/session-panel.tsx";
import { ApiError } from "../src/lib/api/contracts.ts";
import { AdminApp, adminRuntime, staffProfile } from "./admin-fixture.jsx";

const realFetch = globalThis.fetch;
afterEach(() => {
  cleanup();
  globalThis.fetch = realFetch;
  window.localStorage.clear();
});
const phrase = () => randomBytes(20).toString("base64url");
const linkCode = () => randomBytes(32).toString("hex");
const customer = { id: "c-1", name: "Khách thử", phone: "09", permissions: [] };

/** A customer page, with a session the test can end. */
function store(page, { path = "/account", signedIn = true } = {}) {
  window.history.replaceState(null, "", path);
  const state = { profile: signedIn ? customer : null };
  const runtime = {
    setCsrf() {},
    api: {
      async call(operation) {
        assert.equal(operation, "session.get");
        const { profile } = state;
        return { profile, csrfToken: profile && `csrf-${profile.id}` };
      },
    },
  };
  render(
    <PathnameContext.Provider value={window.location.pathname}>
      <ApiProvider runtime={runtime}>{page}</ApiProvider>
    </PathnameContext.Provider>,
  );
  return state;
}
/** The server's answers in turn; keeps what the page sent. */
function server(...answers) {
  const sent = [];
  globalThis.fetch = async (path, init) => {
    sent.push({ path, body: JSON.parse(init.body), headers: init.headers });
    const answer = answers.shift();
    if (answer instanceof Error) throw answer;
    const [status, message] = answer;
    return Response.json(message ? { error: { message } } : { ok: true }, {
      status,
    });
  };
  return sent;
}
const enter = (label, value) =>
  fireEvent.change(screen.getByLabelText(label), { target: { value } });
const button = (name) => screen.getByRole("button", { name });
const notBody = () => assert.notEqual(document.activeElement, document.body);

test("BL-63: the forgot page gives one answer and keeps focus", async () => {
  const user = userEvent.setup();
  store(<ForgotPassword scope="customer" />, {
    path: "/forgot-password",
    signedIn: false,
  });
  const sent = server(
    [200],
    [503, "Password emails cannot be sent right now. Please try again later."],
    [429, "Too many requests. Please wait a minute and retry."],
    new TypeError("PRIVATE failed to fetch"),
  );
  enter("Email", " a@test.invalid ");
  await user.click(button("Gửi liên kết"));
  await waitFor(() =>
    assert.match(
      screen.getByRole("status").textContent,
      /Nếu email này có tài khoản/,
    ),
  );
  assert.equal(document.activeElement, button("Gửi liên kết"));
  for (const expected of [
    /Hiện chưa gửi được thư/,
    /thao tác quá nhanh/,
    /Không thể kết nối dịch vụ/,
  ]) {
    screen.getByLabelText("Email").focus();
    await user.keyboard("{Enter}");
    await waitFor(() =>
      assert.match(screen.getByRole("alert").textContent, expected),
    );
    assert.equal(screen.queryByRole("status"), null);
    assert.equal(document.activeElement, screen.getByLabelText("Email"));
  }
  assert.deepEqual(
    sent.map(({ path, body }) => [path, body]),
    Array(4).fill(["/api/auth/forgot-password", { email: "a@test.invalid" }]),
  );
  assert.equal(
    screen.getByRole("link", { name: "Về trang đăng nhập" }).pathname,
    "/account",
  );
  assert.doesNotMatch(document.body.innerHTML, /admin/i);
});

for (const area of ["customer", "admin"])
  test(`BL-63: the reset page hides the code at once and uses it only on save (${area})`, async () => {
    const user = userEvent.setup();
    const code = linkCode();
    const page = (area === "admin" ? "/admin" : "") + "/reset-password";
    const steps = window.history.length;
    if (area === "customer")
      store(<CustomerResetPassword />, { path: `${page}#${code}` });
    else
      render(
        <AdminApp runtime={adminRuntime(null, {})} url={`${page}#${code}`}>
          <AdminShell>
            <AdminResetPassword />
          </AdminShell>
        </AdminApp>,
      );
    const sent = server(
      [400, "Use a new password from 15 to 128 characters."],
      [404, "This link can no longer be used. Request a new one."],
      new TypeError("PRIVATE"),
      [200],
    );
    await waitFor(() => assert.equal(window.location.hash, ""));
    assert.equal(window.location.pathname, page);
    assert.equal(window.history.length, steps);
    assert.ok(!document.documentElement.outerHTML.includes(code));
    assert.equal(sent.length, 0);

    const field = screen.getByLabelText(/Mật khẩu mới/);
    assert.equal(field.autocomplete, "new-password");
    const save = () => user.click(button("Lưu mật khẩu mới"));
    enter(/Mật khẩu mới/, "ngan");
    await save();
    await screen.findByText(/từ 15 đến 128 ký tự\.$/, { selector: "p" });
    assert.equal(screen.queryByRole("link", { name: /Xin liên kết/ }), null);
    const choice = phrase();
    enter(/Mật khẩu mới/, choice);
    await save();
    await screen.findByText(/không dùng được nữa/);
    assert.equal(
      screen.getByRole("link", { name: "Xin liên kết mới" }).pathname,
      page.replace("reset", "forgot"),
    );
    await save();
    await screen.findByText(/có thể mật khẩu đã đổi/);
    notBody();
    await save();
    const status = await screen.findByText(
      area === "admin" ? /Đã lưu mật khẩu/ : /Đã đặt mật khẩu mới/,
    );
    await waitFor(() => assert.equal(document.activeElement, status));
    assert.equal(screen.queryByLabelText(/Mật khẩu mới/), null);
    assert.equal(
      screen.getByRole("link", { name: "Đăng nhập" }).pathname,
      area === "admin" ? "/admin/login" : "/account",
    );
    assert.equal(sent.length, 4);
    assert.deepEqual(sent[3].body, { token: code, password: choice });
    assert.equal(
      sent[3].path,
      `/api/${area === "admin" ? "admin/" : ""}auth/reset-password`,
    );
  });

test("BL-63: a reset page without a code says where to find it, and takes a new link", async () => {
  store(<CustomerResetPassword />, { path: "/reset-password" });
  await screen.findByText(/cần liên kết trong thư/);
  await act(async () => {
    window.history.replaceState(null, "", `#${linkCode()}`);
    window.dispatchEvent(new window.Event("hashchange"));
  });
  screen.getByLabelText(/Mật khẩu mới/);
  assert.equal(window.location.hash, "");
});

for (const area of ["customer", "admin"])
  test(`BL-63: "skip to content" does not touch the reset page (${area})`, async () => {
    const user = userEvent.setup();
    const code = linkCode();
    const target = area === "admin" ? "#admin-main" : "#store-main";
    const open = (fragment) => {
      const url = `${area === "admin" ? "/admin" : ""}/reset-password${fragment}`;
      if (area === "customer")
        store(
          <>
            <a href={target}>Đến nội dung chính</a>
            <main id="store-main" tabIndex={-1}>
              <CustomerResetPassword />
            </main>
          </>,
          { path: url, signedIn: false },
        );
      else
        render(
          <AdminApp runtime={adminRuntime(null, {})} url={url}>
            <AdminShell>
              <AdminResetPassword />
            </AdminShell>
          </AdminApp>,
        );
    };
    const skip = async () => {
      if (window.location.hash === target)
        window.history.replaceState(null, "", window.location.pathname);
      const moved = new Promise((done) =>
        window.addEventListener("hashchange", done, { once: true }),
      );
      const link = screen.getByRole("link", { name: "Đến nội dung chính" });
      assert.equal(link.hash, target);
      await user.click(link);
      await act(() => moved);
      assert.equal(window.location.hash, target);
    };

    open(`#${code}`);
    await waitFor(() => assert.equal(window.location.hash, ""));
    await skip();
    const sent = server([200]);
    enter(/Mật khẩu mới/, phrase());
    await user.click(button("Lưu mật khẩu mới"));
    const saved = area === "admin" ? /Đã lưu mật khẩu/ : /Đã đặt mật khẩu mới/;
    await screen.findByText(saved);
    assert.equal(sent[0].body.token, code);
    await skip();
    screen.getByText(saved);
    cleanup();

    // Without a whole code there is nothing to save with, whatever is after "#".
    for (const fragment of ["", target, `#${code.slice(1)}`]) {
      open(fragment);
      await screen.findByText(/cần liên kết trong thư/);
      if (fragment !== target) await skip();
      screen.getByText(/cần liên kết trong thư/);
      assert.equal(screen.queryByLabelText(/Mật khẩu mới/), null);
      cleanup();
    }
  });

test("BL-63: customers change their password next to their profile", async () => {
  const user = userEvent.setup();
  const state = store(
    <>
      <SessionPanel />
      <AccountPassword />
    </>,
  );
  const form = await screen.findByRole("form", { name: "Đổi mật khẩu" });
  assert.equal(form.method, "post"); // Never a password in the address.
  const sent = server(
    [400, "The current password is not correct."],
    [200],
    [401, "Please sign in again."],
  );
  const [current, next] = [phrase(), phrase()];
  const fill = () => {
    enter("Mật khẩu hiện tại", current);
    enter(/Mật khẩu mới/, next);
  };
  fill();
  await user.click(button("Đổi mật khẩu"));
  await screen.findByText("Mật khẩu hiện tại chưa đúng.");
  assert.equal(screen.getByLabelText("Mật khẩu hiện tại").value, current);
  await user.click(button("Đổi mật khẩu"));
  await screen.findByText(/Đã đổi mật khẩu/);
  assert.equal(document.activeElement, button("Đổi mật khẩu"));
  assert.equal(screen.getByLabelText("Mật khẩu hiện tại").value, "");
  assert.equal(screen.getByLabelText(/Mật khẩu mới/).value, "");
  assert.deepEqual(sent[1].body, {
    currentPassword: current,
    newPassword: next,
  });
  assert.equal(sent[1].headers["X-CSRF-Token"], "csrf-c-1");

  // The session ended elsewhere: the form goes, the reason stays and gets focus.
  fill();
  state.profile = null;
  await user.click(button("Đổi mật khẩu"));
  const alert = await screen.findByText(/Vui lòng đăng nhập lại/);
  assert.equal(screen.queryByRole("form", { name: "Đổi mật khẩu" }), null);
  await waitFor(() => assert.equal(document.activeElement, alert));
  state.profile = { ...customer, id: "c-2" };
  await act(async () => window.dispatchEvent(new window.Event("focus")));
  await screen.findByRole("form", { name: "Đổi mật khẩu" });
  assert.equal(screen.queryByText(/Vui lòng đăng nhập lại/), null);
  assert.equal(screen.getByLabelText("Mật khẩu hiện tại").value, "");
});

test("a password is hidden until its own button shows it", async () => {
  store(<SessionPanel />, { signedIn: false });
  const password = await screen.findByLabelText("Mật khẩu");
  const user = userEvent.setup();
  await user.type(password, "mat khau thu");
  assert.equal(password.type, "password");
  const show = button("Hiện mật khẩu");
  await user.click(show);
  assert.equal(password.type, "text");
  assert.equal(show.getAttribute("aria-pressed"), "true");
  show.focus();
  await user.keyboard("{Enter}");
  assert.equal(password.type, "password");
  assert.equal(password.value, "mat khau thu");
});

test("the account page is a sign-in page for guests and keeps the page for customers", async () => {
  const page = (
    <AccountFrame>
      <p>Nội dung của khách</p>
    </AccountFrame>
  );
  store(page, { signedIn: false });
  await screen.findByRole("form", { name: "Đăng nhập" });
  assert.ok(document.querySelector(".store-auth .store-auth-tag form"));
  cleanup();
  store(page);
  await screen.findByRole("button", { name: "Đăng xuất" });
  assert.equal(document.querySelector(".store-auth"), null);
  screen.getByText("Nội dung của khách");
});

test("BL-63: the sign-in forms lead to the forgot page of their own area", async () => {
  store(<SessionPanel />, { signedIn: false });
  assert.equal(
    (await screen.findByRole("link", { name: "Quên mật khẩu?" })).pathname,
    "/forgot-password",
  );
  await userEvent.setup().click(button("Tạo tài khoản"));
  assert.equal(screen.queryByRole("link", { name: "Quên mật khẩu?" }), null);
  cleanup();
  render(
    <AdminApp runtime={adminRuntime(null, {})} url="/admin/login">
      <AdminSignIn />
    </AdminApp>,
  );
  assert.equal(
    screen.getByRole("link", { name: "Quên mật khẩu?" }).pathname,
    "/admin/forgot-password",
  );
});

test("BL-63 AC11: signed-out staff see the recovery pages, never a sign-in wall", async () => {
  const runtime = adminRuntime(null, {});
  render(
    <AdminApp runtime={runtime} url="/admin/forgot-password">
      <AdminShell>
        <ForgotPassword scope="admin" />
      </AdminShell>
    </AdminApp>,
  );
  await act(async () => {});
  screen.getByRole("heading", { level: 1, name: "Quên mật khẩu" });
  assert.ok(!screen.getByLabelText("Email").closest("[hidden], [inert]"));
  assert.equal(screen.queryByRole("form", { name: "Đăng nhập" }), null);
  // Also when the account service does not answer.
  runtime.state.failure = new ApiError("UNAVAILABLE", "down", {}, 503);
  await act(async () => window.dispatchEvent(new window.Event("focus")));
  screen.getByLabelText("Email");
});

test("BL-63: every staff member can open their own account page from the menu", async () => {
  const user = userEvent.setup();
  const runtime = adminRuntime(staffProfile([]), {});
  render(
    <AdminApp runtime={runtime} url="/admin/account">
      <AdminShell>
        <AdminAccount />
      </AdminShell>
    </AdminApp>,
  );
  const link = await screen.findByRole("link", { name: "Đổi mật khẩu" });
  assert.equal(link.pathname, "/admin/account");
  assert.equal(link.getAttribute("aria-current"), "page");
  screen.getByRole("heading", { level: 1, name: "Đổi mật khẩu" });
  const sent = server([200]);
  enter("Mật khẩu hiện tại", phrase());
  enter(/Mật khẩu mới/, phrase());
  await user.click(button("Đổi mật khẩu"));
  await screen.findByText(/Đã đổi mật khẩu/);
  assert.equal(sent[0].path, "/api/admin/auth/change-password");
});
