// Musique du vote. Chaque joueur a un hymne original joué par le navigateur (tempo, tonalité et mélodie à lui).
// Pour mettre un vrai morceau : dépose le fichier dans musiques/ et ajoute-le ici, ex. 'Ryan Zidane':'musiques/ryan.mp3'
const SONS={'Ryan Zidane':'musiques/ryan.mp3','Sebastien Mehalli':'musiques/sebastien.mp3','Midrar Mehalli':'musiques/midrar.mp3','Gabriel Lauture':'musiques/gabriel.mp3'};
// numéro du joueur : [tempo, note de base (Hz), mode, rythme, basse, mélodie en degrés de gamme ('' = silence, 1 case = une croche)]
const HYMNES={
 1:[112,98,'min',0,[0,0,5,4],[0,'',0,'',4,'',3,2,0,'',0,'',4,'',7,'']],
 5:[128,110,'min',1,[0,5,3,4],[7,'',4,'',7,8,9,'',7,'',4,2,4,'','','']],
 6:[136,130.8,'maj',2,[0,3,4,0],[0,2,4,'',4,2,4,'',5,4,2,'',4,'',7,'']],
 7:[124,116.5,'min',2,[0,2,5,4],[4,4,'',4,5,'',4,2,0,0,'',2,4,'',7,'']],
 8:[132,103.8,'maj',1,[0,4,5,3],[4,'',2,4,7,'',4,'',9,'',7,4,7,'','','']],
 9:[140,123.5,'min',3,[0,3,4,4],[0,'',2,3,4,'','',4,7,'',4,3,4,'','','']],
 10:[126,146.8,'maj',3,[0,5,3,4],[7,7,'',9,7,'',4,'',5,5,'',7,9,'',11,'']],
 11:[138,110,'maj',0,[0,0,3,4],[4,5,7,'',7,5,7,'',9,7,5,'',7,'',9,'']],
 12:[120,123.5,'min',1,[0,5,2,4],[0,2,'',4,'',2,0,'',4,5,'',7,'',5,7,'']],
 13:[130,138.6,'maj',2,[0,3,5,4],[7,'',5,4,2,'',4,'',7,'',9,7,11,'','','']],
 19:[142,98,'min',2,[0,4,3,4],[4,'','',4,3,'',2,'',0,2,4,'',7,'',7,'']],
 22:[134,116.5,'maj',1,[0,4,3,0],[2,4,'',2,4,'',7,'',9,'',7,'',4,7,9,'']],
 27:[118,130.8,'min',3,[0,5,4,0],[7,'',8,7,4,'',2,'',3,'',4,'',7,8,7,'']],
 56:[146,103.8,'maj',0,[0,3,4,4],[0,4,7,4,9,'',7,'',0,4,7,9,11,'','','']]};
const GAMME={maj:[0,2,4,5,7,9,11],min:[0,2,3,5,7,8,10]},BATTE=[['x...x...x...x...','....x.......x...'],['x..x..x.x..x..x.','....x.......x..x'],['x.x...x.x.x...x.','....x..x....x...'],['x...x.x.x...x.x.','..x...x...x...x.']];
const Musique=(()=>{let ac=null,arret=null;
 const ouvre=()=>{ac=ac||new(window.AudioContext||window.webkitAudioContext)();if(ac.state!=='running')ac.resume();return ac};
 function hymne(c,out,h,t0){const[bpm,base,mode,r,basse,air]=h,g=GAMME[mode],croche=30/bpm,f=d=>base*2**((g[((d%7)+7)%7]+12*Math.floor(d/7))/12);
  const bruit=c.createBuffer(1,c.sampleRate*2,c.sampleRate),z=bruit.getChannelData(0);let s=1;for(let i=0;i<z.length;i++){s=s*16807%2147483647;z[i]=s/1073741823.5-1}
  const env=(t,v,a,d)=>{const e=c.createGain();e.gain.setValueAtTime(0.0001,t);e.gain.exponentialRampToValueAtTime(v,t+a);e.gain.exponentialRampToValueAtTime(0.0001,t+a+d);e.connect(out);return e};
  const osc=(type,fr,t,d,vers,det=0)=>{const o=c.createOscillator();o.type=type;o.frequency.setValueAtTime(fr,t);o.detune.value=det;o.connect(vers);o.start(t);o.stop(t+d+.1);return o};
  const souffle=(t,v,a,d,type,fr,q=1)=>{const n=c.createBufferSource(),b=c.createBiquadFilter();n.buffer=bruit;n.loop=true;b.type=type;b.frequency.value=fr;b.Q.value=q;n.connect(b);b.connect(env(t,v,a,d));n.start(t);n.stop(t+a+d+.1)};
  const cuivre=(fr,t,d,v)=>{const e=env(t,v,.018,d),b=c.createBiquadFilter();b.type='lowpass';b.Q.value=1.5;b.frequency.setValueAtTime(700,t);b.frequency.linearRampToValueAtTime(3400,t+.06);b.frequency.linearRampToValueAtTime(1400,t+d);b.connect(e);for(const x of[-9,0,9])osc('sawtooth',fr,t,d,b,x)};
  for(let i=0;i<16;i++){const t=t0+i*croche;
   if(BATTE[r][0][i]==='x'){const o=osc('sine',150,t,.28,env(t,.95,.004,.28));o.frequency.exponentialRampToValueAtTime(44,t+.13)}
   if(BATTE[r][1][i]==='x'){souffle(t,.55,.003,.16,'bandpass',1700,.8);souffle(t+.012,.3,.003,.12,'bandpass',2600,.8)}
   if(i%2)souffle(t,.1,.002,.04,'highpass',8000);
   const d=air[i];if(d!==''){let n=1;while(i+n<16&&air[i+n]===''&&n<4)n++;cuivre(f(d)*2,t,croche*n*.95,.2)}
   if(i%4===0){const b=basse[i/4];for(const x of[0,2,4])cuivre(f(b+x),t,croche*2.6,.075)}
   osc('triangle',f(basse[i>>2])/2,t,croche*.8,env(t,.34,.006,croche*.8))}
  const fin=t0+16*croche;for(const x of[0,2,4,7])cuivre(f(x)*2,fin,1.1,.12);osc('sine',base/2,fin,.9,env(fin,.7,.005,.9));souffle(fin,.35,.004,1.3,'highpass',5000);
  souffle(t0,.16,1.6,fin-t0,'bandpass',900,.5);return fin-t0+1.4}
 const stop=()=>{arret?.();arret=null};
 function joue(p,num){stop();
  if(SONS[p]){const a=new Audio(SONS[p]);a.play().catch(()=>{});arret=()=>{const i=setInterval(()=>{if(a.volume>.08)a.volume-=.08;else{a.pause();clearInterval(i)}},40)};return 8.3}
  if(!HYMNES[num])return 0;const c=ouvre(),v=c.createGain(),k=c.createDynamicsCompressor();v.gain.value=.55;v.connect(k);k.connect(c.destination);const d=hymne(c,v,HYMNES[num],c.currentTime+.06);
  arret=()=>{v.gain.cancelScheduledValues(c.currentTime);v.gain.setValueAtTime(v.gain.value,c.currentTime);v.gain.linearRampToValueAtTime(0,c.currentTime+.35);setTimeout(()=>v.disconnect(),500)};return d}
 return{joue,stop,hymne,HYMNES}})();
