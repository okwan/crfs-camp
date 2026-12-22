import { MigrateUpArgs, MigrateDownArgs, sql } from '@payloadcms/db-postgres'

export async function up({ db, payload, req }: MigrateUpArgs): Promise<void> {
  await db.execute(sql`
   ALTER TABLE "registrations" ADD COLUMN "order_code" varchar;
  CREATE INDEX "registrations_order_code_idx" ON "registrations" USING btree ("order_code");`)
}

export async function down({ db, payload, req }: MigrateDownArgs): Promise<void> {
  await db.execute(sql`
   DROP INDEX "registrations_order_code_idx";
  ALTER TABLE "registrations" DROP COLUMN "order_code";`)
}
