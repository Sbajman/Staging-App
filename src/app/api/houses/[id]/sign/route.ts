import { NextResponse } from "next/server";
import { getHouse } from "@/lib/data";
import { cloudinaryReady, signUpload } from "@/lib/cloudinary";

export async function POST(_req: Request, ctx: RouteContext<"/api/houses/[id]/sign">) {
  const { id } = await ctx.params;
  const house = await getHouse(Number(id));
  if (!house) return NextResponse.json({ error: "House not found" }, { status: 404 });
  if (!cloudinaryReady()) {
    return NextResponse.json(
      { error: "Cloudinary isn't set up. Add CLOUDINARY_URL to .env.local and restart the app." },
      { status: 503 },
    );
  }
  return NextResponse.json(signUpload(house.id));
}
