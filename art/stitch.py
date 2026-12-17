import glob, json, base64, io, sys
from PIL import Image
m=json.load(open('gem_map.json')); out={}
for k,v in m.items():
    if len(v)==1:
        im=Image.open(glob.glob(f'/tmp/claude-tool-results/*/*{v[0]}*')[0]).convert('RGB')
        if k.startswith(('npc_','b_')):
            import numpy as np
            a=np.array(im)[:-24,:-24]; m_=a.max(axis=2)>22
            ys,xs=np.where(m_); im=im.crop((0,0,int(xs.max())+1,int(ys.max())+1))
        bb=io.BytesIO(); im.save(bb,'PNG'); out[k]='data:image/png;base64,'+base64.b64encode(bb.getvalue()).decode(); continue
    a,b=v[0],v[1]
    if len(v)>2 and v[2]=='bing':
        from PIL import ImageDraw
        import numpy as np
        def load(x):
            I=Image.open(glob.glob(f'/tmp/claude-tool-results/*/*{x}*')[0]).convert('RGB')
            if I.size!=(715,863): I=I.resize((715,863), Image.LANCZOS)
            a=np.array(I)
            colmax=a[: a.shape[0]*2//3].max(axis=(0,2))
            w=I.width
            for x in range(50, I.width-10):
                if colmax[x:x+8].max() < 25: w=x; break
            rowmax=a[:, :w].max(axis=(1,2)); h=I.height
            for y in range(50, I.height-5):
                if rowmax[y:y+5].max() < 25: h=y; break
            h=min(h, I.height-24)
            return I.crop((0,0,w,h))
        A=load(a); B=load(b)
        bg=B.getpixel((B.width-250,8)); ImageDraw.Draw(B).rectangle((B.width-240,0,B.width,80),fill=bg)
        h=min(A.height,B.height); im=Image.new('RGB',(A.width+B.width,h)); im.paste(A,(0,0)); im.paste(B,(A.width,0))
        bb=io.BytesIO(); im.save(bb,'PNG'); out[k]='data:image/png;base64,'+base64.b64encode(bb.getvalue()).decode(); continue
    fa=glob.glob(f'/tmp/claude-tool-results/*/*{a}*')[0]; fb=glob.glob(f'/tmp/claude-tool-results/*/*{b}*')[0]
    A=Image.open(fa).convert('RGB'); B=Image.open(fb).convert('RGB')
    if A.width==715:
        h=804; W=715
    else:
        h=842 if A.height>=842 else 835; W=747
    A=A.crop((0,0,W,h)); B=B.crop((0,0,W,h))
    im=Image.new('RGB',(2*W,h)); im.paste(A,(0,0)); im.paste(B,(W,0))
    bb=io.BytesIO(); im.save(bb,'PNG'); out[k]='data:image/png;base64,'+base64.b64encode(bb.getvalue()).decode()
json.dump(out,open('art2.json','w')); print(len(out))
