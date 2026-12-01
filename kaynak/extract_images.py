import re,hashlib,base64,os,sys
src,out=sys.argv[1],sys.argv[2]
s=open(src,encoding='utf8').read()
os.makedirs('public/img',exist_ok=True)
new=0
def r(m):
    global new
    raw=base64.b64decode(m.group(2)); h=hashlib.sha256(raw).hexdigest()[:12]; fn=f'{h}.'+('webp' if m.group(1)=='webp' else 'jpg')
    p='public/img/'+fn
    if not os.path.exists(p): open(p,'wb').write(raw); new+=1
    return '/img/'+fn
s2=re.sub(r'data:image/(jpeg|webp);base64,([A-Za-z0-9+/=]+)',r,s)
open(out,'w',encoding='utf8').write(s2)
print('yeni görsel',new,'boyut',len(s2))
