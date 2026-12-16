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
    const child=execFile(program,[],{timeout:120000,maxBuffer:65536,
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
export async function runPlan(account,plan,invoke=call) {
  const {cloudflare:config,steps}=plan;
  const first=await invoke(readFileSync(steps[0].file));
  check(first?.verified===true && first.domain===config.domain && first.database===config.database,'mcp_verification_failed');
  check(steps[0].stage==='create' || first.settings_verified===true,'production_preflight_required');
  const result=await invoke(readFileSync(steps[1].file));
  check(result?.submitted===true && /^[0-9a-f-]{32,36}$/i.test(result.id) && result.domain===config.domain,'check_deployment_in_dashboard');
  const id=result.id;
  for (let i=0;i<12;i++) {
    const progress=await invoke(JSON.stringify(status(account,config,id)));
    check(progress?.id===id,'mcp_status_mismatch');
    if (progress.ready===true) {
      check(progress.settings_verified===true && progress.receipt===plan.planId+'.'+id,'production_receipt_required');
      return {cloudflare:config,id,ready:true,settings_verified:true,receipt:progress.receipt};
    }
    if (['failure','canceled','cancelled'].includes(progress.status)) throw new AgentError('deployment_failed');
    await pause(2500);
  }
  return {cloudflare:config,id,ready:false};
}
