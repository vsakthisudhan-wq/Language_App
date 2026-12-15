import {
  boolean,
  index,
  integer,
  jsonb,
  pgTable,
  primaryKey,
  text,
  timestamp,
  uniqueIndex,
  uuid,
} from "drizzle-orm/pg-core";
import { sql } from "drizzle-orm";
import type { TestAnswer, TestQuestion } from "../learning/weekly-types";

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
    /** Questions in a weekly test (parent setting). */
    testQuestionCount: integer("test_question_count").notNull().default(20),
    /**
     * Parent opt-in: speaking practice may use the browser's speech recognition
     * (Chrome sends the voice to Google, Safari to Apple). Off by default.
     */
    speechRecognition: boolean("speech_recognition").notNull().default(false),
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

/**
 * Weekly tests per child and week (Monday, child's local date). The questions
 * and answer keys are saved when the test is first made and never changed, so
 * old results stay exact even if the content files change.
 */
export const weeklyTests = pgTable(
  "weekly_tests",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    childId: uuid("child_id")
      .notNull()
      .references(() => children.id, { onDelete: "cascade" }),
    /** Monday of the tested week (YYYY-MM-DD, child's local date). */
    weekStart: text("week_start").notNull(),
    /** Last local date whose practice was included (the test is made from practice up to then). */
    coveredUntil: text("covered_until").notNull(),
    questions: jsonb("questions").$type<TestQuestion[]>().notNull(),
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
  },
  // A test made mid-week covers practice up to that day; a later start that week makes a new
  // version (with more content) instead of changing the saved one.
  (t) => [uniqueIndex("weekly_tests_child_week_idx").on(t.childId, t.weekStart, t.coveredUntil)],
);

/** Each try at a weekly test. Submitting is one-way (submitted_at is set once). */
export const testAttempts = pgTable(
  "test_attempts",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    testId: uuid("test_id")
      .notNull()
      .references(() => weeklyTests.id, { onDelete: "cascade" }),
    childId: uuid("child_id")
      .notNull()
      .references(() => children.id, { onDelete: "cascade" }),
    startedAt: timestamp("started_at", { withTimezone: true }).notNull().defaultNow(),
    submittedAt: timestamp("submitted_at", { withTimezone: true }),
    /** Score in half points (an accent-only or article mistake earns half a point). */
    scoreHalves: integer("score_halves"),
    maxScore: integer("max_score").notNull(),
    answers: jsonb("answers").$type<TestAnswer[]>(),
  },
  (t) => [
    index("test_attempts_child_idx").on(t.childId, t.startedAt),
    index("test_attempts_test_idx").on(t.testId),
    // At most one unfinished try per test (two clicks on "Start" can't make two).
    uniqueIndex("test_attempts_one_open_idx").on(t.testId).where(sql`submitted_at is null`),
  ],
);
