# Builds a cast of clothed, rigged people -> people.blend (one collection per person)
import bpy,sys,glob,os,random
bpy.ops.wm.read_factory_settings(use_empty=True)
bpy.ops.preferences.addon_enable(module='bl_ext.user_default.mpfb')
from bl_ext.user_default.mpfb.services.humanservice import HumanService as H
D='/root/.config/blender/5.3/extensions/.user/user_default/mpfb/data/'
def mh(kind,n): return glob.glob(f'{D}{kind}/{n}/*.mhclo')[0]
M,F=1.0,0.0
af=dict(asian=0,caucasian=0,african=1); ca=dict(asian=0,caucasian=1,african=0)
# name, gender, age, race, weight, height, skin, clothes, hair, tint(jacket multiply)
S=[
('m1',M,.55,ca,.5,.6,'middleage_caucasian_male',['toigo_male_double-breasted_suit','shoes02','fedora01'],'short04',(.30,.27,.25)),
('m2',M,.5,af,.5,.65,'young_african_male',['toigo_male_suit_3','shoes02','fedora_cocked'],None,(.55,.42,.30)),
('m3',M,.7,ca,.7,.5,'middleage_caucasian_male',['toigo_male_suit_tie_and_jacket','shoes04','fedora01'],'short01',(.20,.21,.26)),
('m4',M,.5,af,.45,.6,'middleage_african_male',['toigo_suit_with_dinner_jacket','shoes02'],'short04',(.9,.9,.9)),
('m5',M,.45,ca,.45,.55,'young_caucasian_male',['male_elegantsuit01','shoes02'],'culturalibre_hair_02',(.45,.40,.36)),
('m6',M,.8,ca,.65,.45,'old_caucasian_male',['toigo_male_double-breasted_suit','shoes02','fedora_cocked'],None,(.62,.55,.45)),
('m7',M,.55,af,.55,.6,'middleage_african_male',['toigo_suit_with_jacket_and_bowtie','shoes02','jujube_newsboy_cap'],None,(.35,.30,.30)),
('m8',M,.5,ca,.5,.55,'young_caucasian_male2',['toigo_male_suit_3','shoes02','fedora01'],None,(.25,.28,.24)),
('f1',F,.5,ca,.45,.5,'young_caucasian_female',['toigo_keyhole_neck_dress','shoes06'],'toigo_curled_under_bob',(.75,.16,.12)),
('f2',F,.5,af,.5,.5,'young_african_female',['toigo_camisole_dress_with_full_skirt','shoes06'],'rehmanpolanski_hair_bun_brown',(.85,.70,.45)),
('f3',F,.6,ca,.5,.5,'middleage_caucasian_female',['toigo_female_double-breasted_suit','shoes06','aethelraed_unraed_cloche_hat'],'toigo_curled_under_bob',(.45,.30,.24)),
('f4',F,.5,ca,.45,.55,'young_caucasian_female2',['toigo_halter_dress_midi','shoes06'],'toigo_curled_under_bob',(.12,.20,.22)),
('f5',F,.5,af,.45,.5,'middleage_african_female',['toigo_female_suit_2','shoes06'],'culturalibre_hair_05',(.55,.20,.22)),
]
only=sys.argv[1:] 
for (n,g,age,race,w,h,skin,cl,hair,tint) in S:
    if only and n not in only: continue
    before=set(bpy.data.objects)
    b=H.create_human(macro_detail_dict=dict(gender=g,age=age,muscle=.55,weight=w,proportions=.6,height=h,cupsize=.5,firmness=.5,race=race))
    try: H.set_character_skin(glob.glob(f'{D}skins/{skin}/*.mhmat')[0],b,skin_type='MAKESKIN')
    except Exception as e: print('SKIN',n,e)
    rig=H.add_builtin_rig(b,'game_engine')
    H.add_mhclo_asset(mh('eyes','low-poly'),b,asset_type='Eyes',subdiv_levels=0)
    H.add_mhclo_asset(mh('eyebrows','eyebrow001' if g else 'eyebrow006'),b,asset_type='Eyebrows',subdiv_levels=0)
    if hair:
        h_=H.add_mhclo_asset(mh('hair',hair),b,asset_type='Hair',subdiv_levels=0); h_['part']='hair'; h_['set']='curled' in hair
    for c in cl:
        try: o=H.add_mhclo_asset(mh('clothes',c),b,subdiv_levels=1)
        except Exception as e: print('CLO',n,c,repr(e)[:200]); continue
        o['part']='shoe' if 'shoes' in c else ('hat' if any(k in c for k in('fedora','cap','hat')) else 'suit')
    col=bpy.data.collections.new('P_'+n); bpy.context.scene.collection.children.link(col)
    for o in set(bpy.data.objects)-before:
        for c in list(o.users_collection): c.objects.unlink(o)
        col.objects.link(o)
        o['tint']=tint
    col['rig']=rig.name; rig.name='RIG_'+n
    print('OK',n,[ (o.name,len(o.data.vertices)) for o in col.objects if o.type=='MESH'], [m.name+':'+m.type for m in b.modifiers], flush=True)
bpy.ops.wm.save_as_mainfile(filepath=os.path.abspath('people.blend'))
