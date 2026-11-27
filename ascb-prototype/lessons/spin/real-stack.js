'use strict';
(async()=>{
 const $=id=>document.getElementById(id),root='media/fluocells/',can=$('real-xy'),ctx=can.getContext('2d'),map=$('real-map'),mg=map.getContext('2d'),xz=$('real-xz'),xg=xz.getContext('2d');
 let meta,planes=[],mode='dapi',index=21,zoom=1,cx=256,cy=256,row=256,playing=false,timer=0,direction=1,loaded=0;
 const colors={dapi:[.12,.65,1],actin:[1,.22,.18],wga:[.2,1,.4]};
 function tint(data,w,h){const im=new ImageData(w,h),a=im.data;for(let i=0;i<w*h;i++){const j=i*4,k=i*3;if(mode==='merged'){a[j]=Math.min(255,data[k]+data[k+2]*.12);a[j+1]=Math.min(255,data[k+1]+data[k+2]*.65);a[j+2]=data[k+2];}else{const c=mode==='actin'?0:mode==='wga'?1:2,v=data[k+c],col=colors[mode];a[j]=v*col[0];a[j+1]=v*col[1];a[j+2]=v*col[2];}a[j+3]=255;}const c=document.createElement('canvas');c.width=w;c.height=h;c.getContext('2d').putImageData(im,0,0);return c;}
 function crop(){const side=512/zoom;return{x:Math.max(0,Math.min(512-side,cx-side/2)),y:Math.max(0,Math.min(512-side,cy-side/2)),side};}
 function render(){if(!meta||!planes[index])return;const b=crop();row=Math.max(Math.ceil(b.y),Math.min(Math.floor(b.y+b.side-1),row));$('real-row').value=Math.round(row);ctx.drawImage(tint(planes[index],512,512),b.x,b.y,b.side,b.side,0,0,512,512);
  const line=(row-b.y)/b.side*512;ctx.strokeStyle='#d4ef8a';ctx.setLineDash([6,5]);ctx.beginPath();ctx.moveTo(0,line);ctx.lineTo(512,line);ctx.stroke();ctx.setLineDash([]);
  const scalePx=20/meta.fieldWidthUm*512*zoom;ctx.fillStyle='#fff';ctx.fillRect(25,478,scalePx,4);ctx.font='14px system-ui';ctx.fillText('20 µm',25,468);
  $('real-z').value=index;$('real-z-out').textContent=(meta.zIndices[index]*.2).toFixed(1)+' µm';$('real-plane').textContent=`Plane ${index+1} / ${meta.zIndices.length}`;
  if(projection){mg.drawImage(tint(projection,512,512),0,0,256,256);mg.strokeStyle='#d4ef8a';mg.lineWidth=1.5;mg.strokeRect(b.x/2,b.y/2,b.side/2,b.side/2);mg.beginPath();mg.moveTo(b.x/2,row/2);mg.lineTo((b.x+b.side)/2,row/2);mg.stroke();}
  const width=Math.round(b.side),sideData=new Uint8Array(width*meta.zIndices.length*3);
  planes.forEach((p,z)=>{if(p)sideData.set(p.subarray((Math.round(row)*512+Math.round(b.x))*3,(Math.round(row)*512+Math.round(b.x)+width)*3),z*width*3);});
  xz.height=Math.max(1,Math.round(512*meta.spanUm/(meta.fieldWidthUm/zoom)));xg.imageSmoothingEnabled=false;xg.drawImage(tint(sideData,width,meta.zIndices.length),0,0,512,xz.height);xg.strokeStyle='#d4ef8a';xg.beginPath();const yy=index/(meta.zIndices.length-1)*(xz.height-1);xg.moveTo(0,yy);xg.lineTo(512,yy);xg.stroke();$('real-xz-size').textContent=`${(meta.fieldWidthUm/zoom).toFixed(1)} µm wide × 16.4 µm deep`;
 }
 function pause(){playing=false;clearTimeout(timer);$('real-play').textContent='Play z-scan';$('real-play').setAttribute('aria-pressed','false');}
 function tick(){if(!playing)return;if(index===41)direction=-1;if(index===0)direction=1;index+=direction;render();timer=setTimeout(tick,140);}
 $('real-play').onclick=()=>{if(playing){pause();return;}playing=true;$('real-play').textContent='Pause z-scan';$('real-play').setAttribute('aria-pressed','true');tick();};
 $('real-z').oninput=e=>{pause();index=+e.target.value;render();};$('real-row').oninput=e=>{row=+e.target.value;render();};$('real-zoom').onchange=e=>{zoom=+e.target.value;render();};
 document.querySelectorAll('[data-real-channel]').forEach(b=>b.onclick=()=>{mode=b.dataset.realChannel;document.querySelectorAll('[data-real-channel]').forEach(x=>x.setAttribute('aria-pressed',String(x===b)));render();});
 map.onclick=e=>{const r=map.getBoundingClientRect();cx=(e.clientX-r.left)/r.width*512;cy=(e.clientY-r.top)/r.height*512;row=Math.round(cy);render();};
 document.addEventListener('visibilitychange',()=>{if(document.hidden)pause();});window.addEventListener('pagehide',pause);
 new IntersectionObserver(es=>{if(!es[0].isIntersecting)pause();}).observe($('real-data'));
 async function pixels(url){const im=new Image();im.src=url;await im.decode();const c=document.createElement('canvas');c.width=1536;c.height=512;const g=c.getContext('2d');g.drawImage(im,0,0);const rgba=g.getImageData(0,0,1536,512).data,p=new Uint8Array(512*512*3);for(let y=0;y<512;y++)for(let x=0;x<512;x++)for(let ch=0;ch<3;ch++)p[(y*512+x)*3+ch]=rgba[(y*1536+x+ch*512)*4];return p;}
 let projection;
 try{meta=await(await fetch(root+'metadata.json')).json();projection=await pixels(root+'projection.webp');planes[index]=await pixels(root+`z${String(meta.zIndices[index]).padStart(3,'0')}.webp`);render();let next=0;await Promise.all(Array.from({length:4},async()=>{while(next<meta.zIndices.length){const z=next++;if(!planes[z])planes[z]=await pixels(root+`z${String(meta.zIndices[z]).padStart(3,'0')}.webp`);loaded++;$('real-load').textContent=`Loading depth planes ${loaded} / 42`;}}));$('real-load').textContent='42 depth planes · 0.4 µm spacing · fixed contrast';window.dispatchEvent(new CustomEvent('spin-stack-ready',{detail:{meta,planes}}));$('real-play').disabled=false;$('real-z').disabled=false;render();}
 catch(e){$('real-load').textContent='The stack could not load. Reload this page to try again.';console.error(e);}
})();
