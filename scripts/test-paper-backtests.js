'use strict'
const {isMainThread}=require('node:worker_threads')
const assert=require('node:assert/strict')
const fs=require('node:fs')
const os=require('node:os')
const path=require('node:path')
if(!isMainThread){
  global.fetch=async url=>{
    const params=new URL(url).searchParams
    const rows=[]
    for(let t=+params.get('startTime');t<=+params.get('endTime')&&rows.length<1000;t+=300000){
      const p=500+25*Math.sin(t/3000000)
      rows.push([t,p,p,p,p,10])
    }
    return {ok:true,json:async()=>rows}
  }
  require('./paper-backtests')
}else if(require.main===module){
  const {service}=require('./paper-backtests')
  const dir=fs.mkdtempSync(path.join(os.tmpdir(),'zen-batch-'))
  const route=service(dir,__filename)
  async function send(input,expected=200){
    const req=require('node:stream').Readable.from([JSON.stringify(input)||''])
    req.method=input?'POST':'GET'
    req.headers={origin:'http://127.0.0.1:17381','content-type':'application/json'}
    let result,status
    await route(req,{writeHead(code){status=code},end(body){result=JSON.parse(body)}})
    assert.equal(status,expected)
    return result
  }
  async function test(){
    const config=(await send()).config
    config.pairs=['AAAUSDT','BBBUSDT']
    config.days=1
    await send({action:'save',config})
    await send({action:'start',selected:'CCCUSDT'},400)
    await send({action:'start',selected:'*'})
    await send({action:'start',selected:'*'},400)
    for(let i=0;i<80&&(await send()).runs[0].status==='läuft';i++)await new Promise(r=>setTimeout(r,100))
    const r=(await send()).runs[0]
    assert.equal(r.status,'beendet')
    assert.equal(r.results.length,2)
    assert(r.results.every(t=>Number.isFinite(t.value)&&t.buys>0))
    await send({action:'start',selected:'AAAUSDT'})
    await send({action:'stop'})
    assert.equal((await send()).runs[0].status,'abgebrochen')
    fs.unlinkSync(path.join(dir,'backtests.json'))
    fs.rmdirSync(dir)
    console.log('OK: Paarfilter, zwei Ergebnisse, paralleler Start blockiert, Abbruch')
  }
  test().catch(e=>{console.error(e);process.exitCode=1})
}
