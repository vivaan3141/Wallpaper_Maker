import { integer, sqliteTable, text } from "drizzle-orm/sqlite-core";

export const wallpapers = sqliteTable("wallpapers", {
  id: integer("id").primaryKey({ autoIncrement: true }),
  title: text("title").notNull(),
  kind: text("kind", { enum: ["ai", "template"] }).notNull(),
  prompt: text("prompt").notNull().default(""),
  style: text("style").notNull().default(""),
  sizeLabel: text("size_label").notNull().default(""),
  blobKey: text("blob_key"),
  configJson: text("config_json").notNull().default("{}"),
  createdAt: integer("created_at", { mode: "timestamp_ms" })
    .notNull()
    .$defaultFn(() => new Date()),
});
