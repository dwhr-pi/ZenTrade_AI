'use strict'
const fs=require('node:fs')
const path=require('node:path')
const root=path.resolve(__dirname,'..')
const read=file=>fs.readFileSync(path.join(root,file),'utf8')
function archives(){
  const files=new Map()
  for(const [dir,pattern] of [['simulations',/^(macd|sim_result_[\w.-]+)\.html$/],
    ['extensions/strategies/crossover_vwap/example_sims',/^vwapmax\d+\.html$/]]){
    if(!fs.existsSync(path.join(root,dir))) continue
    for(const entry of fs.readdirSync(path.join(root,dir),{withFileTypes:true})){
      if(entry.isFile() && pattern.test(entry.name)) files.set(entry.name,dir+'/'+entry.name)
    }
  }
  return files
}
function parseChart(file){
  const source=read(file)
  const array=name=>{
    const match=source.match(new RegExp('^ *var '+name+' = (\\[.*\\]);','m'))
    return match?JSON.parse(match[1]):[]
  }
  const candles=array('data').map(r=>[r.time,r.open,r.high,r.low,r.close,r.volume].map(Number)).sort((a,b)=>a[0]-b[0])
  if(!candles.length) throw Error('Keine Kerzen')
  const trades=array('trades').filter(t=>t.order_id!=null || t.order_type).map(t=>({time:+t.time,price:+t.price,action:t.type}))
  return {candles,trades}
}
module.exports=html=>{
  const assets={
    '/markets.js':['text/javascript','templates/paper-markets.js'],
    '/chart.js':['text/javascript','node_modules/echarts/dist/echarts.min.js'],
    '/views.js':['text/javascript','templates/paper-views.js'],
    '/classic/assets-wp/echarts.bundle.js':['text/javascript','node_modules/echarts/dist/echarts.min.js'],
    '/classic/assets-wp/app.bundle.css':['text/css','node_modules/bootstrap/dist/css/bootstrap.min.css']
  }
  return (url,res,state,feed)=>{
    function send(type,value,sandbox=false){
      res.writeHead(200,{'Content-Type':type+'; charset=utf-8','Cache-Control':'no-store',
        'Content-Security-Policy':sandbox?"sandbox allow-scripts; default-src 'none'; script-src 'unsafe-inline'; style-src 'unsafe-inline'; img-src data:; frame-ancestors 'self'":
        "default-src 'self'; style-src 'unsafe-inline' 'self'; script-src 'self' 'unsafe-inline'; frame-ancestors 'self'"})
      res.end(value)
      return true
    }
    const json=data=>send('application/json',JSON.stringify(data))
    try{
      if(['/charts','/stats','/reports','/classic','/history'].includes(url)) return send('text/html',html)
      if(Object.hasOwn(assets,url)) return send(assets[url][0],read(assets[url][1]))
      if(url==='/archives') return json([...archives().keys()])
      if(url.startsWith('/archive/')){
        const name=url.slice(9), file=archives().get(name)
        if(!file) return false
        return name==='macd.html'?send('text/html',read(file),true):json(parseChart(file))
      }
      if(url==='/legacy-stats') return send('text/html',read('stats/index.html'),true)
      if(url==='/classic/trades'){
        const bars=feed.candles||[]
        return json({tz_offset:new Date().getTimezoneOffset(),
          trades:bars.map(([time,,,,price,size])=>({time,price,size})),
          lookback:bars.map(([close_time,open,high,low,close])=>({close_time,open,high,low,close})),
          my_trades:state.trades.map(t=>({...t,type:t.action}))})
      }
      if(url==='/classic/dashboard'){
        if(!feed.price) return send('text/html','Kurse werden geladen …<meta http-equiv="refresh" content="5">')
        const source=read('templates/dashboard.ejs').split('Münzen-Marktkapitalisierungsdaten')[0]
          .replace(/<link[^>]+(?:icon|manifest)[^>]*>/g,'')
          .replace('</head>','<style>.preloader{display:none}body{padding:18px}.white-box{padding:12px}li{list-style:none}h3{font-size:20px}</style></head>')
        const page=require('ejs').render(source,{moment:require('moment'),boot_time:state.since,
          asset:'BTC',currency:'USDT',exchange:{name:'Binance'},period:{close:feed.price},
          balance:{currency:state.cash,asset:state.btc},my_prev_trades:[],
          my_trades:state.trades.map(t=>({...t,type:t.action,slippage:0,execution_time:0,fee:t.action==='buy'?t.fee/t.price:t.fee}))})
        return send('text/html',page+'Marktübersicht · 24 h</h3><div id="markets"></div><script src="/markets.js"></script></div></div></div></div></div></div></body></html>')
      }
    }catch(error){
      console.error(url,error.message)
      res.writeHead(500).end('Ansicht konnte nicht geladen werden.')
      return true
    }
    return false
  }
}
