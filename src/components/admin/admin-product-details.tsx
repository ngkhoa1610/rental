import {
  cleanDetail,
  detailFieldsFor,
  mapDetails,
  type ProductDetailField,
  type ProductDetails,
} from "@/lib/product-details";

export const detailInputName = (name: ProductDetailField["name"]) =>
  `detail-${name}`;

/**
 * What to send. Boxes that this category does not show keep their saved value,
 * unless a size chart now replaces the measurements saved there.
 * `details` is undefined when nothing changed, so the server keeps what it has.
 */
export function checkDetails(
  category: string,
  saved: ProductDetails,
  typed: ProductDetails,
  replacedByChart = false,
): { details?: ProductDetails; invalid: ProductDetailField["name"][] } {
  const shown = new Set(detailFieldsFor(category).map(({ name }) => name));
  const cleaned = mapDetails((field) =>
    shown.has(field.name)
      ? cleanDetail(field, typed[field.name])
      : replacedByChart
        ? ""
        : saved[field.name],
  );
  const names = Object.keys(cleaned) as ProductDetailField["name"][];
  const invalid = names.filter((name) => cleaned[name] === null);
  return {
    invalid,
    ...(!invalid.length && names.some((name) => cleaned[name] !== saved[name])
      ? { details: cleaned as ProductDetails }
      : {}),
  };
}

/** Optional boxes about the item itself. */
export function ProductDetailFields({
  category,
  ready,
  value,
  invalid,
  onChange,
}: {
  category: string;
  /** False until the database has a place for these boxes. */
  ready: boolean;
  value: ProductDetails;
  invalid: readonly ProductDetailField["name"][];
  onChange: (value: ProductDetails) => void;
}) {
  const isAccessory = category === "Accessories";
  const fields = detailFieldsFor(category);
  const box = ({ name, label, max, measured, long }: ProductDetailField) => {
    const wrong = invalid.includes(name);
    const input = {
      name: detailInputName(name),
      value: value[name],
      maxLength: max,
      "aria-invalid": wrong || undefined,
      "aria-describedby": measured
        ? wrong
          ? `admin-detail-${name}-error`
          : "admin-product-details-hint"
        : undefined,
      onChange: (
        event: React.ChangeEvent<HTMLInputElement | HTMLTextAreaElement>,
      ) => onChange({ ...value, [name]: event.target.value }),
    };
    return (
      <label key={name}>
        {measured ? `${label} (cm)` : label}
        {long ? <textarea rows={3} {...input} /> : <input {...input} />}
        {wrong && (
          <small id={`admin-detail-${name}-error`}>
            Nhập một số từ 1 đến 300, hoặc một khoảng như 82-86.
          </small>
        )}
      </label>
    );
  };
  return (
    <fieldset className="admin-surface">
      <legend>
        {isAccessory ? "Kích thước và chất liệu" : "Chất liệu và bảo quản"}
      </legend>
      {ready ? (
        <>
          <small id="admin-product-details-hint">
            Không bắt buộc. Ô trống thì khách không thấy.{" "}
            {isAccessory &&
              "Đo món đồ bằng cm. Ghi một số như 82, hoặc một khoảng như 82-86."}
          </small>
          {isAccessory && (
            <div className="admin-field-row">
              {fields.filter(({ text }) => !text).map(box)}
            </div>
          )}
          {fields.filter(({ text }) => text).map(box)}
        </>
      ) : (
        <p className="admin-warning" role="note">
          Phần chất liệu và kích thước chưa dùng được vì hệ thống còn một bước
          cập nhật chưa chạy. Nhờ người phụ trách kỹ thuật chạy bước đó. Các
          phần khác của sản phẩm vẫn lưu bình thường.
        </p>
      )}
    </fieldset>
  );
}
