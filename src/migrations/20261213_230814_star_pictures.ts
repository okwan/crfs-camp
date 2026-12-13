import { MigrateUpArgs, MigrateDownArgs, sql } from '@payloadcms/db-postgres'

export async function up({ db, payload, req }: MigrateUpArgs): Promise<void> {
  await db.execute(sql`
   CREATE TYPE "public"."enum_star_pictures_type" AS ENUM('image/webp', 'image/png');
  CREATE TABLE "star_pictures" (
  	"id" serial PRIMARY KEY NOT NULL,
  	"star_id" integer NOT NULL,
  	"type" "enum_star_pictures_type" NOT NULL,
  	"data" varchar NOT NULL,
  	"updated_at" timestamp(3) with time zone DEFAULT now() NOT NULL,
  	"created_at" timestamp(3) with time zone DEFAULT now() NOT NULL
  );
  
  ALTER TABLE "stars" ADD COLUMN "picture_at" timestamp(3) with time zone;
  ALTER TABLE "payload_locked_documents_rels" ADD COLUMN "star_pictures_id" integer;
  ALTER TABLE "star_pictures" ADD CONSTRAINT "star_pictures_star_id_stars_id_fk" FOREIGN KEY ("star_id") REFERENCES "public"."stars"("id") ON DELETE set null ON UPDATE no action;
  CREATE UNIQUE INDEX "star_pictures_star_idx" ON "star_pictures" USING btree ("star_id");
  CREATE INDEX "star_pictures_updated_at_idx" ON "star_pictures" USING btree ("updated_at");
  CREATE INDEX "star_pictures_created_at_idx" ON "star_pictures" USING btree ("created_at");
  ALTER TABLE "payload_locked_documents_rels" ADD CONSTRAINT "payload_locked_documents_rels_star_pictures_fk" FOREIGN KEY ("star_pictures_id") REFERENCES "public"."star_pictures"("id") ON DELETE cascade ON UPDATE no action;
  CREATE INDEX "payload_locked_documents_rels_star_pictures_id_idx" ON "payload_locked_documents_rels" USING btree ("star_pictures_id");`)
}

export async function down({ db, payload, req }: MigrateDownArgs): Promise<void> {
  await db.execute(sql`
   ALTER TABLE "star_pictures" DISABLE ROW LEVEL SECURITY;
  DROP TABLE "star_pictures" CASCADE;
  ALTER TABLE "payload_locked_documents_rels" DROP CONSTRAINT "payload_locked_documents_rels_star_pictures_fk";
  
  DROP INDEX "payload_locked_documents_rels_star_pictures_id_idx";
  ALTER TABLE "stars" DROP COLUMN "picture_at";
  ALTER TABLE "payload_locked_documents_rels" DROP COLUMN "star_pictures_id";
  DROP TYPE "public"."enum_star_pictures_type";`)
}
