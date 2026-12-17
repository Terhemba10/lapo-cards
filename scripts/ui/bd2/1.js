const W=(ms)=>new Promise(r=>setTimeout(r,ms)); const q=(s)=>document.querySelector(s);
const st0=JSON.stringify([...document.querySelectorAll('.modal button, main button')].map(b=>b.innerText).filter(Boolean).slice(0,8));
q('.modal [data-act="flow-close"]:not(.x)')?.click();
location.hash='#play?table=FcvocUTzPEmervRyNeKBuUfJuKZwVQ97SMnATx2GSGVA'; await W(3500);
[...document.querySelectorAll('main button')].find(b=>/^Enter the floor/.test(b.innerText))?.click(); await W(17000);
return st0+' | '+JSON.stringify({hl:q('.line.hl')?.innerText.slice(0,80), invited:q('.panel h3')?.innerText});
