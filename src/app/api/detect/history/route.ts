import { NextRequest, NextResponse } from "next/server";
import { createServerSupabaseClient } from "@/lib/supabase/server";
import { detectionHistoryQuerySchema } from "@/lib/validation/detect";

export async function GET(request: NextRequest) {
  const supabase = await createServerSupabaseClient();
  if (!supabase) {
    return NextResponse.json(
      { error: "Supabase is not configured on this server." },
      { status: 503 },
    );
  }

  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const { searchParams } = new URL(request.url);
  const parsed = detectionHistoryQuerySchema.safeParse({
    q: searchParams.get("q") ?? "",
    limit: searchParams.get("limit") ?? 50,
  });

  if (!parsed.success) {
    return NextResponse.json({ error: "Invalid query parameters" }, { status: 400 });
  }

  let query = supabase
    .from("detection_reports")
    .select("*")
    .eq("user_id", user.id)
    .order("created_at", { ascending: false })
    .limit(parsed.data.limit);

  if (parsed.data.q) {
    const escaped = parsed.data.q.replace(/[%_,]/g, "");
    if (escaped) {
      query = query.or(
        `input_text.ilike.%${escaped}%,file_name.ilike.%${escaped}%`,
      );
    }
  }

  const { data, error } = await query;
  if (error) {
    return NextResponse.json(
      { error: "Failed to load detection reports." },
      { status: 500 },
    );
  }

  return NextResponse.json({ items: data ?? [] });
}

export async function DELETE() {
  const supabase = await createServerSupabaseClient();
  if (!supabase) {
    return NextResponse.json(
      { error: "Supabase is not configured on this server." },
      { status: 503 },
    );
  }

  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const { error } = await supabase
    .from("detection_reports")
    .delete()
    .eq("user_id", user.id);

  if (error) {
    return NextResponse.json(
      { error: "Failed to clear detection history." },
      { status: 500 },
    );
  }

  return NextResponse.json({ ok: true });
}
