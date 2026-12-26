# Titres illustrés des circuits : une police et une matière par univers. python3 titres.py <dossier de sortie>
import numpy as np,cv2,sys,math,os
from PIL import Image,ImageDraw,ImageFont
from scipy.ndimage import gaussian_filter as gf,shift as nshift
W,H=1200,440;OUT=sys.argv[1];F='/home/claude/titres/f/';yy,xx=np.mgrid[0:H,0:W].astype(np.float32)
hexc=lambda h:np.array([int(h[i:i+2],16) for i in(1,3,5)],np.float32)/255
def bruit(b,oct=4,s=0,an=(1,1)):
    r=np.random.default_rng(s);o=np.zeros((H,W),np.float32);a=1
    for k in range(oct):
        n=cv2.resize(r.normal(size=(max(2,int(H/b*2**k*an[1]))+3,max(2,int(W/b*2**k*an[0]))+3)).astype(np.float32),(W,H),interpolation=cv2.INTER_CUBIC);o+=a*n;a*=.5
    return o/o.std()
def degr(stops,t):
    t=np.clip(t,0,1);o=np.zeros(t.shape+(3,),np.float32);p=[a for a,_ in stops];c=np.array([hexc(h) for _,h in stops])
    for k in range(3): o[...,k]=np.interp(t,p,c[:,k])
    return o
def texte(lignes,police,mx=1080,my=330,inter=.86,esp=0,courbe=0,tailles=None):
    """masque des lettres et numéro de lettre (pour des couleurs par lettre)"""
    def pose(sz):
        L=[];y=0
        for i,l in enumerate(lignes):
            f=ImageFont.truetype(F+police+'.ttf',int(sz*(tailles[i] if tailles else 1)));x=0;G=[]
            for a,c in enumerate(l): G.append((c,x));x+=f.getlength(l[a:a+2])-f.getlength(l[a+1:a+2])+esp*sz if a+1<len(l) else f.getlength(c)
            b=f.getbbox(l);L.append((f,G,x,b));
        return L
    sz=400
    while True:
        L=pose(sz);h=sum((b[3]-b[1])*(inter if i<len(L)-1 else 1) for i,(_,_,_,b) in enumerate(L));w=max(x for _,_,x,_ in L)
        if w<=mx and h<=my: break
        sz-=3
    m=Image.new('L',(W,H),0);idx=np.zeros((H,W),np.int16);y=(H-h)/2;n=0
    for i,(f,G,x,b) in enumerate(L):
        for c,gx in G:
            t=Image.new('L',(W,H),0);ImageDraw.Draw(t).text(((W-x)/2+gx,y-b[1]),c,font=f,fill=255);n+=1;ta=np.asarray(t);idx[ta>90]=n;m=Image.fromarray(np.maximum(np.asarray(m),ta))
        y+=(b[3]-b[1])*inter
    return np.asarray(m).astype(np.float32)/255,idx,n
def gros(m,r):
    if r<=0: return m
    d=cv2.distanceTransform((m<.5).astype(np.uint8),cv2.DIST_L2,5);return np.clip(r+.5-d,0,1)
def fin(m,r): d=cv2.distanceTransform((m>.5).astype(np.uint8),cv2.DIST_L2,5);return np.clip(d-r+.5,0,1)
dist=lambda m:cv2.distanceTransform((m>.5).astype(np.uint8),cv2.DIST_L2,5)
def lum(h,k=1.,L=(-.45,-.7,.62)):
    gx=(np.roll(h,-1,1)-np.roll(h,1,1))*k;gy=(np.roll(h,-1,0)-np.roll(h,1,0))*k;n=np.sqrt(gx*gx+gy*gy+1);l=np.array(L)/np.linalg.norm(L);d=(-gx*l[0]-gy*l[1]+l[2])/n;hv=np.array([l[0],l[1],l[2]+1]);hv/=np.linalg.norm(hv);s=np.clip((-gx*hv[0]-gy*hv[1]+hv[2])/n,0,1);return d,s
def bombe(m,r): d=np.minimum(dist(m),r)/r;return gf(np.sqrt(np.clip(1-(1-d)**2,0,1))*r,1.2)
class Im:
    def __init__(s): s.c=np.zeros((H,W,3),np.float32);s.a=np.zeros((H,W),np.float32)
    def sur(s,col,a):
        col=hexc(col)*np.ones((H,W,3),np.float32) if isinstance(col,str) else col;a=np.clip(a,0,1);na=a+s.a*(1-a);s.c=np.where(na[...,None]>1e-5,(col*a[...,None]+s.c*(s.a*(1-a))[...,None])/np.maximum(na,1e-5)[...,None],col);s.a=na
    def lueur(s,col,a): # additif
        col=hexc(col);a=np.clip(a,0,1);na=np.maximum(s.a,a);s.c=np.clip(np.where(s.a[...,None]>.002,s.c+col*(a*np.minimum(1,s.a*1.2))[...,None],0)+np.where(s.a[...,None]>.002,0,1)*col,0,1.6);s.a=np.clip(s.a+a*(1-s.a),0,1)
    def out(s,nom):
        o=np.dstack([np.clip(s.c,0,1),s.a]);b=np.argwhere(s.a>.02);y0,x0=b.min(0);y1,x1=b.max(0)+1;o=o[y0:y1,x0:x1];p=o.copy();p[...,:3]*=p[...,3:];sc=min(640/p.shape[1],236/p.shape[0]);p=cv2.resize(p,(round(p.shape[1]*sc),round(p.shape[0]*sc)),interpolation=cv2.INTER_AREA);p[...,:3]/=np.maximum(p[...,3:],1e-4);Image.fromarray((np.clip(p,0,1)*255).round().astype(np.uint8)).save(f'{OUT}/{nom}.webp',quality=88,method=6,alpha_quality=95);print(nom,p.shape[1],p.shape[0],os.path.getsize(f'{OUT}/{nom}.webp')//1024,'Ko')
def decale(m,dx,dy): return nshift(m,(dy,dx),order=1,cval=0)
def relief3d(im,m,n,c1,c2,dx=0.,dy=1.):
    for i in range(n,0,-1): im.sur(degr([(0,c1),(1,c2)],np.full((H,W),i/n,np.float32)),decale(m,dx*i,dy*i))
def etoile(im,x,y,r,col='#ffffff',f=1.):
    u,v=np.abs(xx-x),np.abs(yy-y);a=np.clip(1-(u+v)/r,0,1)*np.clip(1-np.minimum(u,v)/(r*.055+1)*.9,0,1);a=np.maximum(a**1.1,np.exp(-(u*u+v*v)/(r*.13)**2));im.lueur(col,a*f)
def disque(x,y,r): return np.clip(r+.5-np.hypot(xx-x,yy-y),0,1)
def bords_hauts(m,e): return np.clip(m-decale(m,0,e),0,1)
def trait(P,ep):
    t=np.zeros((H,W),np.uint8);cv2.polylines(t,[np.round(np.array(P)*16).astype(np.int32)],False,255,max(1,int(ep)),cv2.LINE_AA,4);return t.astype(np.float32)/255
def poly(P): t=np.zeros((H,W),np.uint8);cv2.fillPoly(t,[np.round(np.array(P)*16).astype(np.int32)],255,cv2.LINE_AA,4);return t.astype(np.float32)/255
def tirage(m,n,s,ecart=30,bord=None):
    r=np.random.default_rng(s);C=np.argwhere(m>.8);r.shuffle(C);L=[]
    for y,x in C:
        if all((x-a)**2+(y-b)**2>ecart**2 for a,b in L): L.append((int(x),int(y)))
        if len(L)>=n: break
    return L
def feuille(x,y,l,an,w=.42):
    P=[];t=np.linspace(0,1,14);c,s=math.cos(an),math.sin(an)
    for sg in(1,-1):
        for u in(t if sg==1 else t[::-1]): a=u*l;b=sg*math.sin(u**.8*math.pi)*l*w*.5;P.append((x+a*c-b*s,y+a*s+b*c))
    return P

def tokyo():
    m,id,n=texte(['TOKYO'],'fredoka',1040,300,esp=.03);im=Im();C=['#ff3f9e','#ff5fd2','#b06bff','#5f8bff','#2fe6ff'];col=np.zeros((H,W,3),np.float32);d0=[dist(1-(id==k+1).astype(np.float32)) for k in range(n)];q=np.argmin(np.stack([dist((id!=k+1).astype(np.float32)) for k in range(n)]),0)
    for k in range(n): col[q==k]=hexc(C[k])
    col=np.stack([gf(col[...,i],5) for i in range(3)],2);g=gros(m,10)
    im.sur(col,np.clip(gf(gros(m,14),26)*.75,0,1));relief3d(im,gros(m,13),14,'#2a1050','#12062c',.5,1);im.sur('#1a0a38',gros(m,14))
    di=dist(m);R=di.max();im.sur(col*.42,m);tube=np.exp(-((di-15)/5.2)**2);im.sur(np.clip(col*1.12,0,1),np.clip(np.exp(-((di-15)/13)**2)*.95,0,1)*m);im.sur(np.clip(col*.25+.78,0,1),tube*m)
    ex=np.exp(-((dist(1-m)-8)/2.6)**2)*(m<.5);im.sur(np.clip(col*.7+.35,0,1),ex)
    im.lueur('#ffffff',(tube*m)**3*.35)
    for x,y in((205,95),(985,320),(640,80)): etoile(im,x,y,60,'#ffffff',.9)
    im.out('t0')
def foret():
    m,id,n=texte(['FORÊT','ENCHANTÉE'],'lilita-one',1060,372,.99,.02,tailles=[1.1,1]);im=Im();b=bruit(60,5,1);h=bombe(m,20);d,s=lum(h+bruit(26,3,2,(1,.35))*.8,.8);g=gros(m,9)
    im.sur('#5dff9a',gf(gros(m,12),20)*.45);relief3d(im,g,16,'#1c4a22','#0b2410');im.sur('#103a1a',g)
    c=degr([(0,'#c8f55a'),(.5,'#7fe03c'),(1,'#2fa53c')],((yy-40)%182)/205+b*.05);im.sur(np.clip(c*(.56+.7*np.clip(d,0,1))[...,None]+(s**22*.55)[...,None],0,1),m)
    # nervures et mousse
    im.sur('#dcff9a',np.clip(bruit(14,3,5)-1.35,0,1)*m*.7)
    r=np.random.default_rng(4)
    # lianes qui serpentent devant et derrière les lettres
    for y0,am,ph,fr,ep in((222,13,0,.0135,8),(398,9,1.6,.0135,8),(24,9,3.,.012,7)):
        X=np.linspace(40,1160,220);Y=y0+am*np.sin(X*fr+ph)+9*np.sin(X*.031+ph*2);P=np.stack([X,Y],1);L=trait(P,ep);dev=(np.sin(X*.021+ph)>-.75)
        seg=[];M=np.zeros((H,W),np.float32)
        for i,p in enumerate(P):
            if dev[i]: seg.append(p)
            if(not dev[i] or i==len(P)-1) and len(seg)>2: M=np.maximum(M,trait(seg,ep));seg=[]
        arr=L*(1-g);M=np.maximum(M,arr*(dist(1-m)<40));o=gros(M,3);im.sur('#000000',decale(o,3,7)*.35*(im.a>.5));im.sur('#173a12',o);im.sur('#6b8f2c',M);im.sur('#b6d85a',decale(np.clip(M-decale(M,0,3),0,1),0,0)*.9)
        for i in range(4,216,9):
            if M[int(np.clip(Y[i],0,H-1)),int(X[i])]<.4: continue
            for sg in(1,-1):
                if r.random()<.3: continue
                l=24+r.random()*20;an=sg*(1+r.random()*.5)+r.normal()*.2;Fp=feuille(X[i],Y[i],l,an);f=poly(Fp);im.sur('#123a16',gros(f,2.2));im.sur(['#58c43c','#8fe04a','#3aa544'][r.integers(3)],f);im.sur('#d8ff9c',trait([(X[i],Y[i]),(X[i]+math.cos(an)*l*.85,Y[i]+math.sin(an)*l*.85)],2)*.8)
        for i in range(20,210,47):
            if M[int(Y[i]),int(X[i])]<.4: continue
            cc=['#ff7ad0','#ffd24a','#c88bff'][r.integers(3)]
            for k in range(5): a=k*1.2566+r.random();f=disque(X[i]+math.cos(a)*9,Y[i]+math.sin(a)*9,7.5);im.sur('#5a1a4a',gros(f,1.5)*.6);im.sur(cc,f)
            im.sur('#fff6c0',disque(X[i],Y[i],6))
    for x0,sg0,ya,yb in((284,1,20,215),(905,-1,20,215),(118,1,215,410),(1085,-1,215,410)):
        Y=np.linspace(ya,yb,90);X=x0+20*np.sin((Y-ya)*.045);P=np.stack([X,Y],1);M=trait(P,7);o=gros(M,3);im.sur('#173a12',o);im.sur('#6b8f2c',M);im.sur('#b6d85a',np.clip(M-decale(M,3,0),0,1)*.8)
        for i in range(4,88,10):
            l=22+r.random()*12;an=(0 if i//10%2 else 3.14)+r.normal()*.35;f=poly(feuille(X[i],Y[i],l,an));im.sur('#123a16',gros(f,2.2));im.sur(['#58c43c','#8fe04a','#3aa544'][r.integers(3)],f)
    for x,y in((170,90),(1015,120),(600,60),(330,385),(900,392)): im.lueur('#eaff8a',np.exp(-((xx-x)**2+(yy-y)**2)/190));im.lueur('#b8ff5a',np.exp(-((xx-x)**2+(yy-y)**2)/1100)*.4)
    im.out('t1')
def gateaux():
    m,id,n=texte(['ROYAUME','DES GÂTEAUX'],'titan-one',1080,372,1.0,.01,tailles=[1.12,1]);im=Im();g=gros(m,10)
    relief3d(im,g,20,'#a8622a','#5e2f12');im.sur('#6b3414',g);h=bombe(gros(m,3),16);d,s=lum(h,.75);p=bruit(9,2,3);im.sur(np.clip(hexc('#ffc878')*(.62+.55*d+.035*p)[...,None],0,1),gros(m,3))
    # glaçage qui coule : épaisseur variable depuis le haut de chaque trait
    ep=60+22*np.sin(np.arange(W)*.052)+15*np.sin(np.arange(W)*.117+1);mm=fin(m,2);G=np.zeros((H,W),np.float32)
    for x in range(W): 
        c=mm[:,x];k=int(max(16,ep[x]));cs=np.concatenate([np.zeros(k),c[:-k]]) ;G[:,x]=np.clip(c-cs,0,1)
    G=(gf(G,5)>.46).astype(np.float32);G=np.clip(gf(G,1.2),0,1)*gros(m,2);hg=bombe(G,13);d,s=lum(hg,1.1);im.sur('#7a2a3c',decale(G,0,5)*gros(m,3)*.45)
    cl=degr([(0,'#ff8fc8'),(.5,'#ff5fae'),(1,'#ffa0d4')],(xx-60)/1080);im.sur(np.clip(cl*(.6+.55*np.clip(d,0,1))[...,None]+(s**38*.9)[...,None],0,1),G)
    r=np.random.default_rng(2);K=['#ffffff','#ffe14a','#5fe0ff','#8dff8a','#ff3f5a','#a06bff']
    for x,y in tirage(fin(G,9),150,3,21): a=r.random()*3.14;l=7;P=[(x-math.cos(a)*l,y-math.sin(a)*l),(x+math.cos(a)*l,y+math.sin(a)*l)];im.sur('#8a1f52',trait(P,9)*.35);im.sur(K[r.integers(6)],trait(P,6))
    for x,y,k in((118,96,24),(1082,250,22)): im.sur('#7a0f22',disque(x,y,k+3));c=disque(x,y,k);im.sur('#f02a45',c);im.sur('#ffffff',disque(x-k*.35,y-k*.4,k*.22)*.9);im.sur('#3f8a2a',trait([(x+2,y-k),(x+12,y-k-22),(x+26,y-k-32)],6))
    im.out('t2')
def dubai():
    m,id,n=texte(['DUBAÏ'],'cinzel-decorative',1050,300,esp=.02);m=gros(m,3);im=Im();g=gros(m,8);im.sur('#ffce5a',gf(gros(m,10),24)*.5);relief3d(im,g,18,'#8a5410','#3c2206');im.sur('#5c360a',g);h=bombe(m,18);d,s=lum(h,1.15)
    t=(yy-90)/270+.05*np.sin(xx*.012);c=degr([(0,'#fff3b8'),(.2,'#ffd24a'),(.43,'#fff0a0'),(.5,'#a8680e'),(.56,'#e09a1c'),(.78,'#ffd860'),(1,'#b87414')],t);im.sur(np.clip(c*(.52+.66*np.clip(d,0,1))[...,None]+(s**30*.8)[...,None],0,1),m)
    im.sur('#fff8d8',np.exp(-((dist(m)-3)/1.6)**2)*m*.55)
    # dune de sable au pied des lettres
    base=np.where(m.max(1)>.5)[0].max();y1=base-26+16*np.sin(xx[0]*.0085+1)+7*np.sin(xx[0]*.021);S=np.clip(yy-y1[None],0,1)*np.clip((base+34+8*np.cos(xx*.006))-yy,0,1)*np.clip((np.minimum(xx-50,1150-xx))/150,0,1)**.5;S=(S>.5).astype(np.float32);S*=np.clip(1-(np.abs(xx-600)/560)**6,0,1);S=gf(S,1);rd=np.sin((yy-y1[None])*.55+bruit(80,3,8)*1.6+xx*.03);im.sur(np.clip(degr([(0,'#ffdc98'),(1,'#d08a3c')],(yy-y1[None])/62)*(1+.07*rd+.03*bruit(4,1,9))[...,None],0,1),S)
    for x,y,r in((225,120,80),(560,95,60),(905,170,74),(1010,100,46),(410,265,46)): etoile(im,x,y,r,'#fffbe0',1)
    im.out('t3')
def egypte():
    m,id,n=texte(['ÉGYPTE'],'luckiest-guy',1080,320,esp=.02);im=Im();g=gros(m,8);relief3d(im,g,22,'#8a5a2a','#4a2c12',.35,1);im.sur('#5a3616',g)
    bh=44;row=np.floor(yy/bh);bw=78;off=(row%2)*bw*.5+row*13;fx=(xx+off)%bw;fy=yy%bh;cel=np.floor((xx+off)/bw)*7.13+row*3.7;v=np.sin(cel*12.9898)*43758.5;v-=np.floor(v);e=np.minimum(np.minimum(fx,bw-fx),np.minimum(fy,bh-fy))+bruit(12,2,3)*.9;j=np.clip((e-1.6)/2.6,0,1);n1,n2=bruit(40,4,1),bruit(5,2,2)
    hh=bombe(m,13)+j*5+n1*.9+n2*.35+v*1.5;d,s=lum(hh,.62);c=degr([(0,'#ffe2a0'),(.5,'#eebc6c'),(1,'#c98d44')],(yy-60)/330)*(.86+.2*v+.05*n1+.035*n2)[...,None];im.sur(np.clip(c*(.5+.86*np.clip(d,0,1))[...,None]*(.5+.5*j)[...,None],0,1),m)
    # fissures
    r=np.random.default_rng(7)
    for x,y in tirage(fin(m,8),9,5,110):
        P=[(x,y)];a=r.random()*6.28
        for k in range(6): a+=r.normal()*.7;P.append((P[-1][0]+math.cos(a)*11,P[-1][1]+math.sin(a)*11))
        T=trait(P,3)*m;im.sur('#6a401a',T);im.sur('#fff0c4',decale(T,1.5,2)*(1-T)*.5*m)
    im.sur('#fff2c8',np.clip(m-decale(m,2.5,3.5),0,1)*.75)
    # petites pyramides dorées et soleil
    for x,b in((66,46),(1136,40)):
        y=392;im.sur('#4a2c12',poly([(x-b-5,y+4),(x,y-b*1.35-7),(x+b+5,y+4)]));im.sur('#ffd98a',poly([(x-b,y),(x,y-b*1.35),(x-b*.12,y)]));im.sur('#c98a3c',poly([(x-b*.12,y),(x,y-b*1.35),(x+b,y)]))
        for k in range(1,5): im.sur('#8a5a26',trait([(x-b*k/5,y-b*1.35*(1-k/5)),(x+b*k/5,y-b*1.35*(1-k/5))],2)*.55)
    im.out('t4')
def recif():
    m,id,n=texte(['RÉCIF','ENGLOUTI'],'galindo',1060,385,1.02,.015,tailles=[1.1,1]);m=gros(m,3);im=Im();g=gros(m,9);im.sur('#4fe8ff',gf(gros(m,12),22)*.55);relief3d(im,g,14,'#0a4a86','#04244e');im.sur('#083a70',g)
    c=degr([(0,'#d8fbff'),(.16,'#7ff0ff'),(.5,'#1fb4ee'),(1,'#1273d4')],((yy-32)%192)/200)
    # réseau de lumière
    r=np.random.default_rng(3);P=((np.stack(np.meshgrid(np.arange(19),np.arange(8)),-1).reshape(-1,2)+.5+(r.random((152,2))-.5)*.8)*np.array([W/19,H/8]));w1,w2=bruit(90,2,5)*7,bruit(90,2,6)*7;D=np.sort(np.stack([np.hypot((xx+w1-x),(yy+w2-y)*1.25) for x,y in P]),0)[:2];ca=np.exp(-(D[1]-D[0])/5.5)
    h=bombe(m,20);d,s=lum(h,.9);im.sur(np.clip(c*(.62+.5*np.clip(d,0,1))[...,None]+(ca*.5*np.clip(1.1-(yy-40)/420,0,1))[...,None]*hexc('#d8ffff'),0,1),m)
    # surface de l'eau dans chaque ligne : écume ondulante en haut
    hB=np.zeros((H,W),np.float32);ep=17+6*np.sin(np.arange(W)*.06)+4*np.sin(np.arange(W)*.13)
    for x in range(W): k=int(ep[x]);cc=m[:,x];hB[:,x]=np.clip(cc-np.concatenate([np.zeros(k),cc[:-k]]),0,1)
    hB=gf(hB,1.6);im.sur('#ffffff',np.clip(hB,0,1)*m*.72)
    im.sur(np.ones((H,W,3),np.float32),(s**60)*m*.95)
    for x,y in tirage(fin(m,11),46,2,40):
        q=r.random()*7+3.5;im.sur('#e8ffff',np.exp(-((np.hypot(xx-x,yy-y)-q)/1.5)**2)*.9);im.sur('#ffffff',disque(x-q*.35,y-q*.35,q*.26))
    for x,y,q in((95,120,15),(120,82,9),(1105,300,14),(1130,262,8),(1080,95,11),(72,300,8)): im.sur('#bff6ff',disque(x,y,q)*.3);im.sur('#e8ffff',np.exp(-((np.hypot(xx-x,yy-y)-q)/1.9)**2));im.sur('#ffffff',disque(x-q*.35,y-q*.35,q*.26))
    for x,y,k,c1,c2 in((205,392,1,'#ff9a2a','#ffffff'),(985,70,-1,'#ffe14a','#2a4fc8')):
        a=np.linspace(0,6.283,40);B=np.stack([x+k*30*np.cos(a),y+17*np.sin(a)],1);T=[(x-k*24,y),(x-k*50,y-18),(x-k*44,y),(x-k*50,y+18)];M=np.maximum(poly(B),poly(T));im.sur('#0a2a4a',gros(M,4));im.sur(c1,M);im.sur(c2,poly(B)*np.exp(-((xx-(x+k*4))/5)**4));im.sur('#101828',disque(x+k*17,y-4,4));im.sur('#ffffff',disque(x+k*18,y-5,1.4))
    im.out('t5')
def perou():
    m,id,n=texte(['PÉROU'],'bungee',1060,310,esp=.03);im=Im();g=gros(m,10);relief3d(im,g,18,'#7a1f3a','#3a0c1e');im.sur('#4a1024',g);im.sur('#fff0c8',gros(m,4))
    B=[('#e8304f',30),('#ffb52a',14),('#1fa39a',34),('#fff2d0',10),('#7a35b8',30),('#ff7a2a',14),('#e8408a',34),('#ffe14a',10),('#1f7fc0',30)];tot=sum(b for _,b in B);z=np.abs((xx%52)-26);yb=(yy-55+z*0)%tot;c=np.zeros((H,W,3),np.float32);y0=0
    for k,(h,b) in enumerate(B):
        z1=yb-y0;ms=(z1>=0)&(z1<b);c[ms]=hexc(h)
        if b>=30: # motif tissé : chevrons ou losanges
            u=(xx%44)-22;mo=(np.abs(np.abs(u)*.62-(z1-3))<3.6) if k%4==0 else(np.abs(np.abs(u)+np.abs(z1-b/2)-9)<3.2)|((np.abs(u)+np.abs(z1-b/2))<4);c[ms&mo]=hexc(['#ffe9a8','#ffffff','#ffd23c','#fff0c8','#ffffff'][k//2%5])
        y0+=b
    tr=.9+.1*np.sin(xx*1.05)*np.sin(yy*1.05)+.05*np.sign(np.sin(yy*.8));h=bombe(m,11);d,s=lum(h,1.);im.sur(np.clip(c*(.42+.74*np.clip(d,0,1))[...,None]*tr[...,None]+(s**24*.25)[...,None],0,1),m)
    # pompons
    r=np.random.default_rng(1);bas=np.where(m.max(1)>.5)[0].max()+22;top=np.where(gros(m,4).max(1)>.5)[0]
    for i,x in enumerate(range(130,1090,60)):
        c1=['#e8304f','#ffb52a','#1fa39a','#e8408a','#7a35b8'][i%5];im.sur('#3a0c1e',disque(x,bas+15,15));im.sur(c1,disque(x,bas+15,12));im.sur('#ffffff',disque(x-4,bas+11,4)*.45);im.sur('#fff0c8',trait([(x,bas-8),(x,bas+5)],4))
    im.out('t6')
def paris():
    m,id,n=texte(['PARIS'],'limelight',1000,290,esp=.05);m=gros(m,5);im=Im();g=gros(m,10);im.sur('#ffc04a',gf(gros(m,12),26)*.6);relief3d(im,g,16,'#6a4410','#24160a');im.sur('#ffcf6a',g);im.sur('#8a5a14',gros(m,5))
    h=bombe(m,16);d,s=lum(h,.8);c=degr([(0,'#3a57d8'),(.5,'#1c2f94'),(1,'#101a5a')],(yy-80)/280);im.sur(np.clip(c*(.6+.55*np.clip(d,0,1))[...,None]+(s**26*.35)[...,None],0,1),m)
    # ampoules de fronton au milieu de chaque trait
    di=dist(m);sk=((di>=gf(np.maximum(cv2.dilate(di,np.ones((3,3))),0),.1)-.35)&(di>9)).astype(np.float32)
    for x,y in tirage(sk,95,4,29): im.lueur('#ffb03a',np.exp(-((xx-x)**2+(yy-y)**2)/210)*.75);im.sur('#fff3c4',disque(x,y,6.2));im.sur('#ffffff',disque(x-1.5,y-1.5,2.6))
    # tour Eiffel dorée de chaque côté : silhouette ajourée
    for X,sc in((66,1.),(1134,1.)):
        yb=398;hT=330*sc
        def L(t): return (62*(1-t)**2.3+3.2)*sc
        P=[(X-L(t),yb-t*hT) for t in np.linspace(0,1,40)]+[(X+L(t),yb-t*hT) for t in np.linspace(1,0,40)];M=poly(P);trou=poly([(X-34*sc,yb+2)]+[(X+34*sc*math.cos(a),yb-math.sin(a)*52*sc) for a in np.linspace(3.1416,0,20)]);M*=1-trou
        im.lueur('#ffae3a',gf(M,13)*.7);im.sur('#5a340a',gros(M,4));im.sur(degr([(0,'#ffe9a0'),(1,'#f09a2a')],(yy-(yb-hT))/hT),M)
        u=((xx-X)+(yy))%15;v=((xx-X)-(yy))%15;im.sur('#8a5210',M*fin(M,2.5)*np.maximum(np.clip(1.6-np.abs(u-7),0,1),np.clip(1.6-np.abs(v-7),0,1))*.8)
        for t,e in((.2,9),(.42,7),(.9,5)): im.sur('#5a340a',poly([(X-L(t)-7,yb-t*hT-e-1),(X+L(t)+7,yb-t*hT-e-1),(X+L(t)+7,yb-t*hT+2),(X-L(t)-7,yb-t*hT+2)]));im.sur('#fff0b8',poly([(X-L(t)-5,yb-t*hT-e+1),(X+L(t)+5,yb-t*hT-e+1),(X+L(t)+5,yb-t*hT),(X-L(t)-5,yb-t*hT)]))
        for k,(a,b) in enumerate(((-26,.12),(14,.3),(-8,.5),(5,.7),(0,1.0),(24,.06))): etoile(im,X+a*sc,yb-b*hT,34,'#fffbe0',1)
    im.out('t7')
def norvege():
    m,id,n=texte(['NORVÈGE'],'metamorphous',1070,290,esp=.05);m=gros(m,10);im=Im();g=gros(m,8);im.sur('#bfeaff',gf(gros(m,10),22)*.6);relief3d(im,g,14,'#2a5f9a','#123058');im.sur('#1c4a80',g)
    # glace facettée
    r=np.random.default_rng(5);P=r.random((330,2))*np.array([W,H]);D=np.stack([(xx-x)**2+(yy-y)**2 for x,y in P]);q=D.argmin(0);v=r.random(330)[q];S2=np.sort(np.partition(D,1,0)[:2],0);ar=np.exp(-(np.sqrt(S2[1])-np.sqrt(S2[0]))/2.2);h=bombe(m,14);d,s=lum(h,1.);c=degr([(0,'#e8fbff'),(.5,'#a8e4ff'),(1,'#5fb0f0')],(yy-70)/300);im.sur(np.clip(c*(.5+.6*np.clip(d,0,1))[...,None]*(.8+.32*v)[...,None]+ar[...,None]*.28+(s**28*.7)[...,None],0,1),m)
    # stalactites
    for x in range(40,1160,7):
        col=np.where(g[:,x]>.5)[0]
        if len(col) and r.random()<.55:
            y=col.max();l=10+r.random()**2*44;w=4+l*.13;T=poly([(x-w,y-5),(x+w,y-5),(x+.5,y+l)]);im.sur('#1c4a80',gros(T,2)*(1-g)*.85);im.sur(degr([(0,'#c8f0ff'),(1,'#ffffff')],(yy-y)/l),T);im.sur('#ffffff',trait([(x-w*.3,y),(x,y+l*.6)],2)*.8)
    # neige épaisse sur le dessus des lettres
    ep=24+9*np.sin(np.arange(W)*.045)+7*np.sin(np.arange(W)*.1+2);G=np.zeros((H,W),np.float32)
    for x in range(W):
        c0=g[:,x]>.5;k=int(ep[x]);top=np.where(c0&~np.concatenate([[False],c0[:-1]]))[0]
        if len(top): G[max(0,top[0]-13):top[0]+k,x]=1
        for t in top[1:]:
            if t-top[0]>60: G[max(0,t-4):t+int(k*.45),x]=1
    G=np.clip((gf(G,6)-.42)*9,0,1);hg=bombe(G,14);d,s=lum(hg,1.);im.sur('#1c4a80',decale(G,0,6)*g*.4);im.sur(np.clip(degr([(0,'#ffffff'),(1,'#cfe6fa')],1-np.clip(d,0,1))*(.8+.26*np.clip(d,0,1))[...,None],0,1),G)
    for x,y in((190,70),(480,60),(780,75),(1040,90)): etoile(im,x,y,34,'#ffffff',.8)
    im.out('t8')
def santorin():
    m,id,n=texte(['SANTORIN'],'caesar-dressing',1080,290,esp=.03);m=gros(m,7);im=Im();g=gros(m,8);relief3d(im,g,22,'#1f62c8','#0c2f78',.45,1);im.sur('#1a56b8',g);h=bombe(m,11)+bruit(22,3,1)*.55;d,s=lum(h,.8);im.sur(np.clip(hexc('#fffdf6')*(.66+.42*np.clip(d,0,1)+.012*bruit(6,2,2))[...,None],0,1),m);im.sur('#9fc0ea',np.clip(m-decale(m,-3,-5),0,1)*.6)
    # coupole bleue
    r=np.random.default_rng(3)
    for x,y,k in((92,120,40),):
        pass
    # bougainvilliers qui retombent
    for x0,y0,dx,nb in((70,98,1,120),(1135,92,-1,120)):
        for i in range(nb):
            t=r.random()**.75;x=x0+dx*(t*210)+r.normal()*15;y=y0-10+t*t*46+r.normal()*(19-9*t)
            if r.random()<.33: f=poly(feuille(x,y,17+r.random()*8,r.random()*6.28,.5));im.sur('#1c5a2a',gros(f,1.5));im.sur(['#4fae48','#7acb58'][r.integers(2)],f)
            else:
                q=6+r.random()*4;c=['#e8307f','#ff5fa6','#d01f6a','#ff8cc4'][r.integers(4)]
                for a in(0,2.1,4.2): im.sur('#8a0f48',disque(x+math.cos(a+i)*q*.7,y+math.sin(a+i)*q*.7,q*.78+1.2)*.7)
                for a in(0,2.1,4.2): im.sur(c,disque(x+math.cos(a+i)*q*.7,y+math.sin(a+i)*q*.7,q*.78))
                im.sur('#fff2b0',disque(x,y,2))
    # frise grecque
    b=np.where(g.max(1)>.5)[0].max()+44;K=34
    F2=np.zeros((H,W),np.float32)
    for x in range(150,1050,K): 
        P=[(x,b),(x,b-20),(x+22,b-20),(x+22,b-7),(x+11,b-7),(x+11,b-12)];F2=np.maximum(F2,trait(P,5));F2=np.maximum(F2,trait([(x,b),(x+K,b)],5))
    im.sur('#ffffff',gros(F2,3.5));im.sur('#1f62c8',F2);im.out('t9')
def lune():
    m,id,n=texte(['STATION','LUNAIRE'],'orbitron',1060,340,1.12,.02);m=gros(m,3);im=Im();g=gros(m,9);im.sur('#7fd8ff',gf(gros(m,10),22)*.5);relief3d(im,g,16,'#4a5a78','#161c2e');im.sur('#1c2438',g);im.sur('#8fe4ff',np.exp(-((dist(1-m)-6)/1.8)**2)*(m<.5))
    r=np.random.default_rng(6);hc=bruit(46,5,1)*1.5+bruit(7,2,2)*.35
    for i in range(170):
        x,y=r.random()*W,r.random()*H;q=4+r.random()**3*27;D=np.hypot(xx-x,yy-y)/q;hc=hc+np.where(D<1,-(1-D**2)*q*.3,0)+np.exp(-((D-1.08)/.2)**2)*q*.16
    h=bombe(m,13)+hc;d,s=lum(h,.75);c=degr([(0,'#f4f6fa'),(.55,'#b8bfcc'),(1,'#7e8698')],(yy-50)/340);im.sur(np.clip(c*(.22+.95*np.clip(d,0,1))[...,None],0,1),m)
    # voyants rouges et rivets
    for x,y in tirage(fin(m,12),9,8,150): im.sur('#30384c',disque(x,y,8));im.lueur('#ff4a3a',np.exp(-((xx-x)**2+(yy-y)**2)/220)*.8);im.sur('#ff7a5a',disque(x,y,5))
    for x,y,k in((110,70,40),(1080,370,34),(1100,85,26)): etoile(im,x,y,k,'#e8f8ff',.9)
    im.out('t10')
def galaxie():
    m,id,n=texte(['GALAXIE'],'audiowide',1090,300,esp=.02);m=gros(m,7);im=Im();g=gros(m,7);im.sur('#a05fff',gf(gros(m,12),28)*.75);relief3d(im,g,14,'#3a1a86','#10062e');im.sur('#f0d8ff',g);im.sur('#7a3ff0',gros(m,3))
    b1,b2,b3=bruit(210,5,1),bruit(150,5,2),bruit(70,5,3);t=(yy-H/2)*.86+(xx-W/2)*.17*np.sin(1.1)+b1*30;vo=np.exp(-(t/78)**2);dk=np.exp(-((t+8+b3*16)/17)**2)*np.clip(.55+.5*b2,0,1)
    c=np.ones((H,W,3),np.float32)*hexc('#0c0830');c+=hexc('#3a1fb0')*np.clip(.45+.35*b1,0,1)[...,None]*.9+hexc('#d02f9a')*np.clip(.1+.42*b2,0,1)[...,None]*.75*(.4+vo)[...,None]+hexc('#1f8fe8')*np.clip(-.05+.42*b3,0,1)[...,None]*.7;c+=(hexc('#ffe2c4')*(vo*(.62+.22*b3))[...,None]);c*=(1-.72*dk)[...,None]
    r=np.random.default_rng(9);S=np.zeros((H,W),np.float32)
    pr=np.clip(.25+vo,0,1)
    for _ in range(5200):
        x,y=r.integers(W),r.integers(H)
        if r.random()<pr[y,x]: S[y,x]+=.5+r.random()**4*7
    S=S+gf(S,1.1)*3.2;c+=S[...,None]*np.array([.95,.95,1.]);h=bombe(m,15);d,s=lum(h,.7);im.sur(np.clip(c*(.74+.34*np.clip(d,0,1))[...,None]+(s**40*.35)[...,None],0,1),m)
    for x,y in tirage(fin(m,8),20,4,75): etoile(im,x,y,16+r.random()*26,['#ffffff','#ffe9c0','#c8e4ff'][r.integers(3)],1)
    # anneau de planète
    x,y,q=1112,86,30;an=-.35;u=(xx-x)*math.cos(an)+(yy-y)*math.sin(an);v=-(xx-x)*math.sin(an)+(yy-y)*math.cos(an);R=np.hypot(u,v*3.4);an1=np.clip(1-np.abs(R-52)/8,0,1)**.4;im.sur('#ffd8a0',an1*(v<0));im.sur('#2a1060',disque(x,y,q+3));im.sur(degr([(0,'#ffc27a'),(.5,'#ff7ab0'),(1,'#8a3fd0')],(v+q)/(2*q)),disque(x,y,q));im.sur('#ffe8c4',an1*(v>=0))
    for x,y,k in((95,360,44),(560,48,34),(80,90,26)): etoile(im,x,y,k,'#ffffff',1)
    im.out('t11')
Q=[tokyo,foret,gateaux,dubai,egypte,recif,perou,paris,norvege,santorin,lune,galaxie]
for i in([int(a) for a in sys.argv[2:]] or range(12)): Q[i]()
