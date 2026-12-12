import { supabaseAdmin } from "@/lib/supabaseAdmin";
import { NextResponse } from "next/server";

export async function DELETE(
  request: Request,
  { params }: { params: Promise<{ id: string }> },
) {
  try {
    const { id } = await params;

    const { error } = await supabaseAdmin
      .from("mr_master_checkins")
      .delete()
      .eq("id", id);

    if (error) {
      return NextResponse.json(
        { message: "Error deleting check-in", error: error.message },
        { status: 500 },
      );
    }

    return NextResponse.json({ message: "Check-in deleted" });
  } catch (error: unknown) {
    const message = error instanceof Error ? error.message : "Unknown error";
    return NextResponse.json({ message: "Internal Server Error", error: message }, { status: 500 });
  }
}
