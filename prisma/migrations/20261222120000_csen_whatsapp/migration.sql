-- AlterTable
ALTER TABLE "Member" ADD COLUMN     "csenMember" BOOLEAN NOT NULL DEFAULT false;

-- AlterTable
ALTER TABLE "Enrollment" ADD COLUMN     "whatsappGroup" BOOLEAN NOT NULL DEFAULT false;
