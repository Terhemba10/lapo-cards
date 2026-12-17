const W=(ms)=>new Promise(r=>setTimeout(r,ms)); const q=(s)=>document.querySelector(s);
[...document.querySelectorAll('button')].find(b=>/^Buy 500 chips/.test(b.innerText)).click(); await W(1500); q('[data-act="flow-go"]').click(); await W(12000);
[...document.querySelectorAll('.modal button')].find(b=>/Enter the floor again/.test(b.innerText))?.click(); await W(17000);
location.hash='#play?table=FcvocUTzPEmervRyNeKBuUfJuKZwVQ97SMnATx2GSGVA'; await W(3500);
return JSON.stringify({hl:q('.line.hl')?.innerText.slice(0,200), btns:[...document.querySelectorAll('main button')].map(x=>x.innerText.slice(0,30)).filter(Boolean).slice(0,14)});
