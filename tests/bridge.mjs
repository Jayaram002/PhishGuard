import assert from "node:assert/strict";
import {streamChat} from "../extension/transport.js";
function channel(){return {addListener(fn){this.fire=fn}}}
global.chrome={runtime:{id:"test-extension",onConnect:channel()},tabs:{
 query:async()=>[{id:1}],
 connect(id,options){
 const a=channel(),b=channel(),c=channel();
 chrome.runtime.onConnect.fire({...options,sender:{id:"test-extension"},onMessage:a,onDisconnect:c,postMessage:v=>b.fire(v)});
 return {postMessage:v=>a.fire(v),onMessage:b,onDisconnect:channel(),disconnect:()=>c.fire()};
 }
}};
await import("../extension/assistant-bridge.js");
const signal=new AbortController().signal;
let output="";
global.fetch=async(path,options)=>{
 assert.equal(path,"/api/chat");
 assert.equal(options.credentials,"same-origin");
 return new Response('{"text":"one"}\n{"text":" two"}\n{"done":true}\n',{headers:{"Content-Type":"application/x-ndjson"}});
};
await streamChat({},signal,t=>output+=t);
assert.equal(output,"one two");
global.fetch=async()=>new Response(null,{status:503});
await assert.rejects(streamChat({},signal,()=>{}),/Gemini/);
global.fetch=async()=>Response.json({error:"insufficient_quota"},{status:429});
await assert.rejects(streamChat({},signal,()=>{}),/quota exhausted/);
global.fetch=async()=>Response.json({error:"not_connected"},{status:503});
await assert.rejects(streamChat({},signal,()=>{}),/Connect Gemini/);
for (const payload of ['{"text":"reply"}','\n{"text":"reply"}\n\n','{"text":"reply"}\n{"done":true}']) {
  global.fetch=async()=>new Response(payload,{headers:{"Content-Type":"application/x-ndjson"}});
  let result="";
  await streamChat({},signal,t=>result+=t);
  assert.equal(result,"reply");
}
chrome.tabs.query=async()=>[];
await assert.rejects(streamChat({},signal,()=>{}),/sign in/);
console.log("Bridge streaming, unavailable provider and missing tab tests passed");
