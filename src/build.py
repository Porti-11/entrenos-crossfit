import re
t=open('template.html').read()
def put(tag,fn):
    global t
    s='\n'.join(open(f).read() for f in (fn if isinstance(fn,list) else [fn]))
    s=s.replace('</script','<\\/script')
    t=t.replace('/*%s*/'%tag,s)
put('CSS','style.css'); put('ENGINE','engine.js'); put('EX',['ex.js','catalogo.js','dib1.js', 'dib2.js', 'dib3.js', 'dib4.js', 'dib5.js', 'entradas.js', 'legal.js']); put('APP','app.js')
open('index.html','w').write(t)
print(len(t),'bytes')
