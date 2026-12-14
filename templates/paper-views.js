;(function(){
  // Compatibility with already cached dashboard HTML.
  window.renderPaper=s=>window.dispatchEvent(new CustomEvent('paper-update',{detail:s}))
  const page=location.pathname
  const get=id=>document.getElementById(id)
  const active=document.querySelector('nav a[href="'+page+'"]')
  if(!active)return
  active.setAttribute('aria-current','page')
  document.title=active.textContent+' · ZenTrade AI'
  const extra=get('extra'), choice=get('choice'), frame=get('frame'), plot=get('plot'), note=get('note')
  get('overview').hidden=page!=='/'
  get('count').parentNode.hidden=!['/','/history','/stats'].includes(page)
  get('total').parentNode.parentNode.style.display=['/','/history','/stats'].includes(page)?'flex':'none'
  get('heading').textContent=active.textContent
  extra.hidden=['/','/history'].includes(page)
  const number=v=>v.toLocaleString('de-DE',{maximumFractionDigits:4})
  function embed(url){
    plot.hidden=true
    frame.hidden=false
    frame.src=url
  }
  function options(entries){
    choice.hidden=false
    for(const [key,label] of entries) choice.add(new Option(label,key))
  }
  if(page==='/classic'){
    note.textContent='BTC/USDT · Paper-Konto · Klassische Ansicht zum Ladezeitpunkt. Für aktuelle Werte die Seite neu laden.'
    embed('/classic/dashboard')
    return
  }
  if(!['/charts','/reports','/stats'].includes(page))return
  const script=document.createElement('script')
  script.src='/chart.js'
  script.onerror=()=>{note.textContent='Diagrammbibliothek fehlt.'}
  script.onload=init
  document.head.append(script)
  let chart,latest,revision=0
  function show(config){
    frame.hidden=true
    plot.hidden=false
    if(!chart){
      chart=echarts.init(plot)
      window.addEventListener('resize',()=>chart.resize())
    }
    chart.resize()
    chart.setOption(config,true)
  }
  const axis={axisLabel:{color:'#aec6d9'},splitLine:{lineStyle:{color:'#27384b'}}}
  const up='#55dfbe',down='#ff827b'
  function market(s,mode){
    const bars=s.candles.slice(page==='/charts'?-Number(choice.value):0)
    const labels=bars.map(b=>new Date(b[0]).toLocaleString('de-DE',{month:'2-digit',day:'2-digit',hour:'2-digit',minute:'2-digit'}))
    const prices=bars.map(b=>b[4])
    const markers=s.trades.filter(t=>t.time>=bars[0][0] && t.time<=bars.at(-1)[0]+(bars[1][0]-bars[0][0])).map(t=>{
      const idx=bars.findLastIndex(b=>b[0]<=t.time)
      return {coord:[idx,t.price],value:t.action==='buy'?'K':'V',itemStyle:{color:t.action==='buy'?up:down}}
    })
    const zoom=chart?.getOption()?.dataZoom?.[0]
    show({animation:false,tooltip:{trigger:'axis',axisPointer:{type:'cross'}},
      grid:[{left:72,right:18,top:25,height:'55%'},{left:72,right:18,top:'69%',height:'17%'}],
      xAxis:[0,1].map(gridIndex=>({...axis,gridIndex,type:'category',data:labels,axisLabel:{show:!gridIndex,color:'#adc3d4'}})),
      yAxis:[0,1].map(gridIndex=>({...axis,gridIndex,scale:true})),
      dataZoom:[{type:'slider',xAxisIndex:[0,1],bottom:4,start:zoom?.start??0,end:zoom?.end??100,textStyle:{color:'#aec6d9'}}],
      series:[{name:'Kurs',type:'candlestick',data:bars.map(b=>[b[1],b[4],b[3],b[2]]),
        itemStyle:{color:up,color0:down,borderColor:up,borderColor0:down},markPoint:{symbolSize:31,data:markers}},
        {name:'Volumen',type:'bar',xAxisIndex:1,yAxisIndex:1,data:bars.map(b=>b[5]),itemStyle:{color:'#699ed4'}}]})
    note.textContent=mode+' · '+labels[0]+' – '+labels.at(-1)+' · Volumen unten · K = Kauf, V = Verkauf'
  }
  function stats(s){
    const closed=s.trades.filter(t=>t.pnl!=null).reverse()
    const wins=closed.filter(t=>t.pnl>0).length
    let sum=0
    note.textContent='Ausführungen: '+s.trades.length+' · Verkäufe: '+closed.length+' · Davon mit Gewinn: '+wins+' · Gebühren '+number(s.trades.reduce((n,t)=>n+t.fee,0))+' USDT'
    if(!closed.length){note.textContent+=' · Noch kein Verkauf';return}
    show({animation:false,tooltip:{trigger:'axis'},grid:{containLabel:true,left:10,right:20},
      xAxis:{...axis,type:'category',data:closed.map(t=>new Date(t.time).toLocaleString('de-DE'))},
      yAxis:{...axis,name:'USDT'},series:[{name:'Realisiert, kumuliert',type:'line',data:closed.map(t=>+(sum+=t.pnl).toFixed(4)),itemStyle:{color:up}}]})
    note.textContent+=' · Realisiertes Ergebnis, kumuliert'
  }
  async function report(){
    const id=++revision,name=choice.value
    chart?.dispose();chart=null;plot.hidden=true;frame.hidden=true
    note.textContent='Historischer Bericht · '+choice.selectedOptions[0].text
    if(name==='legacy')return embed('/legacy-stats')
    if(name==='macd.html')return embed('/archive/macd.html')
    try{
      const data=await (await fetch('/archive/'+name)).json()
      if(id===revision)market(data,note.textContent)
    }catch{if(id===revision)note.textContent='Bericht konnte nicht geladen werden.'}
  }
  async function init(){
    if(page==='/reports'){
      const names=await (await fetch('/archives')).json()
      options([...names.map(n=>[n,n==='macd.html'?'MACD · synthetische BTC/USD-Daten':n.startsWith('vwap')?'XRP/EUR · '+n.slice(0,-5):n]),['legacy','Zenbot-Archiv · ETH/USD']])
      choice.onchange=report
      return report()
    }
    if(page==='/charts')options([[180,'3 Stunden'],[60,'1 Stunde'],[30,'30 Minuten']])
    function render(s){
      if(latest?.updated===s.updated)return
      latest=s
      if(page==='/charts')market(s,'BTC/USDT · 1 min')
      else stats(s)
    }
    window.addEventListener('paper-update',event=>render(event.detail))
    choice.onchange=()=>{if(latest)market(latest,'BTC/USDT · 1 min')}
    const s=await (await fetch('/trades')).json()
    if(s.candles)render(s)
  }
})()
