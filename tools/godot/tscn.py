import re,sys,json,os
def parse_value(v):
    v=v.strip()
    m=re.match(r'^Vector2\(([-\d.e]+),\s*([-\d.e]+)\)$',v)
    if m: return [float(m.group(1)),float(m.group(2))]
    m=re.match(r'^ExtResource\("([^"]+)"\)$',v)
    if m: return {'ext':m.group(1)}
    m=re.match(r'^SubResource\("([^"]+)"\)$',v)
    if m: return {'sub':m.group(1)}
    if v in('true','false'): return v=='true'
    try: return float(v) if '.' in v or 'e' in v else int(v)
    except: pass
    if v.startswith('"') and v.endswith('"'): return v[1:-1]
    if v.startswith('&"'): return v[2:-1]
    return v
def parse_anims(txt,ext):
    anims=[]
    for block in re.finditer(r'\{\s*"frames":\s*\[(.*?)\],\s*"loop":\s*(true|false),\s*"name":\s*&"([^"]+)",\s*"speed":\s*([\d.]+)\s*\}',txt,re.S):
        frames=[]
        for f in re.finditer(r'\{\s*"duration":\s*([\d.]+),\s*"texture":\s*ExtResource\("([^"]+)"\)\s*\}',block.group(1),re.S):
            frames.append([ext.get(f.group(2),'?'),float(f.group(1))])
        anims.append({'name':block.group(3),'loop':block.group(2)=='true','fps':float(block.group(4)),'frames':frames})
    return anims
def parse(path):
    txt=open(path,encoding='utf-8').read()
    ext={}
    for m in re.finditer(r'\[ext_resource[^\]]*path="([^"]+)"[^\]]*id="([^"]+)"\]',txt): ext[m.group(2)]=m.group(1).replace('res://','')
    for m in re.finditer(r'\[ext_resource[^\]]*id="([^"]+)"[^\]]*path="([^"]+)"\]',txt): ext.setdefault(m.group(1),m.group(2).replace('res://',''))
    secs=re.split(r'\n(?=\[)',txt)
    subs={};nodes=[]
    for s in secs:
        head=s.split('\n',1)[0];body=s.split('\n',1)[1] if '\n' in s else ''
        if head.startswith('[sub_resource'):
            t=re.search(r'type="([^"]+)"',head).group(1);i=re.search(r'id="([^"]+)"',head).group(1)
            d={'type':t}
            if t=='SpriteFrames': d['anims']=parse_anims(body,ext)
            else:
                for line in body.split('\n'):
                    if ' = ' in line and not line.startswith('"'):
                        k,v=line.split(' = ',1);d[k.strip()]=parse_value(v)
            subs[i]=d
        elif head.startswith('[node'):
            n={'name':re.search(r'name="([^"]+)"',head).group(1)}
            t=re.search(r'type="([^"]+)"',head);n['type']=t.group(1) if t else None
            p=re.search(r'parent="([^"]+)"',head);n['parent']=p.group(1) if p else None
            ins=re.search(r'instance=ExtResource\("([^"]+)"\)',head)
            if ins:n['instance']=ext.get(ins.group(1))
            for line in body.split('\n'):
                if ' = ' in line:
                    k,v=line.split(' = ',1);val=parse_value(v)
                    if isinstance(val,dict) and 'ext' in val: val={'ext':ext.get(val['ext'])}
                    if isinstance(val,dict) and 'sub' in val: val=subs.get(val['sub'],val)
                    n[k.strip()]=val
            nodes.append(n)
    return {'nodes':nodes}
if __name__=='__main__':
    print(json.dumps(parse(sys.argv[1]),indent=1)[:int(sys.argv[2]) if len(sys.argv)>2 else 999999])
