import { NextResponse, type NextRequest } from "next/server";
import { createClient } from "@/lib/supabase/server";

/**
 * Lien d'invitation (et QR code) : ajoute l'élève connecté à la classe puis
 * l'y emmène. Non connecté, le proxy l'envoie d'abord sur /login, qui le
 * ramène ici ensuite.
 */
export async function GET(
  request: NextRequest,
  { params }: { params: Promise<{ token: string }> },
) {
  const { token } = await params;
  const origin = request.nextUrl.origin;
  if (!/^[A-Za-z0-9_-]{10,100}$/.test(token)) {
    return NextResponse.redirect(new URL("/join?erreur=lien", origin));
  }
  const supabase = await createClient();
  const { data: groupId, error } = await supabase.rpc("join_group", {
    p_kind: "token",
    p_value: token,
  });
  if (error || !groupId) {
    if (error && error.message !== "group_not_found")
      console.error("[join/token]", error.code, error.message);
    return NextResponse.redirect(new URL("/join?erreur=lien", origin));
  }
  return NextResponse.redirect(new URL(`/g/${groupId}`, origin));
}
