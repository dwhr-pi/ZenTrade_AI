'use strict'
const fs = require('node:fs')
const http = require('node:http')
const path = require('node:path')
const macd = require('../extensions/strategies/macd/strategy')
const dir = path.join(__dirname, '../data/paper-btc')
const file = path.join(dir,'state.json')
const fee = 0.001

function update(state, candles, now) {
  const last = candles.at(-1)
  if (candles.length < 100 || !candles.every(([t,p],i) =>
    Number.isSafeInteger(t) && Number.isFinite(p) && p>0 &&
    (!i || t-candles[i-1][0] === 60000)) ||
    last[0] !== Math.floor(now/60000)*60000) throw Error('Veraltete oder lückenhafte Kurse')
  const s = {options:{mode:'paper'},lookback:[]}
  macd.getOptions.call({option:(key,desc,type,val)=>{s.options[key]=val}})
  const closed = candles.at(-2)[0]
  for(const [t,close] of candles.slice(0,-1)){
    s.in_preroll = t !== closed
    s.period = {close}
    macd.calculate(s)
    s.signal = null
    if(!s.in_preroll) macd.onPeriod(s,()=>{})
    s.lookback.unshift(s.period)
  }
  if(!Number.isFinite(s.period.macd_histogram)) throw Error('MACD fehlt')
  if(closed>state.time){
    // No retroactive fills at startup or after a data gap.
    const action = state.time === closed-60000 ? s.signal : null
    execute(state,action,last[1],now)
    state.time=closed
    state.signal=action
  }
  return s.period.macd_histogram
}

function execute(state,action,price,now){
  if(action==='buy' && state.cash>0 && !state.btc){
    const cost=state.cash*0.99
    state.cash-=cost
    state.btc=cost*(1-fee)/price
    state.entry=cost
    state.trades.unshift({time:now,action,price,size:state.btc,fee:cost*fee})
  } else if(action==='sell' && state.btc>0){
    const gross=state.btc*price
    state.cash+=gross*(1-fee)
    state.trades.unshift({time:now,action,price,size:state.btc,fee:gross*fee,pnl:gross*(1-fee)-state.entry})
    state.btc=0
  } else return
  state.count++
  state.trades.length=Math.min(100,state.trades.length)
}

function start(){
  fs.mkdirSync(dir,{recursive:true})
  const html=fs.readFileSync(path.join(__dirname,'../templates/paper.html'))
  const views=require('./paper-views')(html)
  const backtests=require('./paper-backtests').service(dir)
  const markets=require('./paper-markets')(backtests.pairs)
  let state=fs.existsSync(file)?JSON.parse(fs.readFileSync(file)):
    {cash:1000,btc:0,time:0,count:0,trades:[],since:Date.now()}
  let feed={error:'Warte auf Binance'}
  let delay=10000
  async function poll(){
    try{
      const response=await fetch('https://data-api.binance.vision/api/v3/klines?symbol=BTCUSDT&interval=1m&limit=180',
        {signal:AbortSignal.timeout(9000),redirect:'error'})
      if(!response.ok) throw Error('Binance HTTP '+response.status)
      const bars=await response.json()
      const points=bars.map(row=>[row[0],Number(row[4])])
      const now=Date.now()
      const next=structuredClone(state)
      const histogram=update(next,points,now)
      if(next.time!==state.time){
        fs.writeFileSync(file+'.tmp',JSON.stringify(next))
        fs.renameSync(file+'.tmp',file)
        state=next
      }
      feed={points,candles:bars.map(r=>r.slice(0,6).map(Number)),price:points.at(-1)[1],updated:now,histogram}
      delay=10000
    }catch(err){
      feed.error=err.message
      delay=Math.min(120000,delay*2)
    }
    setTimeout(poll,delay)
  }
  http.createServer((req,res)=>{
    if(req.method==='GET' && req.url==='/markets')return markets(res)
    if(req.url==='/api/backtests')return backtests(req,res)
    if(req.method==='GET' && req.url==='/backtests'){
      res.writeHead(200,{'Content-Type':'text/html; charset=utf-8','Cache-Control':'no-store',
        'Content-Security-Policy':"default-src 'self'; style-src 'unsafe-inline'; script-src 'unsafe-inline'; frame-ancestors 'none'"})
      return res.end(html.toString().split('<section id="extra"')[0]+fs.readFileSync(path.join(__dirname,'../templates/paper-backtests.html'),'utf8'))
    }
    if(req.method==='GET' && views(req.url,res,state,feed)) return
    const api=req.url==='/trades'
    if(req.method!=='GET'||(!api && req.url!=='/')) return res.writeHead(404).end()
    res.writeHead(200,{'Content-Type':(api?'application/json':'text/html')+'; charset=utf-8',
      'Cache-Control':'no-store','Content-Security-Policy':"default-src 'self'; style-src 'unsafe-inline'; script-src 'self' 'unsafe-inline'; frame-ancestors 'none'"})
    res.end(api?JSON.stringify({...state,...feed,mode:'paper',symbol:'BTCUSDT',fee,now:Date.now()}):html)
  }).listen(17381,'127.0.0.1',poll)
}
module.exports={execute,update}
if(require.main===module) start()

