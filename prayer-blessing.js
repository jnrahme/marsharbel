/* Loaded only after Amen. All distances below are in the coordinate system of
   the original photograph, before camera movement or right-to-left reflection. */
export const light = `
  float age=uRite.x,night=uRite.y,beam=uRite.z;
  vec2 scale=vec2(uRing.w,1.);
  float width=uBasin.z*uRing.w;
  vec2 local=(uv-uBasin.xy)*scale/width;
  float range=length(local);
  float lume=dot(col,vec3(.299,.587,.114));
  vec3 blue=mix(vec3(.028,.037,.075),vec3(.27,.37,.56),lume*lume);
  col=mix(col,mix(blue+col*vec3(.19,.148,.087),blue*.61+vec3(.02,.021,.049),m.g),night);
  if(m.g>.02){
    vec2 grid=uv*scale*95.;
    vec2 cell=floor(grid);
    float seed=h21(cell);
    vec2 sunspot=fract(grid)-vec2(.2+.6*fract(seed*13.),.2+.6*fract(seed*9.));
    float star=exp(-dot(sunspot,sunspot)*95.);
    col+=vec3(.94,.94,1.)*star*rise(.90,.994,seed)*m.g*night*(.7+.2*sin(t*.96+seed*61.));
  }
  float spin=rise(1.15,3.38,age);
  float runner=6.283*spin-1.57;
  vec2 tip=vec2(.55*cos(runner),.128*sin(runner));
  float ringDist=length((uv-uBasin.xy)*2./uBasin.zw*vec2(.90,.71));
  float ringAngle=atan(local.x,-local.y*4.+.0001);
  float around=fract(ringAngle/6.283+1.);
  vec3 honey=vec3(1.,.515,.135),ivory=vec3(1.,.83,.51);
  float path=rise(0.,.08,spin-around)*rise(.94,1.1,ringDist)*rise(1.54,1.07,ringDist);
  float stone=(.36+1.38*lume)*(.9+.16*rg);
  col+=honey*(.7*path*rise(5.,3.2,age)+exp(-35.*dot(local-tip,local-tip))*2.1*sin(spin*3.14159))*stone;
  // Light on the near slopes. A grazed surface is darker than a face turned
  // toward the source. Sample the intervening relief in the moving light.
  vec2 source=uBasin.xy+tip/scale*width*.45+vec2(.025*cos(age*1.81),-.076*beam);
  vec2 ray=source-uv;
  float falloff=1./(1.+27.*dot(ray*scale,ray*scale));
  if(night>.0 && m.g<.97){
    vec2 px=vec2(.0025,.0025*uRing.w);
    float dx=textureLod(uDepth,uv+vec2(px.x,0.),0.).r-textureLod(uDepth,uv-vec2(px.x,0.),0.).r;
    float dy=textureLod(uDepth,uv+vec2(0.,px.y),0.).r-textureLod(uDepth,uv-vec2(0.,px.y),0.).r;
    vec3 N=normalize(vec3(-dx,-dy,.028));
    float face=clamp(dot(N,normalize(vec3(ray*scale,.09))),0.,1.);
    float eclipse=0.;
    for(int i=1;i<=5;i++){
      float f=float(i)*.066;
      float obstacle=textureLod(uDepth,uv+ray*f,0.).r;
      eclipse=max(eclipse,rise(.004,.064,obstacle-mix(d,uSun.w+.1,f)));
    }
    float shade=mix(.40,1.,face)*(1.-.72*eclipse);
    float stems=vn(vec2(18.*atan(local.y,local.x+.0001)+.9*sin(age*1.19),age*.38));
    float moving=mix(.38,1.15,stems);
    float glow=night*(.22+.22*exp(-range*range*4.))+beam*(.35+.48*moving);
    col+=honey*glow*falloff*stone*shade*(1.-m.g);
    vec2 ground=vec2(local.x,local.y*(local.y>0.?3.3:1.46));
    float travelled=length(ground)*width+.16*abs(uSun.w-d);
    float dist=abs(travelled-uRite.w);
    float wave=(.13*exp(-dist*14.)+.46*exp(-dist*68.)+.18*exp(-dist*310.))*rise(7.3,7.8,age);
    col+=ivory*wave*stone*(1.-m.g)*(.88+.12*rg);
  }
  // A soft shaft of light broken into long strands by the rising mist.
  float altitude=-local.y,head=rise(2.78,5.58,age)*2.16;
  if(beam>0. && altitude>-.17 && altitude<head && abs(local.x)<1.22){
    float climb=rise(head,head*.36,altitude)*rise(-.14,.01,altitude);
    float x=local.x/(.34+.09*altitude);
    float veil=vn(vec2(5.*x+.13*sin(t*1.55+altitude*4.),altitude*1.3-t*.63));
    float strand=vn(vec2(25.*x+t*.27,altitude*.82-t*.75));
    float smoke=fbm(vec2(local.x*4.+t*.51,altitude*3.-t*.82));
    float flare=(.30+.46*veil+.30*strand)*exp(-1.28*x*x);
    float arc=sin(altitude*7.-age*1.88)*(.38+.08*altitude);
    col+=beam*climb*((.34+.6*smoke)*ivory*flare+honey*(.25*exp(-.29*x*x)+.32*exp(-abs(local.x-arc)*35.)*smoke));
  }
`;

export function blossoms(HEAD, COVER) {
  return [HEAD + COVER + `layout(location=0)in vec2 q;
uniform vec4 uBasin,uSun,uRing,uRite;
out vec2 vQ;out vec3 vSpark;
void main(){
  float k=float(gl_InstanceID),time=uRite.x;
  float a=h21(vec2(k,23.)),b=h21(vec2(38.,k)),c=h21(vec2(k,56.));
  float z=(time-2.72-b*2.65)/mix(2.9,4.1,c),life=clamp(z,0.,1.);
  float climb=life*(1.29+.59*c),pulse=sin(life*3.14159);
  float angle=climb*6.7-time*1.87+(k<148.?0.:3.14159)+.72*(a-.5);
  float radius=.22+.23*a+.18*life;
  float w=uBasin.z,h=w*uRing.w;
  vec2 p=uBasin.xy+vec2(w*radius*sin(angle),h*(.092*cos(angle)-climb));
  float flower=step(.874,c);
  float size=mix(.008,.026,a)+flower*.009;
  vSpark=vec3(pulse*(.52+.48*b)*rise(9.1,6.3,time),flower,a);
  float lean=time*(.62+c)+k;
  vQ=q;
  vec2 f=mat2(cos(lean),sin(lean),-sin(lean),cos(lean))*q;
  vec2 s=p2s(p+uCam.xy*(uSun.w+.06*cos(angle)-.36)+f*vec2(w,h)*size);
  gl_Position=vec4(s.x*2.-1.,1.-s.y*2.,0.,1.);
}`,
  HEAD + `in vec2 vQ;in vec3 vSpark;out vec4 o;
void main(){
  vec2 q=vQ;float r=dot(q,q);
  float p=atan(q.y,q.x+.0001);
  float petal=rise(.44,.21,abs(q.x)*1.7+q.y*q.y);
  float flower=rise(.13,.03,r-.25*cos(5.*p));
  vec3 glow=vec3(1.,.76,.28)*exp(-29.*r)*1.6+vec3(.27,.14,.044)*exp(-4.*r);
  o=vec4(mix(glow,vec3(1.,.94,.8)*mix(petal,flower,step(.51,vSpark.z)),vSpark.y),vSpark.x);
}`];
}

export const figure = (HEAD, COVER) => [
    HEAD + COVER + `layout(location=0)in vec2 q;uniform vec4 uRect,uAnim,uPivot,uSun;out vec2 vT,vPl;out float vY;
void main(){
  float t=uFocus.w,rx=mix(uRect.x,1.-uRect.x,uCam.w);
  vT=q;vec2 uc=q;
  if(uAnim.y>.5)uc=uPivot.xy+(q-.5)*2.*uPivot.z*vec2(1.,.66667);
  vY=uc.y;
  float bl=uAnim.x*rise(.60,.05,uc.y)*.008,rs=sin(t*.65+uc.y*8.)*rise(.28,.62,uc.y)*.0018;
  vec2 dp=vec2(rx,uRect.y)+vec2((uc.x-.475+rs)*uRect.z,(uc.y-.555-bl)*uRect.w);
  vec2 sp=vec2(mix(dp.x,1.-dp.x,uCam.w),dp.y);vPl=sp;
  vec2 s=p2s(sp+uCam.xy*(uSun.w-.36));gl_Position=vec4(s.x*2.-1.,1.-s.y*2.,0.,1.);
}`,
    HEAD + `in vec2 vT,vPl;in float vY;uniform sampler2D uTex,uMask;uniform vec4 uFocus,uAnim,uCam,uRite;out vec4 o;
vec2 turn(vec2 q,float a){float c=cos(a),s=sin(a);return mat2(c,s,-s,c)*q;}
vec2 arm(vec2 q,float side){return vec2(.25+.5*side,.5)+clamp(q,-156.,156.)/vec2(640.,320.);}
void main(){
  vec4 c;
  if(uAnim.y<.5)c=texture(uTex,vT);
  else{
    float k=uAnim.z;
    vec2 q=(vT-.5)*320.,axis=turn(vec2(1.,0.),.31-1.56*k);
    float reach=mix(58.,80.,k),along=dot(q,axis);
    float joint=rise(0.,reach-8.,along),bend=rise(reach-22.,reach,along);
    q-=axis*reach*joint;
    float a=1.56*k+uAnim.w*bend;
    vec2 lo=turn(q,a)+vec2(55.,18.)*joint+vec2(3.,2.)*bend*k;
    vec2 hi=turn(q,a-1.56-.16*bend)+vec2(26.,-76.)*joint+vec2(17.,-22.)*(1.-k)*bend;
    hi.x+=19.*rise(39.,51.,hi.x)*rise(.72,.43,k);
    c=texture(uTex,k<.5?arm(lo,0.):arm(hi,1.));
  }
  float a=c.a*(1.-texture(uMask,clamp(vPl,.003,.997)).r);if(a<.02)discard;
  vec3 rgb=c.rgb/max(c.a,.003);float t=uFocus.w,l=dot(rgb,vec3(.299,.587,.114));
  vec3 col=mix(rgb*vec3(.91,.93,1.02),rgb*vec3(1.03,.98,.91),rise(.12,.55,l))*(.95+.05*sin(t*.42));
  col+=vec3(.14,.074,.026)*rise(.18,.62,vY)*(.65+.35*sin(t*2.1)*cos(t*3.7+.8))*(.28+.72*l);
  if(uCam.w>.5&&uAnim.y<.5){
    col=mix(col,vec3(.12,.09,.07),.86*(1.-textureLod(uTex,vT-vec2(.035,0.),3.).a));
    col=mix(col,vec3(.88,.61,.32),.7*(1.-textureLod(uTex,vT+vec2(.012,0.),3.).a));
  }else if(uCam.w>.5)col*=1.-.6*rise(.32,.4,vY)*rise(.56,.4,vT.x);
  float reveal=rise(5.85,7.2,uRite.x);
  col=mix(vec3(.056,.026,.015),col*vec3(1.23,1.19,1.16)+vec3(.044,.025,.012),reveal);
  col+=vec3(.24,.14,.064)*uRite.z*l;
  o=vec4(clamp(col,0.,1.),a*rise(4.88,6.23,uRite.x));
}`
  ];

export function draw({ gl, P, VAO, T, setCommon, cover, cam, focus, sun, mode, data, elapsed, well, smooth, clamp }) {
    const { PI, sin } = Math;
    setCommon(P.charbel, cover, cam, focus, sun);
    const r = mode.ring, cH = r.charbelH, cW = cH * data.charbelAspect / mode.ar, br = sin(elapsed * 1.35) * .5 + .5;
    gl.uniform4f(P.charbel.u.uRect, r.cx, r.frontY, cW, cH);
    gl.uniform1i(P.charbel.u.uTex, 3); gl.uniform1i(P.charbel.u.uMask, 2);
    gl.bindVertexArray(VAO.unit);
    gl.activeTexture(gl.TEXTURE3); gl.bindTexture(gl.TEXTURE_2D, T.torso);
    gl.uniform4f(P.charbel.u.uAnim, br, 0, 0, 0);
    gl.uniform4f(P.charbel.u.uPivot, data.pivot[0], data.pivot[1], data.armRadius, 0);
    gl.drawArrays(gl.TRIANGLES, 0, 6);

    gl.bindTexture(gl.TEXTURE_2D, T.arms);
    const p = clamp((well.time - 7) / 2.75), lift = smooth(0, .37, p) - smooth(.63, 1, p);
    const wrist = .16 * lift + .14 * sin(2 * PI * smooth(.33, .67, p));
    gl.uniform4f(P.charbel.u.uAnim, br, 1, lift, wrist);
    gl.drawArrays(gl.TRIANGLES, 0, 6);

}
