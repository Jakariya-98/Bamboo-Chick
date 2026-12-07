// Optional email via Resend's HTTPS API. No new npm dependency required.
// Configure an approved sender, manager address and API key in your existing environment.
export async function sendMail(to,subject,text){
 if(!process.env.RESEND_API_KEY||!process.env.MAIL_FROM||!to)return false;
 if(typeof to!=='string'||!/^\S+@\S+\.\S+$/.test(to))return false;
 try{const r=await fetch('https://api.resend.com/emails',{method:'POST',headers:{Authorization:`Bearer ${process.env.RESEND_API_KEY}`,'Content-Type':'application/json'},body:JSON.stringify({from:process.env.MAIL_FROM,to:[to],subject,text}),signal:AbortSignal.timeout(8000)});if(!r.ok)throw new Error(`Mail provider status ${r.status}`);return true;}catch(e){console.error('Email delivery failed:',e.message);return false;}
}
export const managerEmail=()=>process.env.MANAGER_EMAIL;
export function publicUrl(path){const raw=process.env.PUBLIC_SITE_URL||'http://localhost:5173';try{const u=new URL(raw);if(!['http:','https:'].includes(u.protocol))return '';return new URL(path,u.origin).href;}catch{return '';}}
