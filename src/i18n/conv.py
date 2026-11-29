import json, sys, glob, os, re
keys=json.load(open('i18n/_keys.json'))
for f in sorted(glob.glob('i18n/src/*.txt')):
    l=os.path.basename(f)[:-4]; d={}; bad=[]
    for line in open(f, encoding='utf-8'):
        line=line.rstrip('\n')
        if not line.strip() or '|' not in line: continue
        i,t=line.split('|',1); i=int(i); k=keys[i]
        if k.count('#')!=t.count('#') or k.count('{}')!=t.count('{}'): bad.append((i,k,t))
        d[k]=t
    json.dump(d, open(f'i18n/{l}.json','w',encoding='utf-8'), ensure_ascii=False)
    print(l, len(d), 'bad', len(bad))
    for b in bad: print('   ', b)
