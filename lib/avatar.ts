// Profile pictures live in this Supabase Storage bucket
// (supabase/migrations/20261203300000_profile_pictures.sql).
export const AVATAR_BUCKET = "avatars";

// Pictures are shrunk to this many pixels across before uploading. A phone
// photo can be several MB; a 512px square is plenty for a profile circle.
const SIZE = 512;

// Crops the picture to a square from the middle, shrinks it, and turns it
// into a JPEG. Runs in the browser before uploading.
export async function squareJpeg(file: File): Promise<Blob> {
  const image = await createImageBitmap(file);
  const side = Math.min(image.width, image.height);
  const canvas = document.createElement("canvas");
  canvas.width = SIZE;
  canvas.height = SIZE;
  const ctx = canvas.getContext("2d");
  if (!ctx) throw new Error("no canvas");
  ctx.drawImage(
    image,
    (image.width - side) / 2,
    (image.height - side) / 2,
    side,
    side,
    0,
    0,
    SIZE,
    SIZE,
  );
  image.close();

  return new Promise((resolve, reject) =>
    canvas.toBlob((blob) => (blob ? resolve(blob) : reject(new Error("could not read picture"))), "image/jpeg", 0.85),
  );
}
