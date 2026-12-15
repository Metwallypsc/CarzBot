import { NextResponse } from "next/server";
export async function POST() {
  return NextResponse.json({ error: "استخدم محرك البحث" }, { status: 410 });
}
