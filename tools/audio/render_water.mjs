import fs from 'node:fs'
const R=24000,pi=Math.PI,sin=Math.sin; let seed=107;const rand=()=>((seed=Math.imul(1664525,seed)+1013904223>>>0)/4294967296);let buf
function start(len){buf=new Float32Array(Math.ceil(len*R))}
function layer(t,d,a,attack,f0,f1,noise=false,warble=0){
 let phase=0,low=0,hi=0
 for(let i=0;i<R*d;i++){
  let x=i/(R*d),j=Math.floor(t*R)+i,f=f0*(f1/f0)**x
  let env=Math.min(1,x/attack)**1.3*(x>attack?(1-x)/(1-attack):1)**2,value
  if(noise){
   low+=(rand()*2-1-low)*(1-Math.exp(-2*pi*f/R))
   hi+=(low-hi)*(1-Math.exp(-pi*f*.52/R))
   value=(low-hi)*Math.sqrt(R/f)*.39*(1+.18*sin(38*x)+.09*sin(92*x))
  }else{
   phase+=2*pi*f/R*(1+warble*sin(i*32/R))
   value=sin(phase)+.1*sin(phase*2)
  }
  buf[j]+=a*value*env
 }
}
function foam(t,d,a,count){
 for(let i=0;i<count;i++){let f=330+860*rand();layer(t+d*rand(),.035+rand()*.08,(.18+.82*rand())*a,.06,f,f*(1.4+.9*rand()))}
}
const bank={}
function save(name,peak){
 for(let [delay,g] of [[.073,.12],[.119,.086],[.183,.05]]){
  let k=Math.floor(R*delay)
  for(let j=k;j<buf.length;j++)buf[j]+=buf[j-k]*g
 }
 let level=buf.reduce((m,x)=>Math.max(m,Math.abs(x)),0)
 bank[name]=buf.map((x,i)=>peak*Math.tanh(1.7*x/level)*Math.min(1,(buf.length-i)/800))
}
for(let [i,k] of [1,.87,1.12].entries()){
 start(.68);layer(0,.44,.54,.21,690*k,5900*k,true);layer(.06,.51,.38,.18,2900*k,380*k,true)
 layer(.04,.24,.26,.07,242*k,96*k);foam(.085,.24,.245,12);save('water_cast_0'+(i+1),.68)
}
for(let [i,k] of [1,.79].entries()){
 start(.48);layer(0,.36,.6,.04,5800*k,560*k,true);layer(0,.16,.44,.05,210*k,67*k)
 foam(.015,.14,.32,9);save('water_impact_0'+(i+1),.55)
}
start(1.14)
layer(0,.85,.56,.52,180,5200,true)
layer(0,.72,.31,.4,87,275,false,.03)
layer(.12,.81,.39,.39,1300,8200,true)
foam(.08,.58,.21,28)
save('water_skill',.83)
start(1.45)
layer(0,1.24,.67,.08,3600,210,true)
layer(.015,.75,.54,.04,158,43)
layer(.04,.86,.45,.15,8900,1050,true)
foam(.04,.68,.27,42)
save('water_break',.87)
start(2.95)
layer(0,2.6,.46,.34,380,87,true)
foam(.05,.9,.18,24)
for(let [n,a] of [[1,.44],[1.5,.12],[2,.13]]){
 layer(.14,1.41,a,.61,112*n,258*n,false,.022)
 layer(1,1.79,a,.19,231*n,79*n,false,.037)
}
layer(.81,1.69,.62,.19,5800,340,true)
foam(1,.44,.16,25)
save('water_ultimate',.84)
start(3.6)
layer(0,1.41,.76,.035,127,33)
layer(0,2.52,.95,.077,1540,97,true)
layer(.06,1.91,.59,.13,8100,960,true)
foam(.12,1.35,.24,60)
layer(.63,2.76,.24,.16,159,92,false,.022)
save('water_crash',.97)
function wav(b){
 const bytes=new Uint8Array(44+2*b.length),v=new DataView(bytes.buffer)
 for(let [i,str] of [[0,'RIFF'],[8,'WAVEfmt '],[36,'data']])for(let j=0;j<str.length;j++)bytes[i+j]=str.charCodeAt(j)
 for(let [i,n] of [[4,bytes.length-8],[16,16],[20,65537],[24,R],[28,R*2],[32,1048578],[40,bytes.length-44]])v.setUint32(i,n,true)
 b.forEach((x,i)=>v.setInt16(44+i*2,x*32767,true));return bytes
}
start(11.6)
for(let [i,t] of [0,.96,1.95,.4,1.36,3,3.63,5.4,7.82].entries()){
 const a=Object.values(bank)[i];a.forEach((x,j)=>buf[j+Math.round(R*t)]+=x*.94)
}

for(const [id,data] of Object.entries(bank))fs.writeFileSync('artifacts/audio-drafts/sfx/'+id+'.wav',wav(data))
fs.writeFileSync('artifacts/audio-drafts/water-preview.wav',wav(buf))
