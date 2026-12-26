import { T } from "@/components/store/language-provider";
import {
  detailFieldsFor,
  type ProductDetailField,
  type ProductDetails,
} from "@/lib/product-details";

function Rows({
  fields,
  details,
}: {
  fields: ProductDetailField[];
  details: ProductDetails;
}) {
  return (
    <dl className="m-0 grid grid-cols-[minmax(0,2fr)_minmax(0,3fr)] gap-x-4 gap-y-2">
      {fields.map(({ name, label, measured }) => (
        <div key={name} className="col-span-full grid grid-cols-subgrid">
          <dt className="text-(color:--pdp-muted)">{label}</dt>
          {/* The shop's own words: shown as typed, never translated. */}
          <dd className="m-0 whitespace-pre-line wrap-anywhere">
            {details[name]}
            {measured && " cm"}
          </dd>
        </div>
      ))}
    </dl>
  );
}

/**
 * Only what the shop entered. An empty group says so once. Garments show their
 * measurements in the size chart instead.
 */
export function ProductDetailGroups({
  category,
  details,
}: {
  category: string;
  details: ProductDetails;
}) {
  const isAccessory = category === "Accessories";
  const filled = detailFieldsFor(category).filter(({ name }) => details[name]);
  const size = filled.filter(({ text }) => !text);
  const material = filled.filter(({ text }) => text);
  return (
    <div className="store-pdp-accordions">
      {size.length > 0 && (
        <details className="store-pdp-acc" open>
          <summary>
            <T>{"Dimensions"}</T>
          </summary>
          <div>
            <Rows fields={size} details={details} />
            <p className="text-(color:--pdp-muted)">
              <T>{"These are measurements of the item itself."}</T>
            </p>
          </div>
        </details>
      )}
      <details
        className="store-pdp-acc"
        open={isAccessory || material.length > 0}
      >
        <summary>
          <T>{"Material & care"}</T>
        </summary>
        <div>
          {material.length > 0 ? (
            <Rows fields={material} details={details} />
          ) : (
            <p>
              <T>
                {
                  "Fabric composition and care instructions have not been supplied. Check the garment label and confirmed rental instructions before cleaning or altering a piece."
                }
              </T>
            </p>
          )}
        </div>
      </details>
    </div>
  );
}
