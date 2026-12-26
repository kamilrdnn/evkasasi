import re,sys,shutil,os
out=sys.argv[1]; os.makedirs(out,exist_ok=True)
s=open("index.html",encoding="utf-8").read()
assert s.count('VER="__SURUM__"')==1
s=s.replace('VER="__SURUM__"','VER="web"')
meta='''<meta name="theme-color" content="#0f766e">
<meta name="apple-mobile-web-app-capable" content="yes"><meta name="mobile-web-app-capable" content="yes">
<meta name="apple-mobile-web-app-status-bar-style" content="default"><meta name="apple-mobile-web-app-title" content="@@AD@@">
<link rel="manifest" href="manifest.webmanifest"><link rel="apple-touch-icon" href="apple-touch-icon.png"><link rel="icon" href="icon-192.png">
'''
s=re.sub(r'<script type="text/plain" id="pdfjs-(lib|worker)">.*?</script>','',s,flags=re.S)  # web: pdf.js CDN'den
assert "<title>" in s
ad="Bütçem" if "<title>Bütçem" in s else "Ev Kasası"
meta=meta.replace("@@AD@@",ad)
s=s.replace("<title>",meta+"<title>",1)
tail='<script>if("serviceWorker"in navigator&&/^https?:$/.test(location.protocol))window.addEventListener("load",function(){navigator.serviceWorker.register("sw.js").catch(function(){})})</script></body>'
assert s.count("</body>")==1
s=s.replace("</body>",tail)
open(os.path.join(out,"index.html"),"w",encoding="utf-8").write(s)
for f in os.listdir("web"): shutil.copy(os.path.join("web",f),out)
print("ok",os.listdir(out))
# pages etkin
