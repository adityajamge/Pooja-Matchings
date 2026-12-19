import { query } from "@/lib/db";
import { requireAuth } from "@/lib/session";
import { cleanText } from "@/lib/bills";

export async function GET() {
  const denied = await requireAuth();
  if (denied) return denied;
  try {
    const rows = await query(`select name from suppliers order by name`);
    return Response.json({ suppliers: rows.map((r) => r.name as string) });
  } catch (e) {
    console.error(e);
    return Response.json({ error: "Could not load suppliers" }, { status: 500 });
  }
}

export async function POST(req: Request) {
  const denied = await requireAuth();
  if (denied) return denied;

  const body = await req.json().catch(() => ({}));
  const name = cleanText(body.name, 100);
  if (!name) return Response.json({ error: "Name needed" }, { status: 400 });

  try {
    await query(`insert into suppliers (name) values ($1) on conflict (name) do nothing`, [name]);
    return Response.json({ name }, { status: 201 });
  } catch (e) {
    console.error(e);
    return Response.json({ error: "Could not add the supplier" }, { status: 500 });
  }
}
