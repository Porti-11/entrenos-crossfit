import re
t=open('template.html').read()
def put(tag,fn):
    global t
    s=open(fn).read()
    s=s.replace('</script','<\\/script')
    t=t.replace('/*%s*/'%tag,s)
put('CSS','style.css'); put('ENGINE','engine.js'); put('EX','ex.js'); put('APP','app.js')
open('index.html','w').write(t)
print(len(t),'bytes')
