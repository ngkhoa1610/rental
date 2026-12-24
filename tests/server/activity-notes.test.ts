import assert from "node:assert/strict";
import { test } from "node:test";
import { blockNote, blockNoteProduct } from "../../src/server/rental/activity";

const block = {
  productName: "Đầm",
  quantity: 1,
  pickupDate: new Date("2030-06-01T00:00:00Z"),
  returnDate: new Date("2030-06-02T00:00:00Z"),
  reason: "Sửa",
};

test("BL-38 AC4: a block note always fits, keeps every fact and cuts only reasons", () => {
  const long = { ...block, productName: "Đ".repeat(100), quantity: 100 };
  const facts = `Món: ${long.productName} · Chuyển từ: Đầm · Số món: 1 → 100 · Ngày: 01/06/2030 đến 02/06/2030 · Lý do: `;
  for (const [before, after] of [
    ["a".repeat(1000), "b".repeat(1000)],
    ["a", "b".repeat(1000)],
    ["a".repeat(1000), "b"],
  ]) {
    const note = blockNote(
      { ...long, reason: after },
      { ...block, reason: before },
    );
    assert.equal(note.length, 1000);
    assert.ok(note.startsWith(`${facts}a`), note);
    assert.match(note, / → b+…?$/);
  }
  // Pairs like an emoji are never cut in half.
  for (const reason of ["🌸".repeat(500), `a${"🌸".repeat(499)}`]) {
    const note = blockNote({ ...block, reason });
    assert.ok(note.length <= 1000);
    assert.ok(note.isWellFormed());
  }
});

test("BL-38 AC5: the item is read back from new notes only", () => {
  const named = (productName: string) =>
    blockNoteProduct(blockNote({ ...block, productName }, block));
  assert.equal(named("Đầm"), "Đầm");
  assert.equal(named("Áo · dài\nđỏ"), "Áo · dài đỏ");
  assert.equal(blockNoteProduct("Sửa khóa"), undefined);
  assert.equal(blockNoteProduct("Món: chưa rõ"), undefined);
});
