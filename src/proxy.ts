import { decodeJwt } from "jose";
import { NextResponse } from "next/server";
import type { NextRequest } from "next/server";
import { forwardHeadersFrom } from "@/lib/client-forwarding";
import { getServerApiUrl } from "@/lib/api-url";

const PROTECTED_ROUTES = [
  "/events/new",
  "/tickets",
  "/messages",
  "/settings",
  "/dashboard",
  "/favorites",
];

// Pages publiques situées sous une route protégée.
const PUBLIC_EXCEPTIONS = ["/tickets/verify"];

// Pages publiques exactes : le formulaire de création s'ouvre sans compte
// (brouillon) ; ses sous-pages (retour de paiement, succès) restent protégées.
const PUBLIC_EXACT = ["/events/new"];

const GUEST_ONLY_ROUTES = ["/", "/auth/login", "/auth/register"];
const REFRESH_SKEW_SECONDS = 60;

type SessionTokens = {
  token: string;
  refreshToken: string;
};

const getApiBaseUrl = getServerApiUrl;

const getCookieOptions = () => ({
  httpOnly: true,
  secure: process.env.NODE_ENV === "production",
  sameSite: "lax" as const,
  path: "/",
});

function isAccessTokenUsable(token: string): boolean {
  try {
    const payload = decodeJwt(token);

    if (payload.type && payload.type !== "access") {
      return false;
    }

    if (!payload.exp) {
      return false;
    }

    const expiresAt = payload.exp * 1000;
    const refreshBefore = Date.now() + REFRESH_SKEW_SECONDS * 1000;
    return expiresAt > refreshBefore;
  } catch {
    return false;
  }
}

function getTokensFromPayload(payload: unknown): SessionTokens | null {
  const data = payload as {
    token?: unknown;
    refreshToken?: unknown;
    data?: {
      token?: unknown;
      refreshToken?: unknown;
    };
  };

  const token = data.token || data.data?.token;
  const refreshToken = data.refreshToken || data.data?.refreshToken;

  if (typeof token !== "string" || typeof refreshToken !== "string") {
    return null;
  }

  return { token, refreshToken };
}

type RefreshResult = {
  tokens: SessionTokens | null;
  isUnauthorized?: boolean;
};

async function refreshSession(
  refreshToken: string,
  request: NextRequest,
): Promise<RefreshResult> {
  try {
    const response = await fetch(`${getApiBaseUrl()}/api/auth/refresh`, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        // IP du visiteur pour la limitation des appels du backend.
        ...forwardHeadersFrom(request.headers),
      },
      body: JSON.stringify({ refreshToken }),
      cache: "no-store",
    });

    if (response.status === 401 || response.status === 403) {
      return { tokens: null, isUnauthorized: true };
    }

    if (!response.ok) {
      return { tokens: null, isUnauthorized: false };
    }

    const tokens = getTokensFromPayload(await response.json());
    return { tokens, isUnauthorized: false };
  } catch {
    return { tokens: null, isUnauthorized: false };
  }
}

function continueWithSession(
  request: NextRequest,
  tokens: SessionTokens,
): NextResponse {
  const requestHeaders = new Headers(request.headers);
  const cookies = request.cookies
    .getAll()
    .filter(({ name }) => name !== "token" && name !== "refreshToken")
    .map(({ name, value }) => `${name}=${value}`);

  cookies.push(`token=${tokens.token}`);
  cookies.push(`refreshToken=${tokens.refreshToken}`);
  requestHeaders.set("cookie", cookies.join("; "));

  const response = NextResponse.next({
    request: { headers: requestHeaders },
  });

  response.cookies.set("token", tokens.token, {
    ...getCookieOptions(),
    maxAge: 15 * 60,
  });
  response.cookies.set("refreshToken", tokens.refreshToken, {
    ...getCookieOptions(),
    maxAge: 30 * 24 * 60 * 60,
  });

  return response;
}

function clearSession(response: NextResponse): NextResponse {
  response.cookies.set("token", "", {
    ...getCookieOptions(),
    maxAge: 0,
  });
  response.cookies.set("refreshToken", "", {
    ...getCookieOptions(),
    maxAge: 0,
  });
  return response;
}

function redirectWithSession(
  request: NextRequest,
  pathname: string,
  tokens: SessionTokens,
): NextResponse {
  const response = NextResponse.redirect(
    new URL(pathname, request.nextUrl.origin),
  );

  response.cookies.set("token", tokens.token, {
    ...getCookieOptions(),
    maxAge: 15 * 60,
  });
  response.cookies.set("refreshToken", tokens.refreshToken, {
    ...getCookieOptions(),
    maxAge: 30 * 24 * 60 * 60,
  });

  return response;
}

function redirectToLogin(request: NextRequest): NextResponse {
  const loginUrl = new URL("/auth/login", request.nextUrl.origin);
  loginUrl.searchParams.set("from", request.nextUrl.pathname);
  return clearSession(NextResponse.redirect(loginUrl));
}

// Modification d'un événement : /events/<id>/edit.
const EDIT_EVENT_ROUTE = /^\/events\/[^/]+\/edit\/?$/;

function isProtectedRoute(pathname: string): boolean {
  if (PUBLIC_EXACT.includes(pathname.replace(/\/$/, ""))) return false;
  if (
    PUBLIC_EXCEPTIONS.some(
      (route) => pathname === route || pathname.startsWith(`${route}/`),
    )
  ) {
    return false;
  }
  return (
    EDIT_EVENT_ROUTE.test(pathname) ||
    PROTECTED_ROUTES.some(
      (route) => pathname === route || pathname.startsWith(`${route}/`),
    )
  );
}

function isGuestOnlyRoute(pathname: string): boolean {
  return GUEST_ONLY_ROUTES.includes(pathname);
}

export async function proxy(request: NextRequest) {
  const { nextUrl, cookies } = request;
  const pathname = nextUrl.pathname;

  // Bypass immédiat pour les assets statiques et PWA (évite les 500 et les latences inutiles)
  if (
    pathname === "/sw.js" ||
    pathname === "/manifest.webmanifest" ||
    pathname === "/manifest.json" ||
    pathname.startsWith("/images/") ||
    /\.(?:svg|png|jpg|jpeg|gif|webp|ico|woff|woff2|ttf|css|js)$/.test(pathname)
  ) {
    return NextResponse.next();
  }

  const token = cookies.get("token")?.value;
  const refreshToken = cookies.get("refreshToken")?.value;
  const isProtected = isProtectedRoute(pathname);

  if (isProtected) {
    if (token && isAccessTokenUsable(token)) {
      return NextResponse.next();
    }

    if (refreshToken) {
      const refreshed = await refreshSession(refreshToken, request);
      if (refreshed.tokens) {
        return continueWithSession(request, refreshed.tokens);
      }
      // API lente ou injoignable : la session est gardée, la page réessaie
      // (AuthProvider). Seul un refus de l'API renvoie à la connexion.
      if (!refreshed.isUnauthorized) {
        return NextResponse.next();
      }
    }

    return redirectToLogin(request);
  }

  if (isGuestOnlyRoute(pathname)) {
    if (token && isAccessTokenUsable(token)) {
      return NextResponse.redirect(new URL("/events", nextUrl.origin));
    }

    if (refreshToken) {
      const refreshed = await refreshSession(refreshToken, request);
      if (refreshed.tokens) {
        return redirectWithSession(request, "/events", refreshed.tokens);
      }
    }
  }

  // Refresh the session before rendering regular pages. Server Components can
  // read cookies, but Next.js does not allow them to set or delete cookies.
  if (!token || !isAccessTokenUsable(token)) {
    if (refreshToken) {
      const refreshed = await refreshSession(refreshToken, request);
      if (refreshed.tokens) {
        return continueWithSession(request, refreshed.tokens);
      }
      if (refreshed.isUnauthorized) {
        return clearSession(NextResponse.next());
      }
    } else if (token) {
      return clearSession(NextResponse.next());
    }
  }

  return NextResponse.next();
}

export const config = {
  matcher: [
    "/((?!api|_next/static|_next/image|favicon.ico|sitemap.xml|robots.txt|sw.js|manifest.webmanifest|manifest.json|.*\\.(?:svg|png|jpg|jpeg|gif|webp|ico|woff|woff2|ttf|css|js)).*)",
  ],
};
