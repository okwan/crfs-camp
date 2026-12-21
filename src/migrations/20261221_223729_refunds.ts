import { MigrateUpArgs, MigrateDownArgs, sql } from '@payloadcms/db-postgres'

export async function up({ db, payload, req }: MigrateUpArgs): Promise<void> {
  await db.execute(sql`
   ALTER TABLE "registrations" ADD COLUMN "refunded_at" timestamp(3) with time zone;`)
  // Families who cancelled after paying lost their paid date before this. Their staff note still says
  // so: put a date back, so they're counted under refunds to send.
  await db.execute(sql`
   UPDATE "registrations" SET "paid_at" = "updated_at"
   WHERE "status" = 'cancelled' AND "paid_at" IS NULL AND "organizer_notes" LIKE '%(was paid: refund needed)%';`)
}

export async function down({ db, payload, req }: MigrateDownArgs): Promise<void> {
  await db.execute(sql`
   ALTER TABLE "registrations" DROP COLUMN "refunded_at";`)
}
