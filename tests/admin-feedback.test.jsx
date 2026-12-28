import "./dom-setup.mjs";
import assert from "node:assert/strict";
import { afterEach, test } from "node:test";
import React from "react";
import {
  cleanup,
  fireEvent,
  render,
  screen,
  waitFor,
  within,
} from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { AdminFeedback } from "../src/components/admin/admin-feedback.tsx";
import { rolePermissions } from "../src/lib/access.ts";
import { ApiError } from "../src/lib/api/contracts.ts";
import {
  AdminApp,
  adminRuntime,
  pageOf,
  staffProfile,
} from "./admin-fixture.jsx";

const realFetch = globalThis.fetch;
afterEach(() => {
  cleanup();
  globalThis.fetch = realFetch;
});

const photo = (n, kind) => ({
  id: `00000000-0000-4000-8000-00000000000${n}`,
  kind,
});
const saved = {
  id: "f1",
  label: "Đầm đỏ",
  visibility: "published",
  photos: [photo(1, "chat"), photo(2, "outfit"), photo(3, "outfit")],
  createdAt: "2026-12-27T20:00:00.000Z",
  version: 4,
};
/** The page with these feedback; what is saved or removed is kept in `sent`. */
async function open(items, handlers = {}) {
  const sent = [];
  const answer = (name, value) => (input) => {
    sent.push([name, input]);
    return handlers[name] ? handlers[name](input) : value;
  };
  const runtime = adminRuntime(staffProfile(rolePermissions.admin), {
    "admin.feedback.list": () => pageOf(items),
    "admin.feedback.save": answer("save", { id: "f1", version: 5 }),
    "admin.feedback.remove": answer("remove"),
  });
  const user = userEvent.setup();
  render(
    <AdminApp runtime={runtime} url="/admin/feedback">
      <AdminFeedback />
    </AdminApp>,
  );
  await screen.findByRole("button", { name: "Thêm feedback" });
  return { sent, user };
}
const button = (name) => screen.getByRole("button", { name });
/** Answers uploads with these photos, in order; an Error refuses one. */
const uploads = (...answers) => {
  globalThis.fetch = async (path) => {
    assert.equal(path, "/api/v1/admin/feedback/media");
    const next = answers.shift();
    return next instanceof Error
      ? Response.json(
          { error: { code: "VALIDATION", message: next.message } },
          { status: 400 },
        )
      : Response.json({ data: { id: next.id } }, { status: 201 });
  };
};
const choose = (label, count) =>
  fireEvent.change(screen.getByLabelText(label), {
    target: {
      files: Array.from(
        { length: count },
        (_, n) => new File(["x"], `${n}.png`, { type: "image/png" }),
      ),
    },
  });

test("BL-97: a new feedback needs a name and a photo, starts hidden and puts chats first", async () => {
  const { sent, user } = await open([]);
  screen.getByText(/Chưa có feedback/);
  await user.click(button("Thêm feedback"));
  const save = button("Lưu feedback");
  assert.equal(save.getAttribute("aria-disabled"), "true");
  screen.getByText("Nhập tên gợi nhớ.");
  await user.type(screen.getByLabelText(/Tên gợi nhớ/), " Đầm đỏ ");
  screen.getByText("Thêm ít nhất một ảnh.");
  assert.equal(screen.getByLabelText("Trạng thái").value, "draft");

  uploads(photo(2, "outfit"), photo(3, "outfit"), photo(1, "chat"));
  choose("Thêm ảnh mặc đồ", 2);
  await screen.findByAltText("Ảnh mặc đồ 2");
  choose("Thêm ảnh chat", 1);
  await screen.findByAltText("Ảnh chat 1");
  await user.click(button("Đưa ảnh mặc đồ 2 lên trước"));
  await user.click(save);
  await screen.findByText("Đã lưu feedback.");
  const [[, { idempotencyKey, feedback }]] = sent;
  assert.ok(idempotencyKey);
  assert.deepEqual(feedback, {
    id: "",
    version: 0,
    label: "Đầm đỏ",
    visibility: "draft",
    photos: [photo(1, "chat"), photo(3, "outfit"), photo(2, "outfit")],
  });
});

test("BL-97: photos that arrived stay when a later one is refused", async () => {
  const { user } = await open([]);
  await user.click(button("Thêm feedback"));
  uploads(photo(1, "chat"), new Error("Each photo must be at most 4 MB."));
  choose("Thêm ảnh chat", 2);
  assert.match((await screen.findByRole("alert")).textContent, /4 MB/);
  assert.equal(screen.getAllByRole("img").length, 1);
  choose("Thêm ảnh chat", 10);
  await waitFor(() =>
    assert.match(screen.getByRole("alert").textContent, /vượt quá/),
  );
});

test("BL-97: editing sends the version, without the photo that was taken off", async () => {
  const { sent, user } = await open([saved]);
  const row = within(screen.getByRole("row", { name: /Đầm đỏ/ }));
  row.getByText("1 ảnh chat, 2 ảnh mặc đồ");
  row.getByText("Đang hiển thị");
  row.getByText("28/12/2026"); // The shop's day, not the UTC one.
  await user.click(button("Sửa Đầm đỏ"));
  await user.click(button("Bỏ ảnh mặc đồ 1"));
  await user.selectOptions(screen.getByLabelText("Trạng thái"), "draft");
  await user.click(button("Lưu feedback"));
  await screen.findByText("Đã lưu feedback.");
  assert.deepEqual(sent[0][1].feedback, {
    id: "f1",
    version: 4,
    label: "Đầm đỏ",
    visibility: "draft",
    photos: [photo(1, "chat"), photo(3, "outfit")],
  });
});

test("BL-97: a refused save keeps the form", async () => {
  const { user } = await open([saved], {
    save: () => {
      throw new ApiError("NOT_FOUND", "Feedback này đã bị xóa.", {}, 404);
    },
  });
  await user.click(button("Sửa Đầm đỏ"));
  await user.type(screen.getByLabelText(/Tên gợi nhớ/), " mới");
  await user.click(button("Lưu feedback"));
  assert.equal(
    (await screen.findByRole("alert")).textContent,
    "Feedback này đã bị xóa.",
  );
  assert.equal(screen.getByLabelText(/Tên gợi nhớ/).value, "Đầm đỏ mới");
});

test("BL-97: deleting asks first, on the safe button", async () => {
  const { sent, user } = await open([saved]);
  await user.click(button("Xóa Đầm đỏ"));
  screen.getByText(/Xóa hẳn feedback này và 3 ảnh/);
  assert.ok(document.activeElement === button("Giữ lại"));
  await user.click(button("Giữ lại"));
  await waitFor(() =>
    assert.ok(document.activeElement === button("Xóa Đầm đỏ")),
  );
  assert.equal(sent.length, 0);
  await user.click(button("Xóa Đầm đỏ"));
  await user.click(button("Xóa hẳn"));
  await screen.findByText("Đã xóa feedback.");
  const [[name, input]] = sent;
  assert.equal(name, "remove");
  assert.equal(input.id, "f1");
  assert.equal(input.version, 4);
});
