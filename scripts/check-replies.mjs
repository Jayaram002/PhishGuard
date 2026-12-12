import assert from 'node:assert/strict'
import fs from 'node:fs'
import worker from '../worker/index.js'
const response=await worker.fetch(new Request('https://example.org/webbundle.js'),{})
const js=process.argv[2]?fs.readFileSync(process.argv[2],'utf8'):await response.text()
const code=process.argv[2]?js.slice(js.indexOf('function chat(r) {')):js.slice(js.indexOf('function chat(r) {')).split(/\n  }\n|\n}\n/)[0]+'\n}'
const cases=['{"text":"Hello"}\n{"done":true}\n','{"text":"Hello"}','\r\n{"text":"Hello"}\n\n','{"text":"Hello"}\nBAD','']
for(const payload of cases){
 const controls={},nodes=[]
 function el(tag,cls){const node={className:cls,scrollIntoView(){},append(){},focus(){}};nodes.push(node);return node}
 const panel=()=>({body:el(),d:{addEventListener(){}}})
 const button=(label,fn)=>controls[label]=fn
 const fetch=async()=>new Response(payload,{headers:{'Content-Type':'application/x-ndjson'}})
 const streamChat=async(_,sig,write)=>{if(payload)write("Hello");if(payload.includes("BAD"))throw Error("lost")}
 const chat=Function('el','input','panel','button','fetch','streamChat','advice','API','return '+code)(el,el,panel,button,fetch,streamChat,()=>'offline','')
 chat({domain:'example.org',url:'https://example.org/'})
 await controls['Break down the red flags']()
 const reply=nodes.find(x=>x.className==='alert'||x.className==='note')
 if(payload)assert.equal(reply.textContent,'Hello')
 else assert.match(reply.textContent,/Local guidance/)
}
console.log('Reply preservation and empty-response tests passed')
