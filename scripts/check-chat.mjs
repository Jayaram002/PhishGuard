import app from '../worker/index.js'
import assert from 'node:assert/strict'
const origin='https://example.org',env={PG_SESSION_KEY:btoa('a'.repeat(32))}
const key='AQ.testing-only-1234567890'
const send=(route,body,cookie='',sender=origin)=>app.fetch(new Request(origin+'/api/'+route,{method:body?'POST':'GET',headers:{origin:sender,'content-type':'application/json',cookie},body:JSON.stringify(body)}),env)
global.fetch=async(url,opts)=>{
 assert.equal(new URL(url).hostname,'generativelanguage.googleapis.com')
 if(!opts.body){assert.equal(opts.headers['x-goog-api-key'],key);return Response.json({})}
 assert.equal(opts.headers.Authorization,'Bearer '+key)
 return new Response('data: {"choices":[{"delta":{"content":"ok"}}]}\n\ndata: [DONE]\n\n')
}
assert.equal((await send('connect',{key},'','https://other.example')).status,403)
assert.equal((await send('chat',{})).status,503)
const response=await send('connect',{key})
const cookie=response.headers.get('set-cookie')
assert.ok(cookie.includes('HttpOnly')&&!cookie.includes(key))
assert.equal((await (await send('status',undefined,cookie)).json()).ai,true)
assert.equal((await (await send('status',undefined,cookie.replace('=','=A'))).json()).ai,false)
const reply=await send('chat',{context:{},messages:[{role:'user',content:'Why?'}]},cookie)
assert.match(await reply.text(),/"done":true/)
assert.match((await send('disconnect',{},cookie)).headers.get('set-cookie'),/Max-Age=0/)
console.log('Passed session, origin, cookie integrity, streaming and disconnect tests')
env.GEMINI_API_KEY=key
const status=await (await send('status')).json()
assert.deepEqual(status,{ai:true,session:false,server:true})
assert.match(await (await send('chat',{context:{},messages:[{role:'user',content:'Why?'}]})).text(),/"done":true/)
console.log('Server secret and dotted-key checks passed')
global.fetch=async()=>new Response('data: {"choices":[{"delta":{"content":"reply"}}]}\n\n')
const eof=await send('chat',{context:{},messages:[{role:'user',content:'Why?'}]})
assert.match(await eof.text(),/"done":true/)
