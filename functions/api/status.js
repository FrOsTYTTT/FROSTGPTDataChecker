const timeoutSignal=()=>AbortSignal.timeout(6500);
async function probe(name,url,options={}){
 if(!url)return {id:options.id,name,status:"Not configured",message:"Add the required Cloudflare Pages environment variable to enable this check.",responseMs:null};
 const started=Date.now();
 try{
  const response=await fetch(url,{method:"GET",headers:options.headers||{},signal:timeoutSignal(),redirect:"follow"});
  const ms=Date.now()-started;
  if(response.ok)return {id:options.id,name,status:"Operational",message:"Endpoint responded with HTTP "+response.status+".",responseMs:ms};
  if(response.status===401||response.status===403)return {id:options.id,name,status:"Degraded",message:"Endpoint is reachable but requires authorization (HTTP "+response.status+").",responseMs:ms};
  return {id:options.id,name,status:response.status>=500?"Outage":"Degraded",message:"Endpoint returned HTTP "+response.status+".",responseMs:ms};
 }catch(error){return {id:options.id,name,status:"Outage",message:error.name==="TimeoutError"?"Endpoint timed out.":"Could not reach the configured endpoint.",responseMs:Date.now()-started}}
}
export async function onRequestGet({env}){
 const checks=[];
 const site=env.FROSTGPT_SITE_URL||"https://frostgptai.pages.dev/";
 checks.push(await probe("FROSTGPT website",site,{id:"site"}));
 const apiBase=(env.FROSTGPT_API_BASE_URL||"").replace(/\/$/,"");
 checks.push(await probe("FROSTGPT Flash 3.0 API",apiBase?apiBase+"/health":null,{id:"flash"}));
 if(env.GEMINI_API_KEY){
  const started=Date.now();
  try{
   const response=await fetch("https://generativelanguage.googleapis.com/v1beta/models?key="+encodeURIComponent(env.GEMINI_API_KEY),{signal:timeoutSignal()});
   checks.push({id:"gemini",name:"FROSTGPT Gemini",status:response.ok?"Operational":response.status===401||response.status===403?"Degraded":"Outage",message:response.ok?"Gemini API accepted the configured key.":"Gemini API returned HTTP "+response.status+".",responseMs:Date.now()-started});
  }catch(error){checks.push({id:"gemini",name:"FROSTGPT Gemini",status:"Outage",message:"Gemini API could not be reached.",responseMs:Date.now()-started})}
 }else checks.push({id:"gemini",name:"FROSTGPT Gemini",status:"Not configured",message:"Add GEMINI_API_KEY as an encrypted Cloudflare secret to enable this check.",responseMs:null});
 checks.push(await probe("Image Creation",env.FROSTGPT_IMAGE_CHECK_URL,{id:"image"}));
 checks.push(await probe("Speech API",env.FROSTGPT_SPEECH_CHECK_URL,{id:"speech"}));
 checks.push(await probe("Developer API",env.FROSTGPT_DEV_API_CHECK_URL,{id:"developer"}));
 checks.push(await probe("Firebase",env.FIREBASE_CHECK_URL,{id:"firebase"}));
 checks.push({id:"keys",name:"API Keys",status:"Verification unavailable",message:"API key verification is paused until the FrOsTAI server is connected through the website.",responseMs:null});
 return new Response(JSON.stringify({checkedAt:new Date().toISOString(),checks}),{headers:{"Content-Type":"application/json; charset=utf-8","Cache-Control":"no-store, no-cache, must-revalidate","Access-Control-Allow-Origin":"*"}});
}
