import { MigrateUpArgs, MigrateDownArgs, sql } from '@payloadcms/db-postgres'

export async function up({ db, payload, req }: MigrateUpArgs): Promise<void> {
  await db.execute(sql`
   CREATE TYPE "public"."_locales" AS ENUM('en', 'zh');
  CREATE TYPE "public"."enum_registrations_status" AS ENUM('awaiting_payment', 'paid', 'cancelled');
  CREATE TYPE "public"."enum_registrations_language" AS ENUM('en', 'zh');
  CREATE TYPE "public"."enum_attendance_status" AS ENUM('present', 'late', 'absent');
  CREATE TYPE "public"."enum_seasons_status" AS ENUM('draft', 'published', 'archived');
  CREATE TYPE "public"."enum_performers_role" AS ENUM('dancer', 'singer', 'actor', 'musician', 'director');
  CREATE TYPE "public"."enum_videos_kind" AS ENUM('trailer', 'music', 'bts');
  CREATE TYPE "public"."enum_stars_status" AS ENUM('draft', 'submitted', 'approved', 'rejected');
  CREATE TYPE "public"."enum_stars_written_by" AS ENUM('ai', 'builtin');
  CREATE TYPE "public"."enum_users_role" AS ENUM('organizer', 'leader', 'parent');
  CREATE TYPE "public"."enum_users_preferred_language" AS ENUM('en', 'zh');
  CREATE TABLE "registrations" (
  	"id" serial PRIMARY KEY NOT NULL,
  	"ticket_code" varchar NOT NULL,
  	"status" "enum_registrations_status" DEFAULT 'awaiting_payment' NOT NULL,
  	"camper_id" integer NOT NULL,
  	"camp_id" integer NOT NULL,
  	"guardian_id" integer NOT NULL,
  	"fee" numeric,
  	"paid_at" timestamp(3) with time zone,
  	"consent_photos" boolean,
  	"consent_video" boolean,
  	"waiver_signed_name" varchar,
  	"waiver_signed_at" timestamp(3) with time zone,
  	"waiver_version" varchar,
  	"language" "enum_registrations_language" DEFAULT 'en',
  	"organizer_notes" varchar,
  	"updated_at" timestamp(3) with time zone DEFAULT now() NOT NULL,
  	"created_at" timestamp(3) with time zone DEFAULT now() NOT NULL
  );
  
  CREATE TABLE "campers" (
  	"id" serial PRIMARY KEY NOT NULL,
  	"guardian_id" integer NOT NULL,
  	"first_name" varchar NOT NULL,
  	"last_name" varchar NOT NULL,
  	"full_name" varchar,
  	"date_of_birth" timestamp(3) with time zone NOT NULL,
  	"allergies" varchar,
  	"medical" varchar,
  	"support_needs" varchar,
  	"emergency_contact_name" varchar NOT NULL,
  	"emergency_contact_relationship" varchar,
  	"emergency_contact_phone" varchar NOT NULL,
  	"updated_at" timestamp(3) with time zone DEFAULT now() NOT NULL,
  	"created_at" timestamp(3) with time zone DEFAULT now() NOT NULL
  );
  
  CREATE TABLE "attendance" (
  	"id" serial PRIMARY KEY NOT NULL,
  	"date" varchar NOT NULL,
  	"status" "enum_attendance_status" NOT NULL,
  	"registration_id" integer NOT NULL,
  	"camp_id" integer NOT NULL,
  	"camper_id" integer NOT NULL,
  	"note" varchar,
  	"parent_notified_at" timestamp(3) with time zone,
  	"marked_by_id" integer,
  	"updated_at" timestamp(3) with time zone DEFAULT now() NOT NULL,
  	"created_at" timestamp(3) with time zone DEFAULT now() NOT NULL
  );
  
  CREATE TABLE "seasons" (
  	"id" serial PRIMARY KEY NOT NULL,
  	"year" numeric NOT NULL,
  	"status" "enum_seasons_status" DEFAULT 'draft' NOT NULL,
  	"signup_opens" timestamp(3) with time zone,
  	"signup_closes" timestamp(3) with time zone,
  	"poster_id" integer,
  	"updated_at" timestamp(3) with time zone DEFAULT now() NOT NULL,
  	"created_at" timestamp(3) with time zone DEFAULT now() NOT NULL
  );
  
  CREATE TABLE "seasons_locales" (
  	"name" varchar NOT NULL,
  	"id" serial PRIMARY KEY NOT NULL,
  	"_locale" "_locales" NOT NULL,
  	"_parent_id" integer NOT NULL
  );
  
  CREATE TABLE "camps_schedule_items" (
  	"_order" integer NOT NULL,
  	"_parent_id" varchar NOT NULL,
  	"id" varchar PRIMARY KEY NOT NULL,
  	"start" varchar NOT NULL,
  	"end" varchar
  );
  
  CREATE TABLE "camps_schedule_items_locales" (
  	"activity" varchar NOT NULL,
  	"place" varchar,
  	"id" serial PRIMARY KEY NOT NULL,
  	"_locale" "_locales" NOT NULL,
  	"_parent_id" varchar NOT NULL
  );
  
  CREATE TABLE "camps_schedule" (
  	"_order" integer NOT NULL,
  	"_parent_id" integer NOT NULL,
  	"id" varchar PRIMARY KEY NOT NULL,
  	"day" numeric NOT NULL
  );
  
  CREATE TABLE "camps_schedule_locales" (
  	"theme" varchar,
  	"id" serial PRIMARY KEY NOT NULL,
  	"_locale" "_locales" NOT NULL,
  	"_parent_id" varchar NOT NULL
  );
  
  CREATE TABLE "camps" (
  	"id" serial PRIMARY KEY NOT NULL,
  	"season_id" integer NOT NULL,
  	"start_date" timestamp(3) with time zone NOT NULL,
  	"end_date" timestamp(3) with time zone NOT NULL,
  	"min_age" numeric,
  	"max_age" numeric,
  	"capacity" numeric,
  	"price" numeric,
  	"album_closes_on" timestamp(3) with time zone,
  	"email_parents_when_absent" boolean DEFAULT true,
  	"updated_at" timestamp(3) with time zone DEFAULT now() NOT NULL,
  	"created_at" timestamp(3) with time zone DEFAULT now() NOT NULL
  );
  
  CREATE TABLE "camps_locales" (
  	"name" varchar NOT NULL,
  	"summary" varchar,
  	"location" varchar,
  	"description" jsonb,
  	"id" serial PRIMARY KEY NOT NULL,
  	"_locale" "_locales" NOT NULL,
  	"_parent_id" integer NOT NULL
  );
  
  CREATE TABLE "camps_rels" (
  	"id" serial PRIMARY KEY NOT NULL,
  	"order" integer,
  	"parent_id" integer NOT NULL,
  	"path" varchar NOT NULL,
  	"users_id" integer
  );
  
  CREATE TABLE "updates" (
  	"id" serial PRIMARY KEY NOT NULL,
  	"season_id" integer NOT NULL,
  	"urgent" boolean,
  	"email_families" boolean DEFAULT true,
  	"notified_at" timestamp(3) with time zone,
  	"notified_count" numeric,
  	"updated_at" timestamp(3) with time zone DEFAULT now() NOT NULL,
  	"created_at" timestamp(3) with time zone DEFAULT now() NOT NULL
  );
  
  CREATE TABLE "updates_locales" (
  	"title" varchar NOT NULL,
  	"body" varchar NOT NULL,
  	"id" serial PRIMARY KEY NOT NULL,
  	"_locale" "_locales" NOT NULL,
  	"_parent_id" integer NOT NULL
  );
  
  CREATE TABLE "updates_rels" (
  	"id" serial PRIMARY KEY NOT NULL,
  	"order" integer,
  	"parent_id" integer NOT NULL,
  	"path" varchar NOT NULL,
  	"camps_id" integer
  );
  
  CREATE TABLE "photos" (
  	"id" serial PRIMARY KEY NOT NULL,
  	"camp_id" integer NOT NULL,
  	"caption" varchar,
  	"consent_confirmed" boolean DEFAULT false NOT NULL,
  	"hidden" boolean,
  	"uploaded_by_id" integer,
  	"updated_at" timestamp(3) with time zone DEFAULT now() NOT NULL,
  	"created_at" timestamp(3) with time zone DEFAULT now() NOT NULL,
  	"url" varchar,
  	"thumbnail_u_r_l" varchar,
  	"filename" varchar,
  	"mime_type" varchar,
  	"filesize" numeric,
  	"width" numeric,
  	"height" numeric,
  	"focal_x" numeric,
  	"focal_y" numeric,
  	"sizes_thumb_url" varchar,
  	"sizes_thumb_width" numeric,
  	"sizes_thumb_height" numeric,
  	"sizes_thumb_mime_type" varchar,
  	"sizes_thumb_filesize" numeric,
  	"sizes_thumb_filename" varchar
  );
  
  CREATE TABLE "performers" (
  	"id" serial PRIMARY KEY NOT NULL,
  	"name" varchar NOT NULL,
  	"role" "enum_performers_role" NOT NULL,
  	"photo_id" integer,
  	"order" numeric DEFAULT 0,
  	"active" boolean DEFAULT true,
  	"updated_at" timestamp(3) with time zone DEFAULT now() NOT NULL,
  	"created_at" timestamp(3) with time zone DEFAULT now() NOT NULL
  );
  
  CREATE TABLE "performers_locales" (
  	"bio" varchar,
  	"id" serial PRIMARY KEY NOT NULL,
  	"_locale" "_locales" NOT NULL,
  	"_parent_id" integer NOT NULL
  );
  
  CREATE TABLE "videos" (
  	"id" serial PRIMARY KEY NOT NULL,
  	"url" varchar NOT NULL,
  	"youtube_id" varchar,
  	"kind" "enum_videos_kind" DEFAULT 'music' NOT NULL,
  	"order" numeric DEFAULT 0,
  	"featured" boolean,
  	"updated_at" timestamp(3) with time zone DEFAULT now() NOT NULL,
  	"created_at" timestamp(3) with time zone DEFAULT now() NOT NULL
  );
  
  CREATE TABLE "videos_locales" (
  	"title" varchar NOT NULL,
  	"description" varchar,
  	"id" serial PRIMARY KEY NOT NULL,
  	"_locale" "_locales" NOT NULL,
  	"_parent_id" integer NOT NULL
  );
  
  CREATE TABLE "stars" (
  	"id" serial PRIMARY KEY NOT NULL,
  	"status" "enum_stars_status" DEFAULT 'draft' NOT NULL,
  	"contest_id" integer NOT NULL,
  	"star_name" varchar NOT NULL,
  	"creator_name" varchar NOT NULL,
  	"bio_en" varchar,
  	"bio_zh" varchar,
  	"catchphrase" varchar,
  	"choices" jsonb NOT NULL,
  	"generations" numeric DEFAULT 0,
  	"written_by" "enum_stars_written_by",
  	"parent_consent_at" timestamp(3) with time zone,
  	"guardian_id" integer NOT NULL,
  	"votes" numeric DEFAULT 0,
  	"moderator_note" varchar,
  	"updated_at" timestamp(3) with time zone DEFAULT now() NOT NULL,
  	"created_at" timestamp(3) with time zone DEFAULT now() NOT NULL
  );
  
  CREATE TABLE "votes" (
  	"id" serial PRIMARY KEY NOT NULL,
  	"contest_id" integer NOT NULL,
  	"star_id" integer NOT NULL,
  	"voter_id" integer NOT NULL,
  	"updated_at" timestamp(3) with time zone DEFAULT now() NOT NULL,
  	"created_at" timestamp(3) with time zone DEFAULT now() NOT NULL
  );
  
  CREATE TABLE "contests" (
  	"id" serial PRIMARY KEY NOT NULL,
  	"year" numeric NOT NULL,
  	"entries_open" timestamp(3) with time zone NOT NULL,
  	"entries_close" timestamp(3) with time zone NOT NULL,
  	"voting_opens" timestamp(3) with time zone,
  	"voting_closes" timestamp(3) with time zone,
  	"generations_per_account" numeric DEFAULT 10,
  	"votes_per_account" numeric DEFAULT 3,
  	"results_published" boolean DEFAULT false,
  	"updated_at" timestamp(3) with time zone DEFAULT now() NOT NULL,
  	"created_at" timestamp(3) with time zone DEFAULT now() NOT NULL
  );
  
  CREATE TABLE "contests_locales" (
  	"name" varchar NOT NULL,
  	"theme" varchar,
  	"id" serial PRIMARY KEY NOT NULL,
  	"_locale" "_locales" NOT NULL,
  	"_parent_id" integer NOT NULL
  );
  
  CREATE TABLE "media" (
  	"id" serial PRIMARY KEY NOT NULL,
  	"updated_at" timestamp(3) with time zone DEFAULT now() NOT NULL,
  	"created_at" timestamp(3) with time zone DEFAULT now() NOT NULL,
  	"url" varchar,
  	"thumbnail_u_r_l" varchar,
  	"filename" varchar,
  	"mime_type" varchar,
  	"filesize" numeric,
  	"width" numeric,
  	"height" numeric,
  	"focal_x" numeric,
  	"focal_y" numeric
  );
  
  CREATE TABLE "media_locales" (
  	"alt" varchar NOT NULL,
  	"id" serial PRIMARY KEY NOT NULL,
  	"_locale" "_locales" NOT NULL,
  	"_parent_id" integer NOT NULL
  );
  
  CREATE TABLE "users_sessions" (
  	"_order" integer NOT NULL,
  	"_parent_id" integer NOT NULL,
  	"id" varchar PRIMARY KEY NOT NULL,
  	"created_at" timestamp(3) with time zone,
  	"expires_at" timestamp(3) with time zone NOT NULL
  );
  
  CREATE TABLE "users" (
  	"id" serial PRIMARY KEY NOT NULL,
  	"name" varchar,
  	"phone" varchar,
  	"role" "enum_users_role" DEFAULT 'parent' NOT NULL,
  	"google_id" varchar,
  	"login_token_hash" varchar,
  	"login_token_expires" timestamp(3) with time zone,
  	"login_token_sent_at" timestamp(3) with time zone,
  	"preferred_language" "enum_users_preferred_language" DEFAULT 'en',
  	"updated_at" timestamp(3) with time zone DEFAULT now() NOT NULL,
  	"created_at" timestamp(3) with time zone DEFAULT now() NOT NULL,
  	"email" varchar NOT NULL,
  	"reset_password_token" varchar,
  	"reset_password_expiration" timestamp(3) with time zone,
  	"salt" varchar,
  	"hash" varchar,
  	"reset_password_requested_at" timestamp(3) with time zone,
  	"login_attempts" numeric DEFAULT 0,
  	"lock_until" timestamp(3) with time zone
  );
  
  CREATE TABLE "payload_kv" (
  	"id" serial PRIMARY KEY NOT NULL,
  	"key" varchar NOT NULL,
  	"data" jsonb NOT NULL
  );
  
  CREATE TABLE "payload_locked_documents" (
  	"id" serial PRIMARY KEY NOT NULL,
  	"global_slug" varchar,
  	"updated_at" timestamp(3) with time zone DEFAULT now() NOT NULL,
  	"created_at" timestamp(3) with time zone DEFAULT now() NOT NULL
  );
  
  CREATE TABLE "payload_locked_documents_rels" (
  	"id" serial PRIMARY KEY NOT NULL,
  	"order" integer,
  	"parent_id" integer NOT NULL,
  	"path" varchar NOT NULL,
  	"registrations_id" integer,
  	"campers_id" integer,
  	"attendance_id" integer,
  	"seasons_id" integer,
  	"camps_id" integer,
  	"updates_id" integer,
  	"photos_id" integer,
  	"performers_id" integer,
  	"videos_id" integer,
  	"stars_id" integer,
  	"votes_id" integer,
  	"contests_id" integer,
  	"media_id" integer,
  	"users_id" integer
  );
  
  CREATE TABLE "payload_preferences" (
  	"id" serial PRIMARY KEY NOT NULL,
  	"key" varchar,
  	"value" jsonb,
  	"updated_at" timestamp(3) with time zone DEFAULT now() NOT NULL,
  	"created_at" timestamp(3) with time zone DEFAULT now() NOT NULL
  );
  
  CREATE TABLE "payload_preferences_rels" (
  	"id" serial PRIMARY KEY NOT NULL,
  	"order" integer,
  	"parent_id" integer NOT NULL,
  	"path" varchar NOT NULL,
  	"users_id" integer
  );
  
  CREATE TABLE "payload_migrations" (
  	"id" serial PRIMARY KEY NOT NULL,
  	"name" varchar,
  	"batch" numeric,
  	"updated_at" timestamp(3) with time zone DEFAULT now() NOT NULL,
  	"created_at" timestamp(3) with time zone DEFAULT now() NOT NULL
  );
  
  CREATE TABLE "signup_settings" (
  	"id" serial PRIMARY KEY NOT NULL,
  	"waiver_version" varchar DEFAULT 'draft-1' NOT NULL,
  	"payment_email" varchar,
  	"updated_at" timestamp(3) with time zone,
  	"created_at" timestamp(3) with time zone
  );
  
  CREATE TABLE "signup_settings_locales" (
  	"waiver_text" varchar,
  	"payment_note" varchar,
  	"id" serial PRIMARY KEY NOT NULL,
  	"_locale" "_locales" NOT NULL,
  	"_parent_id" integer NOT NULL
  );
  
  CREATE TABLE "site_settings" (
  	"id" serial PRIMARY KEY NOT NULL,
  	"contact_camp_email" varchar DEFAULT 'camp@crfsrichmond.ca',
  	"contact_general_email" varchar DEFAULT 'admin@crfsrichmond.ca',
  	"contact_phone" varchar DEFAULT '604-339-5901',
  	"contact_website" varchar DEFAULT 'https://crfsrichmond.ca',
  	"donate_e_transfer_email" varchar,
  	"donate_zeffy_url" varchar,
  	"updated_at" timestamp(3) with time zone,
  	"created_at" timestamp(3) with time zone
  );
  
  CREATE TABLE "site_settings_locales" (
  	"donate_cash_cheque_note" varchar,
  	"id" serial PRIMARY KEY NOT NULL,
  	"_locale" "_locales" NOT NULL,
  	"_parent_id" integer NOT NULL
  );
  
  ALTER TABLE "registrations" ADD CONSTRAINT "registrations_camper_id_campers_id_fk" FOREIGN KEY ("camper_id") REFERENCES "public"."campers"("id") ON DELETE set null ON UPDATE no action;
  ALTER TABLE "registrations" ADD CONSTRAINT "registrations_camp_id_camps_id_fk" FOREIGN KEY ("camp_id") REFERENCES "public"."camps"("id") ON DELETE set null ON UPDATE no action;
  ALTER TABLE "registrations" ADD CONSTRAINT "registrations_guardian_id_users_id_fk" FOREIGN KEY ("guardian_id") REFERENCES "public"."users"("id") ON DELETE set null ON UPDATE no action;
  ALTER TABLE "campers" ADD CONSTRAINT "campers_guardian_id_users_id_fk" FOREIGN KEY ("guardian_id") REFERENCES "public"."users"("id") ON DELETE set null ON UPDATE no action;
  ALTER TABLE "attendance" ADD CONSTRAINT "attendance_registration_id_registrations_id_fk" FOREIGN KEY ("registration_id") REFERENCES "public"."registrations"("id") ON DELETE set null ON UPDATE no action;
  ALTER TABLE "attendance" ADD CONSTRAINT "attendance_camp_id_camps_id_fk" FOREIGN KEY ("camp_id") REFERENCES "public"."camps"("id") ON DELETE set null ON UPDATE no action;
  ALTER TABLE "attendance" ADD CONSTRAINT "attendance_camper_id_campers_id_fk" FOREIGN KEY ("camper_id") REFERENCES "public"."campers"("id") ON DELETE set null ON UPDATE no action;
  ALTER TABLE "attendance" ADD CONSTRAINT "attendance_marked_by_id_users_id_fk" FOREIGN KEY ("marked_by_id") REFERENCES "public"."users"("id") ON DELETE set null ON UPDATE no action;
  ALTER TABLE "seasons" ADD CONSTRAINT "seasons_poster_id_media_id_fk" FOREIGN KEY ("poster_id") REFERENCES "public"."media"("id") ON DELETE set null ON UPDATE no action;
  ALTER TABLE "seasons_locales" ADD CONSTRAINT "seasons_locales_parent_id_fk" FOREIGN KEY ("_parent_id") REFERENCES "public"."seasons"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "camps_schedule_items" ADD CONSTRAINT "camps_schedule_items_parent_id_fk" FOREIGN KEY ("_parent_id") REFERENCES "public"."camps_schedule"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "camps_schedule_items_locales" ADD CONSTRAINT "camps_schedule_items_locales_parent_id_fk" FOREIGN KEY ("_parent_id") REFERENCES "public"."camps_schedule_items"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "camps_schedule" ADD CONSTRAINT "camps_schedule_parent_id_fk" FOREIGN KEY ("_parent_id") REFERENCES "public"."camps"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "camps_schedule_locales" ADD CONSTRAINT "camps_schedule_locales_parent_id_fk" FOREIGN KEY ("_parent_id") REFERENCES "public"."camps_schedule"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "camps" ADD CONSTRAINT "camps_season_id_seasons_id_fk" FOREIGN KEY ("season_id") REFERENCES "public"."seasons"("id") ON DELETE set null ON UPDATE no action;
  ALTER TABLE "camps_locales" ADD CONSTRAINT "camps_locales_parent_id_fk" FOREIGN KEY ("_parent_id") REFERENCES "public"."camps"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "camps_rels" ADD CONSTRAINT "camps_rels_parent_fk" FOREIGN KEY ("parent_id") REFERENCES "public"."camps"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "camps_rels" ADD CONSTRAINT "camps_rels_users_fk" FOREIGN KEY ("users_id") REFERENCES "public"."users"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "updates" ADD CONSTRAINT "updates_season_id_seasons_id_fk" FOREIGN KEY ("season_id") REFERENCES "public"."seasons"("id") ON DELETE set null ON UPDATE no action;
  ALTER TABLE "updates_locales" ADD CONSTRAINT "updates_locales_parent_id_fk" FOREIGN KEY ("_parent_id") REFERENCES "public"."updates"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "updates_rels" ADD CONSTRAINT "updates_rels_parent_fk" FOREIGN KEY ("parent_id") REFERENCES "public"."updates"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "updates_rels" ADD CONSTRAINT "updates_rels_camps_fk" FOREIGN KEY ("camps_id") REFERENCES "public"."camps"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "photos" ADD CONSTRAINT "photos_camp_id_camps_id_fk" FOREIGN KEY ("camp_id") REFERENCES "public"."camps"("id") ON DELETE set null ON UPDATE no action;
  ALTER TABLE "photos" ADD CONSTRAINT "photos_uploaded_by_id_users_id_fk" FOREIGN KEY ("uploaded_by_id") REFERENCES "public"."users"("id") ON DELETE set null ON UPDATE no action;
  ALTER TABLE "performers" ADD CONSTRAINT "performers_photo_id_media_id_fk" FOREIGN KEY ("photo_id") REFERENCES "public"."media"("id") ON DELETE set null ON UPDATE no action;
  ALTER TABLE "performers_locales" ADD CONSTRAINT "performers_locales_parent_id_fk" FOREIGN KEY ("_parent_id") REFERENCES "public"."performers"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "videos_locales" ADD CONSTRAINT "videos_locales_parent_id_fk" FOREIGN KEY ("_parent_id") REFERENCES "public"."videos"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "stars" ADD CONSTRAINT "stars_contest_id_contests_id_fk" FOREIGN KEY ("contest_id") REFERENCES "public"."contests"("id") ON DELETE set null ON UPDATE no action;
  ALTER TABLE "stars" ADD CONSTRAINT "stars_guardian_id_users_id_fk" FOREIGN KEY ("guardian_id") REFERENCES "public"."users"("id") ON DELETE set null ON UPDATE no action;
  ALTER TABLE "votes" ADD CONSTRAINT "votes_contest_id_contests_id_fk" FOREIGN KEY ("contest_id") REFERENCES "public"."contests"("id") ON DELETE set null ON UPDATE no action;
  ALTER TABLE "votes" ADD CONSTRAINT "votes_star_id_stars_id_fk" FOREIGN KEY ("star_id") REFERENCES "public"."stars"("id") ON DELETE set null ON UPDATE no action;
  ALTER TABLE "votes" ADD CONSTRAINT "votes_voter_id_users_id_fk" FOREIGN KEY ("voter_id") REFERENCES "public"."users"("id") ON DELETE set null ON UPDATE no action;
  ALTER TABLE "contests_locales" ADD CONSTRAINT "contests_locales_parent_id_fk" FOREIGN KEY ("_parent_id") REFERENCES "public"."contests"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "media_locales" ADD CONSTRAINT "media_locales_parent_id_fk" FOREIGN KEY ("_parent_id") REFERENCES "public"."media"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "users_sessions" ADD CONSTRAINT "users_sessions_parent_id_fk" FOREIGN KEY ("_parent_id") REFERENCES "public"."users"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "payload_locked_documents_rels" ADD CONSTRAINT "payload_locked_documents_rels_parent_fk" FOREIGN KEY ("parent_id") REFERENCES "public"."payload_locked_documents"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "payload_locked_documents_rels" ADD CONSTRAINT "payload_locked_documents_rels_registrations_fk" FOREIGN KEY ("registrations_id") REFERENCES "public"."registrations"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "payload_locked_documents_rels" ADD CONSTRAINT "payload_locked_documents_rels_campers_fk" FOREIGN KEY ("campers_id") REFERENCES "public"."campers"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "payload_locked_documents_rels" ADD CONSTRAINT "payload_locked_documents_rels_attendance_fk" FOREIGN KEY ("attendance_id") REFERENCES "public"."attendance"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "payload_locked_documents_rels" ADD CONSTRAINT "payload_locked_documents_rels_seasons_fk" FOREIGN KEY ("seasons_id") REFERENCES "public"."seasons"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "payload_locked_documents_rels" ADD CONSTRAINT "payload_locked_documents_rels_camps_fk" FOREIGN KEY ("camps_id") REFERENCES "public"."camps"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "payload_locked_documents_rels" ADD CONSTRAINT "payload_locked_documents_rels_updates_fk" FOREIGN KEY ("updates_id") REFERENCES "public"."updates"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "payload_locked_documents_rels" ADD CONSTRAINT "payload_locked_documents_rels_photos_fk" FOREIGN KEY ("photos_id") REFERENCES "public"."photos"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "payload_locked_documents_rels" ADD CONSTRAINT "payload_locked_documents_rels_performers_fk" FOREIGN KEY ("performers_id") REFERENCES "public"."performers"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "payload_locked_documents_rels" ADD CONSTRAINT "payload_locked_documents_rels_videos_fk" FOREIGN KEY ("videos_id") REFERENCES "public"."videos"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "payload_locked_documents_rels" ADD CONSTRAINT "payload_locked_documents_rels_stars_fk" FOREIGN KEY ("stars_id") REFERENCES "public"."stars"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "payload_locked_documents_rels" ADD CONSTRAINT "payload_locked_documents_rels_votes_fk" FOREIGN KEY ("votes_id") REFERENCES "public"."votes"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "payload_locked_documents_rels" ADD CONSTRAINT "payload_locked_documents_rels_contests_fk" FOREIGN KEY ("contests_id") REFERENCES "public"."contests"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "payload_locked_documents_rels" ADD CONSTRAINT "payload_locked_documents_rels_media_fk" FOREIGN KEY ("media_id") REFERENCES "public"."media"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "payload_locked_documents_rels" ADD CONSTRAINT "payload_locked_documents_rels_users_fk" FOREIGN KEY ("users_id") REFERENCES "public"."users"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "payload_preferences_rels" ADD CONSTRAINT "payload_preferences_rels_parent_fk" FOREIGN KEY ("parent_id") REFERENCES "public"."payload_preferences"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "payload_preferences_rels" ADD CONSTRAINT "payload_preferences_rels_users_fk" FOREIGN KEY ("users_id") REFERENCES "public"."users"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "signup_settings_locales" ADD CONSTRAINT "signup_settings_locales_parent_id_fk" FOREIGN KEY ("_parent_id") REFERENCES "public"."signup_settings"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "site_settings_locales" ADD CONSTRAINT "site_settings_locales_parent_id_fk" FOREIGN KEY ("_parent_id") REFERENCES "public"."site_settings"("id") ON DELETE cascade ON UPDATE no action;
  CREATE UNIQUE INDEX "registrations_ticket_code_idx" ON "registrations" USING btree ("ticket_code");
  CREATE INDEX "registrations_camper_idx" ON "registrations" USING btree ("camper_id");
  CREATE INDEX "registrations_camp_idx" ON "registrations" USING btree ("camp_id");
  CREATE INDEX "registrations_guardian_idx" ON "registrations" USING btree ("guardian_id");
  CREATE INDEX "registrations_updated_at_idx" ON "registrations" USING btree ("updated_at");
  CREATE INDEX "registrations_created_at_idx" ON "registrations" USING btree ("created_at");
  CREATE INDEX "campers_guardian_idx" ON "campers" USING btree ("guardian_id");
  CREATE INDEX "campers_updated_at_idx" ON "campers" USING btree ("updated_at");
  CREATE INDEX "campers_created_at_idx" ON "campers" USING btree ("created_at");
  CREATE INDEX "attendance_date_idx" ON "attendance" USING btree ("date");
  CREATE INDEX "attendance_registration_idx" ON "attendance" USING btree ("registration_id");
  CREATE INDEX "attendance_camp_idx" ON "attendance" USING btree ("camp_id");
  CREATE INDEX "attendance_camper_idx" ON "attendance" USING btree ("camper_id");
  CREATE INDEX "attendance_marked_by_idx" ON "attendance" USING btree ("marked_by_id");
  CREATE INDEX "attendance_updated_at_idx" ON "attendance" USING btree ("updated_at");
  CREATE INDEX "attendance_created_at_idx" ON "attendance" USING btree ("created_at");
  CREATE UNIQUE INDEX "registration_date_idx" ON "attendance" USING btree ("registration_id","date");
  CREATE UNIQUE INDEX "seasons_year_idx" ON "seasons" USING btree ("year");
  CREATE INDEX "seasons_poster_idx" ON "seasons" USING btree ("poster_id");
  CREATE INDEX "seasons_updated_at_idx" ON "seasons" USING btree ("updated_at");
  CREATE INDEX "seasons_created_at_idx" ON "seasons" USING btree ("created_at");
  CREATE UNIQUE INDEX "seasons_locales_locale_parent_id_unique" ON "seasons_locales" USING btree ("_locale","_parent_id");
  CREATE INDEX "seasons_locales_parent_id_idx" ON "seasons_locales" USING btree ("_parent_id");
  CREATE INDEX "camps_schedule_items_order_idx" ON "camps_schedule_items" USING btree ("_order");
  CREATE INDEX "camps_schedule_items_parent_id_idx" ON "camps_schedule_items" USING btree ("_parent_id");
  CREATE UNIQUE INDEX "camps_schedule_items_locales_locale_parent_id_unique" ON "camps_schedule_items_locales" USING btree ("_locale","_parent_id");
  CREATE INDEX "camps_schedule_items_locales_parent_id_idx" ON "camps_schedule_items_locales" USING btree ("_parent_id");
  CREATE INDEX "camps_schedule_order_idx" ON "camps_schedule" USING btree ("_order");
  CREATE INDEX "camps_schedule_parent_id_idx" ON "camps_schedule" USING btree ("_parent_id");
  CREATE UNIQUE INDEX "camps_schedule_locales_locale_parent_id_unique" ON "camps_schedule_locales" USING btree ("_locale","_parent_id");
  CREATE INDEX "camps_schedule_locales_parent_id_idx" ON "camps_schedule_locales" USING btree ("_parent_id");
  CREATE INDEX "camps_season_idx" ON "camps" USING btree ("season_id");
  CREATE INDEX "camps_updated_at_idx" ON "camps" USING btree ("updated_at");
  CREATE INDEX "camps_created_at_idx" ON "camps" USING btree ("created_at");
  CREATE UNIQUE INDEX "camps_locales_locale_parent_id_unique" ON "camps_locales" USING btree ("_locale","_parent_id");
  CREATE INDEX "camps_locales_parent_id_idx" ON "camps_locales" USING btree ("_parent_id");
  CREATE INDEX "camps_rels_order_idx" ON "camps_rels" USING btree ("order");
  CREATE INDEX "camps_rels_parent_idx" ON "camps_rels" USING btree ("parent_id");
  CREATE INDEX "camps_rels_path_idx" ON "camps_rels" USING btree ("path");
  CREATE INDEX "camps_rels_users_id_idx" ON "camps_rels" USING btree ("users_id");
  CREATE INDEX "updates_season_idx" ON "updates" USING btree ("season_id");
  CREATE INDEX "updates_updated_at_idx" ON "updates" USING btree ("updated_at");
  CREATE INDEX "updates_created_at_idx" ON "updates" USING btree ("created_at");
  CREATE UNIQUE INDEX "updates_locales_locale_parent_id_unique" ON "updates_locales" USING btree ("_locale","_parent_id");
  CREATE INDEX "updates_locales_parent_id_idx" ON "updates_locales" USING btree ("_parent_id");
  CREATE INDEX "updates_rels_order_idx" ON "updates_rels" USING btree ("order");
  CREATE INDEX "updates_rels_parent_idx" ON "updates_rels" USING btree ("parent_id");
  CREATE INDEX "updates_rels_path_idx" ON "updates_rels" USING btree ("path");
  CREATE INDEX "updates_rels_camps_id_idx" ON "updates_rels" USING btree ("camps_id");
  CREATE INDEX "photos_camp_idx" ON "photos" USING btree ("camp_id");
  CREATE INDEX "photos_uploaded_by_idx" ON "photos" USING btree ("uploaded_by_id");
  CREATE INDEX "photos_updated_at_idx" ON "photos" USING btree ("updated_at");
  CREATE INDEX "photos_created_at_idx" ON "photos" USING btree ("created_at");
  CREATE UNIQUE INDEX "photos_filename_idx" ON "photos" USING btree ("filename");
  CREATE INDEX "photos_sizes_thumb_sizes_thumb_filename_idx" ON "photos" USING btree ("sizes_thumb_filename");
  CREATE INDEX "performers_photo_idx" ON "performers" USING btree ("photo_id");
  CREATE INDEX "performers_updated_at_idx" ON "performers" USING btree ("updated_at");
  CREATE INDEX "performers_created_at_idx" ON "performers" USING btree ("created_at");
  CREATE UNIQUE INDEX "performers_locales_locale_parent_id_unique" ON "performers_locales" USING btree ("_locale","_parent_id");
  CREATE INDEX "performers_locales_parent_id_idx" ON "performers_locales" USING btree ("_parent_id");
  CREATE INDEX "videos_updated_at_idx" ON "videos" USING btree ("updated_at");
  CREATE INDEX "videos_created_at_idx" ON "videos" USING btree ("created_at");
  CREATE UNIQUE INDEX "videos_locales_locale_parent_id_unique" ON "videos_locales" USING btree ("_locale","_parent_id");
  CREATE INDEX "videos_locales_parent_id_idx" ON "videos_locales" USING btree ("_parent_id");
  CREATE INDEX "stars_contest_idx" ON "stars" USING btree ("contest_id");
  CREATE INDEX "stars_guardian_idx" ON "stars" USING btree ("guardian_id");
  CREATE INDEX "stars_votes_idx" ON "stars" USING btree ("votes");
  CREATE INDEX "stars_updated_at_idx" ON "stars" USING btree ("updated_at");
  CREATE INDEX "stars_created_at_idx" ON "stars" USING btree ("created_at");
  CREATE INDEX "votes_contest_idx" ON "votes" USING btree ("contest_id");
  CREATE INDEX "votes_star_idx" ON "votes" USING btree ("star_id");
  CREATE INDEX "votes_voter_idx" ON "votes" USING btree ("voter_id");
  CREATE INDEX "votes_updated_at_idx" ON "votes" USING btree ("updated_at");
  CREATE INDEX "votes_created_at_idx" ON "votes" USING btree ("created_at");
  CREATE UNIQUE INDEX "voter_star_idx" ON "votes" USING btree ("voter_id","star_id");
  CREATE INDEX "contests_updated_at_idx" ON "contests" USING btree ("updated_at");
  CREATE INDEX "contests_created_at_idx" ON "contests" USING btree ("created_at");
  CREATE UNIQUE INDEX "contests_locales_locale_parent_id_unique" ON "contests_locales" USING btree ("_locale","_parent_id");
  CREATE INDEX "contests_locales_parent_id_idx" ON "contests_locales" USING btree ("_parent_id");
  CREATE INDEX "media_updated_at_idx" ON "media" USING btree ("updated_at");
  CREATE INDEX "media_created_at_idx" ON "media" USING btree ("created_at");
  CREATE UNIQUE INDEX "media_filename_idx" ON "media" USING btree ("filename");
  CREATE UNIQUE INDEX "media_locales_locale_parent_id_unique" ON "media_locales" USING btree ("_locale","_parent_id");
  CREATE INDEX "media_locales_parent_id_idx" ON "media_locales" USING btree ("_parent_id");
  CREATE INDEX "users_sessions_order_idx" ON "users_sessions" USING btree ("_order");
  CREATE INDEX "users_sessions_parent_id_idx" ON "users_sessions" USING btree ("_parent_id");
  CREATE INDEX "users_google_id_idx" ON "users" USING btree ("google_id");
  CREATE INDEX "users_updated_at_idx" ON "users" USING btree ("updated_at");
  CREATE INDEX "users_created_at_idx" ON "users" USING btree ("created_at");
  CREATE UNIQUE INDEX "users_email_idx" ON "users" USING btree ("email");
  CREATE UNIQUE INDEX "payload_kv_key_idx" ON "payload_kv" USING btree ("key");
  CREATE INDEX "payload_locked_documents_global_slug_idx" ON "payload_locked_documents" USING btree ("global_slug");
  CREATE INDEX "payload_locked_documents_updated_at_idx" ON "payload_locked_documents" USING btree ("updated_at");
  CREATE INDEX "payload_locked_documents_created_at_idx" ON "payload_locked_documents" USING btree ("created_at");
  CREATE INDEX "payload_locked_documents_rels_order_idx" ON "payload_locked_documents_rels" USING btree ("order");
  CREATE INDEX "payload_locked_documents_rels_parent_idx" ON "payload_locked_documents_rels" USING btree ("parent_id");
  CREATE INDEX "payload_locked_documents_rels_path_idx" ON "payload_locked_documents_rels" USING btree ("path");
  CREATE INDEX "payload_locked_documents_rels_registrations_id_idx" ON "payload_locked_documents_rels" USING btree ("registrations_id");
  CREATE INDEX "payload_locked_documents_rels_campers_id_idx" ON "payload_locked_documents_rels" USING btree ("campers_id");
  CREATE INDEX "payload_locked_documents_rels_attendance_id_idx" ON "payload_locked_documents_rels" USING btree ("attendance_id");
  CREATE INDEX "payload_locked_documents_rels_seasons_id_idx" ON "payload_locked_documents_rels" USING btree ("seasons_id");
  CREATE INDEX "payload_locked_documents_rels_camps_id_idx" ON "payload_locked_documents_rels" USING btree ("camps_id");
  CREATE INDEX "payload_locked_documents_rels_updates_id_idx" ON "payload_locked_documents_rels" USING btree ("updates_id");
  CREATE INDEX "payload_locked_documents_rels_photos_id_idx" ON "payload_locked_documents_rels" USING btree ("photos_id");
  CREATE INDEX "payload_locked_documents_rels_performers_id_idx" ON "payload_locked_documents_rels" USING btree ("performers_id");
  CREATE INDEX "payload_locked_documents_rels_videos_id_idx" ON "payload_locked_documents_rels" USING btree ("videos_id");
  CREATE INDEX "payload_locked_documents_rels_stars_id_idx" ON "payload_locked_documents_rels" USING btree ("stars_id");
  CREATE INDEX "payload_locked_documents_rels_votes_id_idx" ON "payload_locked_documents_rels" USING btree ("votes_id");
  CREATE INDEX "payload_locked_documents_rels_contests_id_idx" ON "payload_locked_documents_rels" USING btree ("contests_id");
  CREATE INDEX "payload_locked_documents_rels_media_id_idx" ON "payload_locked_documents_rels" USING btree ("media_id");
  CREATE INDEX "payload_locked_documents_rels_users_id_idx" ON "payload_locked_documents_rels" USING btree ("users_id");
  CREATE INDEX "payload_preferences_key_idx" ON "payload_preferences" USING btree ("key");
  CREATE INDEX "payload_preferences_updated_at_idx" ON "payload_preferences" USING btree ("updated_at");
  CREATE INDEX "payload_preferences_created_at_idx" ON "payload_preferences" USING btree ("created_at");
  CREATE INDEX "payload_preferences_rels_order_idx" ON "payload_preferences_rels" USING btree ("order");
  CREATE INDEX "payload_preferences_rels_parent_idx" ON "payload_preferences_rels" USING btree ("parent_id");
  CREATE INDEX "payload_preferences_rels_path_idx" ON "payload_preferences_rels" USING btree ("path");
  CREATE INDEX "payload_preferences_rels_users_id_idx" ON "payload_preferences_rels" USING btree ("users_id");
  CREATE INDEX "payload_migrations_updated_at_idx" ON "payload_migrations" USING btree ("updated_at");
  CREATE INDEX "payload_migrations_created_at_idx" ON "payload_migrations" USING btree ("created_at");
  CREATE UNIQUE INDEX "signup_settings_locales_locale_parent_id_unique" ON "signup_settings_locales" USING btree ("_locale","_parent_id");
  CREATE INDEX "signup_settings_locales_parent_id_idx" ON "signup_settings_locales" USING btree ("_parent_id");
  CREATE UNIQUE INDEX "site_settings_locales_locale_parent_id_unique" ON "site_settings_locales" USING btree ("_locale","_parent_id");
  CREATE INDEX "site_settings_locales_parent_id_idx" ON "site_settings_locales" USING btree ("_parent_id");`)
}

export async function down({ db, payload, req }: MigrateDownArgs): Promise<void> {
  await db.execute(sql`
   DROP TABLE "registrations" CASCADE;
  DROP TABLE "campers" CASCADE;
  DROP TABLE "attendance" CASCADE;
  DROP TABLE "seasons" CASCADE;
  DROP TABLE "seasons_locales" CASCADE;
  DROP TABLE "camps_schedule_items" CASCADE;
  DROP TABLE "camps_schedule_items_locales" CASCADE;
  DROP TABLE "camps_schedule" CASCADE;
  DROP TABLE "camps_schedule_locales" CASCADE;
  DROP TABLE "camps" CASCADE;
  DROP TABLE "camps_locales" CASCADE;
  DROP TABLE "camps_rels" CASCADE;
  DROP TABLE "updates" CASCADE;
  DROP TABLE "updates_locales" CASCADE;
  DROP TABLE "updates_rels" CASCADE;
  DROP TABLE "photos" CASCADE;
  DROP TABLE "performers" CASCADE;
  DROP TABLE "performers_locales" CASCADE;
  DROP TABLE "videos" CASCADE;
  DROP TABLE "videos_locales" CASCADE;
  DROP TABLE "stars" CASCADE;
  DROP TABLE "votes" CASCADE;
  DROP TABLE "contests" CASCADE;
  DROP TABLE "contests_locales" CASCADE;
  DROP TABLE "media" CASCADE;
  DROP TABLE "media_locales" CASCADE;
  DROP TABLE "users_sessions" CASCADE;
  DROP TABLE "users" CASCADE;
  DROP TABLE "payload_kv" CASCADE;
  DROP TABLE "payload_locked_documents" CASCADE;
  DROP TABLE "payload_locked_documents_rels" CASCADE;
  DROP TABLE "payload_preferences" CASCADE;
  DROP TABLE "payload_preferences_rels" CASCADE;
  DROP TABLE "payload_migrations" CASCADE;
  DROP TABLE "signup_settings" CASCADE;
  DROP TABLE "signup_settings_locales" CASCADE;
  DROP TABLE "site_settings" CASCADE;
  DROP TABLE "site_settings_locales" CASCADE;
  DROP TYPE "public"."_locales";
  DROP TYPE "public"."enum_registrations_status";
  DROP TYPE "public"."enum_registrations_language";
  DROP TYPE "public"."enum_attendance_status";
  DROP TYPE "public"."enum_seasons_status";
  DROP TYPE "public"."enum_performers_role";
  DROP TYPE "public"."enum_videos_kind";
  DROP TYPE "public"."enum_stars_status";
  DROP TYPE "public"."enum_stars_written_by";
  DROP TYPE "public"."enum_users_role";
  DROP TYPE "public"."enum_users_preferred_language";`)
}
