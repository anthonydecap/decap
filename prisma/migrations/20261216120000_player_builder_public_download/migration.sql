-- "Build your DecapPlayer" (licence features per player, paid via Stripe Checkout) and the
-- public download of the free DecapPlayer (Tony, 2026-12-16).

-- AlterEnum
ALTER TYPE "CartItemType" ADD VALUE 'PLAYER_FEATURES';

-- AlterEnum
ALTER TYPE "SoftwareDownloadSource" ADD VALUE 'PUBLIC_PAGE';

-- AlterTable
ALTER TABLE "Order" ADD COLUMN     "stripeCheckoutSessionId" TEXT;

-- AlterTable
ALTER TABLE "OrderItem" ADD COLUMN     "playerFeatures" TEXT[] DEFAULT ARRAY[]::TEXT[];

-- AlterTable: deliberate exception to C7 rule 4, off unless staff turn it on per product.
ALTER TABLE "SoftwareProduct" ADD COLUMN     "publicDownload" BOOLEAN NOT NULL DEFAULT false;

-- AlterTable: anonymous downloads of a publicDownload product have no customer.
ALTER TABLE "SoftwareDownload" ALTER COLUMN "customerId" DROP NOT NULL;

-- AlterTable
ALTER TABLE "PlayerLicenseOrder" ADD COLUMN     "features" TEXT[] DEFAULT ARRAY[]::TEXT[];

-- CreateIndex
CREATE UNIQUE INDEX "Order_stripeCheckoutSessionId_key" ON "Order"("stripeCheckoutSessionId");

-- Last line of defence on values that end up in a licence (decaplic --features): lowercase
-- letters, digits and dashes, no "base" (implicit).
ALTER TABLE "PlayerLicenseOrder" ADD CONSTRAINT "PlayerLicenseOrder_features_format"
  CHECK (array_to_string("features", ' ') ~ '^([a-z0-9][a-z0-9-]{0,39}( |$))*$' AND NOT ('base' = ANY("features")));
ALTER TABLE "OrderItem" ADD CONSTRAINT "OrderItem_playerFeatures_format"
  CHECK (array_to_string("playerFeatures", ' ') ~ '^([a-z0-9][a-z0-9-]{0,39}( |$))*$');
