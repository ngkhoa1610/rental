import "./dom-setup.mjs";
import React, { useState } from "react";
import assert from "node:assert/strict";
import { afterEach, test } from "node:test";
import {
  cleanup,
  fireEvent,
  render,
  screen,
  waitFor,
} from "@testing-library/react";
import {
  monthDates,
  rangeDates,
  shiftMonth,
} from "../src/lib/rental-calendar.ts";
import {
  bookingMessage,
  contactHref,
  fittingSizeAdvice,
  requestNotes,
} from "../src/lib/store-details.ts";
import { createHttpApi } from "../src/lib/api/http.ts";
import { ApiProvider } from "../src/components/store/api-provider.tsx";
import { AvailabilityCalendar } from "../src/components/store/availability-calendar.tsx";
import { translate as t } from "../src/lib/language.ts";

function calendarResponse(month, unavailable = []) {
  return {
    productSlug: "muse-dress",
    month,
    checkedAt: "2030-01-01T10:00:00.000Z",
    days: monthDates(month).map((date) => ({
      date,
      available: unavailable.includes(date) ? 0 : 2,
    })),
  };
}
function calendarRuntime(getCalendar) {
  return {
    setCsrf() {},
    api: {
      async call(operation, input) {
        if (operation === "session.get")
          return { profile: null, csrfToken: null };
        assert.equal(operation, "availability.calendar");
        return getCalendar(input.month);
      },
    },
  };
}
afterEach(cleanup);

test("month/range helpers handle leap years, year boundaries, same-day and invalid dates", () => {
  assert.equal(monthDates("2028-02").length, 29);
  assert.equal(monthDates("2030-02").length, 28);
  for (const invalid of ["2030-13", "2030-2", "1999-12", "2101-01"])
    assert.deepEqual(monthDates(invalid), []);
  assert.equal(shiftMonth("2030-12", 1), "2031-01");
  assert.deepEqual(rangeDates("2030-02-01", "2030-02-01"), ["2030-02-01"]);
  assert.deepEqual(rangeDates("2030-02-30", "2030-03-01"), []);
  assert.deepEqual(rangeDates("2030-03-02", "2030-03-01"), []);
});

test("HTTP calendar is same-origin no-store and rejects incomplete, reordered or negative stock DTOs", async () => {
  const valid = calendarResponse("2030-02");
  let payload = valid;
  const api = createHttpApi({
    scope: "customer",
    getCsrfToken: () => null,
    fetcher: async (url, init) => {
      assert.equal(
        url,
        "/api/v1/availability/calendar?productSlug=muse-dress&month=2030-02",
      );
      assert.equal(init.cache, "no-store");
      assert.equal(init.credentials, "same-origin");
      assert.equal(init.method, "GET");
      return new Response(JSON.stringify({ data: payload }), { status: 200 });
    },
  });
  const input = { productSlug: "muse-dress", month: "2030-02" };
  assert.deepEqual(await api.call("availability.calendar", input), valid);
  for (const days of [
    valid.days.slice(1),
    [...valid.days].reverse(),
    valid.days.map((day, i) => (i ? day : { ...day, available: -1 })),
    valid.days.map((day, i) => (i ? day : { ...day, available: 0.5 })),
  ]) {
    payload = { ...valid, days };
    await assert.rejects(
      api.call("availability.calendar", input),
      (e) => e.code === "INVALID_RESPONSE",
    );
  }
});

function CalendarHarness() {
  const [dates, setDates] = useState({
    pickupDate: "2030-02-01",
    returnDate: "2030-02-01",
  });
  return (
    <>
      <AvailabilityCalendar
        slug="muse-dress"
        dates={dates}
        onChange={setDates}
      />
      <output data-testid="dates">
        {dates.pickupDate}/{dates.returnDate}
      </output>
    </>
  );
}

test("BL-91: the calendar heading follows the product name without skipping a level", async () => {
  const runtime = calendarRuntime((month) => calendarResponse(month));
  render(
    <ApiProvider runtime={runtime}>
      <h1>Muse Dress</h1>
      <CalendarHarness />
    </ApiProvider>,
  );
  await screen.findByRole("heading", {
    level: 2,
    name: t("Availability calendar"),
  });
});

test("calendar disables sold-out dates and rejects a range crossing them while permitting same-day", async () => {
  const runtime = calendarRuntime((month) =>
    calendarResponse(month, ["2030-02-02"]),
  );
  render(
    <ApiProvider runtime={runtime}>
      <CalendarHarness />
    </ApiProvider>,
  );
  await waitFor(() =>
    assert.equal(
      screen.getByRole("button", { name: `01/02/2030 · ${t("Available")}` })
        .disabled,
      false,
    ),
  );
  assert.ok(
    screen.getByRole("button", { name: `02/02/2030 · ${t("Unavailable")}` })
      .disabled,
  );
  fireEvent.click(
    screen.getByRole("button", { name: `01/02/2030 · ${t("Available")}` }),
  );
  fireEvent.click(
    screen.getByRole("button", { name: `03/02/2030 · ${t("Available")}` }),
  );
  await screen.findByText(
    t(
      "This range includes an unavailable or unchecked day. Choose another range.",
    ),
  );
  assert.equal(
    screen.getByTestId("dates").textContent,
    "2030-02-01/2030-02-01",
  );
  fireEvent.click(
    screen.getByRole("button", { name: `01/02/2030 · ${t("Available")}` }),
  );
  await screen.findByText(
    t("Dates selected. Check the full range before sending your request."),
  );
});

test("refresh failure clears availability labels and retry restores checked dates", async () => {
  let fail = false;
  const runtime = calendarRuntime((month) => {
    if (fail) throw new Error("Availability unavailable");
    return calendarResponse(month);
  });
  render(
    <ApiProvider runtime={runtime}>
      <CalendarHarness />
    </ApiProvider>,
  );
  await screen.findByRole("button", { name: `01/02/2030 · ${t("Available")}` });
  fail = true;
  fireEvent.click(
    screen.getByRole("button", { name: t("Refresh availability") }),
  );
  await screen.findByRole("alert");
  assert.ok(
    screen.getByRole("button", { name: `01/02/2030 · ${t("Not checked")}` })
      .disabled,
  );
  fail = false;
  fireEvent.click(screen.getByRole("button", { name: t("Retry") }));
  await waitFor(() =>
    assert.equal(
      screen.getByRole("button", { name: `01/02/2030 · ${t("Available")}` })
        .disabled,
      false,
    ),
  );
});

test("contact and delivery notes reject unsafe destinations and unbounded/empty requests", () => {
  const withSignIn = new URL("https://zalo.me/");
  withSignIn.username = "someone";
  assert.match(withSignIn.href, /someone@/);
  assert.equal(
    contactHref("zalo", "https://zalo.me/12345678"),
    "https://zalo.me/12345678",
  );
  for (const url of [
    "javascript:alert(1)",
    "https://zalo.me.evil.example/",
    withSignIn.href,
    "http://zalo.me/123",
  ])
    assert.equal(contactHref("zalo", url), null);
  for (const channel of ["facebook", "instagram", "tiktok"]) {
    assert.equal(
      contactHref(channel, `https://www.${channel}.com/elmee`),
      `https://www.${channel}.com/elmee`,
    );
    assert.equal(contactHref(channel, "https://zalo.me/12345678"), null);
    assert.equal(
      contactHref(channel, `https://www.${channel}.com.evil.example/`),
      null,
    );
  }
  assert.equal(contactHref("phone", "+84912345678"), "tel:+84912345678");
  assert.equal(contactHref("phone", "123;alert(1)"), null);
  assert.throws(() => requestNotes("", "S", "shipping", ""));
  assert.throws(() => requestNotes("x".repeat(1001), "", "pickup", ""));
  assert.match(
    requestNotes("Careful", "Size: S", "shipping", "12 Street"),
    /shop xác nhận phí\/khu vực/,
  );
});

test("BL-69: sizes never stop a request or cut what the customer typed", () => {
  const note = "n".repeat(600);
  const address = "a".repeat(200);
  const notesFor = (chosen) => {
    const advice = fittingSizeAdvice(chosen, note, "shipping", address);
    const notes = requestNotes(note, advice, "shipping", address);
    assert.ok(notes.length <= 1000);
    assert.ok(notes.endsWith(`${address}\n${note}`));
    return advice;
  };
  const many = (count, name) =>
    Array.from({ length: count }, (_, index) => ({
      name: name(index),
      size: ["S", "M", "L", "Need advice"][index % 4],
    }));
  const label = "Size khách chọn (cần shop xác nhận)";
  assert.equal(
    notesFor([{ name: "Đầm Mây", size: "S" }]),
    `Đầm Mây · ${label}: S`,
  );
  // Grouping is tried before any name is shortened.
  assert.equal(
    notesFor(many(5, (i) => `Đầm Mây ${i}`)),
    `${label}: S: Đầm Mây 0, Đầm Mây 4; M: Đầm Mây 1; L: Đầm Mây 2; Need advice: Đầm Mây 3`,
  );
  // Long names stay distinguishable, each next to its own size.
  const long = notesFor(many(4, (i) => "Đầm".padEnd(97, "x") + `số${i}`));
  assert.match(
    long,
    /S: Đ[^,;]*…[^,;]*số0; M: Đ[^,;]*…[^,;]*số1; L: Đ[^,;]*…[^,;]*số2; Need advice: Đ[^,;]*…[^,;]*số3$/,
  );
  // Too many, or alike once shortened: the store is told to ask.
  const alike = (i) => "x".repeat(50) + i + "x".repeat(49);
  for (const chosen of [many(100, (i) => `Đầm Mây ${i}`), many(4, alike)])
    assert.equal(
      notesFor(chosen),
      `Đã chọn size cho ${chosen.length} món nhưng không đủ chỗ ghi. Nhờ shop hỏi lại size từng món.`,
    );
  assert.equal(notesFor([]), "");
});

test("BL-69: the message for the shop has dates as people read them", () => {
  const message = bookingMessage({
    id: "order-1",
    lines: [{ name: "Đầm Mây", quantity: 1 }],
    pickupDate: "2026-12-25",
    returnDate: "2026-12-26",
    contact: { name: "Khách", phone: "0900000000" },
    status: "pending",
  });
  assert.match(message, /Nhận: 25\/12\/2026 · Trả: 26\/12\/2026/);
  assert.doesNotMatch(message, /2026-12/);
});
