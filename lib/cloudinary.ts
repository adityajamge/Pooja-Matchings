import { v2 as cloudinary } from "cloudinary";

cloudinary.config({
  cloud_name: process.env.CLOUDINARY_CLOUD_NAME,
  api_key: process.env.CLOUDINARY_API_KEY,
  api_secret: process.env.CLOUDINARY_API_SECRET,
  secure: true,
});

export const UPLOAD_FOLDER = "pooja-bills";

// Bills contain bank details, so photos are uploaded as "authenticated":
// they can only be opened through signed links that this server hands out after login.
export function imageUrl(publicId: string, kind: "thumb" | "full"): string {
  return cloudinary.url(publicId, {
    resource_type: "image",
    type: "authenticated",
    sign_url: true,
    secure: true,
    transformation: [
      kind === "thumb"
        ? { width: 240, height: 320, crop: "limit", quality: "auto", fetch_format: "auto" }
        : { width: 1800, crop: "limit", quality: "auto", fetch_format: "auto" },
    ],
  });
}

/** Signs the exact parameters the browser is allowed to use for one direct upload. */
export function signUpload() {
  const { api_key, api_secret, cloud_name } = cloudinary.config();
  if (!api_key || !api_secret || !cloud_name) {
    throw new Error("Cloudinary environment variables are not set");
  }
  const timestamp = Math.round(Date.now() / 1000);
  const params = { timestamp, folder: UPLOAD_FOLDER, type: "authenticated" };
  const signature = cloudinary.utils.api_sign_request(params, api_secret);
  return { ...params, signature, api_key, cloud_name };
}

/** Deletes a bill photo. Succeeds if it is gone afterwards (including "it was already gone"); throws otherwise. */
export async function deleteImage(publicId: string) {
  const res = await cloudinary.uploader.destroy(publicId, {
    resource_type: "image",
    type: "authenticated",
    invalidate: true,
  });
  if (res?.result !== "ok" && res?.result !== "not found") {
    throw new Error(`Cloudinary did not delete ${publicId}: ${res?.result ?? "no answer"}`);
  }
}
