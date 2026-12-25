import { createPublicKey, verify, type JsonWebKey } from "node:crypto";

export type PublicKey = JsonWebKey & { kid?: string; alg?: string };
export type Claims = { sub: string; exp: number; is_anonymous?: boolean };

const decode = (part: string) => JSON.parse(Buffer.from(part, "base64url").toString());

/**
 * Проверяет подпись токена открытым ключом Supabase, без лишнего запроса.
 * null означает, что проверить здесь нельзя: тогда спрашиваем сам Supabase.
 */
export function verifyToken(token: string, keys: PublicKey[], now = Date.now()): Claims | null {
  try {
    const [head, body, signature, extra] = token.split(".");
    if (!signature || extra !== undefined) return null;
    const { alg, kid } = decode(head);
    if (alg !== "ES256" || !kid) return null;
    const key = keys.find((k) => k.kid === kid && k.kty === "EC" && k.crv === "P-256");
    if (!key) return null;
    const valid = verify(
      "sha256",
      Buffer.from(`${head}.${body}`),
      { key: createPublicKey({ key, format: "jwk" }), dsaEncoding: "ieee-p1363" },
      Buffer.from(signature, "base64url"),
    );
    if (!valid) return null;
    const claims = decode(body);
    if (claims.aud !== "authenticated" || typeof claims.sub !== "string") return null;
    if (typeof claims.exp !== "number" || claims.exp * 1000 <= now) return null;
    return claims;
  } catch {
    return null;
  }
}
