const MAX_MESSAGES=12;
const MAX_MESSAGE_LENGTH=1200;
const MAX_REQUEST_LENGTH=12000;
const json=(body,status=200)=>new Response(JSON.stringify(body),{status,headers:{"Content-Type":"application/json; charset=utf-8","Cache-Control":"no-store"}});
export async function onRequestPost({request,env}){
 if(!env.GEMINI_API_KEY)return json({error:"The assistant is not configured yet. The site owner needs to add GEMINI_API_KEY in Cloudflare Pages."},503);
 let body;
 try{body=await request.json()}catch{return json({error:"Please send a valid chat message."},400)}
 if(!Array.isArray(body.messages)||body.messages.length===0)return json({error:"Write a message first."},400);
 const messages=body.messages.slice(-MAX_MESSAGES).filter(item=>item&&["user","model"].includes(item.role)&&typeof item.text==="string").map(item=>({role:item.role,parts:[{text:item.text.slice(0,MAX_MESSAGE_LENGTH)}]}));
 const total=messages.reduce((sum,item)=>sum+item.parts[0].text.length,0);
 if(!messages.length||total>MAX_REQUEST_LENGTH||messages[messages.length-1].role!=="user")return json({error:"That message is too long. Please shorten it and try again."},400);
 const checks=Array.isArray(body.checks)?body.checks.slice(0,20).map(item=>({name:String(item.name||"").slice(0,80),status:String(item.status||"").slice(0,40),message:String(item.message||"").slice(0,180),responseMs:Number.isFinite(item.responseMs)?item.responseMs:null})): [];
 const requestedLevel=String(body.thinkingLevel||"medium").toLowerCase();
 const thinkingLevel=requestedLevel==="low"?"LOW":requestedLevel==="high"||requestedLevel==="extreme"?"HIGH":"MEDIUM";
 const systemInstruction="You are FROSTGPT Assistant, the general-purpose AI assistant built into the FROSTGPT Data Tracker website. Help with Data Tracker questions, but also answer general questions across everyday topics, technology, programming, game development, science, writing, and other appropriate subjects. Do not refuse or redirect a question merely because it is unrelated to the Data Tracker. Be friendly, concise, useful, and accurate. For Data Tracker questions, explain the dashboard, service statuses, response times, and what the tracker can and cannot verify. You may use the live service snapshot supplied below, but do not claim a service is operational unless the snapshot says Operational. Explain that Not configured means no endpoint was configured, Verification unavailable means that check is intentionally unavailable, Degraded means a response needs attention, and Outage means the endpoint check failed. Do not claim to repair services, access accounts, inspect API keys, read a visitor’s email, or perform actions that are not actually available. Never ask for passwords, API keys, verification codes, or other secrets. For official support emails, contact details, policies, or other organization-specific facts, provide them only when they are explicitly available in the conversation or reliable supplied context; otherwise clearly say you do not have verified information and do not invent an address or contact method. Distinguish verified facts from estimates, and say when you are unsure. Current live service snapshot: "+JSON.stringify(checks);
 try{
  const upstream=await fetch("https://generativelanguage.googleapis.com/v1beta/models/gemini-3.5-flash-lite:generateContent?key="+encodeURIComponent(env.GEMINI_API_KEY),{method:"POST",headers:{"Content-Type":"application/json"},body:JSON.stringify({systemInstruction:{parts:[{text:systemInstruction}]},contents:messages,generationConfig:{temperature:0.45,maxOutputTokens:600,thinkingConfig:{thinkingLevel}}}),signal:AbortSignal.timeout(20000)});
  const data=await upstream.json().catch(()=>({}));
  if(!upstream.ok)return json({error:upstream.status===429?"The assistant is busy right now. Please wait a moment and try again.":"The AI provider could not complete the request (HTTP "+upstream.status+")."},502);
  const reply=data.candidates?.[0]?.content?.parts?.map(part=>part.text||"").join("").trim();
  if(!reply)return json({error:"The assistant returned an empty response. Please try again."},502);
  return json({reply});
 }catch(error){return json({error:error.name==="TimeoutError"?"The assistant took too long to respond. Please try again.":"The assistant is temporarily unreachable."},502)}
}
