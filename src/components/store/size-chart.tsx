"use client";
import { useId } from "react";
import { sizeColumns, type SizeRow } from "@/lib/size-chart";
import { useRentalApi } from "./api-provider";

const howToMeasure = [
  ["Ngực", "Vòng qua phần đầy nhất của ngực"],
  ["Eo", "Vòng quanh eo tự nhiên"],
  ["Mông", "Vòng qua phần đầy nhất của mông"],
] as const;

/** The size chart of one garment, with the size chosen in the booking form marked. */
export function SizeChart({
  slug,
  rows,
  sample,
}: {
  slug: string;
  rows: readonly SizeRow[];
  /** These numbers are not of this garment. */
  sample: boolean;
}) {
  const { draft } = useRentalApi();
  const chosen = draft.sizes[slug];
  const note = useId();
  const columns = sizeColumns.filter(({ name }) =>
    rows.some((row) => row[name]),
  );
  return (
    <section
      id="bang-size"
      className="store-size-chart"
      aria-labelledby="bang-size-title"
    >
      <h2 id="bang-size-title">Bảng size</h2>
      <p id={note} className={sample ? "store-size-sample" : undefined}>
        {sample
          ? "Đây là bảng size mẫu để nàng tham khảo, chưa phải số đo riêng của món này. Elmee sẽ xác nhận số đo khi nàng hỏi."
          : columns.length
            ? "Số đo của món đồ, không phải số đo cơ thể."
            : "Shop chưa nhập số đo cho món này. Nàng nhắn Elmee để được tư vấn."}
      </p>
      <div className="overflow-x-auto">
        <table aria-describedby={note}>
          <caption className="sr-only">Bảng size, đơn vị cm</caption>
          <thead>
            <tr>
              <th scope="col">Size</th>
              {columns.map(({ name, label }) => (
                <th key={name} scope="col">
                  {label} <span>(cm)</span>
                </th>
              ))}
            </tr>
          </thead>
          <tbody>
            {rows.map((row) => (
              <tr
                key={row.size}
                data-chosen={row.size === chosen ? "true" : undefined}
              >
                {/* The shop's own words: shown as typed, never translated. */}
                <th scope="row">
                  {row.size}
                  {row.size === chosen && (
                    <span className="sr-only"> (size nàng chọn)</span>
                  )}
                </th>
                {columns.map(({ name }) => (
                  <td key={name}>
                    {row[name] || (
                      <>
                        <span aria-hidden="true">–</span>
                        <span className="sr-only">Chưa có</span>
                      </>
                    )}
                  </td>
                ))}
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      <details className="store-pdp-acc">
        <summary>Cách đo để chọn size</summary>
        <div>
          <p>
            Dễ nhất là đo một món nàng đang mặc vừa rồi so với bảng size. Nếu đo
            trên người, dùng thước dây mềm, giữ ngang và vừa sát người, không
            kéo siết.
          </p>
          <dl>
            {howToMeasure.map(([name, how]) => (
              <div key={name}>
                <dt>{name}</dt>
                <dd>{how}</dd>
              </div>
            ))}
          </dl>
        </div>
      </details>
    </section>
  );
}
