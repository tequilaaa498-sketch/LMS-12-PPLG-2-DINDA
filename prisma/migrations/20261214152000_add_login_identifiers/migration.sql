ALTER TABLE `User`
    ADD COLUMN `nik` VARCHAR(191) NULL,
    ADD COLUMN `nis` VARCHAR(191) NULL;

CREATE UNIQUE INDEX `User_nik_key` ON `User`(`nik`);
CREATE UNIQUE INDEX `User_nis_key` ON `User`(`nis`);
