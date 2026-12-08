/* DAIKAI compat: máy cũ (iPhone 6 / iOS 12, Android 5). Chỉ chạy khi trình duyệt thiếu tính năng. */
(function(){
var ua=navigator.userAgent,m=ua.match(/OS (\d+)_/),sv=ua.match(/Version\/(\d+).*Safari/);
// 1) Safari/iOS < 14 không đọc được WebP -> dùng file PNG
if((/iP(hone|ad|od)/.test(ua)&&m&&+m[1]<14)||(sv&&!/Chrome|Chromium|Android/.test(ua)&&+sv[1]<14))window.__NOWEBP=true;
// 2) Pointer Events (iOS < 13): dựng từ touch/mouse
if(!window.PointerEvent){
 var caps={},pid=1,tmap={};
 Element.prototype.setPointerCapture=function(id){caps[id]=this};
 Element.prototype.releasePointerCapture=function(id){if(caps[id]===this)delete caps[id]};
 Element.prototype.hasPointerCapture=function(id){return caps[id]===this};
 var mk=function(type,t,target,touch){var e=document.createEvent('Event');e.initEvent(type,type!=='pointerenter'&&type!=='lostpointercapture',true);
  e.pointerId=touch?t.identifier+2:1;e.pointerType=touch?'touch':'mouse';e.isPrimary=true;e.clientX=t.clientX;e.clientY=t.clientY;e.pageX=t.pageX;e.pageY=t.pageY;e.screenX=t.screenX;e.screenY=t.screenY;e.button=0;e.buttons=type==='pointerup'?0:1;e.width=e.height=1;e.pressure=.5;
  e.preventDefault=function(){};return e};
 var fire=function(type,t,touch,tg){var id=touch?t.identifier+2:1,target=caps[id]||tg||t.target;if(!target)return;target.dispatchEvent(mk(type,t,target,touch))};
 var end=function(type,ev){for(var i=0;i<ev.changedTouches.length;i++){var t=ev.changedTouches[i],id=t.identifier+2,c=caps[id],tg=tmap[id]||t.target;fire(type,t,1,tg);if(c){delete caps[id];var l=document.createEvent('Event');l.initEvent('lostpointercapture',false,true);l.pointerId=id;c.dispatchEvent(l)}delete tmap[id]}};
 document.addEventListener('touchstart',function(ev){for(var i=0;i<ev.changedTouches.length;i++){var t=ev.changedTouches[i];tmap[t.identifier+2]=t.target;fire('pointerdown',t,1,t.target)}},true);
 document.addEventListener('touchmove',function(ev){for(var i=0;i<ev.changedTouches.length;i++){var t=ev.changedTouches[i];fire('pointermove',t,1,tmap[t.identifier+2])}},true);
 document.addEventListener('touchend',function(ev){end('pointerup',ev)},true);
 document.addEventListener('touchcancel',function(ev){end('pointercancel',ev)},true);
 var md=0,lt=0,tt=function(){lt=Date.now()};['touchstart','touchmove','touchend','touchcancel'].forEach(function(n){document.addEventListener(n,tt,true)});var nm=function(){return Date.now()-lt<1200};
 document.addEventListener('mousedown',function(ev){if(nm())return;md=1;fire('pointerdown',ev,0,ev.target)},true);
 document.addEventListener('mousemove',function(ev){if(nm())return;fire('pointermove',ev,0,ev.target)},true);
 document.addEventListener('mouseup',function(ev){if(nm())return;if(md){md=0;fire('pointerup',ev,0,ev.target);var c=caps[1];if(c){delete caps[1];var l=document.createEvent('Event');l.initEvent('lostpointercapture',false,true);l.pointerId=1;c.dispatchEvent(l)}}},true);
}
// 3) aspect-ratio (iOS < 15, Chrome < 88): đặt chiều cao bằng JS
var okAR=window.CSS&&CSS.supports&&CSS.supports('aspect-ratio','1');
if(!okAR){
 var L=[['#dpad',1],['#btns',1.05],['.b',1],['#mute',1],['#gear',1],['#pauseB',1],['.xb',1],['#pfAvB',1],['#mpfA',1],['#avGrid button',1],['#set .sl u',1]];
 var fix=function(){for(var i=0;i<L.length;i++){var ns=document.querySelectorAll(L[i][0]);for(var j=0;j<ns.length;j++){var e=ns[j],w=e.offsetWidth;if(w>1){var h=Math.round(w/L[i][1]);if(e.__ar!==w){e.__ar=w;e.style.height=h+'px'}}}}};
 document.addEventListener('DOMContentLoaded',fix);window.addEventListener('resize',fix);window.addEventListener('orientationchange',fix);setInterval(fix,400);
}
})();
