-- Additive: the product categories the shop manages. No existing table or row changes.
-- `Product.category` keeps the id, so the five ids already stored there stay valid.
-- CreateTable
CREATE TABLE "Category" (
    "id" VARCHAR(80) NOT NULL,
    "name" VARCHAR(40) NOT NULL,
    "accessory" BOOLEAN NOT NULL DEFAULT false,
    "position" INTEGER NOT NULL,
    "version" INTEGER NOT NULL DEFAULT 1,
    "createdAt" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMPTZ(3) NOT NULL,

    CONSTRAINT "Category_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE UNIQUE INDEX "Category_name_key" ON "Category"("name");

-- Rules the server checks as well
ALTER TABLE "Category" ADD CONSTRAINT "category_values" CHECK (btrim("name") <> '' AND "position" >= 0 AND "version" > 0);

-- The categories that were written in the code
INSERT INTO "Category" ("id", "name", "accessory", "position", "updatedAt") VALUES
    ('Dresses', 'Váy', false, 0, CURRENT_TIMESTAMP),
    ('Sets', 'Đồ bộ', false, 1, CURRENT_TIMESTAMP),
    ('Tops', 'Áo', false, 2, CURRENT_TIMESTAMP),
    ('Outerwear', 'Áo khoác', false, 3, CURRENT_TIMESTAMP),
    ('Accessories', 'Phụ kiện', true, 4, CURRENT_TIMESTAMP);
