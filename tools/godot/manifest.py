import sys,os,re,json
sys.path.insert(0,os.path.dirname(os.path.abspath(__file__)))
from tscn import parse
R=sys.argv[1]
P='age of war sprites/'
def rel(p):
    assert p.startswith(P),p
    return p[len(P):]
def seq(paths):
    # compress list of paths into pattern if sequential
    m=[re.match(r'^(.*?)(\d+)(\.png)$',p) for p in paths]
    if all(m) and len(set(x.group(1) for x in m))==1 and len(set(len(x.group(2)) for x in m))==1:
        nums=[int(x.group(2)) for x in m]
        if nums==list(range(nums[0],nums[0]+len(nums))):
            return [rel(m[0].group(1)),nums[0],len(nums),len(m[0].group(2))]
    return [rel(p) for p in paths]
def anims(node):
    out={}
    for a in node['sprite_frames']['anims']:
        fr=[f[0] for f in a['frames']]
        out[a['name']]={'fps':a['fps'],'loop':a['loop'],'f':seq(fr)}
        if not all(f[1]==1.0 for f in a['frames']): out[a['name']]['d']=[f[1] for f in a['frames']]
    return out
def nodes(path): return {n['name']:n for n in parse(os.path.join(R,path))['nodes']}
def gd(path): return re.sub(r"#[^\n]*","",open(os.path.join(R,path)).read())
def num(txt,key):
    m=re.search(r'\b'+key+r'\s*=\s*([-\d.]+)',txt);return float(m.group(1)) if m else None
def vec(txt,key):
    m=re.search(r'\b'+key+r'\s*=\s*Vector2\(([-\d.]+),\s*([-\d.]+)\)',txt);return [float(m.group(1)),float(m.group(2))] if m else None
AGES=['cave','knight','medival','miltary','future']
units={}
for a in AGES:
    for t in ['melee','range','tank']+(['super_soldier'] if a=='future' else []):
        base=f'units/{a}/{t}/{a}_{t}'
        n=nodes(base+'.tscn');g=gd(base+'.gd')
        spr=n['AnimatedSprite2D'];col=n['CollisionShape2D']
        u={'hp':num(g,'health'),'dmg':num(g,'damage'),'spd':num(g,'move_speed'),'rew':num(g,'money_die_reward'),
           'col':[col['shape']['size'][0],col['shape']['size'][1],col.get('position',[0,0])[1]],
           'sc':spr.get('scale',[.5,.5]),'anims':anims(spr),'shadow':n.get('Shadow',{}).get('scale',[.5,.5])}
        u['kind']='range' if 'RayCast2D_range' in n else 'melee'
        if u['kind']=='range':
            u['rm']=[n['RayCast2D_melee']['position'][1],n['RayCast2D_melee']['target_position'][0]]
            u['rr']=[n['RayCast2D_range']['position'][1],n['RayCast2D_range']['target_position'][0]]
            u['pos']={k:vec(g,'sprite_'+k+'_position') for k in ['die','idle','idle_attack','melee_attack','walk','walk_attack']}
            u['multi']='multiple_melee_attack_animations = true' in g
        else:
            u['ray']=[n['RayCast2D']['position'][1],n['RayCast2D']['target_position'][0]]
            u['pos']={k:vec(g,'sprite_'+k+'_position') for k in ['die','idle','attack','walk']}
            u['multi']='multiple_attack_animations = true' in g
        # sfx streams
        sfx={}
        for k,v in n.items():
            if v.get('type')=='AudioStreamPlayer2D' and isinstance(v.get('stream'),dict) and v['stream'].get('ext'):
                sfx[k]=rel(v['stream']['ext'])
        u['sfx']=sfx
        m=re.search(r'custom_death_sfx = "res://([^"]+)"',g)
        if m:u['dieSfx']=rel(m.group(1))
        # damage / sound frames per function
        fr={}
        for fn in ['attack_state','idle_attack_state','melee_attack_state','walk_attack_state']:
            mm=re.search(r'func '+fn+r'\(.*?\):(.*?)(?=\nfunc |\Z)',g,re.S)
            if not mm: continue
            body=mm.group(1);cur_anim=None;ent=[]
            lines=body.split('\n')
            for i,l in enumerate(lines):
                ma=re.search(r'get_animation\(\) == "([^"]+)"',l)
                if ma: cur_anim=ma.group(1)
                if re.match(r'\s*else:',l) and cur_anim=='attack_1': cur_anim='attack_2'
                mf=re.search(r'frame == (\d+)',l)
                if mf:
                    nxt='\n'.join(lines[i+1:i+3])
                    kind='dmg' if 'do_damage' in lines[i+1] else ('sfx' if '.play()' in nxt else '?')
                    snd=re.search(r'(\$sfx/\w+|\w+_sfx)\.play\(\)',nxt)
                    ray='r' if 'RayCast2D_range' in lines[i+1] else 'm'
                    ent.append({'f':int(mf.group(1)),'k':kind,'a':cur_anim,'s':snd.group(1).replace('$sfx/','') if snd else None,'r':ray})
            fr[fn]=ent
        u['frames']=fr
        units[f'{a}_{t}']=u
turrets={}
for a in AGES:
    for i in [1,2,3]:
        n=nodes(f'bases/{a}_turret_{i}.tscn');g=gd(f'bases/{a}_turret_{i}.gd')
        spr=n['AnimatedSprite2D'];rng=n['CollisionShape2D']
        t={'dmg':num(g,'projectile_damge'),'spd':num(g,'projectile_speed'),'sf':num(g,'spawn_projectile_frame'),'sf2':num(g,'spawn_projectile_frame2'),
           'af':num(g,'play_audio_frame'),'af2':num(g,'play_audio_frame2'),'off':vec(g,'offset') or [0,0],
           'noRot':'no_rotation = true' in g,'pRot':'projectile_rotation = true' in g,'offspring':'spawn_projectile_offspring = true' in g,
           'expl':'spawn_explosion_effect = true' in g,'rep':'play_audio_repeated = true' in g,
           'tex':rel(re.search(r'projectile_texture = load\("res://([^"]+)"\)',g).group(1)),
           'offTex':(lambda m: rel(m.group(1)) if m else None)(re.search(r'offspring_texture = load\("res://([^"]+)"\)',g)),
           'sc':spr.get('scale',[.5,.5]),'aoff':spr.get('offset',[0,0]),'anims':anims(spr)}
        sh=rng['shape']
        t['range']={'r':sh['radius']} if sh['type']=='CircleShape2D' else {'rect':[*rng.get('position',[0,0]),*sh['size']]}
        for k,v in n.items():
            if v.get('type')=='AudioStreamPlayer2D' and isinstance(v.get('stream'),dict) and v['stream'].get('ext'): t['sfx']=rel(v['stream']['ext'])
        turrets[f'{a}_{i}']=t
json.dump({'units':units,'turrets':turrets},open(sys.argv[2],'w'),separators=(',',':'))
print(len(units),len(turrets),os.path.getsize(sys.argv[2]))
fx={}
for key,path,node in [('explosion','effects/explosion_effect.tscn','explosion_effect'),('fire','effects/fire_effect.tscn','fire_effect'),
  ('caveSp','cave_special_projectile.tscn','Sprite2D'),('arrowSp','arrow_special_projectile.tscn','Sprite2D'),('plane','miltary_special_plane.tscn','AnimatedSprite2D'),('laser','future_special_laser.tscn','AnimatedSprite2D')]:
    n=nodes(path)[node];a=anims(n);fx[key]={'anims':a,'pos':n.get('position',[0,0]),'sc':n.get('scale',[1,1]),'off':n.get('offset',[0,0]),'rot':n.get('rotation',0)}
D=json.load(open(sys.argv[2]));D['fx']=fx
AG=AGES
D['img']={'bg':'bg/background.png','shadow':'effects/shadow.png','heal':'effects/heal/medival_special_heal.png','bomb':'effects/miltary_special_plane_bomb.png','fireTrail':'effects/fire_trail.png',
 'ui_grad':'ui/top_ui_gradient.png','ui_left':'ui/top_ui_bg_left.png','ui_right':'ui/top_ui_bg_right.png','ui_root':'ui/root_ui.png','coin':'ui/coin.png','line':'ui/black_line.png','box':'ui/black_outline_box.png','sell':'ui/sell.png','cancel':'ui/cancel_button0002.png'}
for i,a in enumerate(AG):
    for k,f in [('base','base/base.png'),('tb','tower_base/base_tower_bottom.png'),('tp','tower_part/base_tower_part.png'),('tt','tower_top/base_tower_top.png')]:
        D['img'][f'{k}_{a}']=f'bases/{a}/{f}'
    D['img'][f'ui_units_{i}']=f'ui/units_buttons000{i+1}.png';D['img'][f'ui_tur_{i}']=f'ui/all_turret_UI000{i+1}.png';D['img'][f'ui_sp_{i}']=f'ui/special_buttons000{i+1}.png'
projs=set()
for t in D['turrets'].values():
    projs.add(t['tex'])
    if t['offTex']:projs.add(t['offTex'])
for p in sorted(projs):D['img']['p:'+p]=p
D['audio']=sorted(set(['audio/music/Glorious Morning.mp3']+['audio/sfx/'+f for f in os.listdir(os.path.join(R,P,'audio/sfx')) if f.endswith('.mp3')]))
json.dump(D,open(sys.argv[2],'w'),separators=(',',':'))
print('fx',list(fx),len(D['img']),len(D['audio']),os.path.getsize(sys.argv[2]))
