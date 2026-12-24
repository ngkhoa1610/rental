"use client";

import { useEffect, useId, useRef, useState } from "react";
import { Check, Minus, TriangleAlert, X } from "lucide-react";
import type { OrderStatus, RentalOrder } from "@/lib/api/contracts";
import {
  isMissedPickup,
  orderStatusLabels,
  orderTransitions,
} from "@/lib/order-workflow";
import { dateLabel, rentalToday } from "@/lib/rental-dates";
import { useRequestKey, type useApiAction } from "@/components/api-actions";
import { useLanguage } from "@/components/store/language-provider";
import { Button } from "@/components/ui/button";
import {
  fieldValue,
  LockableButton,
  useFormLock,
} from "@/components/ui/lockable-button";
import { formatTimestamp } from "./admin-order-parts";
import { useAdmin } from "./admin-provider";

interface Step {
  key: string;
  status: OrderStatus;
  /** What the staff member does, on the button. */
  label: string;
  /** What the order and its items become. */
  result: string;
  confirm: string;
  /** Ends the rental without it taking place. */
  ends?: true;
  /** The customer reads the note, except about the items' condition. */
  privateNote?: true;
  noShow?: true;
}

const reject: Omit<Step, "key" | "status"> = {
  label: "Từ chối",
  result: "Đơn kết thúc ở trạng thái Từ chối và không hoàn tác được.",
  confirm: "Xác nhận từ chối",
  ends: true,
};
const steps: Record<
  OrderStatus,
  Partial<Record<OrderStatus, Omit<Step, "key" | "status">>>
> = {
  pending: {
    confirmed: {
      label: "Duyệt đơn",
      result: "Các món trong đơn được giữ cho khách theo ngày thuê.",
      confirm: "Xác nhận duyệt đơn",
    },
    rejected: reject,
    cancelled: {
      label: "Hủy đơn",
      result: "Đơn kết thúc ở trạng thái Đã hủy và không hoàn tác được.",
      confirm: "Xác nhận hủy đơn",
      ends: true,
    },
  },
  confirmed: {
    renting: {
      label: "Giao đồ",
      result: "Khách đã lấy đồ, đơn chuyển sang Đang thuê.",
      confirm: "Xác nhận giao đồ",
    },
    cancelled: {
      label: "Hủy đơn",
      result:
        "Lịch của các món trong đơn được mở lại. Đơn kết thúc ở trạng thái Đã hủy và không hoàn tác được.",
      confirm: "Xác nhận hủy đơn",
      ends: true,
    },
  },
  renting: {
    returned: {
      label: "Đã nhận trả",
      result: "Đồ đã về shop, các món có thể cho thuê lại ngay.",
      confirm: "Xác nhận đã nhận trả",
    },
    cleaning: {
      label: "Đã nhận trả, cần giặt/kiểm đồ",
      result:
        "Đồ đã về shop nhưng vẫn được giữ, chưa cho thuê lại cho tới khi sẵn sàng.",
      confirm: "Xác nhận nhận trả và giặt/kiểm",
      privateNote: true,
    },
  },
  returned: {
    completed: {
      label: "Hoàn tất",
      result: "Đơn kết thúc, không còn việc cần làm.",
      confirm: "Xác nhận hoàn tất",
    },
    cleaning: {
      label: "Chuyển sang giặt/kiểm đồ",
      result: "Các món được giữ lại, chưa cho thuê cho tới khi sẵn sàng.",
      confirm: "Xác nhận chuyển sang giặt/kiểm",
      privateNote: true,
    },
  },
  cleaning: {
    completed: {
      label: "Sẵn sàng cho thuê",
      result: "Đồ sạch và đủ. Lịch của các món được mở lại, đơn hoàn tất.",
      confirm: "Xác nhận sẵn sàng cho thuê",
      privateNote: true,
    },
  },
  completed: {},
  rejected: {},
  cancelled: {},
};
const noShow: Step = {
  key: "no-show",
  status: "cancelled",
  label: "Khách không đến lấy",
  result:
    "Hủy đơn vì khách không đến lấy? Lịch của các món trong đơn sẽ được mở lại và không hoàn tác được.",
  confirm: "Xác nhận hủy đơn",
  ends: true,
  noShow: true,
};

/** Every step the workflow allows from here, the usual next one first. */
export function orderSteps(
  order: Pick<RentalOrder, "status" | "pickupDate">,
  today: string,
): Step[] {
  const allowed = orderTransitions[order.status].flatMap((status) => {
    const step = steps[order.status][status];
    // Two statuses can lead to the same one by different work.
    return step ? [{ ...step, key: `${order.status}-${status}`, status }] : [];
  });
  return isMissedPickup(order, today) ? [...allowed, noShow] : allowed;
}

/** One button per step; choosing one asks for the note and a confirmation in place. */
export function AdminOrderActions({
  order,
  onUpdated,
  action,
}: {
  order: RentalOrder;
  onUpdated: (order: RentalOrder) => void;
  action: ReturnType<typeof useApiAction>;
}) {
  const { api } = useAdmin();
  const { t } = useLanguage();
  const { busy, error, run, clearError } = action;
  const requestKey = useRequestKey();
  const id = useId();
  const [notice, setNotice] = useState("");
  const [chosen, setChosen] = useState("");
  const [note, setNote] = useState("");
  const buttons = useRef(new Map<string, HTMLButtonElement>());
  const today = rentalToday();
  const available = orderSteps(order, today);
  const step = available.find(({ key }) => key === chosen);
  // Read again when pressed: the page may have been open since yesterday.
  const lateFor = (status?: OrderStatus) =>
    status === "confirmed" && order.pickupDate < rentalToday()
      ? `Ngày nhận ${dateLabel(order.pickupDate)} đã qua nên không duyệt được. Hãy từ chối hoặc hủy đơn.`
      : "";
  const [form, blocked, confirmButton] = useFormLock(
    (form) =>
      lateFor(step?.status) ||
      (step?.noShow || fieldValue(form, "note").trim()
        ? ""
        : "Nhập ghi chú trước khi xác nhận."),
  );

  useEffect(() => {
    // Saving disables the pressed button, which drops focus; give it back to the form.
    if (error && !busy && document.activeElement === document.body)
      form.current?.querySelector<HTMLElement>("textarea, button")?.focus();
  }, [busy, error, form]);

  const choose = (key: string) => {
    setChosen(key);
    setNotice("");
    clearError();
  };
  const confirm = () => {
    if (!step) return;
    const payload = {
      orderId: order.id,
      version: order.version,
      status: step.status,
      note: step.noShow ? "Khách không đến lấy đồ vào ngày đã hẹn." : note,
      ...(step.noShow ? { noShow: true as const } : {}),
    };
    void run(async () => {
      const updated = await api.call("admin.orders.transition", {
        ...payload,
        idempotencyKey: requestKey(payload),
      });
      setChosen("");
      setNote("");
      onUpdated(updated);
      setNotice(t("Order status updated."));
    });
  };

  return (
    <>
      {available.length > 0 && (
        <div className="admin-steps" role="group" aria-label="Bước tiếp theo">
          {available.map(({ key, status, label, ends }, index) => (
            <LockableButton
              key={key}
              reason={lateFor(status)}
              variant={index === 0 ? "default" : "outline"}
              data-ends={ends}
              aria-expanded={step?.key === key}
              aria-controls={step?.key === key ? id : undefined}
              disabled={busy}
              ref={(button: HTMLButtonElement | null) => {
                if (button) buttons.current.set(key, button);
                else buttons.current.delete(key);
              }}
              onClick={() => choose(key)}
            >
              {label}
            </LockableButton>
          ))}
        </div>
      )}
      {step && (
        <form
          // A new step starts from its own first control.
          key={step.key}
          id={id}
          ref={form}
          className="admin-confirm admin-form"
          aria-label={step.label}
          data-ends={step.ends}
          noValidate
          onSubmit={(event) => {
            if (!blocked(event)) confirm();
          }}
        >
          <h3>
            {step.ends && <TriangleAlert aria-hidden="true" />}
            {step.label}
          </h3>
          <p>{step.result}</p>
          {step.status === "renting" && today < order.pickupDate && (
            <p className="admin-warning" role="note">
              Chưa tới ngày nhận {dateLabel(order.pickupDate)}. Giao bây giờ thì
              đồ được giữ từ hôm nay. Chỉ đưa đồ cho khách sau khi web báo đã
              giao.
            </p>
          )}
          {!step.noShow && (
            <div className="admin-field">
              <label htmlFor={`${id}-note`}>Ghi chú nhân viên</label>
              <textarea
                id={`${id}-note`}
                name="note"
                autoFocus={!step.ends}
                required
                maxLength={1000}
                disabled={busy}
                value={note}
                aria-describedby={`${id}-hint`}
                onChange={(event) => setNote(event.target.value)}
              />
              <small id={`${id}-hint`}>
                {step.privateNote
                  ? "Chỉ nhân viên xem được ghi chú này."
                  : "Khách xem được ghi chú này trong đơn của họ."}
              </small>
            </div>
          )}
          {error && <p role="alert">{t(error)}</p>}
          <div className="admin-action-group">
            <Button
              type="button"
              variant="outline"
              autoFocus={step.ends} // Holding Enter must not run into the irreversible action.
              disabled={busy}
              onClick={() => {
                choose("");
                buttons.current.get(step.key)?.focus();
              }}
            >
              {step.ends ? "Giữ đơn" : "Quay lại"}
            </Button>
            <LockableButton
              {...confirmButton}
              data-ends={step.ends}
              disabled={busy}
            >
              {busy ? "Đang lưu…" : step.confirm}
            </LockableButton>
          </div>
        </form>
      )}
      {error && !step && <p role="alert">{t(error)}</p>}
      {notice && <p role="status">{notice}</p>}
    </>
  );
}

const journey: OrderStatus[] = [
  "pending",
  "confirmed",
  "renting",
  "returned",
  "cleaning",
  "completed",
];
type Progress = "passed" | "current" | "skipped" | "upcoming";
const progressText: Record<Progress, string> = {
  passed: "đã qua",
  current: "hiện tại",
  skipped: "không qua bước này",
  upcoming: "chưa tới",
};

/** Where the order is. Only steps found in its history count as passed. */
export function orderProgress(order: Pick<RentalOrder, "status" | "history">) {
  const reached = new Map(
    order.history.map((entry) => [entry.action, entry.at]),
  );
  const at = (status: OrderStatus) => reached.get(orderStatusLabels[status]);
  const stopped = order.status === "rejected" || order.status === "cancelled";
  const position = journey.indexOf(order.status);
  const rail = journey.filter(
    (status) =>
      status === "pending" ||
      status === order.status ||
      at(status) ||
      (!stopped && status !== "cleaning"),
  );
  return [...rail, ...(stopped ? [order.status] : [])].map((status) => ({
    status,
    at: at(status),
    progress: (status === order.status
      ? "current"
      : status === "pending" || at(status)
        ? "passed"
        : journey.indexOf(status) < position
          ? "skipped"
          : "upcoming") as Progress,
  }));
}

export function OrderProgress({ order }: { order: RentalOrder }) {
  const { t } = useLanguage();
  return (
    <ol className="admin-progress" aria-label="Tiến trình đơn">
      {orderProgress(order).map(({ status, at, progress }) => {
        const ended = status === "rejected" || status === "cancelled";
        return (
          <li
            key={status}
            data-progress={progress}
            data-ended={ended || undefined}
            aria-current={progress === "current" ? "step" : undefined}
          >
            <span className="admin-progress-mark" aria-hidden="true">
              {ended ? (
                <X />
              ) : progress === "skipped" ? (
                <Minus />
              ) : progress === "passed" || order.status === "completed" ? (
                <Check />
              ) : null}
            </span>
            <span>
              <strong>{t(orderStatusLabels[status])}</strong>
              <small>
                <span className={at ? "sr-only" : undefined}>
                  {progressText[progress]}
                </span>
                {at && <time dateTime={at}>{formatTimestamp(at)}</time>}
              </small>
            </span>
          </li>
        );
      })}
    </ol>
  );
}
