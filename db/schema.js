import { pgTable, serial, text, boolean, timestamp } from "drizzle-orm/pg-core";

export const activityLog = pgTable("activity_log", {
  id: serial().primaryKey(),
  action: text().notNull(),
  details: text().notNull().default(""),
  success: boolean().notNull().default(true),
  createdAt: timestamp("created_at").defaultNow().notNull(),
});
