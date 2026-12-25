import assert from "node:assert/strict";
import { generateKeyPairSync, sign } from "node:crypto";
import { test } from "node:test";
import { verifyToken } from "../lib/account/token.ts";

const pair = () => generateKeyPairSync("ec", { namedCurve: "P-256" });
const mine = pair();
const keys = [{ ...mine.publicKey.export({ format: "jwk" }), kid: "k1" }];
const b64 = (x: unknown) => Buffer.from(JSON.stringify(x)).toString("base64url");
const good = { sub: "u1", aud: "authenticated", exp: Date.now() / 1000 + 60 };

function make(claims: object, { head = { alg: "ES256", kid: "k1" } as object, key = mine.privateKey } = {}) {
  const text = `${b64(head)}.${b64(claims)}`;
  const signature = sign("sha256", Buffer.from(text), { key, dsaEncoding: "ieee-p1363" });
  return `${text}.${signature.toString("base64url")}`;
}

test("токен: принимается только настоящий и свежий", () => {
  assert.equal(verifyToken(make(good), keys)?.sub, "u1");
  const [head, , signature] = make(good).split(".");
  for (const bad of [
    `${head}.${b64({ ...good, sub: "u2" })}.${signature}`,
    make(good, { key: pair().privateKey }),
    make({ ...good, exp: 1 }),
    make({ ...good, aud: "other" }),
    make(good, { head: { alg: "none", kid: "k1" } }),
    make(good, { head: { alg: "ES256", kid: "k2" } }),
    `${b64({ alg: "none" })}.${b64(good)}.`,
    "мусор",
  ]) {
    assert.equal(verifyToken(bad, keys), null);
  }
});
