import { NextResponse, type NextRequest } from "next/server";

/**
 * Primeira barreira: quem não tem cookie de sessão é levado ao /login.
 * É só uma checagem rápida. A validação de verdade (sessão no banco, conta ativa,
 * permissões) acontece no servidor, em cada página e em cada ação.
 */
const SESSION_COOKIE = "ocdt_session";
const PUBLIC_PATHS = ["/login"];

export function proxy(request: NextRequest) {
  const { pathname, search } = request.nextUrl;
  if (PUBLIC_PATHS.some((p) => pathname === p || pathname.startsWith(p + "/"))) return NextResponse.next();
  if (request.cookies.has(SESSION_COOKIE)) return NextResponse.next();

  const url = new URL("/login", request.url);
  if (pathname !== "/") url.searchParams.set("next", pathname + search);
  return NextResponse.redirect(url);
}

export const config = {
  // Não intercepta arquivos estáticos, imagens, logo e ícone.
  matcher: ["/((?!_next/static|_next/image|brand/|icon.svg|favicon.ico).*)"],
};
