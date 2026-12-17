const W=(ms)=>new Promise(r=>setTimeout(r,ms)); const q=(s)=>document.querySelector(s);
location.hash='#packs'; await W(6000); q('[data-act="pack"]')?.click(); await W(11000); const msg=document.querySelector('.pk')?.innerText.slice(0,120); document.querySelector('[data-pk="close"]')?.click(); await W(1000);
location.hash='#play'; await W(2500);
return JSON.stringify({msg, cardsBtns:[...document.querySelectorAll('.card-btn')].length});
