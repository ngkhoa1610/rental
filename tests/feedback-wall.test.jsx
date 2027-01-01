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
import { FeedbackWall } from "../src/components/store/feedback-wall.tsx";
import { groupByCustomer } from "../src/lib/feedback-wall.ts";

afterEach(cleanup);

const image = (name) => ({ src: `/${name}`, width: 640, height: 800 });
const clusters = () => screen.queryAllByRole("listitem");
const nothing = { feedback: [], reviews: [] };
const sample = {
  id: "khach-1",
  chats: [image("chat.png")],
  photos: [image("1.jpg"), image("2.jpg")],
};
/** As the Admin posted it: the chat is not first here. */
const posted = {
  id: "f1",
  photos: [
    { id: "p1", kind: "outfit" },
    { id: "c1", kind: "chat" },
    { id: "p2", kind: "outfit" },
  ],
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
  assert.match(screen.getByRole("status").textContent, /Chưa có feedback nào/);
  assert.equal(screen.queryAllByRole("img").length, 0);
  assert.equal(clusters().length, 0);
});

test("one cluster holds a customer's chat and every photo", () => {
  render(<FeedbackWall feedback={[posted]} reviews={[review]} />);
  const [first, second] = clusters();
  assert.equal(within(first).getAllByRole("img").length, 3);
  assert.ok(within(second).getByText("<b>Từ đơn thuê</b>"));
  assert.ok(within(second).getByText("Đã thuê tại Elmee, chấm 4/5"));
  assert.equal(
    within(second).getByAltText("Ảnh từ đơn").getAttribute("src"),
    "/media/photo-1",
  );
  assert.equal(screen.queryByText("Mẫu"), null);
  // A cluster takes the small copies, the story the whole pictures.
  assert.deepEqual(
    within(first)
      .getAllByRole("img")
      .map((img) => img.getAttribute("src")),
    ["p1", "p2", "c1"].map((id) => `/media/feedback/${id}?w=640`),
  );
  fireEvent.click(within(first).getByRole("button"));
  assert.deepEqual(
    [...screen.getByRole("dialog").querySelectorAll("img")].map((img) =>
      img.getAttribute("src").replace("http://localhost:3000", ""),
    ),
    ["c1", "p1", "p2"].map((id) => `/media/feedback/${id}`),
  );
});

test("the page no longer asks customers for a review", () => {
  render(<FeedbackWall {...nothing} />);
  assert.equal(screen.queryByRole("link"), null);
});

const openStory = (name) => {
  fireEvent.click(screen.getByRole("button", { name }));
  return screen.getByRole("dialog");
};
const shown = (dialog) => {
  const slide = dialog.querySelector(".store-story-slide:not([hidden])");
  return slide.querySelector("img")?.alt ?? slide.textContent;
};

test("a cluster opens as a story that turns through every picture, then the next customer", () => {
  render(<FeedbackWall feedback={[posted]} reviews={[review]} />);
  const dialog = openStory("Mở feedback 1");
  const next = () =>
    fireEvent.click(within(dialog).getByRole("button", { name: "Ảnh sau" }));
  assert.match(shown(dialog), /đoạn chat/);
  assert.equal(
    within(dialog).queryByRole("button", { name: "Ảnh trước" }).disabled,
    true,
  );
  next();
  assert.ok(within(dialog).getByText("Ảnh 2 trên 3"));
  next();
  next();
  assert.match(shown(dialog), /Từ đơn thuê/);
  fireEvent.keyDown(dialog, { key: "ArrowLeft" });
  assert.ok(within(dialog).getByText("Ảnh 3 trên 3"));
  fireEvent.keyDown(dialog, { key: "ArrowRight" });
  next();
  assert.equal(shown(dialog), "Ảnh từ đơn");
  next();
  assert.equal(screen.queryByRole("dialog"), null);
});

test("a full progress bar turns the picture, and a hold does not", async () => {
  render(<FeedbackWall feedback={[posted]} reviews={[]} />);
  const dialog = openStory("Mở feedback 1");
  const stage = dialog.querySelector(".store-story-stage");
  assert.equal(stage.dataset.paused, "true", "waits for the picture");
  fireEvent.load(dialog.querySelector(".store-story-slide img"));
  await waitFor(() => assert.equal(stage.dataset.paused, "false"));
  fireEvent.click(within(dialog).getByRole("button", { name: "Tạm dừng" }));
  assert.equal(stage.dataset.paused, "true");
  fireEvent.animationEnd(dialog.querySelector('[data-state="now"] b'));
  assert.ok(within(dialog).getByText("Ảnh 2 trên 3"));

  const realNow = Date.now;
  const next = within(dialog).getByRole("button", { name: "Ảnh sau" });
  // jsdom has no PointerEvent, so a mouse event carries the coordinates.
  const point = (type) =>
    fireEvent(next, new MouseEvent(type, { bubbles: true, clientX: 200 }));
  point("pointerdown");
  Date.now = () => realNow() + 1000;
  point("pointerup");
  Date.now = realNow;
  fireEvent.click(next);
  assert.ok(within(dialog).getByText("Ảnh 2 trên 3"));
});

test("Escape and the close button leave the story", () => {
  render(<FeedbackWall feedback={[posted]} reviews={[]} />);
  fireEvent.keyDown(openStory("Mở feedback 1"), { key: "Escape" });
  assert.equal(screen.queryByRole("dialog"), null);
  const dialog = openStory("Mở feedback 1");
  assert.ok(within(dialog).getByText("Bấm ra ngoài để đóng"));
  fireEvent.click(within(dialog).getByRole("button", { name: "Đóng" }));
  assert.equal(screen.queryByRole("dialog"), null);
});

test("reviews that cannot load do not hide the shop's feedback", () => {
  render(<FeedbackWall feedback={[posted]} reviews={[]} failed />);
  assert.equal(clusters().length, 1);
  assert.match(screen.getByRole("status").textContent, /Chưa tải được/);
  cleanup();
  // Nor may invented samples stand in for real feedback that failed to load.
  render(<FeedbackWall {...nothing} failed samples={[sample]} />);
  assert.equal(clusters().length, 0);
});

test("samples are labelled and disappear once there is real feedback", () => {
  const samples = [sample, { ...sample, id: "khach-2" }];
  const { rerender } = render(<FeedbackWall {...nothing} samples={samples} />);
  assert.equal(screen.getAllByText("Mẫu").length, 2);
  assert.ok(screen.getByText(/không phải lời của khách/));
  assert.equal(screen.queryAllByAltText(/của khách|Ảnh khách/).length, 0);

  rerender(<FeedbackWall {...nothing} reviews={[review]} samples={samples} />);
  assert.equal(clusters().length, 1);
  assert.equal(screen.queryByText("Mẫu"), null);
});

test("BL-103: the falling shapes are decoration, hidden from screen readers", () => {
  const { container } = render(<FeedbackWall {...nothing} />);
  const petals = container.querySelector(".store-petals");
  assert.equal(petals.getAttribute("aria-hidden"), "true");
  assert.ok(petals.querySelectorAll("svg").length > 0);
  assert.equal(petals.textContent, "");
});

test("BL-103: the animated line is read once, as a whole", () => {
  const { container } = render(<FeedbackWall {...nothing} />);
  const line = container.querySelector(".store-tagline").cloneNode(true);
  for (const hidden of line.querySelectorAll("[aria-hidden]")) hidden.remove();
  assert.equal(line.textContent, "Mặc xong rồi, nàng thấy sao?");
});
