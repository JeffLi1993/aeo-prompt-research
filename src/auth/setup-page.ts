// No external scripts, fonts, analytics or requests. The fragment never reaches HTTP logs.
export function setupPage(nonce: string, persist: boolean) {
  return `<!doctype html><html lang="en"><head><meta charset="utf-8">
<meta name="viewport" content="width=device-width,initial-scale=1">
<title>Connect Sandbase · PromptResearch</title>
<style nonce="${nonce}">
*{box-sizing:border-box}body{background:#0b0c0e;color:#ecece7;margin:0;min-height:100svh;display:grid;place-items:center;font:15px/1.55 system-ui,sans-serif;color-scheme:dark}
main{width:min(412px,90vw);padding:42px 0}header{font-weight:700;letter-spacing:-.6px;font-size:19px;display:flex;align-items:center;gap:9px}
svg,a{color:#5be584}a{text-underline-offset:4px}h1{font-size:clamp(27px,7vw,36px);letter-spacing:-1.4px;line-height:1.15;margin:44px 0 12px}
p,small{color:#aeb4bc;margin:0 0 22px}label{font-size:14px}input,button{font:inherit;border-radius:9px}
input[type=password]{background:#15171a;border:1px solid #444a51;padding:13px;width:100%;margin:8px 0 12px}
:focus-visible{outline:2px solid #5be584;outline-offset:3px}input[type=checkbox]{accent-color:#5be584;margin:0 7px 0 0;vertical-align:-1px}
button{padding:12px;border:none;background:none;cursor:pointer}button[type=submit]{font-weight:650;background:#5be584;color:#0b0c0e;flex:1}
footer{display:flex;gap:12px;margin:23px 0 18px}small{display:block;font-size:13px}#error{color:#ffa693}#error:empty{display:none}
</style></head><body><main>
<header><svg width="28" viewBox="0 0 32 32" fill="none" stroke="currentColor" stroke-width="3.5" aria-hidden="true"><path d="M2 6L12 16 2 26M12 6L22 16 12 26M21 26H32"/></svg>PromptResearch</header>
<h1>Connect Sandbase</h1>
<p id="intro">${persist ? 'Save a new key in your system credential store.' : 'Your report will start once you enter your key. Sandbase may charge for API usage.'}</p>
<form autocomplete="off">
<label for="key">Sandbase API key</label>
<input id="key" type="password" autocomplete="off" spellcheck="false" maxlength="512" required autofocus>
<label ${persist ? 'hidden' : ''}><input id="remember" type="checkbox" checked>Remember on this device</label>
<footer><button type="submit">${persist ? 'Save key' : 'Continue'}</button><button type="button" id="cancel">Cancel</button></footer>
<p role="alert" id="error"></p>
<small>Only the local runner and Sandbase receive your key. Keep it out of chat.</small>
<a target="_blank" rel="noopener noreferrer sponsored" href="https://www.sandbase.ai/login?promo=3M5H4B6NT7">New to Sandbase? Get $5 in API credits ↗</a>
</form></main>
<script nonce="${nonce}">
const token=location.hash.slice(1)
history.replaceState(null,'','/')
const form=document.querySelector('form'), field=document.querySelector('#key'), error=document.querySelector('#error')
const expiry=setTimeout(()=>closePage('This setup link has expired.'),300000)
function closePage(message){
 clearTimeout(expiry)
 field.value=''
 form.remove()
 document.querySelector('h1').textContent=message
 document.querySelector('#intro').textContent='You can close this tab.'
}
if(!token)closePage('This setup link has expired.')
async function submit(cancel){
 if(form.dataset.busy)return
 form.dataset.busy='1'
 form.querySelectorAll('button').forEach(b=>b.disabled=true)
 error.textContent=''
 try{
 const response=await fetch('/connect',{method:'POST',credentials:'omit',redirect:'error',headers:{'Content-Type':'application/json','X-Setup-Token':token},
 body:JSON.stringify(cancel?{cancel:true}:{key:field.value,remember:document.querySelector('#remember').checked})})
 if(response.ok) closePage(cancel?'Setup cancelled.':'${persist ? 'Key saved.' : 'Starting your report…'}')
 else if([400,503].includes(response.status))error.textContent=await response.text()
 else closePage('This setup link has expired.')
 }catch{closePage('Setup is no longer available.')}
 finally{delete form.dataset.busy; form.querySelectorAll('button').forEach(b=>b.disabled=false)}
}
form.onsubmit=e=>{e.preventDefault();submit(false)}
document.querySelector('#cancel').onclick=()=>submit(true)
</script></body></html>`
}
