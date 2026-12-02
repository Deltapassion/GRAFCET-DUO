import json, re, sys
LANGS=['en','es','pt','de','it','el','zh','ru','uk','ar','sq']
NUM=re.compile(r'\d+(?:[.,]\d+)?')
keys=json.load(open('i18n/_keys.json'))
ks=set(keys)
blocks=[b for b in open(sys.argv[1],encoding='utf-8').read().split('\n\n') if b.strip()]
src={l:open(f'i18n/src/{l}.txt',encoding='utf-8').read().rstrip('\n').split('\n') for l in LANGS}
added=0; bad=0
for b in blocks:
    d={}
    for line in b.strip().split('\n'):
        k,v=line.split(': ',1) if ': ' in line else (line.rstrip(':'), '')
        d[k]=v
    fr=d['fr']
    assert all(l in d for l in LANGS), fr
    conv = (lambda s: s) if '{}' in fr else (lambda s: NUM.sub('#', s))
    key=conv(fr)
    if key in ks: print('exists:', key); continue
    ok=True
    for l in LANGS:
        t=conv(d[l])
        if t.count('#')!=key.count('#') or t.count('{}')!=key.count('{}'): print('BAD', l, key, '|', t); ok=False; bad+=1
    if not ok: continue
    i=len(keys); keys.append(key); ks.add(key)
    for l in LANGS: src[l].append(f'{i}|{conv(d[l])}')
    added+=1
json.dump(keys, open('i18n/_keys.json','w',encoding='utf-8'), ensure_ascii=False, indent=0)
for l in LANGS: open(f'i18n/src/{l}.txt','w',encoding='utf-8').write('\n'.join(src[l])+'\n')
print('added', added, 'bad', bad, 'total', len(keys))
