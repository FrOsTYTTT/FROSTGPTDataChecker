const timeoutSignal=()=>AbortSignal.timeout(3000);
async function probe(name,url,options={}){
 if(!url)return {id:options.id,name,status:"Verification unavailable",message:"Check Unavailable, This Is Not Connected To Your Email/Account At ALL, this is all provided inside of the website.",responseMs:null};
 const started=Date.now();
 try{
  const response=await fetch(url,{method:"GET",headers:options.headers||{},signal:timeoutSignal(),redirect:"follow"});
  const ms=Date.now()-started;
  if(response.ok)return {id:options.id,name,status:"Operational",message:"Endpoint responded with HTTP "+response.status+".",responseMs:ms};
  if(response.status===401||response.status===403)return {id:options.id,name,status:"Degraded",message:"Endpoint is reachable but requires authorization (HTTP "+response.status+").",responseMs:ms};
  return {id:options.id,name,status:response.status>=500?"Outage":"Degraded",message:"Endpoint returned HTTP "+response.status+".",responseMs:ms};
 }catch(error){return {id:options.id,name,status:"Outage",message:error.name==="TimeoutError"?"Endpoint timed out.":"Could not reach the configured endpoint.",responseMs:Date.now()-started}}
}
async function checkGemini(key){
 if(!key)return {id:"gemini",name:"FROSTGPT Gemini",status:"Not configured",message:"Add GEMINI_API_KEY as an encrypted Cloudflare secret to enable this check.",responseMs:null};
 const started=Date.now();
 try{
  const response=await fetch("https://generativelanguage.googleapis.com/v1beta/models?key="+encodeURIComponent(key),{signal:timeoutSignal()});
  return {id:"gemini",name:"FROSTGPT Gemini",status:response.ok?"Operational":response.status===401||response.status===403?"Degraded":"Outage",message:response.ok?"Gemini API accepted the configured key.":"Gemini API returned HTTP "+response.status+".",responseMs:Date.now()-started};
 }catch(error){return {id:"gemini",name:"FROSTGPT Gemini",status:"Outage",message:error.name==="TimeoutError"?"Gemini API timed out.":"Gemini API could not be reached.",responseMs:Date.now()-started}}
}
export async function onRequestGet({env}){
 const apiBase=(env.FROSTGPT_API_BASE_URL||"").replace(/\/$/,"");
 const checks=await Promise.all([
  probe("FROSTGPT website",env.FROSTGPT_SITE_URL||"https://frostgptai.pages.dev/",{id:"site"}),
  probe("FROSTGPT Flash 3.0 API",apiBase?apiBase+"/health":null,{id:"flash"}),
  checkGemini(env.GEMINI_API_KEY),
  probe("Image Creation",env.FROSTGPT_IMAGE_CHECK_URL,{id:"image"}),
  probe("Speech API",env.FROSTGPT_SPEECH_CHECK_URL,{id:"speech"}),
  probe("Developer API",env.FROSTGPT_DEV_API_CHECK_URL,{id:"developer"}),
  probe("Firebase",env.FIREBASE_CHECK_URL,{id:"firebase"}),
  Promise.resolve({id:"keys",name:"API Keys",status:"Verification unavailable",message:"API key verification is paused until the FrOsTAI server is connected through the website.",responseMs:null})
 ]);
 return new Response(JSON.stringify({checkedAt:new Date().toISOString(),checks}),{headers:{"Content-Type":"application/json; charset=utf-8","Cache-Control":"no-store, no-cache, must-revalidate","Access-Control-Allow-Origin":"*"}});
}
