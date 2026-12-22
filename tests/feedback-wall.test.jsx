import "./dom-setup.mjs";
import assert from "node:assert/strict";
import { afterEach, test } from "node:test";
import React from "react";
import { cleanup, render, screen } from "@testing-library/react";
import { FeedbackWall } from "../src/components/store/feedback-wall.tsx";

afterEach(cleanup);

const image = { src: "/images/sakura-luna-set.png", width: 1024, height: 1536 };
const nothing = { photos: [], chats: [], messages: [], reviews: [] };

test("an empty wall says so and shows no sample feedback", () => {
  render(<FeedbackWall {...nothing} />);
  assert.match(screen.getByRole("status").textContent, /Chưa có feedback nào/);
  assert.equal(screen.queryAllByRole("img").length, 0);
  assert.equal(screen.queryAllByRole("listitem").length, 0);
});

test("photos, screenshots, messages and published reviews share the wall", () => {
  render(
    <FeedbackWall
      photos={[{ name: "01.jpg", image, caption: "Chú thích" }]}
      chats={[{ name: "01.png", image }]}
      messages={[{ text: "<b>Tin nhắn</b>", from: "Khách A" }]}
      reviews={[
        {
          id: "r1",
          rating: 4,
          story: "Từ đơn thuê",
          media: [{ storageKey: "photo-1", alt: "Ảnh từ đơn" }],
        },
      ]}
    />,
  );
  assert.equal(screen.getAllByRole("listitem").length, 4);
  assert.ok(screen.getByText("Chú thích"));
  assert.ok(screen.getByText("<b>Tin nhắn</b>"));
  assert.ok(screen.getByText("Đã thuê tại Elmee, chấm 4/5"));
  assert.equal(
    screen.getByAltText("Ảnh từ đơn").getAttribute("src"),
    "/media/photo-1",
  );
  assert.equal(screen.queryByRole("status"), null);
});

test("shop feedback stays visible when published reviews cannot load", () => {
  render(
    <FeedbackWall
      {...nothing}
      messages={[{ text: "Tin nhắn" }]}
      reviewsFailed
    />,
  );
  assert.ok(screen.getByText("Tin nhắn"));
  assert.match(screen.getByRole("status").textContent, /Chưa tải được/);
});
