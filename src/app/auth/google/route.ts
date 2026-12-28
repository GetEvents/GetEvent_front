import { createHash, randomBytes } from "node:crypto";
import { NextResponse } from "next/server";
import { GOOGLE_LOGIN_COOKIE } from "@/lib/google-login";
import { PUBLIC_API_URL } from "@/lib/api-url";

export const dynamic = "force-dynamic";

/**
 * Départ de la connexion Google. Un secret reste dans un cookie de ce
 * navigateur ; l'API n'en reçoit que l'empreinte. Au retour, la session n'est
 * ouverte que dans le navigateur qui possède ce secret.
 */
export function GET() {
  const verifier = randomBytes(32).toString("hex");
  const challenge = createHash("sha256").update(verifier).digest("hex");
  const response = NextResponse.redirect(
    `${PUBLIC_API_URL}/api/auth/google?challenge=${challenge}`,
  );
  response.headers.set("Cache-Control", "no-store");
  response.cookies.set(GOOGLE_LOGIN_COOKIE, verifier, {
    httpOnly: true,
    secure: process.env.NODE_ENV === "production",
    sameSite: "lax",
    path: "/auth",
    maxAge: 10 * 60,
  });
  return response;
}
