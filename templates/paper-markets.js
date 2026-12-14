;(function(){
  const target=document.getElementById('markets')
  const box=document.getElementById('marketBox')
  if(box && location.pathname!=='/')return
  if(box)box.hidden=false
  target.style.overflowX='auto'
  const note=document.createElement('p'),link=document.createElement('a'),table=document.createElement('table')
  link.href='/backtests'
  link.target='_top'
  link.textContent='Paare verwalten'
  link.style.color=box?'#55dfbe':'#0467aa'
  table.className='table'
  target.append(link,note,table)
  const fmt=v=>v.toLocaleString('de-DE',{maximumSignificantDigits:9})
  async function refresh(){
    try{
      const data=await (await fetch('/markets',{signal:AbortSignal.timeout(16000)})).json()
      note.textContent=!data.rows.length?'Noch keine Paare gespeichert.':data.updated?
        'Binance Spot · lokale Liste · '+new Date(data.updated).toLocaleTimeString('de-DE'):'Kurse momentan nicht verfügbar'
      table.replaceChildren()
      const head=table.insertRow()
      for(const h of ['Paar','Kurs','24 h','Hoch','Tief','Volumen (Basiswert)']){
        const th=document.createElement('th');th.textContent=h;head.append(th)
      }
      for(const {symbol,values} of data.rows){
        const row=table.insertRow()
        row.insertCell().textContent=symbol
        if(!values){const cell=row.insertCell();cell.colSpan=5;cell.textContent='Kein aktueller Kurs';continue}
        values.forEach((v,i)=>{
          const cell=row.insertCell()
          cell.textContent=i===1?v.toFixed(2)+' %':fmt(v)
          if(i===1)cell.style.color=v>=0?(box?'#55dfbe':'#117746'):(box?'#ff827b':'#c02b39')
        })
      }
    }catch{note.textContent='Keine Verbindung zur Marktübersicht';table.replaceChildren()}
    setTimeout(refresh,30000)
  }
  refresh()
})()
