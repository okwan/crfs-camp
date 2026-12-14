const MAX_SIDE = 2400

/**
 * Shrinks a phone photo in the browser and re-encodes it as JPEG, which also drops EXIF
 * (including GPS). Small uploads stay under the host's body limit and go up faster on a phone.
 */
export async function preparePhoto(file: File): Promise<Blob> {
  try {
    const bitmap = await createImageBitmap(file, { imageOrientation: 'from-image' })
    const scale = Math.min(1, MAX_SIDE / Math.max(bitmap.width, bitmap.height))
    const canvas = document.createElement('canvas')
    canvas.width = Math.round(bitmap.width * scale)
    canvas.height = Math.round(bitmap.height * scale)
    canvas.getContext('2d')!.drawImage(bitmap, 0, 0, canvas.width, canvas.height)
    bitmap.close()
    const blob = await new Promise<Blob | null>((r) => canvas.toBlob(r, 'image/jpeg', 0.88))
    return blob ?? file
  } catch {
    return file // the server re-encodes it anyway
  }
}

/** The name a prepared photo is uploaded under. */
export const jpegName = (name: string) => name.replace(/\.[^.]+$/, '') + '.jpg'
