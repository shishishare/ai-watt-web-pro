'use strict';
(()=>{
  const login=document.getElementById('login');
  const back=document.getElementById('loginBackdrop');
  if(!login||!back)return;
  const layers=Array.from(back.children);
  if(layers.length<2)return;

  const fallback=['login-bg-01.png','login-bg-02.png','login-bg-03.png'];
  let images=[],index=0,activeLayer=0,timer=null;

  function show(){
    if(!images.length)return;
    const current=layers[activeLayer];
    const next=layers[1-activeLayer];
    current.style.backgroundImage='none';
    current.classList.remove('visible');
    next.style.backgroundImage='url("'+images[index]+'")';
    next.classList.add('visible');
    activeLayer=1-activeLayer;
    index=(index+1)%images.length;
  }

  function sync(){
    const isLoginVisible=!login.hidden;
    document.body.classList.toggle('loginMode',isLoginVisible);
    if(timer){clearInterval(timer);timer=null;}
    if(isLoginVisible&&images.length){
      show();
      if(images.length>1)timer=setInterval(show,7000);
    }
  }

  new MutationObserver(sync).observe(login,{attributes:true,attributeFilter:['hidden']});
  sync();

  async function loadImage(name){
    return new Promise(resolve=>{
      const image=new Image();
      image.onload=()=>resolve(new URL(encodeURIComponent(name),document.baseURI).href);
      image.onerror=()=>resolve(null);
      image.src=new URL(encodeURIComponent(name),document.baseURI).href;
    });
  }

  fetch(new URL('login-backgrounds.json',document.baseURI),{cache:'no-store'})
    .then(response=>response.ok?response.json():fallback)
    .catch(()=>fallback)
    .then(async names=>{
      if(!Array.isArray(names))names=fallback;
      const valid=names.filter(name=>typeof name==='string'&&/^[\\w\\u4e00-\\u9fff .-]+\\.(jpg|jpeg|png|webp)$/i.test(name));
      const loaded=await Promise.all(valid.map(loadImage));
      images=loaded.filter(Boolean);
      if(!images.length&&names!==fallback){
        images=(await Promise.all(fallback.map(loadImage))).filter(Boolean);
      }
      sync();
    })
    .catch(()=>{});
})();
