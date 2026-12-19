// Browser-side helpers: shrink the photo, then upload it straight to Cloudinary
// (so the image never has to pass through the Vercel server).

/** Phone photos are 4–8 MB. A 1800px JPEG is ~400 KB and still perfectly readable. */
export async function compressImage(file: File, maxSide = 1800, quality = 0.82): Promise<Blob> {
  try {
    const bmp = await createImageBitmap(file, { imageOrientation: "from-image" });
    const scale = Math.min(1, maxSide / Math.max(bmp.width, bmp.height));
    const canvas = document.createElement("canvas");
    canvas.width = Math.round(bmp.width * scale);
    canvas.height = Math.round(bmp.height * scale);
    canvas.getContext("2d")!.drawImage(bmp, 0, 0, canvas.width, canvas.height);
    bmp.close();
    const blob = await new Promise<Blob | null>((res) => canvas.toBlob(res, "image/jpeg", quality));
    return blob && blob.size < file.size ? blob : file;
  } catch {
    return file; // if anything goes wrong just upload the original
  }
}

/** Uploads one image and returns its Cloudinary public_id. */
export async function uploadImage(blob: Blob): Promise<string> {
  const sigRes = await fetch("/api/upload-signature", { method: "POST" });
  if (!sigRes.ok) throw new Error("Could not start the upload");
  const sig = await sigRes.json();

  const form = new FormData();
  form.append("file", blob);
  form.append("api_key", sig.api_key);
  form.append("timestamp", String(sig.timestamp));
  form.append("signature", sig.signature);
  form.append("folder", sig.folder);
  form.append("type", sig.type);

  const up = await fetch(`https://api.cloudinary.com/v1_1/${sig.cloud_name}/image/upload`, {
    method: "POST",
    body: form,
  });
  const json = await up.json().catch(() => ({}));
  if (!up.ok || !json.public_id) throw new Error(json?.error?.message || "Photo upload failed");
  return json.public_id as string;
}
