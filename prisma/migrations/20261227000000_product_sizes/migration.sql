-- Additive: the size chart of each product, one row per size. No existing table or row changes.
-- CreateTable
CREATE TABLE "ProductSize" (
    "productId" TEXT NOT NULL,
    "position" INTEGER NOT NULL,
    "size" VARCHAR(30) NOT NULL,
    "bust" VARCHAR(15) NOT NULL DEFAULT '',
    "waist" VARCHAR(15) NOT NULL DEFAULT '',
    "hips" VARCHAR(15) NOT NULL DEFAULT '',
    "length" VARCHAR(15) NOT NULL DEFAULT '',

    CONSTRAINT "ProductSize_pkey" PRIMARY KEY ("productId","position")
);

-- AddForeignKey
ALTER TABLE "ProductSize" ADD CONSTRAINT "ProductSize_productId_fkey" FOREIGN KEY ("productId") REFERENCES "Product"("id") ON DELETE CASCADE ON UPDATE CASCADE;
