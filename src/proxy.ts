import { NextResponse, type NextRequest } from "next/server";

/**
 * Filtre rapide de l'administration : sans cookie de session, renvoi direct vers
 * la connexion. La vraie vérification (session en base + double authentification)
 * est faite par requireAdmin() dans chaque page et chaque action.
 */
export function proxy(request: NextRequest) {
  const { pathname } = request.nextUrl;
  const open = pathname === "/admin/login";
  if (!open && !request.cookies.has("safeya_admin")) {
    return NextResponse.redirect(new URL("/admin/login", request.url));
  }
  return NextResponse.next();
}

export const config = {
  matcher: ["/admin", "/admin/:path*"],
};
