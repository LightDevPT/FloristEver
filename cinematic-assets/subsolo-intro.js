const COPYRIGHT_YEAR = globalThis.FloristEverCopyrightYear?.(undefined, null) || 2027;
const c=document.getElementById('c'),x=c.getContext('2d'),O='#2a2f33',AM='#ffc857',UV='#b56bff',BR='#6b5a52',PK='#e8527a',FE='#3e4a52',WT='#5e8c8a',DUR=46;
const cl=(v,a=0,b=1)=>Math.min(b,Math.max(a,v)),lp=(a,b,u)=>a+(b-a)*u;
const ez=u=>1-Math.pow(1-cl(u),3);
const bk=u=>{u=cl(u);const s=1.70158;return 1+(s+1)*Math.pow(u-1,3)+s*Math.pow(u-1,2)};
let t=0,play=!matchMedia('(prefers-reduced-motion: reduce)').matches,last=performance.now();
document.fonts&&document.fonts.load('900 20px Nunito');
const F=s=>`900 ${s}px Nunito,'Trebuchet MS',sans-serif`;
function rr(X,Y,w,h,r,f,s,lw=4){x.beginPath();if(typeof x.roundRect==='function'){x.roundRect(X,Y,w,h,r)}else{const q=Math.max(0,Math.min(r,Math.abs(w)/2,Math.abs(h)/2));x.moveTo(X+q,Y);x.lineTo(X+w-q,Y);x.quadraticCurveTo(X+w,Y,X+w,Y+q);x.lineTo(X+w,Y+h-q);x.quadraticCurveTo(X+w,Y+h,X+w-q,Y+h);x.lineTo(X+q,Y+h);x.quadraticCurveTo(X,Y+h,X,Y+h-q);x.lineTo(X,Y+q);x.quadraticCurveTo(X,Y,X+q,Y);x.closePath()}if(f){x.fillStyle=f;x.fill()}if(s){x.lineWidth=lw;x.strokeStyle=s;x.stroke()}}
function circ(X,Y,r,f,s,lw=3){x.beginPath();x.arc(X,Y,r,0,7);if(f){x.fillStyle=f;x.fill()}if(s){x.lineWidth=lw;x.strokeStyle=s;x.stroke()}}
function txt(s,X,Y,z,col,al='center'){x.font=F(z);x.textAlign=al;x.textBaseline='middle';x.fillStyle=col;x.fillText(s,X,Y)}
function shadow(X,Y,w){x.fillStyle='rgba(0,0,0,.3)';x.beginPath();x.ellipse(X,Y,w,w*.35,0,0,7);x.fill()}
function coin(X,Y,r=9){circ(X,Y,r,AM,'#a8760a',3);circ(X,Y,r*.45,null,'#a8760a',2)}
function girl(X,Y,o={}){const{f=1,w=0,body='#3f9a62',hat='#f7f1e0',hold=0}=o;Y-=w?Math.abs(Math.sin(t*9))*3:0;shadow(X,Y+32,18);
 rr(X-13,Y+6,26,26,8,body,O,3);circ(X,Y-6,13,'#ffe2c4',O,3);
 x.beginPath();x.ellipse(X,Y-14,22,7,0,0,7);x.fillStyle=hat;x.fill();x.lineWidth=3;x.strokeStyle=O;x.stroke();x.beginPath();x.arc(X,Y-16,12,Math.PI,0);x.fill();x.stroke();rr(X-12,Y-18,24,4,2,PK);
 circ(X-4*f,Y-5,1.8,'#222');circ(X+4*f,Y-5,1.8,'#222');if(hold)rr(X+9*f-8,Y+14,16,12,3,'#c99a6a',O,2)}
function hood(X,Y,f,w){Y-=w?Math.abs(Math.sin(t*9))*3:0;shadow(X,Y+32,18);rr(X-14,Y+4,28,28,8,'#5b5560',O,3);rr(X-8,Y+16,9,8,2,'#8a7a6a');rr(X+2,Y+22,8,6,2,'#7a6a8a');circ(X,Y-6,15,'#4a4550',O,3);circ(X+2*f,Y-5,9,'#241f2b');circ(X+Math.max(f*5,-1)-1,Y-6,1.8,'#fff');circ(X+f*6+2,Y-6,1.8,'#fff')}
function bubble(X,Y,w,s){rr(X-w/2,Y-26,w,52,20,'#fff8e8',O,4);x.beginPath();x.moveTo(X-10,Y+24);x.lineTo(X-2,Y+40);x.lineTo(X+10,Y+24);x.fillStyle='#fff8e8';x.fill();txt(s,X,Y,20,O)}
function plant(X,Y,h){if(h<=0)return;x.strokeStyle='#3f9a62';x.lineWidth=3;x.beginPath();x.moveTo(X,Y);x.lineTo(X,Y-20*h);x.stroke();[[-1,0],[1,0],[0,-1]].forEach(([a,d])=>circ(X+a*9*h,Y-20*h+d*8*h-3*h,6*h,'#6fcf7f',O,2))}
function drips(n=26){for(let i=0;i<n;i++){const px=(i*97)%1280,py=(i*53+t*120*(.6+i%3*.3))%760-20;x.globalAlpha=.5;rr(px,py,3,12,2,WT);x.globalAlpha=1}}
function pill(X,Y,w,s,col=AM){rr(X,Y,w,48,24,'#232a2f',FE,3);txt(s,X+w/2,Y+25,18,col)}
function bar(X,Y,w,v,col){rr(X,Y,w,12,6,'#12161a',FE,2);rr(X+1,Y+1,(w-2)*cl(v),10,5,col)}
function title(s,cx,cy,sz,t0,a){x.save();x.globalAlpha=a;x.font=F(sz);x.lineJoin='round';const ws=[...s].map(ch=>x.measureText(ch).width);let X=cx-ws.reduce((p,q)=>p+q)/2;
 [...s].forEach((ch,i)=>{const k=bk((t-t0-i*.08)/.5);x.save();x.translate(X+ws[i]/2,cy);x.scale(k,k);x.textAlign='center';x.textBaseline='middle';x.lineWidth=sz*.16;x.strokeStyle=O;x.strokeText(ch,0,8);x.fillStyle=UV;x.fillText(ch,0,8);x.strokeText(ch,0,0);x.fillStyle=AM;x.fillText(ch,0,0);x.restore();X+=ws[i]});x.restore()}
const cam=(K,u)=>{let i=0;while(i<K.length-2&&u>K[i+1][0])i++;const a=K[i],b=K[i+1],k=cl((u-a[0])/(b[0]-a[0])),e=k*k*(3-2*k);return[lp(a[1],b[1],e),lp(a[2],b[2],e),lp(a[3],b[3],e)]};
function view(cx,cy,z,fn){x.save();x.translate(640,360);x.scale(z,z);x.translate(-cx,-cy);fn();x.restore()}
/* Cena 0 */
function intro(){const g=x.createLinearGradient(0,0,0,720);g.addColorStop(0,'#1b1f22');g.addColorStop(1,'#2d2440');x.fillStyle=g;x.fillRect(0,0,1280,720);
 for(let r=0;r<6;r++)for(let k=0;k<17;k++){rr(k*80-(r%2)*40,520+r*40,76,36,4,null,'#3a3a40',2)}
 x.fillStyle='rgba(181,107,255,.18)';x.beginPath();x.ellipse(640,640,520,110,0,0,7);x.fill();drips();
 title('SubSolo',640,290,150,.5,1-cl((t-4.2)/.7));x.globalAlpha=cl((t-2)/.6)*(1-cl((t-4.2)/.7));txt('Há um segredo debaixo da loja.',640,395,36,'#fff');x.globalAlpha=1}
/* Cena A: grelha e descida */
function surf(){const g=x.createLinearGradient(0,0,0,720);g.addColorStop(0,'#14202a');g.addColorStop(1,'#1f3a35');x.fillStyle=g;x.fillRect(-300,-200,1900,1200);
 circ(1100,110,44,'#fff1c9');x.fillStyle='#2b4a3a';x.fillRect(-300,470,1900,500);
 [[120,420],[1180,430],[1000,400]].forEach(([X,Y])=>{rr(X-7,Y+8,14,26,4,'#5a4030',O);circ(X,Y-6,38,'#2f6b4f',O,4)});
 const X=300,Y=200;rr(X,Y+30,260,190,10,'#a47a52',O,5);rr(X+30,Y+90,80,56,8,'#ffd98a',O,4);rr(X+160,Y+100,70,120,8,'#6b4a30',O,4);
 for(let i=0;i<8;i++)rr(X+i*32.5,Y,32.5,44,6,i%2?'#fff':PK,O,3);rr(X+60,Y+56,140,28,9,'#fff8e8',O,3);txt('FloristEver',X+130,Y+71,16,O);
 x.fillStyle='rgba(8,12,30,.3)';x.fillRect(-300,-200,1900,1200)}
function grate(){const u=ez((t-8.4)/1),X=885,Y=500;x.fillStyle='rgba(181,107,255,'+(.35*u)+')';x.beginPath();x.ellipse(X+55,Y+18,90*u,26*u,0,0,7);x.fill();
 rr(X,Y,110,36,6,'#0d0f12',O,4);x.save();x.translate(X+55,Y+18-60*u*.2);x.translate(0,-30*u);x.rotate(-.3*u);rr(-55,-18,110,36,6,FE,O,4);for(let i=1;i<5;i++){x.beginPath();x.moveTo(-55+i*22,-14);x.lineTo(-55+i*22,14);x.lineWidth=3;x.strokeStyle=O;x.stroke()}x.restore()}
function sceneA(){const z=1+.1*(t-5)/7;view(640,360,z,()=>{surf();
 let gx=lp(560,940,ez((t-5.4)/2.8)),gy=500;grate();
 if(t<9.4)girl(gx,gy,{w:t>5.4&&t<8.2?1:0});else{x.save();x.beginPath();x.rect(0,0,1280,545);x.clip();girl(940,500+70*ez((t-9.4)/1.5),{w:1});x.restore()}
 if(t>9.4&&t<11.6)for(let i=0;i<7;i++){const u=cl((t-9.4-i*.1)/1);x.globalAlpha=(1-u)*.8;circ(940+(i-3)*14,515-26*u,6+u*8,'#a9a0b8');x.globalAlpha=1}
 if(t>8.4)txt('SUBIR ↑',940,470+Math.sin(t*4)*3,14,'#b9f3c9')})}
/* Cenas B/C: túnel */
const KB=[[11.9,500,360,1.3],[19,600,340,1.5],[20.5,860,340,1.5],[26,1080,340,1.5]];
function tunnel(){x.fillStyle='#1b1f22';x.fillRect(-300,-200,2400,1000);x.fillStyle=BR;x.fillRect(-300,0,2400,340);
 for(let r=0;r<9;r++)for(let k=0;k<32;k++){x.strokeStyle='#5a4a43';x.lineWidth=2;x.strokeRect(-300+k*80-(r%2)*40,r*38,80,38)}
 x.fillStyle=FE;x.fillRect(-300,0,2400,26);x.fillStyle='#1f2428';x.fillRect(-300,340,2400,500);x.fillStyle='#14171a';x.fillRect(-300,340,2400,4);
 [[300,420,100,22],[640,470,140,26],[1000,440,110,22]].forEach(([X,Y,w,h])=>{x.fillStyle='rgba(94,140,138,.45)';x.beginPath();x.ellipse(X,Y,w,h,0,0,7);x.fill()});
 x.fillStyle=FE;x.fillRect(110,40,10,370);x.fillRect(150,40,10,370);for(let i=0;i<12;i++)x.fillRect(110,60+i*30,50,6);txt('SUBIR ↑',135,32,13,'#b9f3c9');
 /* gerador */
 const crank=t>13.2&&t<17.4;rr(200,235,76,80,6,FE,O,4);for(let i=0;i<4;i++)rr(212,248+i*9,52,4,2,O);circ(222,298,5,crank||t>17.4?'#6fcf7f':'#c0392b');txt('GERADOR',238,222,13,'#e8e8e8');
 x.save();x.translate(300,285);x.rotate(crank?t*7:0);rr(-4,-22,8,26,3,AM,O,2);circ(0,0,5,AM,O,2);x.restore();txt('Dínamo',300,322,11,'#e8e8e8');
 if(crank)for(let i=0;i<4;i++){const u=(t*2+i*.25)%1;x.globalAlpha=1-u;txt('⚡',300+(i-1.5)*14,262-30*u,16,AM);x.globalAlpha=1}
 /* cultivo */
 const on=t>16.2;txt('CULTIVO UV',575,222,18,'#fff');const gg=x.createLinearGradient(0,245,0,365);gg.addColorStop(0,on?'#8d4de0':'#2a2840');gg.addColorStop(1,on?'#52308f':'#1f1d30');rr(480,245,190,120,6,gg,FE,5);
 if(on){x.fillStyle='rgba(181,107,255,.16)';x.beginPath();x.ellipse(575,365,150,36,0,0,7);x.fill()}
 for(let i=0;i<4;i++){const X=525+(i%2)*100,Y=292+(i>>1)*54;rr(X-40,Y-22,80,44,8,'#3a2a22','#6b4a30',3);const h=t<19.8+i*.15?cl((t-16.4-i*.4)/2.4):.25;plant(X,Y+10,h*1.3);if(h>=1&&t<19.8)txt('PRONTO',X,Y-12,10,AM)}
 for(let i=0;i<6;i++){const u=(t-19.9-i*.15)/1.3;if(u>0&&u<1)circ(lp(525+(i%2)*100,880+(i%3)*18,ez(u)),lp(292+(i>>1)*27,300,ez(u))-50*Math.sin(u*Math.PI),7,'#6fcf7f',O,2)}
 /* secagem */
 txt('SECAGEM',900,222,16,'#e8e8e8');rr(836,250,10,92,3,'#7a5230',O,2);rr(956,250,10,92,3,'#7a5230',O,2);[282,312].forEach(Y=>{x.beginPath();x.moveTo(846,Y);x.lineTo(956,Y);x.lineWidth=3;x.strokeStyle='#cbb98a';x.stroke()});
 const n=cl(Math.floor((t-20.9)/.25),0,6),dry=t>23.2;for(let i=0;i<n;i++){const X=864+(i%3)*34,Y=i<3?288:318;circ(X,Y+6,8,dry?'#c9a24a':'#6fcf7f',O,2);rr(X-1,Y-4,2,6,1,O)}
 if(n>0&&t<23.4)txt('a secar…',900,352,12,AM);if(dry&&t<24.4)txt('seco ✔',900,352,12,'#b9f3c9');
 /* preparação + armazém */
 txt('PREPARAÇÃO',1075,222,16,'#e8e8e8');rr(1030,265,90,76,6,'#5a4538',O,4);rr(1046,258,36,8,2,'#dfe6ea');
 if(t>24){const k=bk((t-24)/.5);x.save();x.translate(1100,252);x.scale(k,k);rr(-17,-17,34,26,5,'#f1e6cc',O,3);rr(-3,-17,6,26,1,PK);x.restore()}
 const fly=(t-24.8)/1.1;if(fly>0&&fly<1)rr(lp(1085,1190,ez(fly))-12,lp(250,302,ez(fly))-40*Math.sin(fly*Math.PI)-12,24,20,4,'#f1e6cc',O,2);
 rr(1160,275,64,64,6,'#6b4a30',O,4);txt('ARMAZÉM',1192,258,12,'#e8e8e8');txt(t>25.6?'2':'0',1192,308,22,'#fff8e8');
 /* ratos */
 [[0,520,70],[1,430,200]].forEach(([k,Y,A])=>{const X=520+A*Math.sin(t*.8+k*2)+k*300;x.fillStyle='#b9a39a';x.beginPath();x.ellipse(X,Y+30,11,7,0,0,7);x.fill();x.lineWidth=2;x.strokeStyle=O;x.stroke();circ(X+9*Math.sign(Math.cos(t*.8+k*2)),Y+27,4,'#b9a39a',O,2)});drips()}
function gpos(){if(t<13.2)return[lp(150,330,ez((t-12.2)/1)),420,1,1];if(t<17.4)return[330,415,1,0,0,1];if(t<19.4)return[lp(330,560,ez((t-17.4)/2)),420,1,1];if(t<20.6)return[560,420,1,0];if(t<22.2)return[lp(560,880,ez((t-20.6)/1.6)),420,1,1];if(t<23.8)return[880,420,1,0];if(t<25)return[lp(880,1090,ez((t-23.8)/1.2)),420,1,1];return[1090,420,1,0]}
function sceneB(){const[cx,cy,z]=cam(KB,t);view(cx,cy,z,()=>{tunnel();const g=gpos();girl(g[0],g[1],{w:g[3]||g[5]?1:0,hold:t>20.6&&t<24?1:0});
 if(t>25.2&&t<26)txt('+1 Ramo',1192,252,16,AM)})}
/* Cena D: venda */
function sceneD(){const z=1+.06*(t-26)/7;view(640,360,z,()=>{x.fillStyle='#4a3a32';x.fillRect(-300,-200,1900,1200);x.fillStyle='#2b2220';x.fillRect(-300,520,1900,400);
 rr(120,90,150,100,8,'#1b1f22',O,4);circ(195,140,30,'#fff1c9');rr(900,120,200,14,4,'#7a5230',O,3);rr(900,210,200,14,4,'#7a5230',O,3);
 for(let i=0;i<4;i++){circ(930+i*55,106,12,i%2?'#f58fb0':'#fff',O,2);circ(930+i*55,196,12,i%2?'#fff':'#f7c92b',O,2)}
 girl(660,395,{f:-1,hold:1});rr(280,430,740,48,10,'#8a5a3a',O,5);rr(280,478,740,100,6,'#6b4428',O,5);
 rr(790,350,110,86,8,FE,O,4);circ(845,393,14,'#9aa6ac',O,3);txt('COFRE',845,367,12,'#fff');
 const cx=t<28.2?lp(-60,190,ez((t-26.4)/1.8)):t<32.2?190:lp(190,-80,ez((t-32.2)/1.1));hood(cx,495,t<32.2?1:-1,(t<28.2&&t>26.4)||t>32.2);
 if(t>28.5&&t<31.9)bubble(cx+80,425,300,'“Uma tulipa de domingo…”');
 const fl=(t-30.7)/1;if(fl>0&&fl<1)rr(lp(830,cx+10,ez(fl))-12,lp(380,470,ez(fl))-70*Math.sin(fl*Math.PI)-10,26,20,4,'#f1e6cc',O,2);
 for(let i=0;i<8;i++){const u=(t-31.6-i*.07)/1.2;if(u>0&&u<1){x.globalAlpha=1-u*u;coin(cx+90+(i-3.5)*14,410-100*ez(u));x.globalAlpha=1}}
 if(t>31.6&&t<33)txt('+50',cx+120,380-30*ez((t-31.6)/1),24,AM)});
 if(t>29.2){const k=bk((t-29.2)/.5);x.save();x.translate(930,120);x.scale(k,k);rr(-200,-70,400,140,16,'#fff8e8',O,5);txt('Caderno de Códigos',0,-42,20,PK);txt('“Uma tulipa de domingo”',0,-8,20,O);txt(t>30.2?'= 1× Ramo ✔':'= ?',0,30,22,t>30.2?'#2f8a52':O);x.restore()}}
/* Cena E: expansão e calor */
function sceneE(){const g=x.createLinearGradient(0,0,0,720);g.addColorStop(0,'#1b1f22');g.addColorStop(1,'#2d2440');x.fillStyle=g;x.fillRect(0,0,1280,720);drips(14);
 for(let i=0;i<3;i++){const k=bk((t-33.4-i*.5)/.6),X=100+i*370;x.save();x.translate(X+165,240);x.scale(k,k);rr(-165,-110,330,220,16,'#232a2f',FE,4);txt('Secção '+(i+1),0,-82,22,AM);
  for(let j=0;j<4;j++){rr(-120+(j%2)*125,-52+(j>>1)*62,110,52,8,'#52308f','#b56bff',3);plant(-65+(j%2)*125,-12+(j>>1)*62,1.1)}x.restore()}
 const rx=lp(180,1060,(Math.sin(t*1.1)+1)/2);hood(0,-999,1,0);x.save();shadow(rx,372,16);x.fillStyle='#b9a39a';x.beginPath();x.ellipse(rx,350,20,13,0,0,7);x.fill();x.lineWidth=3;x.strokeStyle=O;x.stroke();circ(rx+18,346,8,'#b9a39a',O,3);rr(rx-12,326,24,18,4,'#f1e6cc',O,2);x.restore();txt('Mensageiro',rx,392,14,'#fff');
 const h=t<36.2?lp(10,78,ez((t-33.6)/2.6)):t<37.4?78:lp(78,20,ez((t-37.4)/1)),col=h<40?'#6fcf7f':h<70?AM:'#ff6b6b',st=h<40?'CALMO':h<70?'ATENÇÃO':'RISCO';
 txt('CALOR',240,455,20,'#fff');rr(300,435,740,40,20,'#12161a',FE,4);rr(304,439,732*h/100,32,16,col);txt(st+' · '+Math.round(h),1120,455,18,col);
 if(t>36.2&&t<38.6){const p=t>37.2;rr(380,510,520,70,35,p?'#6fcf7f':PK,O,5);txt(p?'✔ Cofre ocultado, a salvo':'Inspeção! Ocultar o Cofre',640,546,26,p?O:'#fff')}}
/* Fim */
function end(){const g=x.createLinearGradient(0,0,0,720);g.addColorStop(0,'#1b1f22');g.addColorStop(1,'#3a2a5a');x.fillStyle=g;x.fillRect(0,0,1280,720);drips();
 title('SubSolo',640,240,130,40.3,1);x.globalAlpha=cl((t-41.8)/.6);txt('O segredo está à tua espera.',640,350,36,'#fff');txt('Nível 33',640,395,22,AM);
 rr(450,430,380,66,33,UV,O,5);txt('floristever.netlify.app',640,463,27,'#fff');txt('© Light Group '+COPYRIGHT_YEAR,640,690,16,AM);x.globalAlpha=1}
function hud(){const a=cl((t-11.8)/.5)*(1-cl((t-32.8)/.5));if(a<=0)return;x.save();x.globalAlpha=a;
 const m=t<31.6?1000000:1000000+50*cl((t-31.6)*20,0,1);rr(24,18,150,52,26,'#fff8e8',O,4);coin(56,44,14);txt(t<31.6?'1M':'1M+',112,45,24,O);
 rr(186,18,270,52,26,'#fff8e8',O,4);rr(198,30,64,28,14,PK);txt('NÍV. 33',230,44,14,'#fff');rr(272,38,110,12,6,'#e8dcc0',O,2);txt('XP',410,45,14,PK);
 if(t<26){pill(24,82,150,'Energia');bar(36,122,126,t<13.2?.1:ez((t-13.2)/4),AM);pill(186,82,150,'Água',WT);bar(198,122,126,.9,WT)}x.restore()}
const CAP=[[5.5,11.5,'Atrás da loja, uma grelha esconde um segredo…'],[12.4,19,'Liga o dínamo e acende as lâmpadas de cultivo.'],[19.6,25.8,'Colhe, seca e prepara tudo lá em baixo.'],[26.6,32.8,'Clientes de capuz pedem em código. Só tu os atendes.'],[33.5,38.8,'Expande o túnel e mantém o Calor sob controlo.'],[41,45.5,'Um novo mundo por baixo do teu jardim.']];
function draw(){x.setTransform(1,0,0,1,0,0);x.clearRect(0,0,1280,720);x.lineJoin='round';
 if(t<5)intro();else if(t<12)sceneA();else if(t<26)sceneB();else if(t<33)sceneD();else if(t<39)sceneE();else end();
 hud();
 CAP.forEach(([a,b,s])=>{const al=cl((t-a)/.4)*cl((b-t)/.4);if(al>0&&t<40){x.save();x.globalAlpha=al;x.font=F(28);const w=x.measureText(s).width+60;rr(640-w/2,622,w,56,28,AM,O,4);txt(s,640,651,28,O);x.restore()}});
 const f=Math.max(...[5,12,26,33,39].map(b=>cl(1-Math.abs(t-b)/.35)));if(f>0){x.fillStyle=`rgba(18,22,26,${f*.95})`;x.fillRect(0,0,1280,720)}}
const pp=document.getElementById('pp'),pr=document.getElementById('pr');
const sync=()=>pp.textContent=play?'Pausa':'Ver';
pp.onclick=()=>{if(t>=DUR-.05)t=0;play=!play;sync()};
document.getElementById('rp').onclick=()=>{t=0;play=true;sync()};
pr.oninput=()=>{t=pr.value/1000*DUR;draw()};
function loop(n){const dt=Math.min(.1,(n-last)/1000);last=n;if(play){t+=dt;if(t>=DUR){t=DUR-.001;play=false;sync()}}draw();pr.value=t/DUR*1000;requestAnimationFrame(loop)}
sync();requestAnimationFrame(loop);
