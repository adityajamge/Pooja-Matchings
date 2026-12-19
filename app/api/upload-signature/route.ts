import { requireAuth } from "@/lib/session";
import { signUpload } from "@/lib/cloudinary";

export async function POST() {
  const denied = await requireAuth();
  if (denied) return denied;
  try {
    return Response.json(signUpload());
  } catch (e) {
    return Response.json({ error: (e as Error).message }, { status: 500 });
  }
}
