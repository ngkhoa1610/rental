import { useRef } from "react";
import { Plus, Trash2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import {
  emptySizeRow,
  maxSizeName,
  maxSizeRows,
  sampleSizeChart,
  sizeColumns,
  type SizeProblem,
  type SizeRow,
} from "@/lib/size-chart";

export const sizeInputName = ({ row, name }: SizeProblem) =>
  `size-${row}-${name}`;

const columns = [{ name: "size", label: "Size" }, ...sizeColumns] as const;

/** The size chart of one garment. No rows means customers see the sample. */
export function AdminSizeChart({
  ready,
  rows,
  problems,
  onChange,
}: {
  /** False until the database has a place for the chart. */
  ready: boolean;
  rows: readonly SizeRow[];
  problems: readonly SizeProblem[];
  onChange: (rows: SizeRow[]) => void;
}) {
  const group = useRef<HTMLFieldSetElement>(null);
  /** The pressed button may be gone after the change, so focus moves on purpose. */
  const change = (next: SizeRow[], focus: string) => {
    onChange(next);
    requestAnimationFrame(() =>
      group.current?.querySelector<HTMLElement>(focus)?.focus(),
    );
  };
  const wrong = (row: number, name: SizeProblem["name"]) =>
    problems.some((problem) => problem.row === row && problem.name === name);
  const wrongSize = problems.some(({ name }) => name === "size");
  const wrongNumber = problems.some(({ name }) => name !== "size");
  const errorId = "admin-size-chart-error";

  return (
    <fieldset className="admin-surface" ref={group}>
      <legend>Bảng size</legend>
      {!ready ? (
        <p className="admin-warning" role="note">
          Phần bảng size chưa dùng được vì hệ thống còn một bước cập nhật chưa
          chạy. Nhờ người phụ trách kỹ thuật chạy bước đó. Các phần khác của sản
          phẩm vẫn lưu bình thường.
        </p>
      ) : (
        <>
          <small id="admin-size-chart-hint">
            {rows.length
              ? "Đo trên món đồ, tính bằng cm. Ghi một số như 82, hoặc một khoảng như 82-86. Ô trống thì khách thấy dấu gạch."
              : "Sản phẩm chưa có bảng size riêng. Khách đang thấy bảng mẫu dưới đây, có ghi rõ là bảng mẫu."}
          </small>
          <table
            className="admin-size-chart"
            data-editing={rows.length > 0 || undefined}
            aria-label={rows.length ? "Bảng size riêng" : "Bảng size mẫu"}
          >
            <thead>
              <tr>
                {columns.map(({ name, label }) => (
                  <th key={name} scope="col">
                    {label}
                  </th>
                ))}
                {rows.length > 0 && (
                  <th scope="col">
                    <span className="sr-only">Bỏ size</span>
                  </th>
                )}
              </tr>
            </thead>
            <tbody>
              {rows.length
                ? rows.map((row, index) => (
                    // Rows have no id; every box is controlled, so the index is enough.
                    <tr key={index}>
                      {columns.map(({ name, label }) => (
                        <td key={name} data-label={label}>
                          <input
                            name={sizeInputName({ row: index, name })}
                            aria-label={
                              name === "size"
                                ? `Tên size, dòng ${index + 1}`
                                : `${label} (cm), ${row.size || `dòng ${index + 1}`}`
                            }
                            aria-invalid={wrong(index, name) || undefined}
                            aria-describedby={
                              wrong(index, name)
                                ? errorId
                                : "admin-size-chart-hint"
                            }
                            maxLength={name === "size" ? maxSizeName : 15}
                            value={row[name]}
                            onChange={(event) =>
                              onChange(
                                rows.map((item, i) =>
                                  i === index
                                    ? { ...item, [name]: event.target.value }
                                    : item,
                                ),
                              )
                            }
                          />
                        </td>
                      ))}
                      <td>
                        <Button
                          type="button"
                          variant="ghost"
                          aria-label={`Bỏ size ${row.size || `dòng ${index + 1}`}`}
                          onClick={() =>
                            change(
                              rows.filter((_, i) => i !== index),
                              "button[data-size-action]",
                            )
                          }
                        >
                          <Trash2 aria-hidden="true" />
                        </Button>
                      </td>
                    </tr>
                  ))
                : sampleSizeChart.map((row) => (
                    <tr key={row.size}>
                      {columns.map(({ name }) => (
                        <td key={name}>{row[name] || "–"}</td>
                      ))}
                    </tr>
                  ))}
            </tbody>
          </table>
          {(wrongSize || wrongNumber) && (
            <p className="admin-size-chart-error" id={errorId}>
              {wrongSize &&
                "Mỗi dòng cần một tên size, không trùng dòng khác. "}
              {wrongNumber &&
                "Số đo là một số từ 1 đến 300, hoặc một khoảng như 82-86."}
            </p>
          )}
          <div className="admin-action-group">
            {rows.length ? (
              <>
                {rows.length < maxSizeRows && (
                  <Button
                    type="button"
                    variant="outline"
                    data-size-action
                    onClick={() =>
                      change(
                        [...rows, emptySizeRow],
                        `[name="${sizeInputName({ row: rows.length, name: "size" })}"]`,
                      )
                    }
                  >
                    <Plus aria-hidden="true" /> Thêm size
                  </Button>
                )}
                <Button
                  type="button"
                  variant="outline"
                  data-size-action
                  onClick={() => change([], "button[data-size-action]")}
                >
                  Dùng bảng mẫu
                </Button>
              </>
            ) : (
              <Button
                type="button"
                variant="outline"
                data-size-action
                onClick={() =>
                  change(
                    [...sampleSizeChart],
                    `[name="${sizeInputName({ row: 0, name: "size" })}"]`,
                  )
                }
              >
                Lập bảng size riêng từ bảng mẫu
              </Button>
            )}
          </div>
        </>
      )}
    </fieldset>
  );
}
