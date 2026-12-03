const grid=document.getElementById("service-grid");
const refreshButton=document.getElementById("refresh-button");
const overallTitle=document.getElementById("overall-title");
const overallDescription=document.getElementById("overall-description");
const overallPill=document.getElementById("overall-pill");
const lastChecked=document.getElementById("last-checked");
const symbols={site:"⌂",flash:"✧",gemini:"✦",image:"▧",speech:"♫",developer:"⌘",firebase:"◈",keys:"⚿"};
let checking=false;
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
 if(checking)return;checking=true;refreshButton.disabled=true;refreshButton.innerHTML='<span aria-hidden="true">↻</span> Checking…';
 try{
  const response=await fetch("/api/status",{cache:"no-store",headers:{"Accept":"application/json"}});
  if(!response.ok)throw new Error("Tracker endpoint returned HTTP "+response.status);
  const data=await response.json();render(data);
 }catch(error){
  overallTitle.textContent="Tracker endpoint unavailable";overallDescription.textContent="The status-check function could not be reached. "+error.message;
  overallPill.className="status-pill status-outage";overallPill.innerHTML="<i></i> Tracker unavailable";
  grid.innerHTML='<article class="service-card"><h3>Unable to load live checks</h3><p>Deploy the Cloudflare Pages Function at /api/status and try again.</p></article>';
 }finally{checking=false;refreshButton.disabled=false;refreshButton.innerHTML='<span aria-hidden="true">↻</span> Refresh checks'}
}
refreshButton.addEventListener("click",runChecks);
runChecks();window.setInterval(runChecks,60000);
