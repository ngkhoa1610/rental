import "./dom-setup.mjs";
import assert from "node:assert/strict";
import { afterEach, test } from "node:test";
import React from "react";
import {
  cleanup,
  fireEvent,
  render,
  screen,
  within,
} from "@testing-library/react";
import { FeedbackWall } from "../src/components/store/feedback-wall.tsx";
import { groupByCustomer } from "../src/lib/feedback-wall.ts";

afterEach(cleanup);

const image = (name) => ({ src: `/${name}`, width: 640, height: 800 });
const nothing = { customers: [], reviews: [] };
const customer = {
  id: "khach-1",
  chats: [image("chat.png")],
  photos: [image("1.jpg"), image("2.jpg")],
};
const review = {
  id: "r1",
  rating: 4,
  story: "<b>Từ đơn thuê</b>",
  media: [{ storageKey: "photo-1", alt: "Ảnh từ đơn" }],
};

test("files are grouped by customer folder, chats apart from photos", () => {
  const files = (key) => ({ default: image(key) });
  files.keys = () => [
    "./khach-10/1.jpg",
    "./khach-2/10.jpg",
    "./khach-2/Chat-1.png",
    "./khach-2/2.jpg",
    "./lac-loai.jpg",
  ];
  const groups = groupByCustomer(files);
  assert.deepEqual(
    groups.map(({ id, chats, photos }) => [
      id,
      chats.map(({ src }) => src),
      photos.map(({ src }) => src),
    ]),
    [
      [
        "khach-2",
        ["/./khach-2/Chat-1.png"],
        ["/./khach-2/2.jpg", "/./khach-2/10.jpg"],
      ],
      ["khach-10", [], ["/./khach-10/1.jpg"]],
    ],
  );
});

test("an empty wall says so and shows no sample feedback", () => {
  render(<FeedbackWall {...nothing} />);
  assert.match(screen.getByRole("status").textContent, /Dây phơi còn trống/);
  assert.equal(screen.queryAllByRole("img").length, 0);
  assert.equal(screen.queryAllByRole("listitem").length, 0);
});

test("one peg holds a customer's chat and every photo", () => {
  render(<FeedbackWall customers={[customer]} reviews={[review]} />);
  const [first, second] = screen.getAllByRole("listitem");
  assert.equal(within(first).getAllByRole("img").length, 3);
  assert.ok(within(second).getByText("<b>Từ đơn thuê</b>"));
  assert.ok(within(second).getByText("Đã thuê tại Elmee, chấm 4/5"));
  assert.equal(
    within(second).getByAltText("Ảnh từ đơn").getAttribute("src"),
    "/media/photo-1",
  );
  assert.equal(screen.queryByText("Mẫu"), null);
});

test("a peg opens in focus and closes from the hint or with Escape", () => {
  render(<FeedbackWall customers={[customer]} reviews={[]} />);
  const open = screen.getByRole("button", { name: "Phóng to feedback" });
  for (const close of [
    (dialog) => fireEvent.click(within(dialog).getByText(/Bấm ra ngoài/)),
    (dialog) => fireEvent.keyDown(dialog, { key: "Escape" }),
  ]) {
    fireEvent.click(open);
    const dialog = screen.getByRole("dialog", { name: "Feedback của khách" });
    assert.equal(within(dialog).getAllByRole("img").length, 3);
    close(dialog);
    assert.equal(screen.queryByRole("dialog"), null);
  }
});

test("reviews that cannot load do not hide the shop's feedback", () => {
  render(<FeedbackWall customers={[customer]} reviews={[]} reviewsFailed />);
  assert.equal(screen.getAllByRole("listitem").length, 1);
  assert.match(screen.getByRole("status").textContent, /Chưa tải được/);
});

test("samples are labelled and disappear once there is real feedback", () => {
  const samples = [customer, { ...customer, id: "khach-2" }];
  const { rerender } = render(<FeedbackWall {...nothing} samples={samples} />);
  assert.equal(screen.getAllByText("Mẫu").length, 2);
  assert.ok(screen.getByText(/không phải lời của khách/));
  assert.equal(screen.queryAllByAltText(/của khách|Ảnh khách/).length, 0);

  rerender(<FeedbackWall {...nothing} reviews={[review]} samples={samples} />);
  assert.equal(screen.getAllByRole("listitem").length, 1);
  assert.equal(screen.queryByText("Mẫu"), null);
});
