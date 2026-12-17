const q=(s)=>document.querySelector(s); return JSON.stringify({result:q('.result')?.innerText.replace(/\n+/g,' | ').slice(0,170), hash:location.hash});
