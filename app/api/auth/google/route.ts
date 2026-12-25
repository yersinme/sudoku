import { createHash, randomBytes } from "node:crypto";
import { cookies, headers } from "next/headers";
import { cookieOptions, getSession } from "@/lib/account/session";
import { jsonRoute } from "@/lib/api";
import { BadRequest } from "@/lib/sudoku/service";
import { linkGoogleUrl, loginGoogleUrl } from "@/lib/supabase/api";

/** link сохраняет текущий аккаунт, login входит в сохранённый раньше. */
export const POST = jsonRoute(async (input) => {
  const mode = (input as { mode?: unknown } | null)?.mode;
  if (mode !== "link" && mode !== "login") throw new BadRequest("Unknown mode");
  const session = await getSession();
  if (!session) throw new BadRequest("No account");

  const list = await headers();
  const protocol = list.get("x-forwarded-proto")?.split(",")[0] ?? "http";
  const redirectTo = `${protocol}://${list.get("host")}/auth/callback`;

  // PKCE: код от Google сможет обменять только этот браузер.
  const verifier = randomBytes(48).toString("base64url");
  const challenge = createHash("sha256").update(verifier).digest("base64url");
  const url =
    mode === "link"
      ? await linkGoogleUrl(session.token, redirectTo, challenge)
      : loginGoogleUrl(redirectTo, challenge);
  (await cookies()).set("sudoku_pkce", verifier, { ...cookieOptions, maxAge: 600 });
  return { url };
});
