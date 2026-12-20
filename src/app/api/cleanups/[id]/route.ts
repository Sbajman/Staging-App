import { NextResponse } from "next/server";
import { eq } from "drizzle-orm";
import { db, schema } from "@/db";

/** Lets the photo page poll a running cleanup. */
export async function GET(_req: Request, ctx: RouteContext<"/api/cleanups/[id]">) {
  const { id } = await ctx.params;
  const job = db
    .select({ status: schema.cleanups.status, error: schema.cleanups.error })
    .from(schema.cleanups)
    .where(eq(schema.cleanups.id, Number(id)))
    .get();
  if (!job) return NextResponse.json({ error: "Not found" }, { status: 404 });
  return NextResponse.json(job, { headers: { "Cache-Control": "no-store" } });
}
