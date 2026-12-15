CREATE TABLE "test_attempts" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"test_id" uuid NOT NULL,
	"child_id" uuid NOT NULL,
	"started_at" timestamp with time zone DEFAULT now() NOT NULL,
	"submitted_at" timestamp with time zone,
	"score_halves" integer,
	"max_score" integer NOT NULL,
	"answers" jsonb
);
--> statement-breakpoint
CREATE TABLE "weekly_tests" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"child_id" uuid NOT NULL,
	"week_start" text NOT NULL,
	"covered_until" text NOT NULL,
	"questions" jsonb NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
ALTER TABLE "children" ADD COLUMN "test_question_count" integer DEFAULT 20 NOT NULL;--> statement-breakpoint
ALTER TABLE "test_attempts" ADD CONSTRAINT "test_attempts_test_id_weekly_tests_id_fk" FOREIGN KEY ("test_id") REFERENCES "public"."weekly_tests"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "test_attempts" ADD CONSTRAINT "test_attempts_child_id_children_id_fk" FOREIGN KEY ("child_id") REFERENCES "public"."children"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "weekly_tests" ADD CONSTRAINT "weekly_tests_child_id_children_id_fk" FOREIGN KEY ("child_id") REFERENCES "public"."children"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
CREATE INDEX "test_attempts_child_idx" ON "test_attempts" USING btree ("child_id","started_at");--> statement-breakpoint
CREATE INDEX "test_attempts_test_idx" ON "test_attempts" USING btree ("test_id");--> statement-breakpoint
CREATE UNIQUE INDEX "test_attempts_one_open_idx" ON "test_attempts" USING btree ("test_id") WHERE submitted_at is null;--> statement-breakpoint
CREATE UNIQUE INDEX "weekly_tests_child_week_idx" ON "weekly_tests" USING btree ("child_id","week_start","covered_until");