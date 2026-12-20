import { NextResponse } from "next/server";
import { eq } from "drizzle-orm";
import { db, schema } from "@/db";

/** Lets the photo page poll a running cleanup, staging, dusk or video job. */
export async function GET(_req: Request, ctx: RouteContext<"/api/jobs/[kind]/[id]">) {
  const { kind, id } = await ctx.params;
  const t =
    kind === "cleanup" ? schema.cleanups : kind === "staging" ? schema.stagings : kind === "twilight" ? schema.twilights : kind === "video" ? schema.videos : null;
  if (!t) return NextResponse.json({ error: "Unknown job type" }, { status: 404 });
  const job = db.select({ status: t.status, error: t.error }).from(t).where(eq(t.id, Number(id))).get();
  if (!job) return NextResponse.json({ error: "Not found" }, { status: 404 });
  return NextResponse.json(job, { headers: { "Cache-Control": "no-store" } });
}
