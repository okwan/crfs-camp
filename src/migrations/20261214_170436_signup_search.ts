import { MigrateUpArgs, MigrateDownArgs, sql } from '@payloadcms/db-postgres'

export async function up({ db, payload, req }: MigrateUpArgs): Promise<void> {
  await db.execute(sql`
   ALTER TABLE "registrations" ADD COLUMN "search_text" varchar;`)
  // Fill it in for sign-ups made before, the same way the Registrations hook does.
  await db.execute(sql`
   UPDATE "registrations" r SET "search_text" = concat_ws(' ', r."ticket_code", c."first_name", c."last_name", u."name", u."email", u."phone")
   FROM "campers" c, "users" u
   WHERE c."id" = r."camper_id" AND u."id" = r."guardian_id";`)
}

export async function down({ db, payload, req }: MigrateDownArgs): Promise<void> {
  await db.execute(sql`
   ALTER TABLE "registrations" DROP COLUMN "search_text";`)
}
