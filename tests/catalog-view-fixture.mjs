import assert from "node:assert/strict";
import fixtures from "../src/components/layout-preview/fixtures.json" with { type: "json" };

// Written out: these files load in ways that cannot share the TypeScript module.
const categoryInfo = {
  Dresses: { name: "Váy", accessory: false, position: 0 },
  Sets: { name: "Đồ bộ", accessory: false, position: 1 },
  Tops: { name: "Áo", accessory: false, position: 2 },
  Accessories: { name: "Phụ kiện", accessory: true, position: 4 },
};
const occasionInfo = [
  ["Date night", "Hẹn hò"],
  ["Wedding guest", "Dự tiệc cưới"],
  ["Party", "Dự tiệc"],
  ["Vacation", "Du lịch"],
  ["Weekend", "Cuối tuần"],
].map(([id, name], position) => ({ id, name, position }));
/** A product as customers get it, with the names of its category and occasions. */
export const inCategory = (product, category = product.category) => {
  assert.ok(categoryInfo[category], `Missing category: ${category}`);
  return {
    ...product,
    category,
    categoryInfo: categoryInfo[category],
    occasionInfo: occasionInfo.filter(({ id }) =>
      product.occasions.includes(id),
    ),
  };
};

// Keep exact catalog expectations independent of additional preview examples.
export const catalogProducts = Object.freeze(
  ["muse-dress", "luna-set", "soleil-top"].map((slug) => {
    const product = fixtures.products.find((entry) => entry.slug === slug);
    assert.ok(product, `Missing catalog test product: ${slug}`);
    return Object.freeze({
      ...inCategory(product),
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
