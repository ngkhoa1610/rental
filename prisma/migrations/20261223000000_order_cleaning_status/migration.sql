-- Additive: items that came back but still need washing or checking keep holding stock.
ALTER TYPE "RentalStatus" ADD VALUE IF NOT EXISTS 'cleaning' AFTER 'returned';
