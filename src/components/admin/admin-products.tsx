"use client";

import { useEffect, useRef, useState } from "react";
import {
  ArrowDown,
  ArrowLeft,
  ArrowUp,
  ImagePlus,
  Plus,
  Trash2,
} from "lucide-react";
import {
  maxProductPhotos,
  type ManagedCategory,
  type ManagedProduct,
} from "@/lib/api/contracts";
import {
  extraDayNote,
  formatPrice,
  rentalAmount,
  rentalUnit,
} from "@/lib/catalog";
import { emptyProductDetails } from "@/lib/product-details";
import {
  cleanSizeChart,
  ownSizeChart,
  sameSizeCharts,
  sampleSizeChart,
  type SizeProblem,
} from "@/lib/size-chart";
import { maxDescriptionLength } from "@/lib/rich-text";
import { isProductPhotoUrl, uploadProductImage } from "@/lib/api/upload-image";
import { useRequestKey } from "@/components/api-actions";
import { useAdmin, useAdminAction, useUnsavedChanges } from "./admin-provider";
import { useLanguage } from "@/components/store/language-provider";
import { Button } from "@/components/ui/button";
import {
  fieldValue,
  LockableButton,
  LockReason,
  useFormLock,
} from "@/components/ui/lockable-button";
import { FashionImage } from "@/components/ui/fashion-image";
import { AdminData } from "./admin-data";
import { AdminRichText } from "./admin-rich-text";
import { AdminSizeChart, sizeInputName } from "./admin-size-chart";
import {
  checkDetails,
  detailInputName,
  ProductDetailFields,
} from "./admin-product-details";
import { ProductThumb } from "./admin-order-parts";
import { AdminMore } from "./admin-list";
import { AdminEmpty, AdminRefresh } from "./admin-ui";

const emptyProduct: ManagedProduct = {
  slug: "",
  name: "",
  description: "",
  price: 1,
  rentalDays: 1,
  quantity: 0,
  category: "",
  collection: "",
  occasions: [],
  image: "",
  imageAlt: "",
  visibility: "draft",
  version: 0,
};

/** The path of a product page, as the server accepts it. */
const pathShape = /^[a-z0-9]+(?:-[a-z0-9]+)*$/;

const rowsAtOnce = 30;
const visibilityLabels = { draft: "Đang ẩn", published: "Đang hiển thị" };

/** "Đầm hoa số 1" becomes "dam-hoa-so-1". */
const pathFrom = (name: string) =>
  name
    .toLowerCase()
    .replace(/đ/g, "d")
    .normalize("NFD")
    .replace(/\p{M}/gu, "")
    .replace(/[^a-z0-9]+/g, "-")
    .slice(0, 80)
    .replace(/^-+|-+$/g, "");

/** What a customer pays for one item, by the same rule as the server's quote. */
function priceExample(price: number, rentalDays: number) {
  if (!(price > 0)) return "Nhập giá để xem khách trả bao nhiêu.";
  const paid = (days: number) =>
    formatPrice(rentalAmount({ price, rentalDays }, days));
  if (rentalDays === 1)
    return `Khách thuê một món: 1 ngày (nhận và trả cùng ngày) ${paid(1)}, 2 ngày (trả hôm sau) ${paid(2)}. ${extraDayNote}`;
  return `Thuê một món từ 1 đến ${rentalDays} ngày: ${paid(1)}, ${rentalDays + 1} ngày: ${paid(rentalDays + 1)}. ${extraDayNote}`;
}

export function AdminProducts() {
  return (
    <AdminData operation="admin.categories.list" input={undefined}>
      {({ categories, occasions }, reloadCategories) => (
        <AdminData operation="admin.products.list" input={undefined}>
          {(products, reload) => (
            <ProductWorkspace
              products={products}
              categories={categories}
              occasions={occasions}
              reload={reload}
              refresh={() => {
                reloadCategories();
                reload();
              }}
            />
          )}
        </AdminData>
      )}
    </AdminData>
  );
}

function ProductWorkspace({
  products,
  categories,
  occasions,
  reload,
  refresh,
}: {
  products: ManagedProduct[];
  categories: ManagedCategory[];
  occasions: ManagedCategory[];
  reload: (notice?: string) => void;
  /** Categories too: a product may be in one that was just added elsewhere. */
  refresh: () => void;
}) {
  const { t } = useLanguage();
  const [search, setSearch] = useState("");
  const [chosenCategory, setCategory] = useState("");
  // It may have been deleted since it was chosen.
  const category = categories.some(({ id }) => id === chosenCategory)
    ? chosenCategory
    : "";
  const [visibility, setVisibility] = useState("");
  const [editing, setEditing] = useState<ManagedProduct | null>(null);
  const actionToRestore = useRef<string | null>(null);
  const workspace = useRef<HTMLElement>(null);
  /** Rows on screen; a long list is drawn as it is scrolled. */
  const [drawn, setDrawn] = useState(rowsAtOnce);

  useEffect(() => {
    if (!editing && actionToRestore.current) {
      const button = Array.from(
        workspace.current?.querySelectorAll<HTMLButtonElement>(
          "button[data-product-action]",
        ) ?? [],
      ).find(
        (element) => element.dataset.productAction === actionToRestore.current,
      );
      button?.focus();
      actionToRestore.current = null;
    }
  }, [editing]);

  if (editing) {
    return (
      <ProductEditor
        product={editing}
        categories={categories}
        occasions={occasions}
        // An empty shop cannot tell; saving without these boxes works either way.
        detailsReady={!products.length || products.some((p) => p.details)}
        sizesReady={!products.length || products.some((p) => p.sizeChart)}
        onCancel={() => setEditing(null)}
        onSaved={() => {
          setEditing(null);
          reload("Đã lưu sản phẩm.");
        }}
      />
    );
  }

  const multiDay = products.filter(({ rentalDays }) => rentalDays > 1).length;
  const query = search.trim().toLocaleLowerCase("vi");
  const filtered = products.filter(
    (product) =>
      (!category || category === product.category) &&
      (!visibility || visibility === product.visibility) &&
      `${t(product.name)} ${product.name} ${product.slug} ${t(product.collection)}`
        .toLocaleLowerCase("vi")
        .includes(query),
  );

  return (
    <section
      className="admin-surface"
      ref={workspace}
      aria-labelledby="admin-products-list"
    >
      <div className="admin-toolbar">
        <h2 id="admin-products-list" className="sr-only">
          Danh sách sản phẩm
        </h2>
        <p className="admin-count" aria-live="polite">
          {filtered.length} / {products.length} sản phẩm
        </p>
        <div className="admin-action-group">
          <AdminRefresh onClick={refresh} />
          <Button
            type="button"
            data-product-action="new"
            onClick={() => {
              actionToRestore.current = "new";
              setEditing({
                ...emptyProduct,
                category: categories[0]?.id ?? "",
              });
            }}
          >
            <Plus aria-hidden="true" />
            Thêm sản phẩm
          </Button>
        </div>
      </div>
      <div className="admin-filters admin-filter-row">
        <label className="admin-filter-wide">
          Tìm sản phẩm
          <input
            type="search"
            maxLength={100}
            placeholder="Tên hoặc bộ sưu tập"
            value={search}
            onChange={(event) => setSearch(event.target.value)}
          />
        </label>
        <label>
          Danh mục
          <select
            value={category}
            onChange={(event) => setCategory(event.target.value)}
          >
            <option value="">Tất cả danh mục</option>
            {categories.map(({ id, name }) => (
              <option key={id} value={id}>
                {name}
              </option>
            ))}
          </select>
        </label>
        <label>
          Trạng thái
          <select
            value={visibility}
            onChange={(event) => setVisibility(event.target.value)}
          >
            <option value="">Tất cả trạng thái</option>
            <option value="published">{visibilityLabels.published}</option>
            <option value="draft">{visibilityLabels.draft}</option>
          </select>
        </label>
      </div>

      {multiDay > 0 && (
        <p className="admin-warning" role="note">
          {multiDay} sản phẩm còn giá cho nhiều ngày. Ở cột Giá thuê, tìm dòng
          ghi số ngày (ví dụ “/ 3 ngày”), bấm tên sản phẩm rồi đổi sang giá một
          ngày.
        </p>
      )}
      {filtered.length ? (
        <div className="admin-table-wrap">
          <table className="admin-table" aria-labelledby="admin-products-list">
            <thead>
              <tr>
                <th scope="col">Sản phẩm</th>
                <th scope="col">Danh mục</th>
                <th scope="col" className="admin-number">
                  Giá thuê
                </th>
                <th scope="col" className="admin-number">
                  Số lượng
                </th>
                <th scope="col">Trạng thái</th>
              </tr>
            </thead>
            <tbody>
              {filtered.slice(0, drawn).map((product) => (
                <tr key={product.slug}>
                  <th scope="row">
                    <div className="admin-item">
                      <ProductThumb src={product.image} />
                      <span className="admin-stack">
                        <button
                          type="button"
                          className="admin-row-link"
                          aria-label={`Chỉnh sửa ${t(product.name)}`}
                          data-product-action={`edit:${product.slug}`}
                          onClick={() => {
                            actionToRestore.current = `edit:${product.slug}`;
                            setEditing(product);
                          }}
                        >
                          {t(product.name)}
                        </button>
                        <span>{product.slug}</span>
                      </span>
                    </div>
                  </th>
                  <td data-label="Danh mục">
                    {categories.find(({ id }) => id === product.category)
                      ?.name ?? "Chưa có danh mục"}
                  </td>
                  <td data-label="Giá thuê" className="admin-number">
                    {formatPrice(product.price)}{" "}
                    {rentalUnit(product.rentalDays)}
                  </td>
                  <td data-label="Số lượng" className="admin-number">
                    {product.quantity}
                  </td>
                  <td data-label="Trạng thái">
                    <span
                      className="admin-badge"
                      data-status={product.visibility}
                    >
                      {visibilityLabels[product.visibility]}
                    </span>
                    {product.needsRepair && (
                      <>
                        {" "}
                        <span className="admin-badge" data-status="conflict">
                          Cần bổ sung thông tin
                        </span>
                      </>
                    )}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
          <AdminMore
            left={filtered.length - drawn}
            onMore={() => setDrawn(drawn + rowsAtOnce)}
          >
            sản phẩm
          </AdminMore>
        </div>
      ) : (
        <AdminEmpty>
          {products.length
            ? "Không tìm thấy sản phẩm phù hợp."
            : "Chưa có sản phẩm. Thêm sản phẩm đầu tiên để bắt đầu."}
        </AdminEmpty>
      )}
    </section>
  );
}

function ProductEditor({
  product,
  categories,
  occasions,
  detailsReady,
  sizesReady,
  onCancel,
  onSaved,
}: {
  product: ManagedProduct;
  categories: ManagedCategory[];
  occasions: ManagedCategory[];
  detailsReady: boolean;
  sizesReady: boolean;
  onCancel: () => void;
  onSaved: () => void;
}) {
  const { t } = useLanguage();
  const { api, session, upload } = useAdmin();
  const { busy, error, run } = useAdminAction();
  const requestKey = useRequestKey();
  const heading = useRef<HTMLHeadingElement>(null);
  const slugInput = useRef<HTMLInputElement>(null);
  const existing = product.version > 0;
  const [typed, setTyped] = useState(false);
  const [path, setPath] = useState(product.slug);
  const [pathTyped, setPathTyped] = useState(false);
  const [description, setDescription] = useState(product.description);
  const [price, setPrice] = useState(existing ? String(product.price) : "");
  const priceInput = useRef<HTMLInputElement>(null);
  /** Only becomes 1, and then the price is typed again: it covers other days. */
  const [rentalDays, setRentalDays] = useState(product.rentalDays);
  const [coverImage, setCoverImage] = useState(product.image);
  const [imageAlt, setImageAlt] = useState(product.imageAlt);
  const [savedPhotos] = useState(() => product.additionalPhotos ?? []);
  const [additionalPhotos, setAdditionalPhotos] = useState(savedPhotos);
  const confirmLeave = useUnsavedChanges(
    typed || coverImage !== product.image || additionalPhotos !== savedPhotos,
  );
  const [category, setCategory] = useState(product.category);
  const accessory = Boolean(
    categories.find(({ id }) => id === category)?.accessory,
  );
  const savedDetails = product.details ?? emptyProductDetails;
  const [details, setDetails] = useState(savedDetails);
  const [invalidDetails, setInvalidDetails] = useState<
    ReturnType<typeof checkDetails>["invalid"]
  >([]);
  const [savedSizes] = useState(() =>
    ownSizeChart(product.sizeChart ?? [], savedDetails),
  );
  const [sizes, setSizes] = useState(savedSizes);
  const [sizeProblems, setSizeProblems] = useState<SizeProblem[]>([]);
  const [localPreview, setLocalPreview] = useState("");
  const uploaded = useRef<{ file: File; slug: string; url: string } | null>(
    null,
  );
  const currentSlug = () =>
    existing ? product.slug : (slugInput.current?.value.trim() ?? "");

  const [form, blocked, saveButton] = useFormLock((form) => {
    const value = (name: string) => fieldValue(form, name).trim();
    const whole = (name: string, min: number, max: number) => {
      const number = Number(value(name));
      return (
        value(name) !== "" &&
        Number.isInteger(number) &&
        number >= min &&
        number <= max
      );
    };
    const undescribed = additionalPhotos.findIndex(({ alt }) => !alt.trim());
    if (!value("name")) return "Nhập tên sản phẩm.";
    if (!description) return "Nhập mô tả sản phẩm.";
    if (description.length > maxDescriptionLength)
      return "Mô tả đã vượt giới hạn ký tự. Hãy rút gọn.";
    if (!value("category")) return "Chọn danh mục.";
    if (!value("collection")) return "Nhập bộ sưu tập.";
    if (!coverImage && !fieldValue(form, "image"))
      return "Chọn ảnh đại diện cho sản phẩm.";
    if (!value("imageAlt")) return "Nhập mô tả ảnh đại diện.";
    if (undescribed >= 0) return `Nhập mô tả ảnh phụ ${undescribed + 1}.`;
    if (!whole("price", 1, 2147483647))
      return "Nhập giá thuê là số nguyên từ 1 đồng.";
    if (!whole("quantity", 0, 100)) return "Nhập số món shop có, từ 0 đến 100.";
    if (!value("slug")) return "Nhập đường dẫn.";
    return existing || pathShape.test(value("slug"))
      ? ""
      : "Đường dẫn chỉ gồm chữ thường không dấu, số và dấu gạch ngang.";
  });
  const photoLock =
    existing || pathShape.test(path.trim())
      ? ""
      : "Nhập tên và đường dẫn sản phẩm trước khi thêm ảnh phụ.";

  useEffect(() => {
    heading.current?.focus();
  }, []);

  useEffect(() => {
    if (localPreview) return () => URL.revokeObjectURL(localPreview);
  }, [localPreview]);

  const preview = localPreview || coverImage;
  const photosLeft = maxProductPhotos - 1 - additionalPhotos.length;
  /** One at a time, so photos keep the chosen order and an error keeps earlier ones. */
  const addPhotos = async (files: File[]) => {
    if (files.length > photosLeft)
      throw new Error(
        "Số ảnh vừa chọn vượt quá số ảnh còn thêm được. Hãy chọn ít ảnh hơn.",
      );
    const slug = currentSlug();
    const name = form.current ? fieldValue(form.current, "name").trim() : "";
    const photos = [...additionalPhotos];
    for (const file of files) {
      const url = await upload(() =>
        uploadProductImage(file, session.csrfToken, slug),
      );
      if (currentSlug() !== slug)
        throw new Error("Đường dẫn vừa thay đổi. Vui lòng tải ảnh lại.");
      if (url === coverImage || photos.some((photo) => photo.url === url)) {
        // After a failed batch, choosing the same files again adds the missing ones.
        if (files.length > 1) continue;
        throw new Error("Sản phẩm đã có ảnh này rồi.");
      }
      const alt = `${name.slice(0, 180)}, ảnh ${photos.length + 2}`;
      photos.push({ url, alt: name ? alt : "" });
      setAdditionalPhotos([...photos]);
    }
  };
  /** The pressed button moves, locks or goes away with its photo; focus follows. */
  const focusPhoto = (index: number, button: number) =>
    requestAnimationFrame(() => {
      const rows = form.current?.querySelectorAll("[data-extra-photo]");
      const buttons = rows?.[index]?.querySelectorAll<HTMLButtonElement>(
        "button[data-photo-action]",
      );
      const target = buttons?.[button];
      (target?.disabled
        ? buttons?.[1 - button]
        : (target ??
          form.current?.querySelector<HTMLElement>("[data-add-photo]"))
      )?.focus();
    });
  const movePhoto = (index: number, offset: number) => {
    const photos = [...additionalPhotos];
    [photos[index], photos[index + offset]] = [
      photos[index + offset],
      photos[index],
    ];
    setAdditionalPhotos(photos);
    focusPhoto(index + offset, offset < 0 ? 0 : 1);
  };

  return (
    <section
      className="admin-stacked"
      aria-labelledby="admin-product-editor-title"
    >
      <div className="admin-page-actions">
        <h2 ref={heading} id="admin-product-editor-title" tabIndex={-1}>
          {existing ? `Chỉnh sửa ${t(product.name)}` : "Thêm sản phẩm"}
        </h2>
        <Button
          type="button"
          variant="outline"
          disabled={busy}
          onClick={() => {
            if (confirmLeave()) onCancel();
          }}
        >
          <ArrowLeft aria-hidden="true" /> Về danh sách
        </Button>
      </div>
      <form
        className="admin-form admin-product-form"
        aria-busy={busy}
        onChange={() => setTyped(true)}
        ref={form}
        onSubmit={(event) => {
          if (blocked(event)) return;
          const form = event.currentTarget;
          const data = new FormData(form);
          const file = (
            form.elements.namedItem("image") as HTMLInputElement | null
          )?.files?.[0];
          const formValue = (name: string) =>
            String(data.get(name) ?? "").trim();
          void run(async () => {
            const name = formValue("name");
            const collection = formValue("collection");
            const alt = formValue("imageAlt");

            const chart = cleanSizeChart(accessory ? savedSizes : sizes);
            setSizeProblems(chart.problems);
            if (chart.problems.length) {
              const input = form.elements.namedItem(
                sizeInputName(chart.problems[0]),
              );
              if (input instanceof HTMLElement) input.focus();
              throw new Error(
                "Bảng size có ô chưa đúng. Sửa ô được đánh dấu rồi lưu lại.",
              );
            }
            // An untouched copy of the sample is still the sample.
            const sizeChart = sameSizeCharts(chart.rows, sampleSizeChart)
              ? []
              : chart.rows;
            const sizesChanged = !sameSizeCharts(sizeChart, savedSizes);

            const checked = checkDetails(
              accessory,
              savedDetails,
              details,
              sizesChanged,
            );
            setInvalidDetails(checked.invalid);
            if (checked.invalid.length) {
              const input = form.elements.namedItem(
                detailInputName(checked.invalid[0]),
              );
              if (input instanceof HTMLElement) input.focus();
              throw new Error(
                "Có ô kích thước hoặc chất liệu chưa đúng. Sửa ô được đánh dấu rồi lưu lại.",
              );
            }

            const slug = existing ? product.slug : formValue("slug");
            const retainedUrls = additionalPhotos.map(({ url }) => url);
            if (!file?.size) retainedUrls.push(coverImage);
            if (
              retainedUrls.some(
                (url) =>
                  isProductPhotoUrl(url) && !isProductPhotoUrl(url, slug),
              )
            ) {
              throw new Error(
                "Đường dẫn đã đổi sau khi tải ảnh. Dùng lại đường dẫn cũ, hoặc bỏ ảnh đã tải rồi tải lại.",
              );
            }

            let image = coverImage;
            if (file?.size) {
              if (
                uploaded.current?.file !== file ||
                uploaded.current.slug !== slug
              )
                uploaded.current = {
                  file,
                  slug,
                  url: await upload(() =>
                    uploadProductImage(file, session.csrfToken, slug),
                  ),
                };
              if (currentSlug() !== slug)
                throw new Error("Đường dẫn vừa thay đổi. Vui lòng lưu lại.");
              image = uploaded.current.url;
            }
            const value: ManagedProduct = {
              slug,
              name,
              description,
              collection,
              image,
              imageAlt: alt,
              additionalPhotos: additionalPhotos.map(({ url, alt }) => ({
                url,
                alt: alt.trim(),
              })),
              price: Number(data.get("price")),
              rentalDays,
              quantity: Number(data.get("quantity")),
              category: formValue("category"),
              visibility: formValue(
                "visibility",
              ) as ManagedProduct["visibility"],
              // An occasion newer than the loaded list has no box here. Keep it
              // rather than drop it unseen; a damaged product is cleaned up.
              occasions: [
                ...(data.getAll("occasions") as string[]),
                ...product.occasions.filter(
                  (id) =>
                    !product.needsRepair &&
                    !occasions.some((occasion) => occasion.id === id),
                ),
              ],
              version: product.version,
              ...(checked.details && { details: checked.details }),
              ...(sizesChanged && { sizeChart }),
            };
            await api.call("admin.products.save", {
              product: value,
              idempotencyKey: requestKey(value),
            });
            onSaved();
          });
        }}
      >
        {product.needsRepair && (
          <p className="admin-warning" role="note">
            Sản phẩm này đang ẩn với khách vì danh mục, dịp sử dụng hoặc ảnh
            không hợp lệ. Bổ sung rồi lưu lại để hiển thị.
          </p>
        )}
        <div className="admin-stacked">
          <fieldset className="admin-surface">
            <legend>Thông tin</legend>
            <label>
              Tên sản phẩm
              <input
                name="name"
                defaultValue={product.name}
                required
                maxLength={100}
                onChange={(event) => {
                  // Photos sent, or being sent, belong to the current path.
                  const sent = busy || additionalPhotos.length || coverImage;
                  if (!existing && !pathTyped && !sent)
                    setPath(pathFrom(event.target.value));
                }}
              />
            </label>
            <AdminRichText
              label="Mô tả sản phẩm"
              hint="Kiểu dáng, điểm nổi bật, phụ kiện đi kèm. Dòng trống dư được bỏ khi lưu."
              value={description}
              onChange={(value) => {
                setTyped(true);
                setDescription(value);
              }}
            />
            <div className="admin-field-row">
              <label>
                Danh mục
                <select
                  name="category"
                  onChange={(event) => setCategory(event.target.value)}
                  defaultValue={
                    categories.some(({ id }) => id === product.category)
                      ? product.category
                      : ""
                  }
                  required
                >
                  <option value="" disabled>
                    Chọn danh mục
                  </option>
                  {categories.map(({ id, name }) => (
                    <option key={id} value={id}>
                      {name}
                    </option>
                  ))}
                </select>
              </label>
              <label>
                Bộ sưu tập
                <input
                  name="collection"
                  defaultValue={product.collection}
                  required
                  maxLength={100}
                />
              </label>
            </div>
            <div role="group" aria-labelledby="admin-product-occasions">
              <p id="admin-product-occasions" className="admin-group-label">
                Phù hợp với dịp
              </p>
              <div className="admin-choices">
                {occasions.map(({ id, name }) => (
                  <label key={id} className="admin-check">
                    <input
                      name="occasions"
                      value={id}
                      type="checkbox"
                      defaultChecked={product.occasions.includes(id)}
                    />
                    {name}
                  </label>
                ))}
                {!occasions.length && "Chưa có dịp mặc."}
              </div>
            </div>
          </fieldset>
          {!accessory && (
            <AdminSizeChart
              ready={sizesReady}
              rows={sizes}
              problems={sizeProblems}
              onChange={(next) => {
                setTyped(true);
                setSizes(next);
                // Marks belong to rows; a box that was just changed is not wrong yet.
                setSizeProblems((problems) =>
                  next.length === sizes.length
                    ? problems.filter(
                        ({ row, name }) => next[row][name] === sizes[row][name],
                      )
                    : [],
                );
              }}
            />
          )}
          <ProductDetailFields
            accessory={accessory}
            ready={detailsReady}
            value={details}
            invalid={invalidDetails}
            onChange={(next) => {
              setDetails(next);
              // A box that was just changed is not wrong until the next check.
              setInvalidDetails((names) =>
                names.filter((name) => next[name] === details[name]),
              );
            }}
          />
          <fieldset className="admin-surface" disabled={busy}>
            <legend>Ảnh</legend>
            <small id="admin-product-photo-hint">
              Ảnh JPEG, PNG hoặc WebP, mỗi ảnh tối đa 4 MB. Tối đa{" "}
              {maxProductPhotos} ảnh. Khách xem được mọi ảnh ở trang sản phẩm,
              theo thứ tự dưới đây. Mô tả ảnh phụ được điền sẵn, bạn sửa lại cho
              đúng ảnh.
            </small>
            <div className="admin-photo-row" data-cover>
              {preview ? (
                <FashionImage
                  src={preview}
                  alt={imageAlt || "Xem trước ảnh sản phẩm"}
                  width={240}
                  height={300}
                  unoptimized
                />
              ) : (
                <span className="admin-photo-empty">Chưa có ảnh</span>
              )}
              <div className="admin-stacked">
                <strong>Ảnh đại diện</strong>
                <label className="admin-upload">
                  <ImagePlus aria-hidden="true" />
                  {preview ? "Đổi ảnh đại diện" : "Chọn ảnh đại diện"}
                  <input
                    className="sr-only"
                    name="image"
                    type="file"
                    accept="image/jpeg,image/png,image/webp"
                    required={!coverImage}
                    disabled={busy}
                    aria-describedby="admin-product-photo-hint"
                    onChange={(event) => {
                      const file = event.target.files?.[0];
                      uploaded.current = null;
                      setLocalPreview(file ? URL.createObjectURL(file) : "");
                    }}
                  />
                </label>
                <label>
                  Mô tả ảnh đại diện
                  <input
                    name="imageAlt"
                    value={imageAlt}
                    onChange={(event) => setImageAlt(event.target.value)}
                    required
                    maxLength={200}
                    placeholder="Ví dụ: Đầm hoa hồng nhạt, dáng dài"
                    aria-describedby="admin-product-alt-hint"
                  />
                  <small id="admin-product-alt-hint">
                    Một câu tả ảnh, dành cho khách dùng trình đọc màn hình hoặc
                    khi ảnh không tải được.
                  </small>
                </label>
              </div>
            </div>
            {additionalPhotos.map((photo, index) => (
              <div className="admin-photo-row" data-extra-photo key={photo.url}>
                <FashionImage
                  src={photo.url}
                  alt={photo.alt}
                  width={160}
                  height={200}
                  unoptimized
                />
                <div className="admin-stacked">
                  <label>
                    Mô tả ảnh phụ {index + 1}
                    <input
                      required
                      maxLength={200}
                      value={photo.alt}
                      onChange={(event) => {
                        const alt = event.target.value;
                        setAdditionalPhotos(
                          additionalPhotos.map((item, i) =>
                            i === index ? { ...item, alt } : item,
                          ),
                        );
                      }}
                    />
                  </label>
                  <div className="admin-action-group">
                    <Button
                      type="button"
                      variant="outline"
                      disabled={!!localPreview}
                      onClick={() => {
                        setAdditionalPhotos(
                          additionalPhotos.flatMap((item, i) =>
                            i === index
                              ? coverImage
                                ? [{ url: coverImage, alt: imageAlt }]
                                : []
                              : [item],
                          ),
                        );
                        setCoverImage(photo.url);
                        setImageAlt(photo.alt);
                      }}
                    >
                      Dùng làm ảnh đại diện
                    </Button>
                    <Button
                      type="button"
                      variant="outline"
                      data-photo-action
                      aria-label={`Đưa ảnh phụ ${index + 1} lên trước`}
                      disabled={index === 0}
                      onClick={() => movePhoto(index, -1)}
                    >
                      <ArrowUp aria-hidden="true" />
                    </Button>
                    <Button
                      type="button"
                      variant="outline"
                      data-photo-action
                      aria-label={`Đưa ảnh phụ ${index + 1} ra sau`}
                      disabled={index === additionalPhotos.length - 1}
                      onClick={() => movePhoto(index, 1)}
                    >
                      <ArrowDown aria-hidden="true" />
                    </Button>
                    <Button
                      type="button"
                      variant="outline"
                      data-photo-action
                      aria-label={`Bỏ ảnh phụ ${index + 1}`}
                      onClick={() => {
                        setAdditionalPhotos(
                          additionalPhotos.filter((_, i) => i !== index),
                        );
                        focusPhoto(
                          Math.min(index, additionalPhotos.length - 2),
                          2,
                        );
                      }}
                    >
                      <Trash2 aria-hidden="true" />
                    </Button>
                  </div>
                </div>
              </div>
            ))}
            {localPreview && additionalPhotos.length > 0 && (
              <small>
                Bạn vừa chọn ảnh đại diện mới. Lưu sản phẩm rồi mới dùng ảnh phụ
                làm ảnh đại diện được.
              </small>
            )}
            {photosLeft > 0 && (
              <>
                <label
                  className="admin-upload"
                  data-locked={photoLock !== "" || undefined}
                >
                  <Plus aria-hidden="true" />
                  Thêm ảnh phụ
                  <input
                    className="sr-only"
                    type="file"
                    multiple
                    data-add-photo
                    accept="image/jpeg,image/png,image/webp"
                    aria-disabled={photoLock !== "" || undefined}
                    aria-describedby={`${photoLock && "admin-product-photo-lock "}admin-product-photo-hint`}
                    onClick={(event) => {
                      if (photoLock) event.preventDefault();
                    }}
                    onChange={(event) => {
                      const files = [...(event.target.files ?? [])];
                      event.target.value = "";
                      if (photoLock || !files.length) return;
                      void run(() => addPhotos(files));
                    }}
                  />
                </label>
                <LockReason id="admin-product-photo-lock">
                  {photoLock}
                </LockReason>
              </>
            )}
          </fieldset>
        </div>
        <div className="admin-stacked">
          <fieldset className="admin-surface">
            <legend>Giá thuê và số lượng</legend>
            <label>
              {rentalDays === 1
                ? "Giá thuê một ngày (đồng)"
                : `Giá thuê cho ${rentalDays} ngày (đồng)`}
              <input
                ref={priceInput}
                name="price"
                type="number"
                inputMode="numeric"
                min={1}
                max={2147483647}
                value={price}
                onChange={(event) => setPrice(event.target.value)}
                required
                aria-describedby="admin-product-price-example"
              />
            </label>
            <small id="admin-product-price-example">
              {priceExample(Number(price), rentalDays)}
            </small>
            {rentalDays > 1 && (
              <>
                <p>
                  Giá này đang cho {rentalDays} ngày. Shop nay tính giá theo một
                  ngày. Khi đổi, bạn nhập lại giá mới.
                </p>
                <Button
                  type="button"
                  variant="outline"
                  disabled={busy}
                  onClick={() => {
                    setTyped(true);
                    setRentalDays(1);
                    setPrice("");
                    priceInput.current?.focus();
                  }}
                >
                  Đổi sang giá một ngày
                </Button>
              </>
            )}
            <label>
              Shop có mấy món
              <input
                name="quantity"
                type="number"
                inputMode="numeric"
                min={0}
                max={100}
                defaultValue={product.quantity}
                required
              />
            </label>
          </fieldset>
          <fieldset className="admin-surface">
            <legend>Trang sản phẩm</legend>
            <label>
              Trạng thái
              <select name="visibility" defaultValue={product.visibility}>
                <option value="draft">Ẩn, khách không thấy</option>
                <option value="published">Hiển thị cho khách</option>
              </select>
            </label>
            <label>
              Đường dẫn
              <input
                name="slug"
                ref={slugInput}
                value={path}
                readOnly={existing}
                required
                maxLength={80}
                pattern="[a-z0-9]+(-[a-z0-9]+)*"
                title="Chữ thường không dấu, số và dấu gạch ngang"
                aria-describedby="admin-product-slug-hint"
                onChange={(event) => {
                  setPath(event.target.value);
                  setPathTyped(event.target.value !== "");
                }}
              />
              <small id="admin-product-slug-hint">
                {existing
                  ? "Địa chỉ trang của sản phẩm, không đổi được sau khi tạo."
                  : "Địa chỉ trang của sản phẩm, tự điền theo tên. Chỉ dùng chữ thường không dấu, số và dấu gạch ngang."}
              </small>
            </label>
          </fieldset>
        </div>
        <div className="admin-form-actions">
          {error && <p role="alert">{t(error)}</p>}
          <LockableButton {...saveButton} disabled={busy}>
            {busy ? "Đang lưu…" : "Lưu sản phẩm"}
          </LockableButton>
        </div>
      </form>
    </section>
  );
}
