export async function onRequestGet({env}) {
  const siteKey = env.TURNSTILE_SITE_KEY || "";
  return new Response(JSON.stringify({siteKey}), {
    headers: {
      "Content-Type": "application/json; charset=utf-8",
      "Cache-Control": "no-store"
    }
  });
}
