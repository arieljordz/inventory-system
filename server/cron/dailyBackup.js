import cron from "node-cron";
import { createBackup, BackupTypeEnum } from "../utils/backupUtils.js";

// Back up all collections every day at 2 AM (Manila time)
export const startDailyBackupJob = () => {
  cron.schedule(
    "0 2 * * *",
    async () => {
      console.log("⏰ Running daily backup job...");
      try {
        const manifest = await createBackup({ collections: ["all"], type: BackupTypeEnum.DAILY });
        const total = manifest.collections.reduce((sum, c) => sum + c.count, 0);
        console.log(
          `✅ Daily backup saved to ${manifest.folder} (${manifest.collections.length} collections, ${total} documents)`
        );
      } catch (err) {
        console.error("❌ Daily backup failed:", err.message);
      }
    },
    { timezone: "Asia/Manila" }
  );
};
