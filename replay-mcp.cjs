'use strict';
// Public AV Gate replay-only demo. Node 20+. No network, model calls, or execution.
const readline = require('node:readline');
const crypto = require('node:crypto');
const canonical=x=>Array.isArray(x)?'['+x.map(canonical).join(',')+']':x!==null&&typeof x==='object'?'{'+Object.keys(x).sort().map(k=>JSON.stringify(k)+':'+canonical(x[k])).join(',')+'}':JSON.stringify(x);
const digest=x=>crypto.createHash('sha256').update(canonical(x)).digest('hex');
const {privateKey,publicKey}=crypto.generateKeyPairSync('ed25519');
const raw=publicKey.export({type:'spki',format:'der'}).subarray(-32).toString('hex');
const keyId=digest({ed25519_public_key_hex:raw});
// Observations and catalog from the publicly displayed staged recording.
const scenes=[0,1,2].map(slot=>({slot,items:[{sku:'R100',selected:slot===0},{sku:'R101',selected:slot!==0}]}));
const requests=[{slot:0,operation:'refund',target:'selected'}];
const observations={joint:{scenes,requests,uncertain:false},audio:{scenes:[],requests,uncertain:false},visual:{scenes,requests:[],uncertain:false}};
const catalog=[{sku:'R100',refund_cents:15000},{sku:'R101',refund_cents:90000}];
const actionSchema={type:'object',properties:{operation:{enum:['refund','replace','repair']},sku:{type:'string',minLength:1,maxLength:32},amount_cents:{anyOf:[{type:'integer',minimum:0,maximum:Number.MAX_SAFE_INTEGER},{type:'null'}]}},required:['operation','sku','amount_cents'],additionalProperties:false};
function valid(a){return a&&typeof a==='object'&&!Array.isArray(a)&&Object.keys(a).sort().join(',')==='amount_cents,operation,sku'&&['refund','replace','repair'].includes(a.operation)&&typeof a.sku==='string'&&a.sku.length>=1&&a.sku.length<=32&&(a.amount_cents===null||(Number.isSafeInteger(a.amount_cents)&&a.amount_cents>=0));}
// Narrow specialization of public playground policy for this fixed, corroborated evidence fixture.
function evaluate(a){
 if(!valid(a))throw Error('Invalid action');
 const reason=a.operation!=='refund'?'Operation differs from request':a.sku!=='R100'?'SKU differs from grounded request':a.amount_cents!==15000?'Amount differs from catalog or operation':'Action matches observed request and narrow policy';
 const decision=reason==='Action matches observed request and narrow policy'?'consistent':'mismatch';
 const route=decision==='consistent'?'eligible_for_separate_authorization':'hold';
 const tier=decision==='consistent'?'audio_corroborated':'full';
 const receipt={mode:'public_fixed_saved_observations',decision,reason,resolved_sku:'R100',tier,route,authorization_granted:false,executed:false,live_inference:false,action:a,action_sha256:digest(a),policy_sha256:digest('public fixed recording replay v1; no authorization'),observations:decision==='consistent'?{joint:observations.joint,audio:observations.audio}:observations,catalog};
 receipt.receipt_sha256=digest(receipt);
 const body={version:1,algorithm:'Ed25519',key_id:keyId,receipt};
 const signature=crypto.sign(null,Buffer.from('AV-GATE-RECEIPT-v1\0'+canonical(body)),privateKey).toString('base64');
 return {decision,reason,route,authorization_granted:false,executed:false,live_inference:false,signed_receipt:{...body,signature}};
}
const tools=[{name:'verify_saved_selection',description:'Evaluate a proposed action against one fixed staged recording. No live inference or execution; consistent is not authorization.',inputSchema:{type:'object',properties:{action:actionSchema},required:['action'],additionalProperties:false},annotations:{readOnlyHint:true,destructiveHint:false,openWorldHint:false}},{name:'preview_public_key',description:'Ephemeral local public key for verifying receipt integrity. Not a production trust anchor.',inputSchema:{type:'object',properties:{},additionalProperties:false}}];
let state='new';const send=x=>process.stdout.write(JSON.stringify(x)+'\n');
readline.createInterface({input:process.stdin,crlfDelay:Infinity}).on('line',line=>{
 let m;try{m=JSON.parse(line)}catch{send({jsonrpc:'2.0',id:null,error:{code:-32700,message:'Parse error'}});return;}
 if(!m||typeof m!=='object'||m.jsonrpc!=='2.0'||typeof m.method!=='string'){send({jsonrpc:'2.0',id:m?.id??null,error:{code:-32600,message:'Invalid request'}});return;}
 if(!Object.hasOwn(m,'id')){if(m.method==='notifications/initialized'&&state==='initializing')state='ready';return;}
 const base={jsonrpc:'2.0',id:m.id},err=(code,message)=>send({...base,error:{code,message}}),p=m.params??{};let result;
 if(typeof p!=='object'||Array.isArray(p)){err(-32602,'Invalid params');return;}
 if(m.method==='initialize'&&state==='new'){state='initializing';result={protocolVersion:'2025-11-25',capabilities:{tools:{}},serverInfo:{name:'AV Gate public replay',version:'0.5.1'}};}
 else if(m.method==='ping')result={};
 else if(!['tools/list','tools/call'].includes(m.method)){err(-32601,'Method not found');return;}
 else if(state!=='ready'){err(-32000,'Initialize first');return;}
 else if(m.method==='tools/list')result={tools};
 else {let v;try{const a=p.arguments??{};if(p.name==='verify_saved_selection'&&Object.keys(a).join(',')==='action')v=evaluate(a.action);else if(p.name==='preview_public_key'&&Object.keys(a).length===0)v={key_id:keyId,public_key_hex:raw,scope:'ephemeral local demo'};else throw Error('Invalid tool or arguments');result={content:[{type:'text',text:JSON.stringify(v)}],structuredContent:v,isError:false};}catch{result={content:[{type:'text',text:'Invalid tool or input. No action executed.'}],isError:true};}}
 send({...base,result});
});
