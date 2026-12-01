import assert from "node:assert/strict";
import fixtures from "../src/components/layout-preview/fixtures.json" with { type: "json" };

// Keep exact catalog expectations independent of additional preview examples.
export const catalogProducts = Object.freeze(
  ["muse-dress", "luna-set", "soleil-top"].map((slug) => {
    const product = fixtures.products.find((entry) => entry.slug === slug);
    assert.ok(product, `Missing catalog test product: ${slug}`);
    return Object.freeze({
      ...product,
      occasions: Object.freeze(product.occasions),
    });
  }),
);

export const [dress, set, top] = catalogProducts;

export function catalogViewRuntime({ paginate = false } = {}) {
  const extra = paginate
    ? Array.from({ length: 9 }, (_, index) =>
        Object.freeze({
          ...set,
          slug: "outfit-" + (index + 1),
          name: "Trang phục " + (index + 1),
        }),
      )
    : [];
  const products = Object.freeze([...catalogProducts, ...extra]);
  return {
    setCsrf() {},
    api: {
      async call(operation) {
        if (operation === "session.get") {
          return { profile: null, csrfToken: null };
        }
        assert.equal(operation, "catalog.list");
        return products;
      },
    },
  };
}
