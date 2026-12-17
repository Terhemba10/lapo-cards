const W=(ms)=>new Promise(r=>setTimeout(r,ms)); const q=(s)=>document.querySelector(s);
location.hash='#cashier'; await W(2500);
const b=[...document.querySelectorAll('[data-act="enter-game"]')][0]; const had=!!b; b?.click(); await W(10000);
return JSON.stringify({had, btns:[...document.querySelectorAll('main button')].map(x=>x.innerText+(x.disabled?' (off)':'')).filter(Boolean).slice(0,10), status:q('.status')?.innerText});
