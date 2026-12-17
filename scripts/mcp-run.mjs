// Optional adapter for hosts exposing their authenticated execute tool as a
// subprocess. The tool receives only the JSON arguments via stdin.
import {execFile} from 'node:child_process';
import {readFileSync} from 'node:fs';
import {isAbsolute} from 'node:path';
import {setTimeout as pause} from 'node:timers/promises';
import {check,AgentError} from '../lib/common.js';
import {status} from './pages-mcp.mjs';

async function call(input) {
  const program=process.env.NVA_CF_MCP_EXECUTE;
  check(isAbsolute(program || ''),'authenticated_mcp_adapter_required');
  return new Promise((resolve,reject)=>{
    const child=execFile(program,[],{timeout:75000,maxBuffer:65536,
      env:{PATH:process.env.PATH,HOME:process.env.HOME}},(error,stdout)=>{
      try {
        if (error) throw error;
        const reply=JSON.parse(stdout);
        if (reply.isError) throw new Error();
        resolve(reply.structuredContent ?? (reply.content ? JSON.parse(reply.content[0].text) : reply));
      } catch {reject(new AgentError('mcp_call_failed_check_dashboard'));}
    });
    child.stdin.on('error',()=>{});
    child.stdin.end(input);
  });
}
export async function runPlan(account,plan,invoke=call,wait=pause) {
  const {cloudflare:config,steps,planId,maxCalls}=plan;
  check(plan.account===account && steps.length===1 && steps[0].stage==='deploy' &&
    (maxCalls===1 || (maxCalls===2 && !plan.create)),'invalid_mcp_plan');
  const result=await invoke(readFileSync(steps[0].file));
  check(result?.verified===true && result.domain===config.domain && result.database===config.database &&
    result.planId===planId && result.submitted===true && /^[0-9a-f-]{32,36}$/i.test(result.id),'check_deployment_in_dashboard');
  const {id}=result;
  let progress=result;
  for(let calls=1;calls<=maxCalls;calls++){
    check(progress?.id===id && typeof progress.ready==='boolean','mcp_status_mismatch');
    if(progress.ready){
      check(progress.settings_verified===true && progress.receipt===planId+'.'+id,'production_receipt_required');
      return {cloudflare:config,id,calls,ready:true,settings_verified:true,receipt:progress.receipt};
    }
    if(['failure','canceled','cancelled'].includes(progress.status))throw new AgentError('deployment_failed');
    const pending={cloudflare:config,account,planId,id,calls,submitted:true,ready:false,next:'Pause. Resume only with mcp-status for this ID and plan.'};
    if(calls===maxCalls)return pending;
    await wait(8000);
    try { progress=await invoke(JSON.stringify(status(account,config,id,planId))); }
    catch(error){
      if(error.code!=='mcp_call_failed_check_dashboard')throw error;
      return {...pending,calls:2,verification:'unconfirmed'};
    }
  }
}
