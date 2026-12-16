const button = document.querySelector('[data-passkey]');
const notice = document.querySelector('#notice');
function decode(value) {
  return Uint8Array.from(atob(value.replaceAll('-','+').replaceAll('_','/')), c=>c.charCodeAt(0));
}
function encode(value) {
  return btoa(String.fromCharCode(...new Uint8Array(value))).replaceAll('+','-').replaceAll('/','_').replace(/=+$/,'');
}
async function submit(data) {
  const result = await fetch('/passkey',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify(data)});
  if (!result.ok) throw new Error(result.status===429 ? '시도가 제한됐습니다. 15분 뒤 다시 시도하세요.' : '인증 정보를 확인하고 다시 시도하세요.');
  if (result.redirected) { location.replace(result.url); return; }
  return result.json();
}
button.onclick = async () => {
  const action = button.dataset.passkey;
  const field = document.querySelector('#confirm');
  if (field && !field.reportValidity()) return;
  if (action!=='remove' && !window.PublicKeyCredential) {
    notice.textContent='패스키를 지원하는 브라우저에서 열어 주세요.';
    return;
  }
  button.disabled=true;
  notice.textContent='인증을 기다리고 있습니다.';
  try {
    const publicKey = await submit({action,password:field?.value});
    if (!publicKey) return;
    publicKey.challenge=decode(publicKey.challenge);
    if (publicKey.user) publicKey.user.id=decode(publicKey.user.id);
    for (const item of publicKey.allowCredentials || []) item.id=decode(item.id);
    const key = action==='register' ? await navigator.credentials.create({publicKey}) : await navigator.credentials.get({publicKey});
    const fields = {};
    for (const name of ['clientDataJSON','attestationObject','authenticatorData','signature','userHandle']) {
      if (key.response[name]) fields[name]=encode(key.response[name]);
    }
    await submit({action,response:{type:key.type,id:key.id,rawId:encode(key.rawId),response:fields,
      clientExtensionResults:key.getClientExtensionResults()}});
  } catch (error) {
    notice.textContent=error.name==='Error' ? error.message : '패스키 요청을 완료하지 못했습니다. 다시 시도하거나 비밀번호를 사용하세요.';
  } finally { button.disabled=false; if (field) field.value=''; }
};
