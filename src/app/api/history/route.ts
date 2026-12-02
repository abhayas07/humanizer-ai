import { NextRequest, NextResponse } from "next/server";
import { createServerSupabaseClient } from "@/lib/supabase/server";
import { historyQuerySchema } from "@/lib/validation/humanize";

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
  const parsed = historyQuerySchema.safeParse({
    q: searchParams.get("q") ?? "",
    mode: searchParams.get("mode") ?? "all",
    limit: searchParams.get("limit") ?? 50,
  });

  if (!parsed.success) {
    return NextResponse.json({ error: "Invalid query parameters" }, { status: 400 });
  }

  let query = supabase
    .from("rewrites")
    .select("*")
    .eq("user_id", user.id)
    .order("created_at", { ascending: false })
    .limit(parsed.data.limit);

  if (parsed.data.mode !== "all") {
    query = query.eq("mode", parsed.data.mode);
  }

  if (parsed.data.q) {
    const escaped = parsed.data.q.replace(/[%_,]/g, "");
    if (escaped) {
      query = query.or(
        `original_text.ilike.%${escaped}%,rewritten_text.ilike.%${escaped}%`,
      );
    }
  }

  const { data, error } = await query;
  if (error) {
    return NextResponse.json(
      { error: "Failed to load rewrite history." },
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

  const { error } = await supabase.from("rewrites").delete().eq("user_id", user.id);
  if (error) {
    return NextResponse.json(
      { error: "Failed to clear rewrite history." },
      { status: 500 },
    );
  }

  return NextResponse.json({ ok: true });
}
