import {
  ApiError,
  type Input,
  type RentalApi,
  type RentalOrder,
} from "./api/contracts";

/** The order a send led to: a new one, or one from an earlier send. */
export interface SendOutcome {
  orderId: string;
  /** Null when the details of an earlier order could not be loaded. */
  order: RentalOrder | null;
  earlier: boolean;
}

/** An earlier send that did reach the store is an outcome, not a failure. */
export async function sendRequest(
  api: RentalApi,
  input: Input<"orders.create">,
): Promise<SendOutcome> {
  try {
    const order = await api.call("orders.create", input);
    return { orderId: order.id, order, earlier: false };
  } catch (error) {
    if (!(error instanceof ApiError && error.code === "CONFLICT")) throw error;
    const { orderId } = error.fields;
    if (!orderId) throw error;
    const order = await api
      .call("orders.get", { orderId })
      .catch((problem: unknown) => {
        // The account may have changed, so this customer may not be shown an order.
        if (
          problem instanceof ApiError &&
          ["ABORTED", "UNAUTHENTICATED"].includes(problem.code)
        )
          throw problem;
        return null;
      });
    return { orderId, order, earlier: true };
  }
}
