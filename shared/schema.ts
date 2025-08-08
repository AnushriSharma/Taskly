import { sql, relations } from "drizzle-orm";
import { pgTable, text, varchar, integer, timestamp, boolean, AnyPgColumn } from "drizzle-orm/pg-core";
import { createInsertSchema } from "drizzle-zod";
import { z } from "zod";
import { randomUUID } from 'crypto';

// Enum for priority
const priorityEnum = varchar("priority", { length: 50 }).$type<"low" | "medium" | "high">();

// Enum for status
const statusEnum = varchar("status", { length: 50 }).$type<"not_started" | "in_progress" | "completed" | "submitted">();

export const users = pgTable("users", {
  id: varchar("id").primaryKey().default(sql`gen_random_uuid()`),
  username: text("username").notNull().unique(),
  email: text("email").notNull().unique(),
  password: text("password").notNull(),
  name: text("name").notNull(),
  major: text("major"),
  courseCount: integer("course_count"),
  level: integer("level").notNull().default(1),
  xp: integer("xp").notNull().default(0),
  studyStreak: integer("study_streak").notNull().default(0),
  darkMode: boolean("dark_mode").notNull().default(false),
  createdAt: timestamp("created_at").defaultNow().notNull(),
});

export const courses = pgTable("courses", {
  id: varchar("id").primaryKey().default(sql`gen_random_uuid()`),
  userId: varchar("user_id").notNull().references(() => users.id),
  syllabusId: varchar("syllabus_id"),
  name: text("name").notNull(),
  code: text("code").notNull(),
  color: text("color").notNull().default("#6366F1"),
  totalAssignments: integer("total_assignments").notNull().default(0),
  completedAssignments: integer("completed_assignments").notNull().default(0),
  createdAt: timestamp("created_at").defaultNow().notNull(),
});

export const tasks = pgTable("tasks", {
  id: varchar("id").primaryKey().$defaultFn(() => randomUUID()),
  userId: varchar("user_id").notNull().references(() => users.id, { onDelete: "cascade" }),
  courseId: varchar("course_id").references(() => courses.id, { onDelete: "set null" }),
  syllabusId: varchar("syllabus_id").references(() => syllabi.id, { onDelete: "cascade" }),
  parentTaskId: varchar("parent_task_id").references((): AnyPgColumn => tasks.id, { onDelete: "cascade" }),
  title: varchar("title", { length: 255 }).notNull(),
  description: text("description"),
  taskType: varchar("task_type", { length: 50 }).$type<"assignment" | "test" | "project" | "homework" | "exam" | "quiz" | "other">().notNull().default("other"),
  source: varchar("source", { length: 50 }).$type<"syllabus" | "manual">().notNull().default("manual"),
  dueDate: timestamp("due_date").notNull(),
  priority: varchar("priority", { length: 50 }).$type<"low" | "medium" | "high">().notNull().default("medium"),
  status: varchar("status", { length: 50 }).$type<"not_started" | "in_progress" | "completed" | "submitted">().notNull().default("not_started"),
  xpReward: integer("xp_reward").notNull().default(15),
  createdAt: timestamp("created_at").defaultNow().notNull(),
  completedAt: timestamp("completed_at"),
});

export const achievements = pgTable("achievements", {
  id: varchar("id").primaryKey().default(sql`gen_random_uuid()`),
  userId: varchar("user_id").notNull().references(() => users.id),
  type: text("type").notNull(), // week_warrior, streak_master, level_up, etc.
  title: text("title").notNull(),
  description: text("description").notNull(),
  icon: text("icon").notNull().default("fas fa-trophy"),
  xpAwarded: integer("xp_awarded").notNull().default(0),
  unlockedAt: timestamp("unlocked_at").defaultNow().notNull(),
});

export const syllabi = pgTable("syllabi", {
  id: varchar("id").primaryKey().default(sql`gen_random_uuid()`),
  userId: varchar("user_id").notNull().references(() => users.id),
  courseId: varchar("course_id"),
  filename: text("filename").notNull(),
  content: text("content").notNull(),
  parsedData: text("parsed_data"), // JSON string of extracted assignments
  uploadedAt: timestamp("uploaded_at").defaultNow().notNull(),
});

export const notifications = pgTable("notifications", {
  id: varchar("id").primaryKey().default(sql`gen_random_uuid()`),
  userId: varchar("user_id").notNull().references(() => users.id),
  taskId: varchar("task_id").references(() => tasks.id),
  title: text("title").notNull(),
  message: text("message").notNull(),
  type: text("type").notNull().default("info"), // info, warning, success, error
  read: boolean("read").notNull().default(false),
  createdAt: timestamp("created_at").defaultNow().notNull(),
});

// Relations
export const usersRelations = relations(users, ({ many }) => ({
  courses: many(courses),
  tasks: many(tasks),
  achievements: many(achievements),
  syllabi: many(syllabi),
  notifications: many(notifications),
}));

export const coursesRelations = relations(courses, ({ one, many }) => ({
  user: one(users, {
    fields: [courses.userId],
    references: [users.id],
  }),
  tasks: many(tasks),
  syllabi: many(syllabi),
}));

export const tasksRelations = relations(tasks, ({ one, many }) => ({
  user: one(users, {
    fields: [tasks.userId],
    references: [users.id],
  }),
  course: one(courses, {
    fields: [tasks.courseId],
    references: [courses.id],
  }),
  syllabus: one(syllabi, {
    fields: [tasks.syllabusId],
    references: [syllabi.id],
  }),
  parentTask: one(tasks, {
    fields: [tasks.parentTaskId],
    references: [tasks.id],
    relationName: "parentSubtask",
  }),
  subtasks: many(tasks, {
    relationName: "parentSubtask",
  }),
  notifications: many(notifications),
}));

export const achievementsRelations = relations(achievements, ({ one }) => ({
  user: one(users, {
    fields: [achievements.userId],
    references: [users.id],
  }),
}));

export const syllabiRelations = relations(syllabi, ({ one }) => ({
  user: one(users, {
    fields: [syllabi.userId],
    references: [users.id],
  }),
  course: one(courses, {
    fields: [syllabi.courseId],
    references: [courses.id],
  }),
}));

export const notificationsRelations = relations(notifications, ({ one }) => ({
  user: one(users, {
    fields: [notifications.userId],
    references: [users.id],
  }),
  task: one(tasks, {
    fields: [notifications.taskId],
    references: [tasks.id],
  }),
}));

// Insert schemas
export const insertUserSchema = createInsertSchema(users).omit({
  id: true,
  createdAt: true,
});

export const insertCourseSchema = createInsertSchema(courses).omit({
  id: true,
  createdAt: true,
});

export const insertSyllabusSchema = createInsertSchema(syllabi).omit({
  id: true,
  uploadedAt: true,
});

export const insertTaskSchema = createInsertSchema(tasks).omit({
  id: true,
  createdAt: true,
  completedAt: true,
});

export const insertAchievementSchema = createInsertSchema(achievements).omit({
  id: true,
  unlockedAt: true,
});

export const insertNotificationSchema = createInsertSchema(notifications).omit({
  id: true,
  createdAt: true,
});

// Types
export type User = typeof users.$inferSelect;
export type Course = typeof courses.$inferSelect;
export type Task = typeof tasks.$inferSelect;
export type Achievement = typeof achievements.$inferSelect;
export type Syllabus = typeof syllabi.$inferSelect;
export type Notification = typeof notifications.$inferSelect;

export type InsertUser = z.infer<typeof insertUserSchema>;
export type InsertCourse = z.infer<typeof insertCourseSchema>;
export type InsertTask = z.infer<typeof insertTaskSchema>;
export type InsertAchievement = z.infer<typeof insertAchievementSchema>;
export type InsertSyllabus = z.infer<typeof insertSyllabusSchema>;
export type InsertNotification = z.infer<typeof insertNotificationSchema>;

// Add foreign key constraints after all tables are defined
// This is needed to avoid circular reference issues during table creation