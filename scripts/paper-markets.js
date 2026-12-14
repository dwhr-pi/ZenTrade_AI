'use strict'
// One public snapshot shared by all tabs. Only return locally selected symbols.
module.exports=function markets(pairs){
  let quotes=new Map(),updated=0,retry=0,pending
  async function refresh(){
    retry=Date.now()+60000
    const response=await fetch('https://data-api.binance.vision/api/v3/ticker/24hr',{
      redirect:'error',signal:AbortSignal.timeout(12000)})
    if(!response.ok)throw Error('HTTP '+response.status)
    const rows=await response.json()
    const next=new Map()
    for(const row of rows){
      const values=[row.lastPrice,row.priceChangePercent,row.highPrice,row.lowPrice,row.volume].map(Number)
      if(values.every(Number.isFinite)&&values[0]>0 && Math.abs(Date.now()-row.closeTime)<300000)
        next.set(row.symbol,values)
    }
    if(!next.size)throw Error('Keine aktuellen Kurse')
    quotes=next
    updated=Date.now()
  }
  return async res=>{
    if(pairs().length && Date.now()>=retry && !pending){
      pending=refresh().catch(()=>{updated=0}).finally(()=>{pending=null})
    }
    await pending
    const rows=pairs().map(symbol=>({symbol,values:updated?quotes.get(symbol):null}))
    res.writeHead(200,{'Content-Type':'application/json','Cache-Control':'no-store'})
    res.end(JSON.stringify({updated,rows}))
  }
}
