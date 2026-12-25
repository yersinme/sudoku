import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import type { NextRequest } from "next/server";
import { clientIp, saveSession } from "@/lib/account/session";
import { exchangeCode } from "@/lib/supabase/api";

/** Сюда Google и Supabase возвращают игрока. */
export async function GET(request: NextRequest) {
  const query = request.nextUrl.searchParams;
  const jar = await cookies();
  const verifier = jar.get("sudoku_pkce")?.value;
  jar.delete("sudoku_pkce");

  let result = "error";
  const code = query.get("code");
  if (query.get("error_code") === "identity_already_exists") {
    result = "exists";
  } else if (query.get("error") === "access_denied") {
    result = "cancelled";
  } else if (code && verifier) {
    try {
      await saveSession(await exchangeCode(code, verifier, await clientIp()));
      result = "saved";
    } catch (error) {
      console.error(error);
    }
  }
  redirect(`/profile?auth=${result}`);
}
