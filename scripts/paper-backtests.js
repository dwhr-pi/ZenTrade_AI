'use strict'
const {Worker,isMainThread,parentPort,workerData}=require('node:worker_threads')
const fs=require('node:fs')
const path=require('node:path')
const intervals={'1m':1,'5m':5,'15m':15,'1h':60}
const strategies=['macd','rsi']

function validate(input){
  if(!Array.isArray(input.pairs)||input.pairs.length>200 ||
    !input.pairs.every(p=>typeof p==='string' && /^[A-Z0-9]{5,24}$/.test(p)) ||
    !strategies.includes(input.strategy)||!Object.hasOwn(intervals,input.interval)||
    !Number.isInteger(input.days)||input.days<1||input.days>30||
    !Number.isFinite(input.capital)||input.capital<1||input.capital>1e9||
    !Number.isFinite(input.fee)||input.fee<0||input.fee>5) throw Error('Einstellungen prüfen')
  const {strategy,interval,days,capital,fee}=input
  return {pairs:[...new Set(input.pairs)],strategy,interval,days,capital,fee}
}

async function history(symbol,config,end){
  const step=intervals[config.interval]*60000
  const start=end-config.days*86400000-180*step
  const bars=[]
  for(let t=start;t<end;){
    const params=new URLSearchParams({symbol,interval:config.interval,startTime:t,endTime:end-1,limit:1000})
    const response=await fetch('https://data-api.binance.vision/api/v3/klines?'+params,
      {redirect:'error',signal:AbortSignal.timeout(15000)})
    if(!response.ok) throw Error('Binance HTTP '+response.status)
    const rows=await response.json()
    if(!rows.length) throw Error('Zu wenig Historie')
    for(const row of rows){
      const [time,open,high,low,close,volume]=row.slice(0,6).map(Number)
      if(time!==t||time>=end||![open,high,low,close].every(v=>Number.isFinite(v)&&v>0))
        throw Error('Fehlende oder ungültige Kerzen')
      bars.push({time,open,high,low,close,volume})
      t+=step
    }
    await new Promise(resolve=>setTimeout(resolve,300))
  }
  return bars
}

function simulate(config,bars){
  const strategy=require('../extensions/strategies/'+config.strategy+'/strategy')
  const s={options:{mode:'paper'},lookback:[]}
  strategy.getOptions.call({option:(key,desc,type,val)=>{s.options[key]=val}})
  const fee=config.fee/100
  let cash=config.capital,btc=0,cost=0,wins=0,sells=0,buys=0,peak=cash,drawdown=0,value=cash
  for(const [i,bar] of bars.entries()){
    if(i>=180){
      if(s.signal==='buy'&&!btc){
        cost=cash*0.99
        btc=cost*(1-fee)/bar.open
        cash-=cost
        buys++
      }else if(s.signal==='sell'&&btc){
        const net=btc*bar.open*(1-fee)
        cash+=net
        if(net>cost)wins++
        sells++
        btc=0
      }
      value=cash+btc*bar.close
      peak=Math.max(peak,value)
      drawdown=Math.max(drawdown,100*(1-value/peak))
    }
    s.signal=null
    s.in_preroll=i<180
    s.period={...bar}
    strategy.calculate(s)
    if(i>=180)strategy.onPeriod(s,()=>{})
    s.lookback.unshift(s.period)
    if(s.lookback.length>200)s.lookback.pop()
  }
  return {value,buys,sells,wins,drawdown,percent:100*(value/config.capital-1),open:btc>0}
}

async function batch({config,pairs,end}){
  for(const symbol of pairs){
    parentPort.postMessage({current:symbol})
    try{
      const data=await history(symbol,config,end)
      parentPort.postMessage({symbol,...simulate(config,data)})
    }catch(error){
      parentPort.postMessage({symbol,error:error.message})
      if(/HTTP (418|429)/.test(error.message))throw Error('Binance-Anfragelimit erreicht')
    }
  }
}

function service(dir,workerFile=__filename){
  const file=path.join(dir,'backtests.json')
  let data=fs.existsSync(file)?JSON.parse(fs.readFileSync(file)):
    {config:{pairs:['BTCUSDT'],strategy:'macd',interval:'5m',days:7,capital:1000,fee:0.1},runs:[]}
  let worker
  const save=()=>{
    fs.writeFileSync(file+'.tmp',JSON.stringify(data))
    fs.renameSync(file+'.tmp',file)
  }
  if(data.runs[0]?.status==='läuft'){
    data.runs[0].status='unterbrochen'
    save()
  }
  function launch(selected){
    const config=data.config
    const pairs=selected==='*'?config.pairs:config.pairs.filter(p=>p===selected)
    if(!pairs.length)throw Error('Zuerst Paare freigeben und speichern')
    const step=intervals[config.interval]*60000
    const run={config:{...config,pairs},end:Math.floor(Date.now()/step)*step,status:'läuft',results:[]}
    worker=new Worker(workerFile,{workerData:{config,pairs,end:run.end}})
    data.runs=[run,...data.runs].slice(0,10)
    worker.on('message',msg=>{
      if(msg.current)run.current=msg.current
      else run.results.push(msg)
      save()
    })
    worker.on('error',e=>{run.status='Fehler: '+e.message})
    worker.on('exit',code=>{
      if(run.status==='läuft')run.status=code?'abgebrochen':'beendet'
      worker=null
      save()
    })
  }
  const handler=async(req,res)=>{
    const send=(status,obj)=>{
      res.writeHead(status,{'Content-Type':'application/json','Cache-Control':'no-store'})
      res.end(JSON.stringify(obj))
    }
    if(req.method==='GET')return send(200,data)
    if(req.method!=='POST'||!['http://127.0.0.1:17381','http://localhost:17381'].includes(req.headers.origin)||
       req.headers['content-type']!=='application/json')return send(403,{error:'Zugriff abgelehnt'})
    try{
      let body=''
      for await(const chunk of req){
        body+=chunk
        if(body.length>10000)throw Error('Anfrage zu groß')
      }
      const input=JSON.parse(body)
      if(input.action==='stop'&&worker){
        data.runs[0].status='abgebrochen'
        await worker.terminate()
      }
      else if(worker)throw Error('Ein Test läuft bereits')
      else if(input.action==='save')data.config=validate(input.config)
      else if(input.action==='start')launch(input.selected)
      else throw Error('Ungültige Aktion')
      save()
      send(200,data)
    }catch(error){send(400,{error:error.message})}
  }
  handler.pairs=()=>data.config.pairs.slice()
  return handler
}
if(!isMainThread)batch(workerData).catch(e=>{throw e})
module.exports={service,simulate,validate,history}
