import type { CollectionBeforeOperationHook } from 'payload'
import { APIError } from 'payload'

/**
 * True on a host whose disk is thrown away (Vercel), where uploaded files must go to the
 * S3-compatible bucket. Without S3_BUCKET they would be written to a temporary folder and lost.
 */
export function storageMissing(env: Record<string, string | undefined> = process.env): boolean {
  return Boolean(env.VERCEL) && !env.S3_BUCKET
}

/** Refuses an upload with a clear message instead of saving a file that would vanish. */
export const requireStorage: CollectionBeforeOperationHook = ({ operation, args }) => {
  const uploading = operation === 'create' || (operation === 'update' && Boolean(args?.req?.file))
  if (uploading && storageMissing()) {
    throw new APIError(
      'Photo storage isn’t set up on this site yet (S3_BUCKET is missing), so the file wasn’t saved.',
      503,
    )
  }
  return args
}
