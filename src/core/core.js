// Ядро языка ŋimannit: слияние звуков, неправильные глаголы, транскрипция, письмо, разбор, числа.
// Проверено на 1292 формах. Правила не менять, только оборачивать типами.
// data = JSON.parse(ngimannit.json); lex: {слово: [перевод, 'v'|'n']}
export function createCore(data){
const D={};
for(const [topic,ws] of Object.entries(data.words_by_topic))for(const [w,ru] of Object.entries(ws))D[w]=[ru,data.words_meta[w].pos,topic];
const C2=['kʼ','tʼ','pʼ','tʰ','kʰ','pʰ','kʷ'],V='iea',LB=['p','pʼ','pʰ'],DN=['t','tʼ','tʰ'],VL=['k','kʼ','kʰ','kʷ'];
const seg=w=>{const o=[];for(let i=0;i<w.length;){const d=w.slice(i,i+2);if(C2.includes(d)){o.push(d);i+=2}else o.push(w[i++])}return o};
const add=(r,m)=>{r=r.slice();const q=seg(m),x=r.at(-1);let y=q[0];if(x&&!V.includes(x)&&!V.includes(y)){if('mnŋ'.includes(y)){if(y=='n'&&'kŋ'.includes(x))q[0]=y='ŋ';r[r.length-1]=y}else if('mnŋ'.includes(x))r[r.length-1]=LB.includes(y)?'m':DN.includes(y)?'n':VL.includes(y)?'ŋ':x}if(r.length>1&&r.at(-1)==r.at(-2)&&r.at(-1)==q[0]&&V.includes(q[0]))q.shift();return r.concat(q)};
const PA=['a','ðe','ki'];const irr=m=>{const n=m[1];if(m[0]=='nem'){if(n=='ni'&&m[2])return ['n'+m[2],...m.slice(3)];if(PA.includes(n))return ['me',...m.slice(1)]}if(m[0]=='βipʼa'){if(PA.includes(n))return ['ŋe',...m.slice(1)];if(n=='ða')return ['βi',...m.slice(2)]}if(m[0]=='mima'){if(n=='me'||n=='ða')return ['mi',...m.slice(1)];if(PA.includes(n))return ['man',...m.slice(1)]}return m};
const rd=w=>seg(w).slice(0,2).join('')+w;
const join=s=>{const m=s.split('-');if(m[0][0]=='~')m[0]=rd(m[0].slice(1));return irr(m).reduce(add,[])};
const word=s=>s.split(' ').map(join);
const CY={p:'п',t:'т',k:'к',m:'м',n:'н','ŋ':'нг','β':'в','θ':'с','ð':'з',i:'и',e:'э',a:'а','kʼ':'къ','tʼ':'тъ','pʼ':'пъ','tʰ':'тх','kʰ':'кх','pʰ':'пх','kʷ':'ку'};
const MN={p:'ᠫ',t:'ᠲ',k:'ᠺ',m:'ᠮ',n:'ᠨ','ŋ':'ᠩ','β':'ᠪ','θ':'ᠰ','ð':'ᠵ',i:'ᠢ',e:'ᠧ',a:'ᠠ','kʼ':'ᠷ','tʼ':'ᠴ','pʼ':'ᠯ','tʰ':'ᠼ','kʰ':'ᠻ','pʰ':'ᠹ','kʷ':'ᠾ'};
const cy=s=>/[.,!?:]/.test(s)?s.split(' ').map(w=>cy(w.replace(/[.,!?:]/g,''))+(w.match(/[.,!?:]+$/)||[''])[0]).join(' '):word(s).map(w=>w.map((x,i)=>x=='ŋ'&&w[i+1]=='ŋ'?'н':CY[x]).join('')).join(' ');
const ip=s=>word(s).map(w=>w.join('')).join(' ');
const mn=s=>word(s).map(w=>w.map(x=>MN[x]).join('')).join(' ');
const cs=s=>cy(s).split(' ').map(w=>{let n=0;return w.replace(/[иэа]/g,v=>++n==2?v+'\u0301':v)}).join(' ');
const mv=s=>mn(s.replace(/[.,!?:]/g,'')).split(' ').map(w=>`<span>${w}</span>`).join('');
const un=t=>{t=t.normalize('NFD').replace(/\u0301/g,'').normalize('NFC').toLowerCase().replace(/[ьʼ'’]/g,'ъ').replace(/е/g,'э').replace(/ё/g,'э').replace(/ннг/g,'ŋŋ').replace(/нг/g,'ŋ');const o=[],R={п:'p',т:'t',к:'k',м:'m',н:'n',в:'β',с:'θ',з:'ð',и:'i',э:'e',а:'a'};
for(let i=0;i<t.length;i++){const c=R[t[i]]||t[i],n=t[i+1];if('ptk'.includes(c)&&n&&'ъхhʰуʷw'.includes(n)){if('уʷw'.includes(n)&&c!='k')return null;o.push(c+(n=='ъ'?'ʼ':'хhʰ'.includes(n)?'ʰ':'ʷ'));i++}else if(MN[c])o.push(c);else return null}return o};
const VS=[{ta:'заставить',me:'кому, для кого','pʰi':'пассив',ke:'без объекта','ði':'себя','tʼi':'друг друга','kʼi':'сюда','pʼe':'туда'},{'ŋe':'хочу','tʼa':'могу','kʰi':'надо'},{ki:'завершено'},{ni:'сейчас',a:'недавно','ðe':'давно','βi':'будет','θe':'пусть, давай, бы','θea':'бы (тогда)','ða':'приказ'},{ap:'я',ik:'ты',at:'он, она',im:'мы',ikak:'вы',atak:'они','atʼe':'другой он',ak:'многим'},{'pʼa':'меня','kʼa':'тебя','βe':'его, это',nit:'нас','kʰe':'вас','pʰe':'их','tʼe':'другого'},{'kʷa':'не'},{'tʰa':'говорят','θap':'возможно, бы'},{te:'вопрос, ли'},{kem:'что',mem:'пока','ŋi':'когда, после',mati:'потому что','ðin':'чтобы','pʼat':'если','ŋap':'хотя',tem:'прежде чем','tʰi':'с тех пор как',men:'как будто',kip:'чем…, тем…'}];
const DR={m:'результат, действие',em:'результат, действие','piŋ':'кто делает',kam:'место',mik:'маленький','θa':'качество','ðaŋ':'без','tʼak':'инструмент','kʷe':'стать'};
const NS=[{'ðem':'который по счёту'},{ak:'много'},{'pʼa':'мой','kʼa':'твой',pa:'его, её',nit:'наш','kʰe':'ваш','pʰa':'их','ði':'свой'},{na:'этот','pʼi':'тот','ðam':'вон тот'},{'ŋa':'в','mi':'к, кому',tip:'от, из, чем (сравнение), кем сделано',kʼat:'с','nam':'на',kit:'под',pim:'у, рядом; такой же, как','θip':'о, про','ðaŋ':'без','tʼak':'чем (инструмент)',nek:'вместо','tʰam':'кроме'},{'ðek':'именно','kʷa':'не'}];
const parse=t=>{const res=[];const go=(S,r,k,path,vb)=>{if(res.length>40)return;
const fit=r.every((x,i)=>i<r.length-1?x==t[i]:true)&&r.length<=t.length;if(!fit)return;
const has=i=>path.some(q=>q[2]===i);
if(r.length==t.length&&r.at(-1)==t.at(-1)&&(!vb||(has(3)&&(has(4)||path.some(q=>q[2]===3&&q[0]=='ða')))))res.push(path);
for(let j=k;j<S.length;j++){if(vb&&j>3&&!has(3))break;const im=vb&&path.some(q=>q[2]===3&&q[0]=='ða');if(vb&&j>4&&!im&&!has(4))break;
for(const m in S[j]){if(vb&&j==4&&im!=(m=='ak'))continue;go(S,add(r,m),j+1,path.concat([[m,S[j][m],j]]),vb)}}};
for(const w in D){if(w.includes(' '))continue;const s=seg(w),b=[[w,D[w][0],-1]],q=seg(rd(w));go(NS,s,0,b,0);go(VS,s,0,b,1);
if(q.slice(0,3).every((x,i)=>x==t[i]))go(VS,q,0,[[w,'часто: '+D[w][0],-1]],1);
if(s.length<=t.length+1&&s.slice(0,-1).every((x,i)=>x==t[i]))for(const d in DR){if(d=='m'&&!V.includes(s.at(-1))||d=='em'&&V.includes(s.at(-1)))continue;const z=add(s,d),c=b.concat([[d,DR[d],-2]]);if(!D[z.join('')]){go(NS,z,0,c,0)}go(VS,z,0,c,1)}}
const alt=(root,st,ks,ex)=>{const o=[];const sv=res.splice(0);go(VS,seg(st),ks,[[root,D[root][0],-1],...ex],1);const g=res.splice(0).filter(p=>join(p.map(q=>q[0]).join('-')).join('')==t.join(''));g.forEach(p=>p.x=1);res.push(...sv,...g)};
alt('nem','me',2,[]);alt('βipʼa','ŋe',2,[]);alt('βipʼa','βi',4,[['ða','приказ',3]]);alt('mima','mi',0,[]);alt('mima','man',2,[]);for(const s in VS[4])if(s!='ak')alt('nem','n'+s,5,[['ni','сейчас',3],[s,VS[4][s],4]]);
const seen={};return res.filter(p=>{const k=p.map(q=>q[0]+q[1]);return seen[k]?0:seen[k]=1}).sort((a,b)=>(b.x||0)-(a.x||0)||a.length-b.length).slice(0,3)};
const vr=p=>p[4]?p[4].map(o=>[p[2].replace('@',o[0]),p[3].replace('@',o[1])]):[p];
const W=['','kʰe','taβap','mem','ðip','tekʷe','ðiŋa','kʼapi','pʼaŋe','pekpe','pipem'],num=n=>n==0?'θitʰan':n<11?W[n]:n<20?'pʼi '+W[20-n]:n<400?(n<40?'epiŋ':num(Math.floor(n/20))+' epiŋ-ak')+(n%20?' peŋ '+num(n%20):''):(n<800?'epimmet':num(Math.floor(n/400))+' epimmet-ak')+(n%400?' peŋ '+num(n%400):'');
return {D,seg,join,word,cy,cyStress:cs,ipa:ip,mongolian:mn,parseCyrillicOrIpa:un,parse,number:num,verbSlots:VS,nounSlots:NS,derivation:DR};
}
