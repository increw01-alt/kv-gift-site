/**
 * 옛 그누보드 주소(/bbs/*) 처리 (Cloudflare Pages Functions)
 *
 *   - 새 사이트에 남아 있는 글·목록·안내 페이지 → 새 주소로 301
 *   - 그 외(비밀번호·로그인·검색·삭제된 글 등)    → 410 + 404.html 화면
 *
 * 이 처리가 없으면 옛 주소가 모두 홈 화면을 200으로 돌려주어 구글이 중복 페이지로 수집한다.
 * robots.txt로 /bbs/를 막지 말 것: 구글이 301·410을 읽지 못해 옛 주소가 정리되지 않는다.
 */
const BOARDS = new Set([
  "free", "gc_information", "gc_tip", "gc_word",
  "general_notice", "purchase", "sale", "sense",
]);
const PAGES = new Set(["intro", "guide", "provision", "privacy", "noemail", "disclaimer"]);

/** 옛 주소에 대응하는 새 경로. 대응하는 주소가 없으면 null */
export function newPath(url) {
  const file = url.pathname.replace(/^\/bbs\/?/, "");
  const q = url.searchParams;
  if (file === "board.php") {
    const board = q.get("bo_table");
    if (!BOARDS.has(board)) return null;
    if (!q.has("wr_id")) return `/board/${board}/`;
    const id = q.get("wr_id");
    return /^[1-9]\d{0,7}$/.test(id) ? `/board/${board}/${id}` : null;
  }
  if (file === "page.php") return PAGES.has(q.get("hid")) ? `/${q.get("hid")}` : null;
  if (file === "faq.php") return "/faq";
  return null;
}

export async function onRequest({ request, env }) {
  const url = new URL(request.url);
  const path = newPath(url);
  if (path) {
    const target = new URL(path, url.origin);
    target.hostname = target.hostname.replace(/^www\./, "");
    const found = await env.ASSETS.fetch(new Request(new URL(path, url.origin), { method: "HEAD" }));
    if (found.status === 200) {
      return new Response(null, {
        status: 301,
        headers: { location: target.href, "cache-control": "public, max-age=3600" },
      });
    }
  }
  const page = await env.ASSETS.fetch(new Request(new URL("/404", url.origin)));
  return new Response(request.method === "HEAD" ? null : page.body, {
    status: 410,
    headers: { "content-type": "text/html; charset=utf-8", "cache-control": "public, max-age=3600" },
  });
}
