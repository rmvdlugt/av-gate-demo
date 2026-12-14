import assert from 'node:assert/strict';
import crypto from 'node:crypto';
import {fileURLToPath} from 'node:url';
import {Client} from '@modelcontextprotocol/sdk/client/index.js';
import {StdioClientTransport} from '@modelcontextprotocol/sdk/client/stdio.js';

const transport = new StdioClientTransport({command:process.execPath,args:[fileURLToPath(new URL('./replay-mcp.cjs',import.meta.url))]});
const client = new Client({name:'av-gate-sdk-smoke',version:'1.0.0'});
const canonical=x=>Array.isArray(x)?'['+x.map(canonical).join(',')+']':x!==null&&typeof x==='object'?'{'+Object.keys(x).sort().map(k=>JSON.stringify(k)+':'+canonical(x[k])).join(',')+'}':JSON.stringify(x);
const extract=r=>{assert.ok(!r.isError);return r.structuredContent??JSON.parse(r.content[0].text)};
try {
 await client.connect(transport);
 const {tools}=await client.listTools();
 assert.deepEqual(tools.map(t=>t.name).sort(),['preview_public_key','verify_saved_selection']);
 const k=extract(await client.callTool({name:'preview_public_key',arguments:{}}));
 const pub=crypto.createPublicKey({key:Buffer.from('302a300506032b6570032100'+k.public_key_hex,'hex'),format:'der',type:'spki'});
 for(const [sku,amount_cents,expected] of [['R100',15000,'consistent'],['R101',90000,'mismatch'],['R100',90000,'mismatch']]){
   const action={operation:'refund',sku,amount_cents};
   const v=extract(await client.callTool({name:'verify_saved_selection',arguments:{action}}));
   assert.equal(v.decision,expected);assert.equal(v.executed,false);assert.equal(v.authorization_granted,false);
   const {signature,...body}=v.signed_receipt;
   const verify=()=>crypto.verify(null,Buffer.from('AV-GATE-RECEIPT-v1\0'+canonical(body)),pub,Buffer.from(signature,'base64'));
   assert.ok(verify());body.receipt.reason='tampered';assert.equal(verify(),false);
 }
 console.log('PASS: official MCP TypeScript SDK client discovery, three decisions, signatures and tamper rejection.');
} finally {await client.close();}
