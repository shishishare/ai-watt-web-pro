'use strict';
// Energy-onset analysis, not a learned beat tracker.
(()=>{const $=id=>document.getElementById(id), a=$('musicAudio'), c=$('musicWave');let pcm=null,sr=0,points=[],shots=[],target=0,url='',revision=0,bpm=0,worker=null,timer=null,job=0,loading=false;let waveReveal=null;const say=t=>$('musicStatus').textContent=t;const voiceDuration=()=>window.wattVoice?.duration||Number($('voiceAudio').duration)||0;function stop(){job++;if(worker)worker.terminate();worker=null;clearTimeout(timer);$('musicAnalyze').disabled=loading;$('musicAnalyze').textContent='分析节拍'}function invalidate(){stop();points=[];shots=[];target=0;bpm=0;render()}$('voiceFile').addEventListener('change',()=>{invalidate();say('人声已更换，请重新分析音乐')});$('musicFile').onchange=async e=>{const f=e.target.files[0];if(!f)return;const r=++revision;pcm=null;loading=true;invalidate();a.pause();if(url)URL.revokeObjectURL(url);a.src=url=URL.createObjectURL(f);let ac;try{say('正在解码音乐…');ac=new AudioContext({sampleRate:22050});const b=await ac.decodeAudioData(await f.arrayBuffer());if(r!==revision)return;sr=b.sampleRate;pcm=new Float32Array(b.length);for(let k=0;k<b.numberOfChannels;k++){const x=b.getChannelData(k);for(let i=0;i<x.length;i++)pcm[i]+=x[i]/b.numberOfChannels}loading=false;$('musicAnalyze').disabled=false;say('音乐已加载，正在呈现波形…');draw();requestAnimationFrame(()=>revealWave(c,1750));if(voiceDuration()>0)analyze()}catch(e){if(r===revision){loading=false;$('musicAnalyze').disabled=false;say('音乐解码失败：'+e.message)}}finally{if(ac)await ac.close()}};
function analyze(count=0){if(loading)return say('正在解码音乐，请稍候');if(!pcm)return say('请先导入音乐');const d=voiceDuration();if(!Number.isFinite(d)||d<=0)return say('请先导入人声并等待音频加载');if(d>1800)return say('测试版支持30分钟以内人声');if(shots.length&&!confirm('重新分析将清空已选分镜，是否继续？'))return;stop();const id=job;target=d;shots=[];points=[];render();$('musicAnalyze').disabled=true;$('musicAnalyze').textContent='分析中…';say('正在后台分析节拍，请稍候…');function fail(message){if(id!==job)return;stop();say('节拍分析失败：'+message+'；可点击分析节拍重试')}try{worker=new Worker(new URL('music-worker.js?v=140',document.baseURI));worker.onmessage=({data})=>{if(id!==job)return;if(data.error)return fail(data.error);stop();points=data.points;bpm=data.bpm;if(count){shots=points.slice(1).map((p,i)=>({a:i,b:i+1}));say('已自动划分 '+count+' 个分镜'+(data.fallback?'；'+data.fallback+' 个切点使用均衡时间补位':'；内部切点均来自检测节拍'));render();requestAnimationFrame(()=>revealWave(c,1750));return}say(points.length===2?'未检测到明显节拍，可切换灵敏度重试。':'分析完成：候选点为能量瞬态估计，请试听确认。');render()};worker.onerror=e=>fail(e.message||'后台分析程序加载失败');timer=setTimeout(()=>fail('超过30秒，已停止后台任务'),30000);worker.postMessage({pcm,sr,target:d,sensitivity:+$('musicSensitivity').value,filter:count?'all':$('musicFilter').value,count})}catch(e){fail(e.message)}}
$('musicAnalyze').onclick=()=>analyze();$('autoShots').onclick=()=>{const n=Number($('shotCount').value);if(!Number.isInteger(n)||n<1||n>200)return say('请输入1–200的整数');analyze(n)};$('musicZoom').onchange=draw;$('musicFilter').onchange=()=>{if(pcm&&points.length){if(shots.length){say('切换模式需点击分析节拍重新生成');return}analyze()}};
function revealWave(canvas,ms=1750){
 if(canvas.__wattReveal){canvas.__wattReveal.cancel();canvas.__wattReveal=null}
 const overlay=document.createElement('div');overlay.textContent='1%';
 Object.assign(overlay.style,{position:'fixed',left:'0',top:'0',transform:'translate(-50%,-50%)',zIndex:'9999',pointerEvents:'none',font:'700 34px/1 system-ui,sans-serif',letterSpacing:'1px',color:'rgba(224,240,255,.76)',textShadow:'0 0 10px rgba(75,155,255,.8),0 0 24px rgba(165,92,255,.65)',opacity:'1',transition:'opacity .22s ease',mixBlendMode:'screen'});document.body.appendChild(overlay);
 const start=performance.now();const update=now=>{const r=canvas.getBoundingClientRect(),p=Math.min(1,(now-start)/ms);overlay.style.left=(r.left+r.width/2)+'px';overlay.style.top=(r.top+r.height/2)+'px';overlay.textContent=Math.min(100,Math.floor(p*100)+1)+'%';overlay.style.opacity=p>.86?String(Math.max(0,(1-p)/.14)):'1';if(p<1)requestAnimationFrame(update);else{overlay.textContent='100%';overlay.style.opacity='0';setTimeout(()=>overlay.remove(),240)}};
 if(typeof canvas.animate==='function'){canvas.__wattReveal=canvas.animate([{clipPath:'inset(0 100% 0 0)'},{clipPath:'inset(0 0% 0 0)'}],{duration:ms,easing:'cubic-bezier(.18,.78,.22,1)',fill:'both'});canvas.__wattReveal.onfinish=()=>{canvas.style.clipPath='';canvas.__wattReveal=null}}
 requestAnimationFrame(update);
}
function draw(){
 if($('musicPanel').hidden)return;
 const width=Math.min(16000,Math.round(Math.max(320,$('musicScroll').clientWidth||900)*Number($('musicZoom').value)));
 c.width=width;c.style.width=width+'px';
 const ctx=c.getContext('2d'),h=c.height,d=target||(pcm?pcm.length/sr:0);
 ctx.clearRect(0,0,width,h);
 const bg=ctx.createLinearGradient(0,0,0,h);
 bg.addColorStop(0,'#081322');bg.addColorStop(.52,'#0d1b2d');bg.addColorStop(1,'#091525');
 ctx.fillStyle=bg;ctx.fillRect(0,0,width,h);
 if(!pcm||!pcm.length||!Number.isFinite(d)||d<=0)return;
 const palette=[
  {main:'#a65cff',glow:'#8b43ff',soft:'rgba(166,92,255,.10)'},
  {main:'#438cff',glow:'#2876ff',soft:'rgba(67,140,255,.10)'},
  {main:'#31d6df',glow:'#12c8d7',soft:'rgba(49,214,223,.10)'},
  {main:'#e45cc9',glow:'#d83cb8',soft:'rgba(228,92,201,.10)'},
  {main:'#8b73ff',glow:'#7354ff',soft:'rgba(139,115,255,.10)'}
 ];
 const ranges=shots.length?shots.map(s=>({start:points[s.a]?.t??0,end:points[s.b]?.t??d})):
  (points.length>1?points.slice(0,-1).map((p,i)=>({start:p.t,end:points[i+1].t})):
   Array.from({length:4},(_,i)=>({start:d*i/4,end:d*(i+1)/4})));
 const zoneAt=t=>{
  const i=ranges.findIndex((r,j)=>t>=r.start&&(t<r.end||(j===ranges.length-1&&t<=r.end)));
  return palette[(i<0?Math.min(palette.length-1,Math.floor(t/d*4)):i)%palette.length];
 };
 const center=h*.53,ampMax=h*.36;
 // Soft color fields establish separate musical sections before the signal is drawn.
 ranges.forEach((r,i)=>{
  const x=Math.max(0,r.start/d*width),w=Math.max(0,(r.end-r.start)/d*width),p=palette[i%palette.length];
  const g=ctx.createLinearGradient(x,0,x+w,0);
  g.addColorStop(0,'rgba(5,12,25,0)');g.addColorStop(.5,p.soft);g.addColorStop(1,'rgba(5,12,25,0)');
  ctx.fillStyle=g;ctx.fillRect(x,0,w,h);
 });
 // Fine horizontal guides and a subtle center rail.
 ctx.save();ctx.strokeStyle='rgba(151,181,224,.10)';ctx.lineWidth=1;
 for(let y=24;y<h;y+=32){ctx.beginPath();ctx.moveTo(0,y+.5);ctx.lineTo(width,y+.5);ctx.stroke()}
 ctx.strokeStyle='rgba(170,198,238,.22)';ctx.beginPath();ctx.moveTo(0,center+.5);ctx.lineTo(width,center+.5);ctx.stroke();ctx.restore();
 const step=2,nPerPixel=Math.max(1,Math.floor(d*sr/width));
 // Glow pass: mirrored fine bars create the luminous waveform body.
 ctx.save();ctx.globalAlpha=.72;ctx.shadowBlur=9;ctx.lineWidth=1.5;
 for(let x=0;x<width;x+=step){
  const t=x/width*d,start=Math.floor(t*sr);let peak=0,rms=0,count=0;
  for(let j=0;j<nPerPixel;j+=Math.max(1,Math.floor(nPerPixel/48))){
   const v=Math.abs(pcm[(start+j)%pcm.length]);if(v>peak)peak=v;rms+=v*v;count++;
  }
  const level=Math.max(peak,Math.sqrt(rms/Math.max(1,count))*1.25);
  const a=Math.max(2,Math.min(ampMax,Math.pow(level,.82)*ampMax*1.22));
  const p=zoneAt(t);ctx.strokeStyle=p.glow;ctx.shadowColor=p.glow;
  ctx.beginPath();ctx.moveTo(x+.5,center-a);ctx.lineTo(x+.5,center+a);ctx.stroke();
 }
 ctx.restore();
 // Crisp signal core, with color changing at every segment boundary.
 ctx.save();ctx.globalAlpha=.98;ctx.lineWidth=1;
 for(let x=0;x<width;x+=step){
  const t=x/width*d,start=Math.floor(t*sr);let peak=0,rms=0,count=0;
  for(let j=0;j<nPerPixel;j+=Math.max(1,Math.floor(nPerPixel/48))){
   const v=Math.abs(pcm[(start+j)%pcm.length]);if(v>peak)peak=v;rms+=v*v;count++;
  }
  const level=Math.max(peak,Math.sqrt(rms/Math.max(1,count))*1.25);
  const a=Math.max(1.5,Math.min(ampMax,Math.pow(level,.82)*ampMax*1.22));
  const p=zoneAt(t),grad=ctx.createLinearGradient(0,center-a,0,center+a);
  grad.addColorStop(0,p.main);grad.addColorStop(.5,'#e6f5ff');grad.addColorStop(1,p.main);
  ctx.strokeStyle=grad;ctx.beginPath();ctx.moveTo(x+.5,center-a);ctx.lineTo(x+.5,center+a);ctx.stroke();
 }
 ctx.restore();
 // Section dividers, labels and beat/cut markers use the same accent as their zone.
 ctx.font='600 10px system-ui,sans-serif';ctx.textBaseline='middle';
 ranges.forEach((r,i)=>{
  if(i===0)return;
  const x=r.start/d*width,p=palette[i%palette.length];
  ctx.save();ctx.strokeStyle=p.main;ctx.globalAlpha=.65;ctx.shadowColor=p.glow;ctx.shadowBlur=9;
  ctx.setLineDash([3,5]);ctx.beginPath();ctx.moveTo(x,36);ctx.lineTo(x,h-12);ctx.stroke();ctx.setLineDash([]);
  ctx.fillStyle=p.main;ctx.shadowBlur=0;ctx.fillText('ZONE '+String(i+1).padStart(2,'0'),x+7,43);ctx.restore();
 });
 ctx.font='11px system-ui,sans-serif';ctx.textBaseline='alphabetic';
 points.forEach((p,i)=>{
  const x=p.t/d*width,zone=zoneAt(p.t);
  ctx.save();ctx.strokeStyle=zone.main;ctx.globalAlpha=i===+$('musicEnd').value?1:.52;
  ctx.shadowColor=zone.glow;ctx.shadowBlur=i===+$('musicEnd').value?10:3;
  ctx.beginPath();ctx.moveTo(x,27);ctx.lineTo(x,h-8);ctx.stroke();
  ctx.fillStyle=i===+$('musicEnd').value?'#ffffff':zone.main;ctx.textAlign=i===0?'left':i===points.length-1?'right':'center';
  ctx.fillText(i,x,i%2?25:12);ctx.restore();
 });
 // Playback head remains clearly visible without obscuring the waveform.
 const playX=a.currentTime/d*width;
 ctx.save();ctx.strokeStyle='#f4fbff';ctx.shadowColor='#52d9ff';ctx.shadowBlur=12;ctx.lineWidth=2;
 ctx.beginPath();ctx.moveTo(playX,24);ctx.lineTo(playX,h-5);ctx.stroke();
 ctx.fillStyle='#fff';ctx.beginPath();ctx.arc(playX,center,3.2,0,Math.PI*2);ctx.fill();ctx.restore();
}
function selection(){const start=shots.at(-1)?.b||0,b=+$('musicEnd').value,ok=Number.isInteger(b)&&b>start&&!!points[b];$('musicAdd').disabled=!ok;$('musicSelection').textContent=ok?`已选 ${start} → ${b} ｜ 本分镜 ${(points[b].t-points[start].t).toFixed(2)} 秒`:'';draw()}$('musicEnd').oninput=selection;function render(){window.dispatchEvent(new Event('watt-shots-change'));const start=shots.at(-1)?.b||0;$('musicStart').textContent=start;const end=$('musicEnd');end.min=start+1;end.max=points.length-1;end.value=points.length>start+1?Math.min(start+1,points.length-1):'';end.disabled=points.length<=start+1;const quick=$('musicQuick');quick.replaceChildren();for(let i=start+1;i<Math.min(points.length,start+7);i++){const btn=document.createElement('button');btn.textContent=`${i} · ${(points[i].t-points[start].t).toFixed(2)}秒`;btn.onclick=()=>{end.value=i;selection()};quick.append(btn)}selection();$('musicStats').textContent=points.length?`估算 BPM ${bpm.toFixed(1)} ｜ 人声 ${target.toFixed(3)}s ｜ 候选切点 ${points.length}（含首尾）`:'';$('musicCoverage').textContent=points.length?`已覆盖 ${points[start].t.toFixed(3)} / ${target.toFixed(3)} 秒${start===points.length-1?' · 全部完成':''}`:'';const body=$('musicShots');body.replaceChildren();shots.forEach((s,i)=>{const tr=body.insertRow();[i+1,s.a,s.b,points[s.a].t.toFixed(3),points[s.b].t.toFixed(3),(points[s.b].t-points[s.a].t).toFixed(3)].forEach(v=>tr.insertCell().textContent=v)});draw()}
$('musicAdd').onclick=()=>{const start=shots.at(-1)?.b||0,b=+$('musicEnd').value;if(Number.isInteger(b)&&b>start&&points[b]){shots.push({a:start,b});render()}};$('musicUndo').onclick=()=>{shots.pop();render()};$('musicReset').onclick=()=>{shots=[];render()};c.onclick=e=>{const d=target||(pcm?pcm.length/sr:0);if(!pcm||!pcm.length||!d)return;const r=c.getBoundingClientRect(),t=(e.clientX-r.left)/r.width*d;if(e.clientY-r.top<30&&points.length){let i=points.reduce((best,p,j)=>Math.abs(p.t-t)<Math.abs(points[best].t-t)?j:best,0);if(i>(shots.at(-1)?.b||0)){$('musicEnd').value=i;selection()}}a.currentTime=t%(pcm.length/sr)};a.ontimeupdate=()=>{if(!$('musicPanel').hidden)draw()};window.addEventListener('watt-music-open',draw);window.addEventListener('resize',draw);$('musicExport').onclick=()=>{if(!points.length||shots.at(-1)?.b!==points.length-1)return say('请先完成全部分镜');const data={duration:target,bpm,points:points.map(p=>p.t),shots:shots.map(s=>({start_index:s.a,end_index:s.b,start:points[s.a].t,end:points[s.b].t}))};const u=URL.createObjectURL(new Blob([JSON.stringify(data,null,2)],{type:'application/json'}));const link=document.createElement('a');link.href=u;link.download='watt-shots.json';link.click();setTimeout(()=>URL.revokeObjectURL(u),1000)};window.wattMusic={get shots(){return points.length&&shots.at(-1)?.b===points.length-1?shots.map(s=>({start:points[s.a].t,end:points[s.b].t})):[]}};render()})();
