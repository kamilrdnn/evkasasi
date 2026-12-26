"""Bütçem kaynağını (apps/butcem/src.html) çevrimdışı çalışan tek dosyaya çevirir -> index.html
Gerekenler: node/npm (tailwindcss@3, chart.js, lucide otomatik kurulur).
Kullanım: python3 tools/build_butcem.py [cikti=index.html]"""
import os, re, subprocess, sys, shutil, tempfile
root = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
out = sys.argv[1] if len(sys.argv) > 1 else os.path.join(root, "index.html")
src = open(os.path.join(root, "apps/butcem/src.html"), encoding="utf-8").read()
hesap = open(os.path.join(root, "apps/butcem/hesap.js"), encoding="utf-8").read()
assert hesap.count("/*@@EKLER@@*/") == 1
hesap = hesap.replace("/*@@EKLER@@*/", open(os.path.join(root, "apps/butcem/ekler.js"), encoding="utf-8").read() + "\n" + open(os.path.join(root, "apps/butcem/ekler2.js"), encoding="utf-8").read())
extra = hesap + "\n" + open(os.path.join(root, "apps/butcem/extra.js"), encoding="utf-8").read()

def cut(pat, repl="", flags=re.S):
    global src
    n = len(re.findall(pat, src, flags)); assert n == 1, (n, pat)
    src = re.sub(pat, lambda m: repl, src, flags=flags)

# 1) CDN ve yazi tipi baglantilari
cut(r'\s*<!-- Google Fonts: Inter -->\s*<link rel="preconnect" href="https://fonts.googleapis.com">\s*<link rel="preconnect" href="https://fonts.gstatic.com" crossorigin>\s*<link href="https://fonts.googleapis.com/css2[^>]*>')
cut(r'<script src="https://cdn.tailwindcss.com"></script>', "@@TAILWIND@@")
cut(r'<script src="https://cdn.jsdelivr.net/npm/chart.js"></script>', "@@CHART@@")
cut(r'<script src="https://unpkg.com/lucide@latest"></script>', "@@LUCIDE@@")
m = re.search(r'<script>\s*tailwind\.config = \{.*?\n  </script>', src, re.S); assert m
cfg_js = m.group(0)
src = src.replace(cfg_js, "")
# 2) sifirlama dugmesi iki adimli
assert src.count('onclick="confirmResetData()"') == 1
src = src.replace('onclick="confirmResetData()"', 'onclick="resetAsk(this)"')
# 3) ek katman
assert src.count("</body>") == 1
src = src.replace("</body>", "@@PDFJS@@\n<script>\n" + extra + "\n</script>\n</body>")

# 4) tailwind derlemesi
work = os.environ.get("BUTCEM_BUILD", "/tmp/butcem_build"); os.makedirs(work, exist_ok=True)
if not os.path.isdir(os.path.join(work, "node_modules/tailwindcss")):
    subprocess.run(["npm", "init", "-y"], cwd=work, stdout=subprocess.DEVNULL, check=True)
    subprocess.run(["npm", "i", "tailwindcss@3.4.17", "chart.js@4.4.7", "lucide@0.468.0", "pdfjs-dist@3.11.174"], cwd=work, check=True, stdout=subprocess.DEVNULL)
open(os.path.join(work, "page.html"), "w", encoding="utf-8").write(src)
open(os.path.join(work, "tw.config.js"), "w").write("""module.exports={darkMode:'class',content:['./page.html'],theme:{extend:{fontFamily:{sans:['ui-sans-serif','system-ui','-apple-system','Segoe UI','Roboto','Helvetica Neue','Arial','sans-serif']},colors:{navy:{800:'#1E293B',900:'#0F172A',950:'#090E1A'},emerald:{400:'#34D399',500:'#10B981',600:'#059669'}}}}};""")
open(os.path.join(work, "in.css"), "w").write("@tailwind base;@tailwind components;@tailwind utilities;")
subprocess.run(["npx", "tailwindcss", "-c", "tw.config.js", "-i", "in.css", "-o", "out.css", "--minify"], cwd=work, check=True, stderr=subprocess.DEVNULL)
css = open(os.path.join(work, "out.css"), encoding="utf-8").read()
rd = lambda p: open(os.path.join(work, p), encoding="utf-8").read().replace("</script", "<\\/script")
src = src.replace("@@TAILWIND@@", "<style>" + css + "</style>")
src = src.replace("@@CHART@@", "<script>" + rd("node_modules/chart.js/dist/chart.umd.js") + "</script>")
src = src.replace("@@LUCIDE@@", "<script>" + rd("node_modules/lucide/dist/umd/lucide.min.js") + "</script>")
src = src.replace("@@PDFJS@@", '<script type="text/plain" id="pdfjs-lib">' + rd("node_modules/pdfjs-dist/build/pdf.min.js") + '</script><script type="text/plain" id="pdfjs-worker">' + rd("node_modules/pdfjs-dist/build/pdf.worker.min.js") + '</script>')
assert src.count('VER="__SURUM__"') == 1
open(out, "w", encoding="utf-8").write(src)
print("tamam", out, round(len(src) / 1024), "KB")
