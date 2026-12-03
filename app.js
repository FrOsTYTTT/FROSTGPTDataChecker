const grid=document.getElementById("service-grid");
const overallTitle=document.getElementById("overall-title");
const overallDescription=document.getElementById("overall-description");
const overallPill=document.getElementById("overall-pill");
const lastChecked=document.getElementById("last-checked");
const symbols={site:"⌂",flash:"✧",gemini:"✦",image:"▧",speech:"♫",developer:"⌘",firebase:"◈",keys:"⚿"};
let checking=false;
let captchaPassed=false;
const gate=document.getElementById("captcha-gate");
const captchaMessage=document.getElementById("captcha-message");
function showCaptchaError(message){captchaMessage.textContent=message;}
async function verifyCaptcha(token){
 if(!token)return;
 showCaptchaError("Verifying…");
 try{
  const response=await fetch("/api/captcha",{method:"POST",headers:{"Content-Type":"application/json","Accept":"application/json"},body:JSON.stringify({token})});
  const result=await response.json();
  if(!response.ok||!result.success)throw new Error(result.message||"Verification failed. Please try again.");
  captchaPassed=true;document.body.classList.remove("captcha-gate-visible");document.body.classList.add("captcha-passed");
  runChecks();
 }catch(error){showCaptchaError(error.message);if(window.turnstile)window.turnstile.reset();}
}
async function initializeCaptcha(){
 try{
  const response=await fetch("/api/captcha-config",{cache:"no-store"});
  const config=await response.json();
  if(!response.ok||!config.siteKey){showCaptchaError("CAPTCHA is not configured yet. The tracker is locked until the site owner adds the Turnstile keys.");return;}
  const script=document.createElement("script");script.src="https://challenges.cloudflare.com/turnstile/v0/api.js?render=explicit";script.async=true;script.defer=true;
  script.onload=()=>window.turnstile.render("#turnstile-widget",{sitekey:config.siteKey,theme:"dark",callback:verifyCaptcha,"error-callback":()=>showCaptchaError("Security check failed to load. Please refresh the page."),"expired-callback":()=>showCaptchaError("Verification expired. Please complete the check again.")});
  script.onerror=()=>showCaptchaError("Could not load the security check. Please refresh the page.");document.head.appendChild(script);
 }catch(error){showCaptchaError("Could not start the security check. Please refresh the page.");}
}
const escapeHtml=value=>String(value??"").replace(/[&<>"']/g,c=>({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[c]));
function statusClass(status){return status==="Operational"?"status-operational":status==="Degraded"?"status-degraded":status==="Outage"?"status-outage":status==="Verification unavailable"?"status-unavailable":"status-pending"}
function render(data){
 const items=data.checks||[];
 grid.innerHTML=items.map(item=>`<article class="service-card">
  <div class="service-top"><span class="service-symbol">${symbols[item.id]||"•"}</span><span class="status-pill ${statusClass(item.status)}"><i></i>${escapeHtml(item.status)}</span></div>
  <h3>${escapeHtml(item.name)}</h3><p>${escapeHtml(item.message)}</p>
  <div class="service-bottom"><span>Response time</span><strong>${item.responseMs==null?"—":escapeHtml(item.responseMs+" ms")}</strong></div>
 </article>`).join("");
 const active=items.filter(x=>x.status!=="Verification unavailable");
 const down=active.filter(x=>x.status==="Outage").length;
 const degraded=active.filter(x=>x.status==="Degraded").length;
 const operational=active.filter(x=>x.status==="Operational").length;
 const pending=active.filter(x=>x.status==="Checking"||x.status==="Not configured").length;
 let status="Operational",title="All monitored services operational",description=operational+" services responding normally.";
 if(down){status="Outage";title="Service interruption detected";description=down+" service(s) are currently reporting an outage."}
 else if(degraded||pending){status="Degraded";title="Some checks need attention";description=degraded+" degraded · "+pending+" not configured or not yet verified."}
 overallTitle.textContent=title;overallDescription.textContent=description;
 overallPill.className="status-pill "+statusClass(status);overallPill.innerHTML="<i></i>"+status;
 lastChecked.textContent="Last checked: "+new Date(data.checkedAt).toLocaleString();
 document.getElementById("uptime-state").textContent="Not yet available";
}
async function runChecks(){
 if(checking)return;checking=true;document.getElementById("live-indicator").classList.add("is-checking");
 try{
  const response=await fetch("/api/status",{cache:"no-store",headers:{"Accept":"application/json"}});
  if(!response.ok)throw new Error("Tracker endpoint returned HTTP "+response.status);
  const data=await response.json();render(data);
 }catch(error){
  overallTitle.textContent="Tracker endpoint unavailable";overallDescription.textContent="The status-check function could not be reached. "+error.message;
  overallPill.className="status-pill status-outage";overallPill.innerHTML="<i></i> Tracker unavailable";
  grid.innerHTML='<article class="service-card"><h3>Unable to load live checks</h3><p>Deploy the Cloudflare Pages Function at /api/status and try again.</p></article>';
 }finally{checking=false;document.getElementById("live-indicator").classList.remove("is-checking")}
}
window.setInterval(()=>{if(captchaPassed)runChecks()},15000);
