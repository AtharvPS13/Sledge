"""Rebuild Alpine Express in Blender 4.3. Coordinates below are right, up, forward."""
from base64 import b64encode
from math import sin, cos, pi
from pathlib import Path
import json
import struct
import bpy
from mathutils import Vector

out = Path('test-results/alpine/masters')
out.mkdir(parents=True, exist_ok=True)
bpy.ops.wm.read_factory_settings(use_empty=True)
scene = bpy.context.scene
models, paints = {}, {}
red, wine, wool, gold, leather = 0xbd392e, 0x86262b, 0xffebce, 0xf3af43, 0x633331
teal, scarf, fur, cream, skin = 0x1b6367, 0xf24b29, 0xb65b30, 0xffdaac, 0xfaad74
ink, boot, brass, coal, light = 0x20273f, 0x472c29, 0xbc7324, 0x32334a, 0xffce70
sides = (-1, 1)

def part(name, pivot=(0, 0, 0)):
    global vertices, faces, colors, origin, label
    vertices, faces, colors, origin, label = [], [], [], Vector(pivot), name

def loft(color, rings, n=10, square=False):
    """Sweep elliptical sections normal to the centreline."""
    rows = []
    for i, (x, y, z, a, b) in enumerate(rings):
        p = Vector((x,y,z))
        axis = (Vector(rings[min(i+1,len(rings)-1)][:3]) - Vector(rings[max(0,i-1)][:3])).normalized()
        if i == 0:
            v = Vector((0,0,1)) if abs(axis.z) < .9 else Vector((0,1,0))
        u = axis.cross(v).normalized()
        v = u.cross(axis).normalized()
        row = []
        for j in range(n):
            t = (j + .5) * 2*pi/n
            c, s = cos(t), sin(t)
            if square:
                m = max(abs(c),abs(s))
                c, s = c/m, s/m
            row.append(len(vertices))
            vertices.append(p + a*c*u + b*s*v - origin)
        rows.append(row)
    faces.extend([rows[0], rows[-1][::-1]])
    for prev, row in zip(rows, rows[1:]):
        for j in range(n):
            faces.append((prev[j-1],row[j-1],row[j],prev[j]))
    colors.extend([color]*(len(faces)-len(colors)))

def ball(color,x,y,z,w,h,d,n=10):
    loft(color,[(x,y+h*sin(t),z,w*cos(t),d*cos(t)) for t in (-1.46,-.98,-.46,0,.46,.98,1.46)],n)

def rod(color,a,b,r,t=None,n=8):
    loft(color,[(*a,r,r),(*b,t or r,t or r)],n)

def block(color,x,y,z,w,h,d):
    loft(color,[(x,y+h*i,z,w*k,d*k) for i,k in [(-.5,.45),(-.42,.5),(.42,.5),(.5,.45)]],4,True)

def xyz(v):
    return v.x,v.z,v.y

def save():
    mesh = bpy.data.meshes.new(label)
    mesh.from_pydata([xyz(v) for v in vertices], [], [face[::-1] for face in faces])
    assert not mesh.validate()
    obj = bpy.data.objects.new(label,mesh)
    scene.collection.objects.link(obj)
    obj.location = xyz(origin)
    palette = list(dict.fromkeys(colors))
    for c in palette:
        if c not in paints:
            mat = bpy.data.materials.new(f'Paint {c:06x}')
            mat.diffuse_color = [((c>>s & 255)/255)**2.2 for s in (16,8,0)] + [1]
            mat.roughness = .81
            paints[c] = mat
        mesh.materials.append(paints[c])
    for face,c in zip(mesh.polygons,colors):
        face.material_index = palette.index(c)
    mesh.calc_loop_triangles()
    # Millimetres, indexed faces and flat-shaded paint. One upload per moving part.
    data = bytearray()
    for v in mesh.vertices:
        data.extend(struct.pack('<3h',*(round(x*1000) for x in xyz(v.co))))
    for tri in mesh.loop_triangles:
        normal = Vector(xyz(tri.normal))
        shade = .82 + normal.dot(Vector((.21,.28,-.085)))
        c = palette[tri.material_index]
        data.extend(struct.pack('<3H4B',*tri.vertices, *(min(255,round((c>>s & 255)*shade)) for s in (16,8,0)), 255 if c==light else 104))
    models[label] = [list(origin), len(vertices), b64encode(data).decode()]
    return obj

def export(name, start):
    bpy.ops.object.select_all(action='DESELECT')
    root = bpy.data.objects.new(name,None)
    scene.collection.objects.link(root)
    root.select_set(True)
    for key in list(models)[start:]:
        obj = bpy.data.objects[key]
        obj.parent = root
        obj.select_set(True)
    bpy.ops.export_scene.gltf(filepath=str((out/(name+'.glb')).resolve()),use_selection=True,export_format='GLB')

part('santa')
block(wine,0,.32,0,1.16,.13,1.35)
for s in sides:
    x = s*.51
    loft(gold,[(x,y,z,.045,.055) for y,z in [(.22,-.92),(.08,-.77),(.06,.76),(.12,.96),(.28,1.04),(.39,.99),(.41,.9),(.35,.85)]])
    for z in (-.54,.55): rod(brass,(x,.07,z),(x,.32,z*.8),.052)
    rod(gold,(x,.1,.76),(x,.99,.53),.043)
    ball(boot,s*.29,.49,.53,.21,.14,.28)
ball(red,0,.86,0,.655,.59,.56,16)
loft(wool,[(0,.57,0,.6,.52),(0,.69,0,.65,.56)],16)
ball(wool,0,1.46,.05,.49,.43,.46,14)
ball(skin,0,1.52,.21,.405,.32,.35,14)
for s in sides:
    rod(red,(s*.36,1.2,.02),(s*.62,.99,.38),.19,.15)
    rod(wool,(s*.62,.99,.35),(s*.56,.96,.47),.165)
    ball(wine,s*.51,.94,.53,.146,.13,.135)
    ball(ink,s*.174,1.55,.515,.029,.043,.03)
    ball(wool,s*.177,1.63,.5,.11,.047,.041)
    for j in range(4):
        ball(wool,s*j*.114,1.14+.022*j*j,.48-j*j*.018,.16,.18,.15)
    ball(wool,s*.119,1.345,.575,.167,.081,.075)
ball(0xee8056,0,1.445,.585,.107,.094,.083)
loft(red,[(0,1.7,0,.49,.46),(-.05,1.93,0,.405,.38),(-.22,2.09,0,.26,.28),(-.48,2.14,0,.15,.19),(-.79,1.99,0,.052,.064)],14)
loft(wool,[(0,1.66,0,.51,.468),(0,1.71,0,.54,.49),(0,1.84,0,.49,.45)],16)
rod(leather,(.43,1.33,-.18),(-.39,.81,-.61),.065)
save()
part('pompom',(-.79,1.99,0))
ball(wool,-.84,1.91,0,.181,.18,.18)
save()
part('bag',(-.31,1.03,-.48))
block(leather,-.33,.77,-.56,.75,.5,.31)
block(0x883932,-.33,.884,-.723,.71,.24,.055)
for s in sides: ball(gold,-.33+s*.25,.8,-.76,.035,.035,.02)
save()
export('Father Christmas',0)

part('elf')
loft(0xe3974b,[(0,y,z,w,.061) for y,z,w in [(.19,-.94,.14),(.08,-.76,.3),(.062,0,.32),(.08,.76,.31),(.24,.99,.15)]],12)
for s in sides:
    z = s*.38
    ball(boot,0,.217,z,.24,.113,.15)
    rod(fur,(0,.25,z),(.17*s,.44,z),.104,.127)
    rod(boot,(.17*s,.44,z),(0,.62,z*.4),.14)
loft(teal,[(0,.54,0,.4,.37),(0,.73,0,.39,.36),(.04,1.04,.09,.29,.28)])
loft(wool,[(0,.54,0,.42,.38),(0,.63,0,.407,.38)])
ball(boot,.04,1.31,.11,.39,.38,.37)
ball(skin,.04,1.3,.24,.365,.332,.325)
for s in sides:
    rod(teal,(s*.22,.97,0),(s*.54,.68,.03),.143,.094)
    rod(wool,(s*.51,.71,.03),(s*.592,.63,.03),.12)
    ball(wine,s*.66,.573,.03,.13,.113,.103)
    rod(skin,(s*.34,1.27,.15),(s*.632,1.51,.08),.129,.008)
    ball(boot,.04+s*.148,1.343,.534,.029,.048,.023)
    ball(0xff8957,.04+s*.221,1.265,.484,.052,.032,.025)
    rod(leather,(.04,1.17,.54),(.04+s*.08,1.202,.53),.01)
ball(skin,.04,1.26,.566,.055,.046,.055)
ball(scarf,0,1.047,.012,.38,.119,.36)
loft(teal,[(.06,1.46,.11,.434,.392),(.01,1.66,.09,.36,.33),(-.12,1.9,.08,.25,.21),(-.42,2.03,.06,.139,.123),(-.7,1.89,.06,.012,.012)],12)
save()
part('scarf',(0,1.06,-.29))
loft(scarf,[(0,1.06,-.26,.093,.07),(-.32,1.04,-.53,.1,.055),(-.68,1.19,-.69,.12,.05),(-.93,1.16,-.74,.093,.041)])
for s in sides: rod(scarf,(-.86,1.16+s*.04,-.73),(-1.18,1.13+s*.146,-.86),.069,.012)
save()
export('Workshop elf',3)

part('deer')
ball(fur,0,.89,0,.361,.413,.76,14)
rod(fur,(0,1,.41),(0,1.68,.65),.29,.144)
rod(cream,(0,.91,.59),(0,1.62,.73),.142,.084)
ball(fur,0,1.68,.71,.234,.245,.304)
ball(cream,0,1.63,.936,.186,.129,.214)
ball(boot,0,1.69,1.097,.103,.068,.068)
for s in sides:
    ball(ink,s*.185,1.74,.845,.036,.045,.04)
    rod(fur,(s*.14,1.75,.66),(s*.474,1.92,.53),.109,.01)
    loft(0x79402a,[(s*x,y,z,r,r) for x,y,z,r in [(.11,1.82,.66,.053),(.265,2,.55,.057),(.49,2.1,.46,.052),(.59,2.31,.49,.038),(.576,2.47,.54,.007)]],7)
    for x,y in ((.25,2),(.47,2.1)):
        rod(0x8c512c,(s*x,y,.54),(s*(x-.085),y+.29,.67),.039,.005)
    ball(gold,s*.239,1.284,.525,.098,.095,.095)
for c,w,h in [(gold,.394,.41),(teal,.399,.33)]:
    loft(c,[(0,1.063,z,w*k,.268) for z,k in [(-h,.97),(0,1),(h,.98)]],14)
block(gold,0,1.33,0,.112,.03,.21)
ball(cream,0,1.011,-.688,.128,.173,.15)
save()
for s in sides:
    for j in sides:
        x,z = .19*s,.429*j
        part(('fore' if j>0 else 'hind')+str(s),(x,.84,z))
        rod(fur,(x,.88,z),(x,.431,z-.111),.149,.068)
        rod(fur,(x,.44,z-.111),(x,.135,z+.012),.073,.046)
        rod(cream,(x,.212,z-.019),(x,.103,z+.023),.059)
        rod(boot,(x,.14,z+.02),(x,.013,z+.055),.057,.082)
        save()
export('Reindeer',5)

part('mail')
block(ink,0,.54,0,3.02,.52,6.11)
block(red,0,1.75,0,3,2.12,6.09)
for y in (.82,1.41,2.63): block(gold,0,y,0,3.06,.062,6.08)
for s in sides:
    for j in range(6):
        z=(j-2.5)*.94
        block(ink,s*1.505,2,z,.064,1.03,.87)
        block(light,s*1.54,2,z,.04,.85,.72)
        block(brass,s*1.568,2,z,.02,.85,.042)
    for z in (-2,2): rod(ink,(s*1.15,.47,z),(s*1.46,.47,z),.39)
for z in (-2.98,0,2.98):
    loft(0xe9d6d0 if not z else leather,[(0,2.84,z+a,1.595,.257) for a in ((-2.96,2.96) if not z else (-.073,.073))],24)
save()
part('engine')
block(coal,0,.77,0,3,.48,5)
block(wine,0,1.89,1.46,2.86,2.21,2)
block(ink,0,3,1.46,3.16,.24,2.28)
rod(red,(0,1.71,.49),(0,1.71,-2.31),.956,n=24)
for z in (-2.34,-1.58,-.7,.24): rod(brass,(0,1.71,z),(0,1.71,z+.062),.981,n=24)
rod(coal,(0,1.71,-2.36),(0,1.71,-2.41),.863,n=24)
rod(gold,(0,1.71,-2.41),(0,1.71,-2.52),.374,n=16)
ball(light,0,1.71,-2.51,.294,.294,.08)
rod(coal,(0,2.45,-1.83),(0,3.41,-1.83),.238,.377)
for s in sides:
    block(light,s*1.43,2.22,1.43,.072,.93,1.31)
    block(light,s*.65,2.12,2.46,.91,.86,.082)
    for z in (-1.56,0,1.56):
        rod(ink,(s*1.01,.59,z),(s*1.433,.59,z),.547,n=16)
        rod(red,(s*1.433,.59,z),(s*1.481,.59,z),.439,n=16)
save()
part('span')
for s in sides:
    block(0x686078,s*4.67,1.58,0,.91,6.06,1.08)
    for j in range(10):
        a,b = j*pi/20,(j+1)*pi/20
        loft(0x878198 if j%2 else 0x7f788f,[(s*4.59*sin(t),2.25+3.35*cos(t),0,.52,.71) for t in (a,b)],4,True)
block(0x635c78,0,6.17,0,10.22,.68,1.32)
block(wool,0,6.54,0,10.24,.13,1.39)
save()
export('Viaduct and Express',10)

Path('apps/web/site/models.mjs').write_text('// Generated by scripts/alpine-art.py\nexport default '+json.dumps(models,indent=2)+'\n')
