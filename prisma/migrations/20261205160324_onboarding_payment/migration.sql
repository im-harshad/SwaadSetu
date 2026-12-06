-- AlterTable
ALTER TABLE `Restaurant` ADD COLUMN `onboardingFeeAmount` DECIMAL(10, 2) NOT NULL DEFAULT 1999.00,
    ADD COLUMN `onboardingPaidAt` DATETIME(3) NULL,
    ADD COLUMN `onboardingPaymentNotes` VARCHAR(300) NULL,
    ADD COLUMN `onboardingPaymentRef` VARCHAR(120) NULL,
    ADD COLUMN `onboardingPaymentStatus` ENUM('UNPAID', 'SUBMITTED', 'VERIFIED') NOT NULL DEFAULT 'UNPAID',
    ADD COLUMN `planName` VARCHAR(60) NOT NULL DEFAULT 'SwaadSetu Starter';
