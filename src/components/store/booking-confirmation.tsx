"use client";
import Link from "next/link";
import { Check, Clock3 } from "lucide-react";
import { dateLabel } from "@/lib/rental-dates";
import { bookingMessage } from "@/lib/store-details";
import type { RentalOrder } from "@/lib/api/contracts";
import { orderStatusLabels } from "@/lib/order-workflow";
import { useLanguage } from "./language-provider";
import { ContactOptions, CopyMessage } from "./contact-options";

const panelStyle =
  "grid gap-[16px] [&_h3]:text-[24px] [&_h3]:leading-[1.25] [&_h3]:tracking-[-0.03em] [&_h3]:font-[650] [&_p]:text-[13px]";

function StatusBadge({ order }: { order: RentalOrder }) {
  const { t } = useLanguage();
  return (
    <span className="store-api-badge w-max" data-status={order.status}>
      {t(orderStatusLabels[order.status])}
    </span>
  );
}

function OrderDates({ order }: { order: RentalOrder }) {
  const { t } = useLanguage();
  return (
    <dl className="[&>div]:flex [&>div]:justify-between [&>div]:gap-[18px] [&>div]:py-[8px] [&>div]:[border-bottom:1px_solid_var(--border)] [&>div]:text-[12px] [&_dd]:font-semibold [&_dd]:text-right">
      <div>
        <dt>{t("Pickup date")}</dt>
        <dd>{dateLabel(order.pickupDate)}</dd>
      </div>
      <div>
        <dt>{t("Return date")}</dt>
        <dd>{dateLabel(order.returnDate)}</dd>
      </div>
    </dl>
  );
}

/** A send that made no order, because an earlier one had already arrived. */
export function EarlierRequest({
  orderId,
  order,
}: {
  orderId: string;
  order: RentalOrder | null;
}) {
  const { t } = useLanguage();
  return (
    <div className={panelStyle}>
      <h3>{t("The store already has your earlier request.")}</h3>
      <p>
        {t("Booking ID")}{" "}
        <strong className="block [font-family:var(--font-geist-mono),monospace] text-[19px] mt-[4px] wrap-anywhere">
          {orderId}
        </strong>
      </p>
      {order && (
        <>
          <StatusBadge order={order} />
          <OrderDates order={order} />
        </>
      )}
      <p>
        {t(
          "The request you just sent was not submitted. To send another one, check availability again, then send it.",
        )}
      </p>
      <Link href="/account/orders" className="store-text-link">
        {t("View your requests")}
      </Link>
    </div>
  );
}

const closedTitles: Partial<Record<RentalOrder["status"], string>> = {
  rejected: "This request was declined.",
  cancelled: "This request was cancelled.",
};

/** The order may be reviewed already: the same request again shows it as it is now. */
export function BookingConfirmation({ order }: { order: RentalOrder }) {
  const { t } = useLanguage();
  const closedTitle = closedTitles[order.status];
  return (
    <div className={panelStyle}>
      {!closedTitle && (
        <span className="grid place-items-center [background:#eaf5ef] text-success rounded-[50%] w-[44px] h-[44px]">
          <Check aria-hidden="true" />
        </span>
      )}
      <h3>{t(closedTitle ?? "We've received your request.")}</h3>
      <p>
        {t("Booking ID")}{" "}
        <strong className="block [font-family:var(--font-geist-mono),monospace] text-[19px] mt-[4px] wrap-anywhere">
          {order.id}
        </strong>
      </p>
      {order.status === "pending" ? (
        <>
          <span className="inline-flex w-max max-w-full items-center gap-[6px] [background:#f5ecd8] text-[color:#78551f] [padding:6px_10px] rounded-[30px] text-[11px] [&_svg]:w-[14px] [&_svg]:h-[14px]">
            <Clock3 aria-hidden="true" />
            {t("Awaiting store approval")}
          </span>
          <p>
            {t(
              "Your request is recorded. The store will review it before confirming your rental.",
            )}
          </p>
        </>
      ) : (
        <StatusBadge order={order} />
      )}
      <OrderDates order={order} />
      {closedTitle && (
        <p>
          {t("To rent, check availability again, then send a new request.")}
        </p>
      )}
      <CopyMessage message={bookingMessage(order)} />
      <ContactOptions
        message={bookingMessage(order)}
        label={
          order.status === "pending"
            ? "Send booking details to the store"
            : "Quick advice"
        }
      />
      <Link href="/account/orders" className="store-text-link">
        {t("View your requests")}
      </Link>
    </div>
  );
}
