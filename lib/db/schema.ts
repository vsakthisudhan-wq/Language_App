import {
  boolean,
  index,
  integer,
  pgTable,
  primaryKey,
  text,
  timestamp,
  uuid,
} from "drizzle-orm/pg-core";

/** The parent account. Only the parent signs in; the child never needs an email. */
export const parents = pgTable("parents", {
  id: uuid("id").primaryKey().defaultRandom(),
  email: text("email").notNull().unique(),
  passwordHash: text("password_hash").notNull(),
  /** PIN that unlocks parent mode from child mode (hashed like a password). */
  pinHash: text("pin_hash").notNull(),
  failedLogins: integer("failed_logins").notNull().default(0),
  lockedUntil: timestamp("locked_until", { withTimezone: true }),
  createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
});

/**
 * Sign-in sessions. The cookie holds a random token; only its SHA-256 is stored here.
 * mode = "parent" (full access) or "child" (learning pages only, PIN to leave).
 */
export const authSessions = pgTable(
  "auth_sessions",
  {
    id: text("id").primaryKey(),
    parentId: uuid("parent_id")
      .notNull()
      .references(() => parents.id, { onDelete: "cascade" }),
    mode: text("mode", { enum: ["parent", "child"] }).notNull().default("parent"),
    pinFailures: integer("pin_failures").notNull().default(0),
    pinLockedUntil: timestamp("pin_locked_until", { withTimezone: true }),
    expiresAt: timestamp("expires_at", { withTimezone: true }).notNull(),
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (t) => [index("auth_sessions_parent_idx").on(t.parentId)],
);

/** The child's learning profile: a first name or nickname only. */
export const children = pgTable(
  "children",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    parentId: uuid("parent_id")
      .notNull()
      .references(() => parents.id, { onDelete: "cascade" }),
    displayName: text("display_name").notNull(),
    /** IANA time zone used for "today" and weekly boundaries. */
    timeZone: text("time_zone").notNull().default("America/Toronto"),
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (t) => [index("children_parent_idx").on(t.parentId)],
);

/**
 * Every answer the child gives (flashcards and typed exercises). The prompt and
 * expected answer are copied in, so history stays readable after content edits.
 */
export const attempts = pgTable(
  "attempts",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    childId: uuid("child_id")
      .notNull()
      .references(() => children.id, { onDelete: "cascade" }),
    /** Content item, e.g. "vocab:fam-mere" or "sentence:fam-s1". */
    itemKey: text("item_key").notNull(),
    topicId: text("topic_id").notNull(),
    exerciseType: text("exercise_type").notNull(),
    prompt: text("prompt").notNull(),
    expected: text("expected").notNull(),
    givenAnswer: text("given_answer").notNull(),
    correct: boolean("correct").notNull(),
    errorKind: text("error_kind"),
    /** The child's local calendar date (YYYY-MM-DD) when the answer was given. */
    localDate: text("local_date").notNull(),
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (t) => [
    index("attempts_child_date_idx").on(t.childId, t.localDate),
    index("attempts_child_item_idx").on(t.childId, t.itemKey),
  ],
);

/** Spaced-repetition state per child and item (Leitner boxes 1-5). */
export const itemProgress = pgTable(
  "item_progress",
  {
    childId: uuid("child_id")
      .notNull()
      .references(() => children.id, { onDelete: "cascade" }),
    itemKey: text("item_key").notNull(),
    topicId: text("topic_id").notNull(),
    box: integer("box").notNull().default(1),
    timesSeen: integer("times_seen").notNull().default(0),
    timesCorrect: integer("times_correct").notNull().default(0),
    lastSeenAt: timestamp("last_seen_at", { withTimezone: true }).notNull(),
    dueAt: timestamp("due_at", { withTimezone: true }).notNull(),
  },
  (t) => [
    primaryKey({ columns: [t.childId, t.itemKey] }),
    index("item_progress_due_idx").on(t.childId, t.dueAt),
  ],
);

export const favourites = pgTable(
  "favourites",
  {
    childId: uuid("child_id")
      .notNull()
      .references(() => children.id, { onDelete: "cascade" }),
    itemKey: text("item_key").notNull(),
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (t) => [primaryKey({ columns: [t.childId, t.itemKey] })],
);
