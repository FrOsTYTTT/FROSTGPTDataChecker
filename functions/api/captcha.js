export async function onRequestPost({request, env}) {
  if (!env.TURNSTILE_SECRET_KEY) {
    return Response.json({success:false,message:"CAPTCHA verification is not configured."},{status:503});
  }
  let body;
  try { body = await request.json(); }
  catch { return Response.json({success:false,message:"Invalid verification request."},{status:400}); }
  const token = typeof body.token === "string" ? body.token : "";
  if (!token || token.length > 4096) {
    return Response.json({success:false,message:"Please complete the security check."},{status:400});
  }
  const form = new URLSearchParams();
  form.set("secret", env.TURNSTILE_SECRET_KEY);
  form.set("response", token);
  const remoteIp = request.headers.get("CF-Connecting-IP");
  if (remoteIp) form.set("remoteip", remoteIp);
  try {
    const result = await fetch("https://challenges.cloudflare.com/turnstile/v0/siteverify", {
      method:"POST",
      headers:{"Content-Type":"application/x-www-form-urlencoded"},
      body:form
    });
    const verification = await result.json();
    if (!verification.success) {
      return Response.json({success:false,message:"Verification failed. Please try again."},{status:403});
    }
    return Response.json({success:true},{headers:{"Cache-Control":"no-store"}});
  } catch {
    return Response.json({success:false,message:"Could not verify the security check. Please try again."},{status:502});
  }
}
