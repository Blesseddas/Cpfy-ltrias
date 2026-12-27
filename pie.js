// Pie común. Las bolitas son decorativas y no representan ningún sorteo.
(() => {
 const pie=document.querySelector(".pie-q");
 if(!pie)return;
 const links=(obj)=>Object.entries(obj).map(([url,label])=>'<a href="'+url+'">'+label+'</a>').join("");
 if(location.hash==="#t-num"&&document.querySelector("#t-num"))document.querySelector("#t-num").open=true;
 window.addEventListener("hashchange",()=>{if(location.hash==="#t-num"&&document.querySelector("#t-num"))document.querySelector("#t-num").open=true});
 const catalogo=(window.QHLNHoras?.SCH||[]).map(([q])=>'<a href="app.html#quiniela='+encodeURIComponent(q)+'">'+q+'</a>').join("");
 pie.innerHTML=`<div class="pie-in">
   <div class="pie-grupo"><div class="urna">
      <div class="urna-fondo">
        <canvas class="urna-globo" width="640" height="620" aria-hidden="true"></canvas>
        <button type="button" class="urna-switch" aria-pressed="false" aria-label="Animar las bolas">
          <svg viewBox="0 0 20 20" aria-hidden="true"><path class="pausar" d="M4.5 3h4v14h-4zm7 0h4v14h-4z"/><path class="reanudar" d="M5 3.7a1 1 0 0 1 1.52-.85l10.3 6.3a1 1 0 0 1 0 1.7l-10.3 6.3A1 1 0 0 1 5 16.3Z"/></svg>
        </button>
      </div>
   </div>
   <div class="pie-marca"><a class="pie-firma" href="index.html"><b>Q</b> QHLN</a>
    <h2>Que hablen<br>los <em>números.</em></h2>
    <p>Resultados, estadísticas y tu registro personal en un solo lugar.</p>
   </div>
   <nav aria-label="Consultas"><h3>Explorar</h3>${links({"index.html#sorteos":"Resultados","app.html":"Estadísticas","app.html#lista":"Mi lista y cuadre","dashboard.html":"Mi panel","dashboard.html#historial":"Historial"})}</nav>
   <nav aria-label="Herramientas"><h3>Herramientas</h3>${links({"app.html#plan":"Plan del día","app.html#pale":"Palé","app.html#tripleta":"Tripleta","app.html#semana":"Top semanal","app.html#buscar":"Buscar número"})}</nav>
   <nav aria-label="Acerca de QHLN"><h3>Ayuda</h3>${links({"index.html#t-how":"Cómo funciona","index.html#t-faq":"Preguntas frecuentes","index.html#t-num":"Fuentes","privacidad.html":"Privacidad","terminos.html":"Términos"})}</nav>
   </div>
   <details class="pie-todas"><summary>Ver los ${QHLNHoras.SCH.length} sorteos</summary><div>${catalogo}</div></details>
   <div class="pie-fin"><b>18+</b><span>Los sorteos son aleatorios. El historial no predice resultados. QHLN no vende jugadas ni garantiza premios. Verifica los pagos con tu banca.</span>
   <button type="button" class="pie-top">Volver arriba ↑</button></div>
 </div>`;
 const reducir=matchMedia("(prefers-reduced-motion:reduce)");
 pie.querySelector(".pie-top").onclick=()=>{scrollTo({top:0,behavior:reducir.matches?"instant":"smooth"});document.querySelector("header a")?.focus({preventScroll:true})};

 let cv=pie.querySelector('.urna-globo'), control=pie.querySelector('.urna-switch');
 const W=320,H=310,CX=160,CY=125,R=104.3,B=19.1,suelo=82.4,limite=R-B;
 const inicio=[
   [-6,-72,-9,0,'27'],[-50,-52,12,2,'08'],[40,-53,18,1,'39'],
   [-76,-16,-9,1,'54'],[-29,-14,2,0,'16'],[15,-18,-8,2,'72'],[64,-18,-4,0,'45'],
   [-72,24,0,0,'63'],[-28,25,18,2,'12'],[16,21,-8,1,'90'],[65,21,14,2,'04'],
   [-49,60,-9,1,'31'],[-6,61,15,0,'57'],[39,60,-3,2,'23'],[43,1,28,0,'86']
 ];
 const bolas=inicio.map(([x,y,z,color,num],i)=>({
   x,y,z,color,num,fase:i*3.83,vx:44*Math.sin(i*5),vy:-60*Math.cos(3.91*i),vz:16*Math.sin(i*3.1),
   angulo:.26*Math.sin(i*4.4),giro:.46*Math.cos(i),yaw:.34*Math.sin(i*3.38),rot:.63*Math.cos(i*3.28),pitch:.22*Math.sin(i*5.3),incl:0
 }));
 let tiempo=0;
 const saturar=(n,a,b)=>Math.min(b,Math.max(a,n));
 // Impactos en el vidrio y el difusor. La velocidad tangencial hace rodar la bola.
 function rebotar(p,x,y,z,k){
   const vn=p.vx*x+p.vy*y+p.vz*z;
   if(vn<=0)return;
   const golpe=saturar(vn/48,0,1);
   const t=p.vx*y-p.vy*x;
   p.giro-=golpe*saturar((t+B*p.giro)*.014,-1.6,1.6);
   p.rot+=golpe*saturar((p.vz*x-p.vx*z)*.013,-1.6,1.6);
   p.incl+=golpe*saturar((p.vy*z-p.vz*y)*.01,-1,1);
   const j=(1+k)*vn;
   p.vx-=x*j;p.vy-=y*j;p.vz-=z*j;
 }
 function pared(p){
   if(p.y>suelo-B){p.y=suelo-B;rebotar(p,0,1,0,.58);}
   const d2=p.x*p.x+p.y*p.y+p.z*p.z;
   if(d2>limite*limite){
     const d=Math.sqrt(d2),x=p.x/d,y=p.y/d,z=p.z/d;
     p.x=limite*x;p.y=limite*y;p.z=limite*z;rebotar(p,x,y,z,.74);
   }
 }
 function mover(dt){
   tiempo+=dt;
   // Columna de aire oscilante con recirculación en la parte superior.
   const t=tiempo,eje=34*Math.sin(2.2*t)+17*Math.cos(4.7*t);
   for(const p of bolas){
     const jet=Math.exp(-(((p.x-eje)/34)**2))*saturar((p.y+42)/79,0,1);
     const techo=saturar((-p.y-16)/56,0,1);
     p.vy+=(310-jet*(1660+410*Math.sin(5.2*t+p.fase))-1.06*p.vy)*dt;
     p.vx+=(134*Math.cos(t*3+p.fase)-1.07*p.vx+p.x*(techo*5.4-1.13)+55*Math.sin(1.2*t))*dt;
     p.vz+=(-3.5*p.vz-22*p.z+152*Math.sin(2*t+p.fase)+72*Math.cos(2.1*t+p.x*.06))*dt;
     p.x+=p.vx*dt;p.y+=p.vy*dt;p.z+=p.vz*dt;
     p.giro+=(-3.18*p.giro-6.2*p.angulo+.025*p.vx)*dt;
     p.rot+=(-2.15*p.rot+.018*p.vx-.012*p.vz+1.18*Math.sin(t+p.fase)-.94*Math.sin(3*p.yaw))*dt;
     p.incl+=(-3.2*p.incl-5.5*p.pitch+.017*p.vy)*dt;
     p.yaw+=p.rot*dt;p.pitch+=p.incl*dt;p.angulo+=p.giro*dt;
     pared(p);
   }
   for(let paso=0;paso<3;paso++)for(let i=0;i<bolas.length;i++){
     const a=bolas[i];
     for(let j=0;j<i;j++){
       const b=bolas[j],dx=a.x-b.x,dy=a.y-b.y,dz=a.z-b.z,d2=dx*dx+dy*dy+dz*dz;
       if(d2>=4*B*B || d2<1e-9)continue;
       const d=Math.sqrt(d2),x=dx/d,y=dy/d,z=dz/d,c=(2*B-d)*.5;
       const vx=a.vx-b.vx,vy=a.vy-b.vy,vz=a.vz-b.vz;
       const v=Math.min(0,vx*x+vy*y+vz*z)*.91;
       a.vx-=x*v;a.vy-=y*v;a.vz-=z*v;b.vx+=x*v;b.vy+=y*v;b.vz+=z*v;
       a.x+=x*c;a.y+=y*c;a.z+=z*c;b.x-=x*c;b.y-=y*c;b.z-=z*c;
       if(v<-8){
         const tr=saturar((vx*y-vy*x)*.008,-.64,.64),ty=saturar((vx*z-vz*x)*.008,-.84,.84);
         a.giro+=tr;b.giro+=tr;a.rot+=ty;b.rot+=ty;
       }
     }
     pared(a);
   }
   for(const p of bolas)pared(p);
 }
 const posiciones=new Float32Array(bolas.length*4),rotaciones=new Float32Array(bolas.length*4);
 function proyectar(){
   for(let i=0;i<bolas.length;i++){
     const p=bolas[i],escala=460/(460-p.z),k=4*i;
     posiciones[k]=p.x*escala;posiciones[k+1]=(p.y+.076*p.z)*escala;
     posiciones[k+2]=p.z;posiciones[k+3]=B*escala;
     rotaciones[k]=p.angulo;rotaciones[k+1]=p.pitch;rotaciones[k+2]=p.yaw;rotaciones[k+3]=p.color;
   }
 }

 function renderGL(gl,img){
   function shader(tipo,codigo){
     const obj=gl.createShader(tipo);
     gl.shaderSource(obj,codigo);gl.compileShader(obj);
     if(!gl.getShaderParameter(obj,gl.COMPILE_STATUS))throw Error(gl.getShaderInfoLog(obj));
     return obj;
   }
   const prog=gl.createProgram();
   const vert=shader(gl.VERTEX_SHADER,`#version 300 es
out vec2 uv;
void main(){
 vec2 p=vec2(float((gl_VertexID<<1)&2),float(gl_VertexID&2));
 gl_Position=vec4(2.*p-1.,0.,1.);
 uv=vec2(p.x,1.-p.y);
}`);
   const frag=shader(gl.FRAGMENT_SHADER,`#version 300 es
precision highp float;
precision highp int;
in vec2 uv;
out vec4 frag;
uniform sampler2D urna;
uniform sampler2D numeros;
uniform float reloj;
uniform float resolucion;
const int N=15;
uniform vec4 bolas[N];
uniform vec4 giro[N];
const vec3 luz=vec3(-.513,-.765,.391);
const vec3 frio=vec3(.33,.64,1.);
float sq(float f){return f*f;}
float sat(float f){return clamp(f,0.,1.);}
vec2 rot(vec2 v,float a){float s=sin(a),c=cos(a);return vec2(v.x*c-v.y*s,v.x*s+v.y*c);}
vec3 esmalte(float i){
 return i<.5 ? vec3(1.0,.698,.038) : i<1.5 ? vec3(.98,.049,.124) : vec3(.039,.462,.946);
}
// Envolvemos tres impresiones del número alrededor de su eje local.
float panel(vec3 n,vec4 spin,int id,inout float tinta){
 vec3 m=n;
 m.xy=rot(m.xy,-spin.x);
 m.yz=rot(m.yz,-spin.y);
 m.xz=rot(m.xz,spin.z);
 if(abs(m.x)>1.732*m.z)m.xz=rot(m.xz,sign(m.x)*2.0943951);
 float z=length(m.xy);
 vec2 tile=vec2(float(id%4),float(id/4));
 vec2 v=m.xy/.642;
 vec2 st=(tile+.5+clamp(v,-.985,.985)*.5)*.25;
 float aa=clamp(.036/resolucion,.011,.042);
 float marco=1.-smoothstep(.642-aa,.642+aa,z);
 tinta=textureLod(numeros,st,clamp(log2(10./resolucion),.2,3.7)).a*marco*step(0.,m.z);
 return marco;
}
// Iluminación del estudio, sombra entre bolas y reflejos del esmalte.
vec3 material(int id,vec3 n,vec2 p){
 vec4 esfera=bolas[id],spin=giro[id];
 vec3 sitio=esfera.xyz+n*esfera.w;
 vec3 base=esmalte(spin.w);
 vec3 r=reflect(vec3(0,0,-1),n);
 float tinta=0.;
 float blanco=panel(n,spin,id,tinta);
 vec3 albedo=mix(base,vec3(.993,.992,.971),blanco);
 albedo=mix(albedo,vec3(.026,.052,.113),tinta);
 float nl=dot(luz,n);
 float ao=1.,sol=1.;
 vec3 rebote=vec3(0.);
 for(int k=0;k<N;k++){
   if(k==id)continue;
   vec3 hacia=bolas[k].xyz-sitio;
   float iz=inversesqrt(max(10.,dot(hacia,hacia)));
   vec3 dir=hacia*iz;
   float radio=min(.999,bolas[k].w*iz), area=radio*radio;
   float facing=sat(dot(n,dir)+.12);
   float toca=.411*area*facing;
   ao*=1.-toca;
   float sombra=smoothstep(1.-area*.82-.19,1.-area*.41+.012,dot(dir,luz));
   sol*=1.-sombra*min(.82,area*3.6);
   float reflejo=smoothstep(1.-area*.72-.019,1.-area*.46+.035,dot(dir,r));
   rebote+=esmalte(giro[k].w)*(.2*toca+.17*reflejo)*facing;
 }
 float ambiente=.64+.195*(-n.y+.35*n.z)+.05*n.x;
 float claridad=ambiente+.34*sat(nl+.15)*sol;
 vec3 col=albedo*mix(vec3(.68,.738,.82)*claridad,vec3(1.065,1.014,.936)*claridad,smoothstep(-.4,.92,nl));
 col+=albedo*vec3(.085,.121,.16);
 col+=albedo*vec3(.19,.13,.075)*sat(n.y)*smoothstep(-60.,75.,p.y);
 col+=.10*albedo*max(0.,n.x);
 col=col*ao+rebote;
 col+=albedo*.061*(1.-sat(nl+.28))*blanco;
 // Dos cajas de luz y la franja lateral se reflejan en cada bola.
 float fres=pow(1.-n.z,3.);
 vec3 brillo=vec3(.21,.39,.65)*fres;
 vec2 a=rot(r.xy-vec2(-.49,-.705),.47);
 float caja=(1.-smoothstep(.21,.265,abs(a.x)))*(1.-smoothstep(.107,.16,abs(a.y)))*smoothstep(.03,.32,r.z);
 float punto=pow(max(dot(r,normalize(vec3(.58,-.81,.03))),0.),145.);
 float foco=pow(max(dot(r,normalize(vec3(-.51,-.765,.39))),0.),18.);
 float banda=(1.-smoothstep(.042,.112,abs(r.x-.89)))*(1.-smoothstep(.23,.51,abs(r.y+.06)))*smoothstep(.0,.35,-r.z+.14);
 brillo+=vec3(1.,.99,.951)*(.585*caja+.25*foco+.54*punto)*sol;
 brillo+=vec3(.60,.84,1.)*(.62*banda+.57*pow(max(0.,dot(n,normalize(vec3(.83,-.52,.14)))),12.));
 brillo+=vec3(.81,.94,1.)*pow(max(0.,dot(n,normalize(vec3(-.84,.38,.17)))),21.)*.34;
 brillo+=vec3(.36,.25,.12)*pow(max(0.,dot(n,normalize(vec3(.14,.9,.32)))),22.);
 float perfil=smoothstep(-37.,36.,esfera.z);
 col=(col+brillo)*mix(.862,1.03,perfil);
 col=mix(vec3(.095,.158,.26),col,.91+.085*perfil);
 col*=1.-.2*smoothstep(66.,87.,p.y);
 return col;
}
void main(){
 vec2 p=uv*vec2(320.,310.)-vec2(160.,125.);
 vec2 st=(p/282.)+vec2(623.,520.)/1254.;
 bool fuera=any(lessThan(st,vec2(0.)))||any(greaterThan(st,vec2(1.)));
 vec4 cuerpo=fuera?vec4(0.):texture(urna,clamp(st,vec2(.0001),vec2(.9999)));
 float d=length(p),radius=d/110.35;
 vec2 floorP=(p-vec2(0.,164.8))/vec2(103.,9.);
 float s=dot(floorP,floorP);
 float pie=.87*exp(-s*1.55)+.17*exp(-s*.47);
 float halo=.21*exp(-sq((d-103.)/34.));
 vec4 fondo=vec4(.064,.224,.448,1.)*halo;
 fondo=fondo*(1.-pie)+vec4(.012,.025,.055,1.)*pie;
 vec3 metal=cuerpo.rgb;
 if(p.y>80.){
   // La banda dorada recibe la luz que recorre la vitrina.
   float ang=sin(.64*reloj-.69);
   float destello=exp(-sq((p.x-64.*ang+.17*(p.y-110.))/12.));
   metal+=metal*destello*vec3(.14,.147,.166);
 }
 vec4 acabado=vec4(metal,1.)*cuerpo.a+fondo*(1.-cuerpo.a);
 float base=82.8;
 float plataforma=sqrt(max(0.,1.-sq(p.x/72.5)));
 float atras=base-9.3*plataforma,delante=base+8.4*plataforma;
 if(d>110.7||p.y>delante+1.||p.y< -107.){
   frag=acabado;return;
 }
 vec2 v=p*(1.+.034*pow(radius,7.));
 vec2 normalVidrio=p/110.35;
 float cercaBorde=smoothstep(.78,.999,radius);
 float azulBajo=exp(-sq((p.y-73.)/30.));
 vec3 interior=vec3(.036,.083,.158)+vec3(.027,.081,.165)*(1.-radius*.66);
 interior+=vec3(.028,.087,.178)*azulBajo;
 interior+=vec3(.14,.20,.29)*cercaBorde;
 interior+=vec3(.028,.074,.094)*sat(-normalVidrio.x-normalVidrio.y);
 float piso=smoothstep(atras-1.,atras+.9,p.y)*plataforma;
 float sobrePlato=smoothstep(atras-.8,atras+.2,p.y)*step(abs(p.x),73.);
 float sombra=0.;
 vec3 reflejos=vec3(0.);
 float z=-1e4,opacidad=0.;vec3 norm=vec3(0.);
 int id=-1;
 for(int i=0;i<N;i++){
   vec4 b=bolas[i];
   vec2 q=(v-b.xy)/b.w;
   float dist=dot(q,q);
   if(dist<1.){
     float zn=sqrt(1.-dist);
     float prof=b.z+zn*b.w;
     if(prof>z){norm=vec3(q,zn);z=prof;id=i;opacidad=smoothstep(0.,.096/resolucion,1.-dist);}
   }
   // La superficie, la sombra y el reflejo se actualizan con el centro proyectado.
   if(p.y>70.){
     float h=max(0.,base-b.y-b.w);
     vec2 xy=(p-vec2(b.x,base+.129*b.z))/vec2(b.w+.21*h,3.+.062*h);
     sombra+=.74*exp(-dot(xy,xy)*1.2-.049*h);
     reflejos+=.35*esmalte(giro[i].w)*exp(-dot(xy,xy)*.86-.061*h);
   }
   if(radius>.7){
     vec2 delta=(p*.723-b.xy)/b.w;
     float dist2=dot(delta,delta);
     reflejos+=esmalte(giro[i].w)*.22*smoothstep(.7,.963,radius)*exp(-dist2*.68);
   }
 }
 interior=mix(interior,metal*(1.-min(sombra,.91))+.44*reflejos,sobrePlato);
 if(id>=0){
   vec3 color=material(id,norm,p);
   interior=mix(interior,color,opacidad);
 }
 // Cristal delante de las bolas. Los blancos de las ventanas permanecen fijos.
 float luma=dot(cuerpo.rgb,vec3(.28,.6,.12));
 float ventanas=smoothstep(.77,.965,luma);
 float vidrio=cuerpo.a*(.079+.14*cercaBorde+.365*ventanas)*(1.-sobrePlato);
 float corona=smoothstep(.923,1.005,radius);
 float tapa=1.-smoothstep(-101.,-98.,p.y);
 float borde=max(corona,max(tapa,smoothstep(delante-1.6,delante-.1,p.y)));
 float barrido=.022*exp(-sq((p.x-77.*sin(.64*reloj-.69)+p.y*.39)/14.));
 interior+=vec3(.39,.67,1.)*(barrido+.066*sq(cercaBorde));
 interior+=reflejos*(cercaBorde+.32*piso);
 interior=mix(interior,cuerpo.rgb,vidrio);
 frag=mix(vec4(interior,1.),acabado,borde);
}`);
   gl.attachShader(prog,vert);gl.attachShader(prog,frag);gl.linkProgram(prog);
   gl.deleteShader(vert);gl.deleteShader(frag);
   if(!gl.getProgramParameter(prog,gl.LINK_STATUS))throw Error(gl.getProgramInfoLog(prog));
   gl.useProgram(prog);
   const n=nombre=>gl.getUniformLocation(prog,nombre);
   function textura(unidad,fuente,nombre){
     gl.activeTexture(gl.TEXTURE0+unidad);
     const tex=gl.createTexture();gl.bindTexture(gl.TEXTURE_2D,tex);
     gl.texImage2D(gl.TEXTURE_2D,0,gl.RGBA,gl.RGBA,gl.UNSIGNED_BYTE,fuente);
     gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_MIN_FILTER,gl.LINEAR_MIPMAP_LINEAR);
     gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_MAG_FILTER,gl.LINEAR);
     gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_WRAP_S,gl.CLAMP_TO_EDGE);
     gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_WRAP_T,gl.CLAMP_TO_EDGE);
     gl.generateMipmap(gl.TEXTURE_2D);gl.uniform1i(n(nombre),unidad);
   }
   textura(0,img,"urna");
   const atlas=document.createElement('canvas');atlas.width=atlas.height=1024;
   const g=atlas.getContext('2d');g.font='800 149px "Geomini", Arial, sans-serif';
   g.textAlign='center';g.textBaseline='middle';g.fillStyle='#fff';
   bolas.forEach((p,i)=>g.fillText(p.num,(i%4+.5)*256,(Math.floor(i/4)+.5)*256+6,198));
   textura(1,atlas,'numeros');
   const uB=n('bolas[0]'),uG=n('giro[0]'),uR=n('reloj'),uD=n('resolucion');
   return ()=>{
     gl.viewport(0,0,cv.width,cv.height);
     gl.uniform4fv(uB,posiciones);gl.uniform4fv(uG,rotaciones);
     gl.uniform1f(uR,tiempo);gl.uniform1f(uD,cv.width/W);
     gl.drawArrays(gl.TRIANGLES,0,3);
   };
 }

 // Mismo espacio físico y controles cuando el navegador no ofrece WebGL 2.
 function render2D(el,img){
   const g=el.getContext('2d'),orden=bolas.map((_,i)=>i);
   const circulo=(x,y,r,c)=>{g.beginPath();g.arc(x,y,r,0,Math.PI*2);g.fillStyle=c;g.fill();};
   const carcasa=()=>g.drawImage(img,-282*623/1254,-282*520/1254,282,282);
   const esmalte=[
     ['#fff8a0','#ffce24','#eda009','#8f4800','#ffde65'],
     ['#ffada4','#ff3243','#e7102a','#790521','#ff6a6e'],
     ['#adefff','#279cff','#0963df','#062464','#79bfff']
   ];
   function limpiar(){
     g.beginPath();g.arc(0,0,106,0,Math.PI*2);g.clip();
     g.beginPath();g.rect(-108,-100,216,175);g.clip();
   }
   return ()=>{
     g.setTransform(el.width/W,0,0,el.height/H,0,0);
     g.clearRect(0,0,W,H);g.save();g.translate(CX,CY);
     g.save();g.scale(1,.104);circulo(0,1580,99,'#03091f88');g.restore();
     carcasa();
     g.save();limpiar();
     const fondo=g.createRadialGradient(0,44,0,0,15,113);
     fondo.addColorStop(0,'#1c4070');fondo.addColorStop(.78,'#10284a');fondo.addColorStop(1,'#84a4c3');
     g.globalAlpha=.85;circulo(0,0,106,fondo);g.restore();
     orden.sort((a,b)=>bolas[a].z-bolas[b].z);
     for(const i of orden){
       const p=bolas[i],k=i*4,r=posiciones[k+3],x=posiciones[k],y=posiciones[k+1];
       g.save();g.translate(x,y);g.scale(r,r);
       const c=esmalte[p.color],gr=g.createRadialGradient(-.35,-.55,.04,0,0,1.1);
       [.0,.32,.62,.84,.96].forEach((n,j)=>gr.addColorStop(n,c[j]));
       circulo(0,.085,1.02,'#02071055');circulo(0,0,1,gr);
       g.save();g.beginPath();g.arc(0,0,1,0,2*Math.PI);g.clip();g.rotate(p.angulo);
       for(let j=0;j<3;j++){
         const a=p.yaw+j*2.0943951,cz=Math.cos(a);
         if(cz<.16)continue;
         g.save();g.translate(.78*Math.sin(a),.75*Math.sin(p.pitch));
         g.scale(.65*cz,.65*Math.cos(p.pitch));
         circulo(0,0,1,'#f5f7fc');g.scale(.01,.01);g.fillStyle='#071431';
         g.font='800 122px "Geomini",Arial,sans-serif';g.textAlign='center';g.textBaseline='middle';
         g.fillText(p.num,0,4,165);g.restore();
       }
       g.restore();g.rotate(-.53);g.scale(1,.39);circulo(0,-1.79,.28,'#fffdf4ba');g.restore();
     }
     g.save();limpiar();g.globalAlpha=.21;carcasa();g.restore();g.restore();
   };
 }

 let pintar=null, lista=false, cargando=false;
 const carcasa=new Image();
 function dibujar(){if(!pintar)return;proyectar();pintar();}
 function tamano(){
   const ancho=cv.getBoundingClientRect().width;
   const escala=Math.min(3,Math.max(1.25,Math.ceil(ancho*Math.max(1.55,window.devicePixelRatio||1)*1.26/80)/4));
   if(cv.width!==W*escala){cv.width=W*escala;cv.height=Math.round(H*escala);dibujar();}
 }
 function iniciar(){
   tamano();
   const gl=cv.getContext('webgl2',{alpha:true,antialias:false,depth:false,stencil:false,premultipliedAlpha:true,preserveDrawingBuffer:true,powerPreference:"low-power"});
   if(gl){
     try{pintar=renderGL(gl,carcasa);}
     catch(e){
       console.warn("Vista 3D no disponible",e);
       const copia=cv.cloneNode();cv.replaceWith(copia);cv=copia;
     }
   }
   if(!pintar)pintar=render2D(cv,carcasa);
   lista=true;
   if('ResizeObserver' in window)new ResizeObserver(tamano).observe(cv);
   dibujar();sincronizar();
 }
 async function cargar(){
   if(cargando)return;
   cargando=true;
   carcasa.src="urna-qhln.webp";
   try{
     await Promise.all([carcasa.decode(),document.fonts?.load('800 30px "Geomini"').catch(()=>[])]);
     iniciar();
   }catch(err){console.warn("Máquina de QHLN",err);pie.querySelector(".urna").hidden=true;}
 }
 let activa=!reducir.matches,visible=false,id=0,anterior=0,resto=0;
 function paso(t){
   const dt=anterior?Math.min(.055,(t-anterior)/1000):0;
   if(!anterior||dt>=.015){
     anterior=t;resto+=dt;
     while(resto>=1/120){mover(1/120);resto-=1/120;}
     dibujar();
   }
   id=requestAnimationFrame(paso);
 }
 function sincronizar(){
   cancelAnimationFrame(id);anterior=0;
   if(activa&&visible&&lista&&!document.hidden)id=requestAnimationFrame(paso);
   const accion=activa?'Pausar la máquina':'Animar la máquina';
   control.setAttribute('aria-pressed',String(activa));control.setAttribute('aria-label',accion);control.title=accion;
 }
 control.addEventListener('click',()=>{activa=!activa;sincronizar();});
 reducir.addEventListener('change',()=>{activa=!reducir.matches;sincronizar();});
 document.addEventListener('visibilitychange',sincronizar);
 cv.addEventListener("webglcontextlost",e=>{e.preventDefault();lista=false;pintar=null;sincronizar();});
 cv.addEventListener("webglcontextrestored",iniciar);
 const marco=pie.querySelector('.urna-fondo');
 if('IntersectionObserver' in window){
   const carga=new IntersectionObserver(([e])=>{if(e.isIntersecting){cargar();carga.disconnect();}},{rootMargin:'420px'});
   carga.observe(marco);
   new IntersectionObserver(([e])=>{visible=e.isIntersecting;sincronizar();}).observe(marco);
 }else{visible=true;cargar();}
 sincronizar();
})();
