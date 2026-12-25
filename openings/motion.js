const wall = document.querySelector('main');
const overlay = document.querySelector('#overlay');
const tiles = [...document.querySelectorAll('.tile')];
const reduced = matchMedia('(prefers-reduced-motion: reduce)');
const dialog = document.querySelector('dialog');
const palette = ['#b4a8ff','#d9fa73','#ffaba5'];
let frame = 0;
const mix = (a,b,t) => a+(b-a)*t;
const unit = n => Math.min(1,Math.max(0,n));
const ease = t => t*t*(3-2*t);
function surface(canvas,w,h) {
  const dpr=Math.min(2,devicePixelRatio);
  canvas.width=Math.max(1,Math.round(w*dpr)); canvas.height=Math.max(1,Math.round(h*dpr));
  const ctx=canvas.getContext('2d');
  ctx.setTransform(dpr,0,0,dpr,0,0);
  return ctx;
}
// The same artwork is used on the prints, the wall and the enlarged project.
function print(c,id,x,y,w,h) {
  c.save(); c.translate(x,y); c.scale(w/320,h/174);
  c.beginPath(); c.rect(0,0,320,174); c.clip();
  c.fillStyle=palette[id];c.fillRect(0,0,320,174);c.strokeStyle=c.fillStyle='#211f2c';
  if(id===0){
    c.translate(160,87); c.rotate(-.4);
    for (let i=0;i<13;i++) {
      c.beginPath(); c.moveTo(-80,0); c.bezierCurveTo(-12,-93+i*11,62,-43+i*6,80,0); c.stroke();
    }
  }else if(id===1){
    // Keep the face in proportion in both the thumbnail and the dialog.
    c.translate(160,87);
    c.scale(Math.min(1.45,320*h/(174*w)),1);
    c.lineWidth=2.5;
    for(const x of [-1,1])for(const y of [-1,1]){
      c.beginPath();c.moveTo(x*47,y*70);c.lineTo(x*74,y*70);c.lineTo(x*74,y*43);c.stroke();
    }
    const points=[[0,-58],[31,-49],[45,-24],[41,12],[29,38],[0,58],[0,-24],[0,12],[23,-13],[14,29],[0,32]];
    for(const side of [-1,1]){
      c.save();c.scale(side,1);
      for(const [i,j] of [[0,1],[1,2],[2,3],[3,4],[4,5],[0,6],[1,6],[2,6],[1,8],[2,8],[3,8],[6,8],[7,8],[3,7],[3,9],[4,9],[5,9],[7,9],[9,10]]){
        c.lineWidth=j===i+1?2:1;
        c.beginPath();c.moveTo(...points[i]);c.lineTo(...points[j]);c.stroke();
      }
      for(const i of [8,7,9]){
        c.beginPath();c.arc(...points[i],i===8?4:2.5,0,Math.PI*2);c.fill();
      }
      c.restore();
    }
  }else{
    c.font='500 14px monospace'; c.textAlign='center';
    for(let row=0;row<4;row++)for(let col=0;col<4;col++){
      const xx=75+col*42,yy=25+row*31;
      c.strokeRect(xx,yy,42,31);
      c.fillText((row===1||row===2||col===3)?'1':'0',xx+21,yy+20);
    }
    c.lineWidth=3;c.strokeRect(78,59,162,56);
  }c.restore();
}
const companyLogos = [...document.querySelectorAll('.company-print img')];
function companyPrint(ctx, index, x, y, width, height) {
  const image = companyLogos[index];
  ctx.fillStyle = '#fafaf8';
  ctx.fillRect(x, y, width, height);
  const scale = Math.min(width * .65 / image.naturalWidth, height * .58 / image.naturalHeight);
  const logoWidth = image.naturalWidth * scale;
  const logoHeight = image.naturalHeight * scale;
  ctx.drawImage(image, x + (width - logoWidth) / 2, y + (height - logoHeight) / 2, logoWidth, logoHeight);
}
function drawProject(canvas,id) {
  const {width:w,height:h}=canvas.getBoundingClientRect();
  if(w&&h)print(surface(canvas,w,h),id,0,0,w,h);
}
function stop() {
  cancelAnimationFrame(frame);
  overlay.hidden=true;
}
function play() {
  stop();
  if(location.hash || window.scrollY > 0 || reduced.matches || companyLogos.some(image => !image.complete || !image.naturalWidth))return;
  const box=wall.getBoundingClientRect(), w=box.width;
  const thumbs=companyLogos.map(image=>image.parentElement.getBoundingClientRect());
  const h=Math.ceil(thumbs[2].bottom-box.top+40);
  overlay.hidden=false;overlay.style.height=h+'px';
  const c=surface(overlay,w,h);
  const cx=w*.5,cy=Math.min(h*.45,innerHeight*.4);
  const start=performance.now();
  function draw(now){
    const t=unit((now-start)/1850);
    if(t===1){stop();return;}
    c.clearRect(0,0,w,h);
    const reveal=ease(unit((t-.54)/.43));
    c.fillStyle='rgba(16,16,20,'+(1-reveal)+')';c.fillRect(0,0,w,h);
      thumbs.forEach((thumb,i)=>{
        const q=ease(unit((t-.12-i*.055)/.68)), startW=Math.min(w*.42,265),startH=startW*.7;
        const px=mix(cx+(i-1)*startW*.26,thumb.left-box.left+thumb.width/2,q);
        const py=mix(cy+(i-1)*9,thumb.top-box.top+thumb.height/2,q);
        const pw=mix(startW,thumb.width,q),ph=mix(startH,thumb.height,q);
        c.save();c.translate(px,py);c.rotate((i-1)*.22*(1-q));companyPrint(c,i,-pw/2,-ph/2,pw,ph);c.restore();
      });
    frame=requestAnimationFrame(draw);
  }
  draw(start);
}
reduced.addEventListener('change',stop);
const repositoryDates = new Map();
async function showMetadata(url) {
  const output = dialog.querySelector('#metadata');
  output.hidden = true;
  try {
    if (!repositoryDates.has(url)) {
      const response = await fetch('https://api.github.com/repos' + new URL(url).pathname, {referrerPolicy:'no-referrer'});
      if (!response.ok) return;
      const data = await response.json();
      const date = new Intl.DateTimeFormat('en', {year:'numeric', month:'short', day:'numeric', timeZone:'UTC'}).format(new Date(data.pushed_at));
      repositoryDates.set(url, 'Last push on GitHub · ' + date);
    }
    if (dialog.querySelector('#source').href === url) {
      output.textContent = repositoryDates.get(url);
      output.hidden = false;
    }
  } catch { /* The project description and repository link work offline. */ }
}
tiles.forEach((tile,id)=>tile.onclick=event=>{
  if(event.metaKey || event.ctrlKey || event.shiftKey || event.altKey)return;
  event.preventDefault();
  stop();dialog.dataset.active=id;dialog.querySelector('h2').textContent=tile.querySelector('span').firstChild.textContent.trim();
  dialog.querySelector('#summary').textContent=tile.querySelector('small').textContent;
  dialog.querySelector('#source').href=tile.href;
  showMetadata(tile.href);dialog.showModal();drawProject(dialog.querySelector('canvas'),id);
  if(!reduced.matches)dialog.animate([{opacity:.2,transform:'translateY(14px) scale(.97)'},{opacity:1,transform:'none'}],{duration:250,easing:'ease-out'});
});
document.querySelector('#close').onclick=()=>dialog.close();
dialog.onclick=e=>{if(e.target===dialog){const r=dialog.getBoundingClientRect();if(e.clientX<r.left||e.clientX>r.right||e.clientY<r.top||e.clientY>r.bottom)dialog.close();}};
function resize(){
  stop();
  tiles.forEach((tile,id)=>drawProject(tile.querySelector('canvas'),id));
  if(dialog.open)drawProject(dialog.querySelector('canvas'),Number(dialog.dataset.active));
}
addEventListener('resize',resize);
// Reveal the page immediately when a visitor starts interacting.
for(const event of ['pointerdown','keydown','scroll']){
  window.addEventListener(event,stop,{once:true,passive:true});
}
resize();
Promise.allSettled(companyLogos.map(image => image.decode())).then(play);
