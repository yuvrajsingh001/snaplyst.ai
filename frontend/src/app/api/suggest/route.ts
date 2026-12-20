import { signedIn } from "@/lib/serverAuth";
import { identify } from "@/lib/suggestions";
export const maxDuration = 35;
export async function POST(req: Request) {
  const auth = await signedIn(req);
  if (!auth) return new Response(null, { status: 401 });
  const { data, error } = await auth.db.rpc("snaplyst_plan");
  if (error || data?.pro !== true) return new Response(null, { status: 403 });
  if (!process.env.GEMINI_API_KEY) return new Response(null, { status: 503 });
  if (
    req.headers.get("content-type") !== "image/jpeg" ||
    Number(req.headers.get("content-length")) > 2000000
  )
    return new Response(null, { status: 415 });
  const bytes = Buffer.from(await req.arrayBuffer());
  if (bytes.length > 2000000 || bytes[0] !== 255 || bytes[1] !== 216)
    return new Response(null, { status: 400 });
  try {
    return Response.json(
      await identify(bytes.toString("base64"), process.env.GEMINI_API_KEY),
    );
  } catch {
    return new Response(null, { status: 502 });
  }
}
