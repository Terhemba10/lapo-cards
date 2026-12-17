const W=(ms)=>new Promise(r=>setTimeout(r,ms)); const q=(s)=>document.querySelector(s);
[...document.querySelectorAll('[data-act="dir"]')].find(b=>b.dataset.arg==='down').click(); await W(800);
const label=q('.line.hl [data-act="challenge"]').innerText; q('.line.hl [data-act="challenge"]').click(); await W(8000);
const bar=q('.arena .bar')?.innerText; const t0=Date.now(); let res=null;
while(Date.now()-t0<110000){ res=q('.result'); if(res) break; await W(1000); }
return JSON.stringify({label, bar, result:res?.innerText, secs:Math.round((Date.now()-t0)/1000)+8});
