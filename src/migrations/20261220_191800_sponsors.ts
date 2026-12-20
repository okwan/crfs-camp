import { MigrateUpArgs, MigrateDownArgs, sql } from '@payloadcms/db-postgres'

export async function up({ db, payload, req }: MigrateUpArgs): Promise<void> {
  await db.execute(sql`
   CREATE TABLE "sponsors" (
  	"id" serial PRIMARY KEY NOT NULL,
  	"name" varchar NOT NULL,
  	"logo_id" integer,
  	"website" varchar,
  	"order" numeric DEFAULT 0,
  	"active" boolean DEFAULT true,
  	"updated_at" timestamp(3) with time zone DEFAULT now() NOT NULL,
  	"created_at" timestamp(3) with time zone DEFAULT now() NOT NULL
  );
  
  CREATE TABLE "sponsors_locales" (
  	"gave" varchar,
  	"id" serial PRIMARY KEY NOT NULL,
  	"_locale" "_locales" NOT NULL,
  	"_parent_id" integer NOT NULL
  );
  
  CREATE TABLE "sponsor_page_ways" (
  	"_order" integer NOT NULL,
  	"_parent_id" integer NOT NULL,
  	"id" varchar PRIMARY KEY NOT NULL
  );
  
  CREATE TABLE "sponsor_page_ways_locales" (
  	"title" varchar NOT NULL,
  	"body" varchar,
  	"cost" varchar,
  	"id" serial PRIMARY KEY NOT NULL,
  	"_locale" "_locales" NOT NULL,
  	"_parent_id" varchar NOT NULL
  );
  
  CREATE TABLE "sponsor_page" (
  	"id" serial PRIMARY KEY NOT NULL,
  	"updated_at" timestamp(3) with time zone,
  	"created_at" timestamp(3) with time zone
  );
  
  CREATE TABLE "sponsor_page_locales" (
  	"intro" varchar,
  	"id" serial PRIMARY KEY NOT NULL,
  	"_locale" "_locales" NOT NULL,
  	"_parent_id" integer NOT NULL
  );
  
  CREATE TABLE "sponsor_page_rels" (
  	"id" serial PRIMARY KEY NOT NULL,
  	"order" integer,
  	"parent_id" integer NOT NULL,
  	"path" varchar NOT NULL,
  	"media_id" integer
  );
  
  ALTER TABLE "site_settings" RENAME COLUMN "donate_zeffy_url" TO "donate_donation_url";
  -- CRFS asked for its own donation page instead of Zeffy: drop any Zeffy link so the button only shows once the CRFS page is set.
  UPDATE "site_settings" SET "donate_donation_url" = NULL WHERE "donate_donation_url" ILIKE '%zeffy.com%';
  ALTER TABLE "payload_locked_documents_rels" ADD COLUMN "sponsors_id" integer;
  ALTER TABLE "sponsors" ADD CONSTRAINT "sponsors_logo_id_media_id_fk" FOREIGN KEY ("logo_id") REFERENCES "public"."media"("id") ON DELETE set null ON UPDATE no action;
  ALTER TABLE "sponsors_locales" ADD CONSTRAINT "sponsors_locales_parent_id_fk" FOREIGN KEY ("_parent_id") REFERENCES "public"."sponsors"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "sponsor_page_ways" ADD CONSTRAINT "sponsor_page_ways_parent_id_fk" FOREIGN KEY ("_parent_id") REFERENCES "public"."sponsor_page"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "sponsor_page_ways_locales" ADD CONSTRAINT "sponsor_page_ways_locales_parent_id_fk" FOREIGN KEY ("_parent_id") REFERENCES "public"."sponsor_page_ways"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "sponsor_page_locales" ADD CONSTRAINT "sponsor_page_locales_parent_id_fk" FOREIGN KEY ("_parent_id") REFERENCES "public"."sponsor_page"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "sponsor_page_rels" ADD CONSTRAINT "sponsor_page_rels_parent_fk" FOREIGN KEY ("parent_id") REFERENCES "public"."sponsor_page"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "sponsor_page_rels" ADD CONSTRAINT "sponsor_page_rels_media_fk" FOREIGN KEY ("media_id") REFERENCES "public"."media"("id") ON DELETE cascade ON UPDATE no action;
  CREATE INDEX "sponsors_logo_idx" ON "sponsors" USING btree ("logo_id");
  CREATE INDEX "sponsors_updated_at_idx" ON "sponsors" USING btree ("updated_at");
  CREATE INDEX "sponsors_created_at_idx" ON "sponsors" USING btree ("created_at");
  CREATE UNIQUE INDEX "sponsors_locales_locale_parent_id_unique" ON "sponsors_locales" USING btree ("_locale","_parent_id");
  CREATE INDEX "sponsors_locales_parent_id_idx" ON "sponsors_locales" USING btree ("_parent_id");
  CREATE INDEX "sponsor_page_ways_order_idx" ON "sponsor_page_ways" USING btree ("_order");
  CREATE INDEX "sponsor_page_ways_parent_id_idx" ON "sponsor_page_ways" USING btree ("_parent_id");
  CREATE UNIQUE INDEX "sponsor_page_ways_locales_locale_parent_id_unique" ON "sponsor_page_ways_locales" USING btree ("_locale","_parent_id");
  CREATE INDEX "sponsor_page_ways_locales_parent_id_idx" ON "sponsor_page_ways_locales" USING btree ("_parent_id");
  CREATE UNIQUE INDEX "sponsor_page_locales_locale_parent_id_unique" ON "sponsor_page_locales" USING btree ("_locale","_parent_id");
  CREATE INDEX "sponsor_page_locales_parent_id_idx" ON "sponsor_page_locales" USING btree ("_parent_id");
  CREATE INDEX "sponsor_page_rels_order_idx" ON "sponsor_page_rels" USING btree ("order");
  CREATE INDEX "sponsor_page_rels_parent_idx" ON "sponsor_page_rels" USING btree ("parent_id");
  CREATE INDEX "sponsor_page_rels_path_idx" ON "sponsor_page_rels" USING btree ("path");
  CREATE INDEX "sponsor_page_rels_media_id_idx" ON "sponsor_page_rels" USING btree ("media_id");
  ALTER TABLE "payload_locked_documents_rels" ADD CONSTRAINT "payload_locked_documents_rels_sponsors_fk" FOREIGN KEY ("sponsors_id") REFERENCES "public"."sponsors"("id") ON DELETE cascade ON UPDATE no action;
  CREATE INDEX "payload_locked_documents_rels_sponsors_id_idx" ON "payload_locked_documents_rels" USING btree ("sponsors_id");`)
}

export async function down({ db, payload, req }: MigrateDownArgs): Promise<void> {
  await db.execute(sql`
   ALTER TABLE "sponsors" DISABLE ROW LEVEL SECURITY;
  ALTER TABLE "sponsors_locales" DISABLE ROW LEVEL SECURITY;
  ALTER TABLE "sponsor_page_ways" DISABLE ROW LEVEL SECURITY;
  ALTER TABLE "sponsor_page_ways_locales" DISABLE ROW LEVEL SECURITY;
  ALTER TABLE "sponsor_page" DISABLE ROW LEVEL SECURITY;
  ALTER TABLE "sponsor_page_locales" DISABLE ROW LEVEL SECURITY;
  ALTER TABLE "sponsor_page_rels" DISABLE ROW LEVEL SECURITY;
  DROP TABLE "sponsors" CASCADE;
  DROP TABLE "sponsors_locales" CASCADE;
  DROP TABLE "sponsor_page_ways" CASCADE;
  DROP TABLE "sponsor_page_ways_locales" CASCADE;
  DROP TABLE "sponsor_page" CASCADE;
  DROP TABLE "sponsor_page_locales" CASCADE;
  DROP TABLE "sponsor_page_rels" CASCADE;
  ALTER TABLE "site_settings" RENAME COLUMN "donate_donation_url" TO "donate_zeffy_url";
  ALTER TABLE "payload_locked_documents_rels" DROP CONSTRAINT "payload_locked_documents_rels_sponsors_fk";
  
  DROP INDEX "payload_locked_documents_rels_sponsors_id_idx";
  ALTER TABLE "payload_locked_documents_rels" DROP COLUMN "sponsors_id";`)
}
