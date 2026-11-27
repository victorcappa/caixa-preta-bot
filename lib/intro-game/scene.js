// All artwork is drawn on a 640 × 360 pixel canvas. No external image service.
const W = 640, H = 360;
const hash = n => { const x = Math.sin(n * 127.1 + 311.7) * 43758.5453; return x - Math.floor(x); };
function rect(c, color, x, y, w, h) { c.fillStyle = color; c.fillRect(Math.round(x), Math.round(y), Math.ceil(w), Math.ceil(h)); }
function poly(c, color, points) {
  c.fillStyle = color; c.beginPath();
  points.forEach(([x,y], i) => i ? c.lineTo(Math.round(x),Math.round(y)) : c.moveTo(Math.round(x),Math.round(y)));
  c.closePath(); c.fill();
}
function disc(c, color, x,y,r) {
  for (let i=-r;i<=r;i++) { const width=Math.floor(Math.sqrt(r*r-i*i)); rect(c,color,x-width,y+i,width*2,1); }
}
function cloud(c,x,y,w,color) {
  poly(c,color,[[x,y+11],[x+8,y+11],[x+8,y+6],[x+19,y+6],[x+19,y],[x+38,y],[x+38,y+4],[x+51,y+4],[x+51,y+9],[x+w-9,y+9],[x+w-9,y+14],[x+w,y+14],[x+w,y+20],[x,y+20]]);
}
function palm(c,x,y,scale=1,color="#081b23") {
  c.save();c.translate(x,y);c.scale(scale,scale);
  poly(c,color,[[0,0],[4,-1],[2,-20],[-3,-43],[-8,-65],[-12,-66],[-6,-40],[-2,-19]]);
  [[-58,-58],[-43,-82],[-4,-97],[25,-83],[43,-61],[18,-53]].forEach(([px,py])=>{
    poly(c,color,[[-10,-64],[px*.6-4,py-4],[px,py],[px-6,py+7],[px*.6,py+2],[-10,-60]]);
  });
  c.restore();
}
function landscape(c,t,{double=false,dark=false,crash=false}={}) {
  const bands=["#101c2d","#172d40","#234351","#345966","#638182"];
  bands.forEach((color,i)=>rect(c,color,0,i*44,W,45));
  for(let i=0;i<70;i++){
    const x=hash(i)*W, y=hash(i+200)*145;
    rect(c, i%4 ? "#659392" : "#bed6be",x,y,1,1);
  }
  disc(c,"#df9a70",466,91,29); disc(c,"#f3bd85",463,87,24);
  if(double) { disc(c,"#88c4b9",386,68,20); disc(c,"#d3d7b5",548,48,11); disc(c,"#83b6b7",320,58,8); }
  for(let i=0;i<14;i++){
    const x=((i*83-t*(i%3+1)*1.3+800)%850)-100;
    cloud(c,x,20+hash(i+70)*90,75+hash(i)*80,i%3 ? "#243e4c" : "#365360");
  }
  // Distant rock spires and horizon mist.
  poly(c,"#365964",[[0,205],[0,183],[32,182],[48,170],[58,182],[77,188],[94,184],[118,203],[242,202],[263,190],[279,199],[340,201],[400,193],[439,200],[522,190],[545,169],[555,195],[596,185],[640,190],[640,218]]);
  rect(c,"#466b72",0,202,640,2);
  // Ocean is built in horizontal pixel bands with independent moving wave lines.
  ["#183943","#173943","#153540","#102d3a","#0d2736"].forEach((v,i)=>rect(c,v,0,207+i*31,W,32));
  for(let i=0;i<180;i++){
    const y=210+hash(i+500)*148;
    const x=(hash(i+900)*W+t*(4+(y-200)*.13))%680-20;
    const alpha=(i%3===0)?"#729d9b":i%2 ? "#37616c" : "#234955";
    rect(c,alpha,x,y,3+hash(i+1000)*((y-190)*.45),1+(y>280 ? 1:0));
  }
  // Island: rock silhouette, sandstone strata, dense windblown canopy.
  poly(c,"#152c32",[[241,218],[263,206],[273,191],[300,183],[312,166],[330,164],[345,142],[359,146],[374,126],[387,140],[408,141],[421,128],[435,137],[455,140],[465,157],[492,170],[508,188],[536,203],[557,216]]);
  poly(c,"#706d55",[[245,215],[282,194],[313,191],[342,183],[366,179],[414,176],[460,184],[486,190],[535,211],[554,216]]);
  for(let i=0;i<175;i++){
    const x=265+hash(i+20)*264, y=186+hash(i+30)*28;
    if(y>198+Math.abs(x-395)*.06) rect(c,i%4 ? "#8f8861" : "#3c514a",x,y,2+hash(i+66)*12,2);
  }
  for(let i=0;i<80;i++){
    const x=282+hash(i+85)*228, y=186-Math.sin((x-270)/250*Math.PI)*42+hash(i+55)*17;
    const color=["#1d3b37","#244c40","#2a5545","#36634b"][i%4];
    cloud(c,x-8,y-13,13+hash(i)*10,color);
    rect(c,"#567054",x,y-9,3,1);
  }
  // Morel's house, central tower, windows and stairs.
  rect(c,"#212d30",390,142,41,43);rect(c,"#819080",393,144,35,34);
  rect(c,"#b2aa86",396,147,28,26);rect(c,"#444d46",405,126,10,21);
  poly(c,"#22383b",[[388,144],[411,133],[434,144]]);
  for(let i=0;i<4;i++){rect(c,"#213b40",399+i*6,152,3,9);rect(c,"#e0b975",399+i*6,153,2,5);}
  rect(c,"#354b46",407,164,7,14);
  for(let i=0;i<5;i++)rect(c,"#999c7c",405-i,178+i*2,11+i*2,1);
  palm(c,316,192,.43,"#142e2c");palm(c,474,196,.5,"#17322e");
  for(let i=0;i<18;i++)rect(c,"#a1b9a7",260+i*16+Math.sin(t+i)*4,217+(i%2),10,1);
  // Slow veils of sea fog.
  c.globalAlpha=.16;
  for(let i=0;i<5;i++)cloud(c,((i*166+t*5)%840)-130,194+i*5,170,"#a1c3b4");
  c.globalAlpha=1;
  palm(c,41,355,1.7,"#06171f");palm(c,628,363,1.1,"#071b24");
  if(crash){
    const x=347+Math.sin(t*.4)*18,y=140+Math.sin(t*.7)*7;
    c.save();c.translate(x,y);c.rotate(.32);
    poly(c,"#d2c5a1",[[-22,0],[-5,-3],[0,-14],[4,-14],[5,-2],[23,1],[24,4],[5,4],[-8,13],[-12,12],[-8,3],[-22,3]]);
    rect(c,"#5f7b7b",0,0,8,2);c.restore();
    for(let i=0;i<12;i++) {c.globalAlpha=(1-i/12)*.4;disc(c,"#a8ae96",x-25-i*9,y-i*5,3+i*.4);}c.globalAlpha=1;
  }
  if(dark){rect(c,"rgba(5,15,24,.67)",0,0,W,H);}
}
function person(c,x,y,scale,kind,t,ghost=false) {
  c.save();c.translate(x,y);c.scale(scale,scale);
  if(ghost)c.globalAlpha=.35+Math.sin(t*2)*.1;
  const bob=Math.sin(t*1.8)*.35;c.translate(0,bob);
  if(kind==="twin-red")c.scale(1,1.12);
  if(kind==="twin-white")c.scale(1,.96);
  rect(c,"rgba(0,0,0,.28)",-14,2,30,3);
  if(kind==="geographer") geographer(c,t);
  else if(kind==="twin-white"||kind==="twin-red") twin(c,kind,t);
  else pilotNey(c,t);
  if(ghost){
    c.globalAlpha=.6;
    for(let i=0;i<16;i++)rect(c,"#9fe9d4",-16+hash(i)*30,-64+i*4,3+hash(i+90)*14,1);
  }
  c.restore();
}
function pilotNey(c,t) {
  // Ney: local piloto.glb + actor photograph. Navy uniform, cap, aviators,
  // silver hair, red medal ribbon, gold rank stripes and cabin suitcase.
  const navy="#2e3d61",light="#465981",gold="#d4b675",skin="#c99b82";
  poly(c,"#202a43",[[-8,-26],[-1,-26],[-2,-2],[-9,-2]]);
  poly(c,"#2c3652",[[1,-26],[8,-26],[10,-2],[3,-2]]);
  rect(c,"#111a27",-10,-2,9,5);rect(c,"#111a27",3,-2,10,5);
  rect(c,"#52617d",-7,-23,1,18);rect(c,"#52617d",6,-22,1,18);
  poly(c,navy,[[-9,-47],[8,-47],[12,-28],[8,-23],[-10,-23],[-12,-30]]);
  rect(c,light,-9,-44,3,18);
  poly(c,"#d9d7cc",[[-5,-48],[5,-48],[2,-36],[-1,-34]]);
  poly(c,"#943f57",[[-1,-46],[2,-46],[3,-37],[0,-34],[-2,-37]]);
  poly(c,"#536689",[[-7,-47],[-3,-46],[0,-33],[-7,-39],[-5,-41]]);
  poly(c,"#536689",[[6,-47],[3,-45],[0,-33],[8,-40],[5,-41]]);
  poly(c,navy,[[-10,-45],[-14,-42],[-16,-23],[-11,-21],[-7,-40]]);
  const hand=Math.sin(t*1.8)*.7;
  poly(c,navy,[[9,-45],[13,-42],[15,-23+hand],[10,-22+hand],[7,-39]]);
  for(let i=0;i<4;i++){rect(c,gold,-16,-27+i*1.5,5,1);rect(c,gold,10,-27+i*1.5+hand,5,1);}
  rect(c,skin,-16,-21,5,5);rect(c,skin,11,-21+hand,4,5);
  // Wings, buttons and the medal hanging from its red ribbon.
  rect(c,gold,-9,-40,5,1);rect(c,gold,-8,-41,3,1);
  for(let i=0;i<3;i++)rect(c,gold,1,-32+i*3,1,1);
  poly(c,"#b24651",[[-5,-47],[-3,-47],[-1,-33],[-3,-33]]);
  poly(c,"#d7bfb0",[[3,-47],[4,-46],[-1,-32],[-3,-33]]);
  disc(c,gold,-2,-31,2);rect(c,"#f1d99e",-2,-32,1,2);
  // Small rolling case, with telescopic handle.
  rect(c,"#a3b4bf",17,-22+hand,1,9);rect(c,"#a3b4bf",22,-22+hand,1,9);rect(c,"#c4c9bd",17,-23+hand,6,1);
  rect(c,"#192835",15,-14,12,16);rect(c,"#65788a",16,-13,1,14);
  for(let i=0;i<3;i++)rect(c,"#415567",19+i*2,-12,1,12);
  rect(c,"#0a1622",16,2,3,2);rect(c,"#0a1622",24,2,3,2);
  rect(c,skin,-3,-52,7,7);poly(c,skin,[[-7,-62],[5,-62],[8,-57],[6,-50],[2,-47],[-4,-49],[-7,-55]]);
  rect(c,"#ead3b4",-6,-59,3,7);rect(c,"#a37568",5,-56,2,5);
  rect(c,"#b6b7b1",-8,-61,3,9);rect(c,"#d1cdc1",6,-60,2,7);
  rect(c,"#8a645d",-1,-52,5,1);rect(c,"#e2b89a",0,-57,2,3);
  // Aviator glasses, metal bridge and light reflected on the left lens.
  rect(c,"#aab9bb",-7,-58,14,1);rect(c,"#152936",-6,-58,5,4);rect(c,"#152936",2,-58,5,4);
  rect(c,"#839d9e",-5,-58,3,1);rect(c,"#839d9e",3,-58,3,1);rect(c,"#aab9bb",-1,-57,3,1);
  poly(c,"#15223b",[[-11,-64],[-8,-68],[6,-68],[11,-64],[10,-61],[-10,-61]]);
  rect(c,"#465475",-7,-67,13,2);rect(c,gold,-9,-63,18,1);
  poly(c,"#0d1c2d",[[-10,-61],[10,-61],[7,-58],[-7,-58]]);rect(c,gold,-2,-66,5,1);
}
function twin(c,kind,t) {
  // Distinct men: the taller red-coated actor wears long locs tied back;
  // the shorter white-coated actor has an angular 1990s high-top fade.
  const white=kind==="twin-white",skin="#855b46",shadow="#503b35",red="#be253d";
  rect(c,"#152331",-8,-29,7,29);rect(c,"#1c2b39",2,-29,7,29);
  rect(c,"#0d1824",-10,0,10,4);rect(c,"#0d1824",2,0,11,4);
  const coat=white?"#e7dfc9":red;
  poly(c,coat,[[-10,-46],[9,-46],[13,-28],[14,-4],[5,-5],[1,-29],[-3,-29],[-7,-4],[-17,-6],[-14,-31]]);
  poly(c,"#e9dfd1",[[-6,-47],[6,-47],[5,-29],[-5,-29]]);
  poly(c,"#182b3b",[[-1,-46],[2,-46],[3,-32],[0,-29],[-2,-33]]);
  poly(c,white?"#d9cdbb":"#9c2035",[[-11,-45],[-16,-42],[-18,-24],[-12,-23],[-8,-38]]);
  poly(c,coat,[[10,-44],[14,-40],[17,-25],[12,-23],[7,-38]]);
  if(white){
    poly(c,"#c5283e",[[-8,-47],[-4,-46],[0,-34],[-3,-29],[-10,-42]]);
    poly(c,"#c5283e",[[7,-47],[10,-45],[0,-28],[-3,-30]]);
    rect(c,"#c5283e",-4,-30,3,21);rect(c,"#c5283e",-7,-11,6,4);
    for(let i=0;i<3;i++){
      rect(c,i%2?"#24313a":"#b43546",-13+i*3,-39,1,30);
      rect(c,i%2?"#24313a":"#b43546",6+i*3,-39,1,31);
    }
    for(let i=0;i<4;i++){rect(c,"#bd3344",-18,-37+i*7,7,1);rect(c,"#bd3344",12,-36+i*7,4,1);}
  }else{
    poly(c,"#ef4247",[[-10,-46],[-6,-47],[-2,-33],[-8,-37]]);
    poly(c,"#ec3c46",[[8,-46],[4,-46],[1,-33],[9,-39]]);
    rect(c,"#e13b46",-14,-29,3,21);rect(c,"#821b34",10,-25,2,19);
  }
  rect(c,skin,-18,-24,5,6);rect(c,skin,13,-24+Math.sin(t*1.8)*.5,4,6);
  rect(c,skin,-4,-51,8,7);
  poly(c,skin,[[-7,-60],[6,-60],[8,-55],[6,-49],[2,-46],[-5,-48],[-7,-54]]);
  rect(c,"#a67856",-5,-55,3,4);rect(c,shadow,5,-54,2,5);
  if(white)poly(c,"#2c2627",[[-6,-49],[-3,-48],[3,-48],[6,-50],[4,-46],[-3,-46]]);
  else poly(c,"#211f24",[[-7,-53],[-3,-49],[3,-49],[7,-53],[6,-47],[1,-44],[-5,-46],[-7,-49]]);
  rect(c,"#c09c72",-2,-49,5,1);rect(c,"#161f28",-4,-55,2,2);rect(c,"#161f28",3,-55,2,2);
  if(white){
    poly(c,"#171e26",[[-8,-66],[4,-69],[7,-67],[7,-59],[-6,-59],[-8,-61]]);
    poly(c,"#343237",[[-7,-65],[4,-68],[6,-66],[6,-65],[-6,-62]]);
    rect(c,"#27272d",-8,-60,2,4);rect(c,"#27272d",6,-59,2,3);
    rect(c,"#b27e56",-6,-58,1,4);rect(c,"#a16e50",6,-57,1,3);
  }else{
    disc(c,"#1d2028",8,-65,5);
    for(let i=0;i<7;i++){
      rect(c,"#171d25",-8+i*2,-63+(i%2),3,7+(i%3));
      rect(c,"#383136",-7+i*2,-63+(i%3),1,4);
    }
    rect(c,"#1a1e26",-8,-59,3,11);rect(c,"#1a1e26",6,-59,3,11);
    rect(c,"#4b3937",8,-66,2,3);rect(c,"#171e26",-5,-57,4,1);rect(c,"#171e26",2,-57,4,1);
  }
}
function geographer(c,t) {
  // Reference costume, with a sculpted waist, asymmetrical stance, fine heels,
  // facial highlights, defined eyes and layered burgundy waves.
  const skin="#dcaa8c",shade="#bd806d",shine="#f0c4a4",red="#c92a47";
  poly(c,"#451e34",[[-9,-62],[-5,-66],[5,-65],[11,-59],[12,-49],[10,-43],[13,-35],[10,-27],[5,-29],[-10,-29],[-14,-36],[-11,-44],[-13,-53]]);
  poly(c,skin,[[-7,-27],[0,-26],[-1,-14],[-4,-5],[-8,-4],[-6,-16]]);
  poly(c,skin,[[1,-26],[8,-26],[8,-15],[6,-4],[2,-4],[2,-16]]);
  rect(c,shine,-6,-25,2,8);rect(c,shade,6,-24,2,7);
  poly(c,red,[[-7,-20],[0,-19],[-1,-13],[-4,-5],[-5,-1],[-3,0],[-3,2],[-11,2],[-11,0],[-8,-2],[-8,-6],[-6,-14]]);
  poly(c,"#d8304c",[[1,-20],[9,-20],[8,-13],[6,-4],[6,-1],[9,1],[9,2],[2,2],[2,-1],[2,-13]]);
  rect(c,"#ef5a66",-6,-17,1,8);rect(c,"#f1767b",3,-17,1,13);
  rect(c,"#721d35",-7,2,1,2);rect(c,"#721d35",3,2,1,2);
  poly(c,skin,[[-8,-46],[-4,-49],[5,-49],[10,-45],[8,-36],[-8,-36]]);
  rect(c,skin,-2,-52,6,7);rect(c,shine,-1,-50,2,4);
  poly(c,red,[[-9,-42],[-7,-45],[-3,-45],[0,-42],[4,-45],[8,-44],[10,-41],[6,-32],[6,-28],[9,-25],[6,-22],[-5,-22],[-8,-25],[-5,-30],[-7,-35]]);
  poly(c,"#ed4159",[[-8,-41],[-4,-43],[-2,-38],[-3,-31],[-5,-29],[-5,-35]]);
  poly(c,"#a21c3c",[[6,-42],[8,-40],[5,-31],[5,-27],[7,-25],[4,-24],[2,-29],[3,-34]]);
  rect(c,"#f6777d",-6,-40,2,2);rect(c,"#f6777d",4,-40,2,1);
  rect(c,"#941e3a",0,-39,2,11);
  for(let i=0;i<4;i++){rect(c,"#efb7a0",-1,-38+i*3,1,1);rect(c,"#f4c7ad",2,-38+i*3,1,1);}
  poly(c,"#d72d47",[[-7,-25],[8,-25],[6,-21],[1,-18],[-5,-22]]);
  poly(c,skin,[[-9,-46],[-12,-43],[-13,-33],[-10,-24],[-8,-25],[-10,-34],[-7,-41]]);
  poly(c,skin,[[9,-45],[12,-42],[14,-34],[10,-29],[7,-26],[6,-28],[10,-32],[11,-35],[7,-41]]);
  rect(c,shine,-12,-40,1,7);rect(c,shade,11,-39,1,5);
  rect(c,"#d9a56d",-11,-25,3,1);rect(c,"#d9a56d",7,-29,3,1);
  // Rounded jaw and cheek light, arching brows, bright irises and rose lips.
  poly(c,skin,[[-6,-61],[-3,-63],[3,-63],[6,-60],[7,-56],[5,-52],[2,-49],[-2,-49],[-5,-52],[-7,-57]]);
  rect(c,shine,-5,-58,2,4);rect(c,shine,1,-61,3,2);
  rect(c,"#9b5c5a",-5,-58,3,1);rect(c,"#9b5c5a",3,-58,3,1);
  rect(c,"#3e2735",-5,-56,4,1);rect(c,"#3e2735",2,-56,4,1);
  rect(c,"#f0d8c2",-4,-55,2,1);rect(c,"#f0d8c2",3,-55,2,1);
  rect(c,"#46645f",-3,-55,1,1);rect(c,"#46645f",3,-55,1,1);
  rect(c,"#b9786d",1,-54,1,2);rect(c,shine,0,-54,1,2);
  rect(c,"#d78383",-4,-53,2,1);rect(c,"#d78383",4,-53,1,1);
  rect(c,"#aa2847",-1,-51,4,1);rect(c,"#aa2847",-2,-52,1,1);rect(c,"#aa2847",3,-52,1,1);rect(c,"#e59399",0,-50,2,1);
  // Soft curls frame, rather than cover, the face.
  poly(c,"#742d45",[[-9,-62],[-5,-66],[2,-66],[5,-64],[1,-62],[-4,-62],[-7,-58],[-8,-51],[-6,-47],[-9,-40],[-8,-35],[-11,-29],[-13,-32],[-11,-39],[-13,-44],[-11,-49],[-13,-54],[-11,-60]]);
  poly(c,"#8e3c50",[[3,-65],[8,-62],[11,-57],[10,-51],[12,-45],[10,-40],[12,-34],[9,-28],[7,-31],[9,-36],[7,-42],[9,-47],[7,-52],[8,-58],[5,-61]]);
  for(let i=0;i<6;i++){
    rect(c,"#b35b67",-10+i%2,-61+i*5,2,2);
    rect(c,"#bd6570",8-i%2,-60+i*5,1,3);
  }
}
function ensemble(c,t,large=false) {
  const members=large?[[283,250,1.55,"twin-white"],[353,250,1.55,"twin-red"],[437,250,1.55,"pilot"],[520,250,1.55,"geographer"]]:[[340,215,.47,"twin-white"],[365,216,.47,"twin-red"],[442,216,.47,"pilot"],[469,215,.47,"geographer"]];
  members.forEach(([x,y,scale,kind],i)=>person(c,x,y,scale,kind,t+i,false));
}
function phonograph(c,t) {
  // Horn opening, rolled lip, brass segments, turntable and mahogany base.
  c.save();c.translate(407,178);
  rect(c,"#142129",-82,48,162,10);rect(c,"#795241",-73,30,139,19);
  rect(c,"#b88355",-69,31,131,3);rect(c,"#3b3330",-65,47,9,9);rect(c,"#3b3330",49,47,9,9);
  rect(c,"#26363a",-55,24,76,7);rect(c,"#11212b",-45,22,57,5);
  rect(c,"#ab8b65",-20,23,7,3);
  const needleX=-17+Math.cos(t*3)*22;rect(c,"#5b7472",needleX,24,4,1);
  poly(c,"#d1a66d",[[26,29],[34,29],[34,3],[16,-12],[12,-9],[26,6]]);
  poly(c,"#a37348",[[17,-9],[-1,-21],[-30,-23],[-55,-72],[-25,-94],[4,-80],[6,-43],[23,-17]]);
  poly(c,"#dab17b",[[10,-13],[-8,-24],[-32,-31],[-48,-70],[-25,-88],[-3,-75],[-1,-43],[20,-17]]);
  poly(c,"#e6c493",[[-53,-72],[-49,-85],[-29,-96],[-8,-91],[1,-78],[-2,-63],[-19,-54],[-41,-59]]);
  poly(c,"#4e443b",[[-45,-73],[-41,-83],[-27,-89],[-12,-85],[-6,-76],[-10,-66],[-22,-61],[-37,-65]]);
  poly(c,"#8f704e",[[-36,-73],[-29,-81],[-18,-79],[-14,-72],[-21,-66],[-31,-67]]);
  rect(c,"#cdb28b",40,35,14,7);rect(c,"#51483f",43,37,8,3);
  // Stylized sound waves.
  for(let i=0;i<40;i++){
    const amp=(4+Math.sin(i*.9-t*4)*3)*Math.sin(i/40*Math.PI);
    rect(c,"#7aa89f",-225+i*3,-18-amp,1,amp*2+1);
  }
  c.restore();
}
function machine(c,t) {
  c.save();c.translate(405,137);
  rect(c,"#152b31",-83,-33,151,116);rect(c,"#47695f",-79,-30,145,5);
  rect(c,"#6e8773",-75,-22,59,70);rect(c,"#1a3b3e",-71,-18,51,60);
  disc(c,"#a0a984",-46,11,24);disc(c,"#263d3e",-46,11,19);
  for(let i=0;i<6;i++) {
    const a=t*.7+i*Math.PI/3;disc(c,"#899b7d",-46+Math.cos(a)*12,11+Math.sin(a)*12,4);
  }
  rect(c,"#658471",-6,-22,60,70);rect(c,"#0b272c",0,-16,48,58);
  for(let i=0;i<20;i++)rect(c,"#76b7a3",3+i*2,10+Math.sin(t*3+i)*10,1,3);
  for(let i=0;i<8;i++) {rect(c,"#0a252c",-72+i*16,57,10,16);rect(c,i%3?"#c4aa73":"#9ad9ba",-70+i*16,60,6,2);}
  rect(c,"#16292e",-90,83,169,8);
  c.globalAlpha=.13;poly(c,"#9ae8cc",[[56,30],[190,-50],[190,105],[56,39]]);c.globalAlpha=1;
  c.restore();person(c,553,214,1.15,"pilot",t,true);
}

export function drawIntroFrame(c,art,time) {
  c.imageSmoothingEnabled=false;
  const t=time;
  landscape(c,t,{double:art==="doublesky"||art==="ritual",dark:["levels","body","archive","finale","machine","ballroom","digital"].includes(art),crash:art==="crash"||art==="title"});
  if(["title","island","doublesky","crash"].includes(art))ensemble(c,t);
  if(art==="machine")machine(c,t);
  if(art==="archive"||art==="finale")phonograph(c,t);
  if(art==="pilot"||art==="geographer"||art==="ritual"||art==="digital"){
    // Portrait plinth and a translucent echo offset from the physical body.
    c.globalAlpha=.14;disc(c,"#b7d4b2",463,137,82);c.globalAlpha=1;
    person(c,490,248,2.35,art==="pilot"?"pilot":"geographer",t,true);
    person(c,454,250,2.35,art==="pilot"?"pilot":"geographer",t);
    for(let i=0;i<26;i++)rect(c,"#709a8b",390+hash(i)*154,257+hash(i+1)*7,hash(i+9)*13+1,1);
    if(art==="digital"){
      rect(c,"#122b37",350,155,48,40);rect(c,"#81b2a1",353,158,42,28);rect(c,"#1f4145",356,161,36,22);
      for(let i=0;i<9;i++)rect(c,"#7bd9ad",359+hash(i)*26,165+hash(i+1)*14,3,2);
      rect(c,"#839a8a",367,195,14,7);rect(c,"#405850",357,202,33,4);
    }
  }
  if(art==="inhabitants"||art==="ballroom"||art==="finale"){
    ensemble(c,t,true);
  }
  if(art==="body"){
    person(c,476,244,2.3,"pilot",t,true);
    for(let i=0;i<46;i++){
      const x=480+Math.sin(i*6.7+t*.2)*65,y=100+hash(i+87)*154;
      rect(c,"#91d3bc",x,y,2,2);
    }
  }
  // Low-intensity drifting dust and distant birds; no strobe.
  for(let i=0;i<20;i++){
    const x=(hash(i+33)*640+t*(2+hash(i)*5))%640,y=(hash(i+71)*310-t*2+360)%360;
    rect(c,"rgba(212,215,166,.35)",x,y,1,1);
  }
  if(!["levels","body"].includes(art)){
    for(let i=0;i<3;i++){
      const x=280+i*16+Math.sin(t*.2)*25,y=103+i%2*5;
      rect(c,"#152c36",x,y,2,1);rect(c,"#152c36",x+3,y+Math.sin(t*3+i),2,1);
    }
  }
}

export function drawIntroPortrait(c,kind,time=0) {
  c.clearRect(0,0,96,144);
  person(c,40,132,1.8,kind,time);
  const frame=c.getImageData(0,0,96,144);
  for(let i=0;i<frame.data.length;i+=4){
    const r=frame.data[i],g=frame.data[i+1],b=frame.data[i+2];
    const level=Math.pow((r*.2126+g*.7152+b*.0722)/255,.72)*255;
    frame.data[i]=level*.1+r*.1;frame.data[i+1]=level*.9+g*.1;frame.data[i+2]=level*.3+b*.1;
  }
  c.putImageData(frame,0,0);
}
