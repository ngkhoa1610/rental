-- Additive: measurements, material and care, at most one row per product. No existing table or row changes.
-- CreateTable
CREATE TABLE "ProductDetail" (
    "productId" TEXT NOT NULL,
    "sizeLabel" VARCHAR(30),
    "bust" VARCHAR(15),
    "waist" VARCHAR(15),
    "hips" VARCHAR(15),
    "length" VARCHAR(15),
    "material" VARCHAR(200),
    "care" VARCHAR(500),

    CONSTRAINT "ProductDetail_pkey" PRIMARY KEY ("productId")
);

-- AddForeignKey
ALTER TABLE "ProductDetail" ADD CONSTRAINT "ProductDetail_productId_fkey" FOREIGN KEY ("productId") REFERENCES "Product"("id") ON DELETE CASCADE ON UPDATE CASCADE;
