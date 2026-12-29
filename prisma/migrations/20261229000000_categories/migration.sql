-- Additive: the product categories and occasions the shop manages. No existing table or
-- row changes. `Product.category` and `Product.occasions` keep the ids, so the ids that
-- are already stored there stay valid.
-- CreateEnum
CREATE TYPE "CategoryKind" AS ENUM ('category', 'occasion');

-- CreateTable
CREATE TABLE "Category" (
    "id" VARCHAR(80) NOT NULL,
    "kind" "CategoryKind" NOT NULL,
    "name" VARCHAR(40) NOT NULL,
    "accessory" BOOLEAN NOT NULL DEFAULT false,
    "position" INTEGER NOT NULL,
    "version" INTEGER NOT NULL DEFAULT 1,
    "createdAt" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMPTZ(3) NOT NULL,

    CONSTRAINT "Category_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE UNIQUE INDEX "Category_kind_name_key" ON "Category"("kind", "name");

-- Rules the server checks as well
ALTER TABLE "Category" ADD CONSTRAINT "category_values" CHECK (btrim("name") <> '' AND "position" >= 0 AND "version" > 0 AND ("kind" = 'category' OR NOT "accessory"));

-- The lists that were written in the code
INSERT INTO "Category" ("id", "kind", "name", "accessory", "position", "updatedAt") VALUES
    ('Dresses', 'category', 'Váy', false, 0, CURRENT_TIMESTAMP),
    ('Sets', 'category', 'Đồ bộ', false, 1, CURRENT_TIMESTAMP),
    ('Tops', 'category', 'Áo', false, 2, CURRENT_TIMESTAMP),
    ('Outerwear', 'category', 'Áo khoác', false, 3, CURRENT_TIMESTAMP),
    ('Accessories', 'category', 'Phụ kiện', true, 4, CURRENT_TIMESTAMP),
    ('Date night', 'occasion', 'Hẹn hò', false, 0, CURRENT_TIMESTAMP),
    ('Wedding guest', 'occasion', 'Dự tiệc cưới', false, 1, CURRENT_TIMESTAMP),
    ('Party', 'occasion', 'Dự tiệc', false, 2, CURRENT_TIMESTAMP),
    ('Vacation', 'occasion', 'Du lịch', false, 3, CURRENT_TIMESTAMP),
    ('Weekend', 'occasion', 'Cuối tuần', false, 4, CURRENT_TIMESTAMP);
