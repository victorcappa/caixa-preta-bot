"""Local, stylized 3D models authored from the supplied costume references.
No paid inference, projected photograph planes or flat character sprites.
"""
import bpy, math, os
from mathutils import Vector

ROOT=os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
OUT=os.path.join(ROOT,'public','intro-game-2','models')
PREVIEW=os.path.join(ROOT,'artifacts','intro-game-2-cast-local')
os.makedirs(OUT,exist_ok=True);os.makedirs(PREVIEW,exist_ok=True)

def material(name,color,rough=.55,metal=0):
    m=bpy.data.materials.new(name);m.diffuse_color=(*color,1);m.use_nodes=True
    node=m.node_tree.nodes.get('Principled BSDF');node.inputs['Base Color'].default_value=(*color,1)
    node.inputs['Roughness'].default_value=rough;node.inputs['Metallic'].default_value=metal
    return m

def finish(obj,name,mat):
    obj.name=name;obj.data.materials.append(mat)
    if obj.type=='MESH':
        for face in obj.data.polygons:face.use_smooth=True
    return obj

def ellipsoid(name,location,scale,mat,segments=20,rings=12):
    bpy.ops.mesh.primitive_uv_sphere_add(segments=segments,ring_count=rings,location=location)
    obj=bpy.context.object;obj.scale=scale
    return finish(obj,name,mat)

def segment(name,a,b,radius,mat,radius2=None):
    delta=Vector(b)-Vector(a)
    bpy.ops.mesh.primitive_cone_add(vertices=16,radius1=radius,radius2=radius if radius2 is None else radius2,depth=delta.length,location=(Vector(a)+Vector(b))/2)
    obj=bpy.context.object;obj.rotation_euler=delta.to_track_quat('Z','Y').to_euler()
    return finish(obj,name,mat)

def curve(name,points,radius,mat):
    data=bpy.data.curves.new(name,'CURVE');data.dimensions='3D';data.resolution_u=5;data.bevel_depth=radius;data.bevel_resolution=2
    spline=data.splines.new('BEZIER');spline.bezier_points.add(len(points)-1)
    for p,point in zip(spline.bezier_points,points):p.co=point;p.handle_left_type='AUTO';p.handle_right_type='AUTO'
    obj=bpy.data.objects.new(name,data);bpy.context.collection.objects.link(obj);obj.data.materials.append(mat)
    bpy.context.view_layer.objects.active=obj;obj.select_set(True);bpy.ops.object.convert(target='MESH');obj.select_set(False)
    return obj

def body(name,rings,mat,opening=0):
    vertices=[];faces=[];n=32;stride=n+1 if opening else n
    for z,rx,ry in rings:
        for i in range(stride):
            a=(-math.pi/2+opening+i/n*(math.pi*2-opening*2)) if opening else i/n*math.pi*2
            vertices.append((math.cos(a)*rx,math.sin(a)*ry,z))
    for r in range(len(rings)-1):
        for i in range(n):faces.append((r*stride+i,r*stride+(i+1)%stride,(r+1)*stride+(i+1)%stride,(r+1)*stride+i))
    if not opening:
        faces.append(tuple(range(n-1,-1,-1)));faces.append(tuple((len(rings)-1)*n+i for i in range(n)))
    mesh=bpy.data.meshes.new(name);mesh.from_pydata(vertices,[],faces);mesh.update()
    obj=bpy.data.objects.new(name,mesh);bpy.context.collection.objects.link(obj)
    return finish(obj,name,mat)

def face(skin,hair,female=False):
    eye=material('eye white',(.83,.81,.70));iris=material('brown eyes',(.10,.064,.04));black=material('eyeliner',(.018,.015,.022))
    lip=material('rose lips' if female else 'lips',(.54,.075,.12) if female else (.26,.13,.11))
    segment('neck',(0,0,1.52),(0,0,1.70),.063,skin)
    ellipsoid('face',(0,-.004,1.80),(.132 if female else .145,.108,.174),skin)
    ellipsoid('jaw',(0,-.018,1.705),(.095 if female else .117,.087,.075),skin)
    for side in [-1,1]:
        x=side*.051
        ellipsoid('ear',(side*.137,0,1.79),(.022,.018,.04),skin)
        ellipsoid('eye',(x,-.099,1.817),(.034,.016,.015),eye)
        ellipsoid('iris',(x,-.113,1.817),(.011,.006,.012),iris)
        ellipsoid('pupil',(x,-.118,1.817),(.005,.003,.008),black)
        curve('eyebrow',[(x-side*.028,-.101,1.853),(x,-.114,1.86),(x+side*.029,-.099,1.85)],.006,hair)
        if female:curve('eyeliner',[(x-side*.029,-.111,1.82),(x,-.118,1.832),(x+side*.035,-.106,1.825)],.003,black)
    ellipsoid('nose',(0,-.111,1.774),(.022 if female else .031,.041,.032),skin)
    ellipsoid('lower lip',(0,-.102,1.726),(.032 if female else .037,.011,.009),lip)
    curve('mouth',[(-.032,-.107,1.733),(0,-.115,1.731),(.032,-.107,1.733)],.004,lip)

def hands(side,wrist,skin):
    x,y,z=wrist
    ellipsoid('hand',(x,y,z-.034),(.028,.020,.052),skin)
    for i in range(4):
        finger=x+(i-1.5)*.012
        segment('finger',(finger,y-.006,z-.06),(finger+side*.006,y-.01,z-.10),.006,skin)

def boots_and_trousers(dark,skin,red=None):
    for side in [-1,1]:
        hip=(side*.10,0,1.09);knee=(side*.105,-.014,.62);ankle=(side*.10,0,.11)
        if red:
            ellipsoid('thigh',(side*.1,0,.94),(.078,.079,.22),skin)
            segment('tall red boot',ankle,(side*.106,0,.84),.044,red,.077)
            ellipsoid('boot knee',(side*.105,-.014,.65),(.064,.064,.12),red)
            ellipsoid('boot toe',(side*.1,-.09,.085),(.05,.13,.045),red)
            segment('fine heel',(side*.1,.045,.02),(side*.1,.045,.12),.015,dark)
        else:
            segment('trouser thigh',knee,hip,.079,dark,.093)
            segment('trouser shin',ankle,knee,.053,dark,.071)
            ellipsoid('shoe',(side*.10,-.075,.075),(.065,.14,.057),dark)

def geographer():
    skin=material('warm skin',(.69,.39,.26));red=material('red corset and boots',(.53,.008,.035),.38,.06)
    dark=material('shoe soles',(.025,.017,.025));hair=material('burgundy hair',(.14,.015,.038),.42)
    highlight=material('hair waves',(.27,.037,.063),.43);gold=material('corset eyelets',(.64,.39,.14),.3,.65)
    face(skin,hair,True);boots_and_trousers(dark,skin,red)
    body('corset',[(1.13,.165,.105),(1.2,.15,.10),(1.31,.115,.085),(1.43,.16,.105),(1.51,.19,.11),(1.55,.17,.105)],red)
    body('red costume briefs',[(1.025,.063,.055),(1.09,.15,.10),(1.15,.165,.105)],red)
    ellipsoid('shoulders',(0,0,1.52),(.22,.105,.075),skin)
    # The top of the corset covers the torso, with shoulder skin above it.
    ellipsoid('corset front left',(-.08,-.055,1.49),(.085,.06,.065),red)
    ellipsoid('corset front right',(.08,-.055,1.49),(.085,.06,.065),red)
    for i in range(6):
        z=1.19+i*.052
        for side in [-1,1]:ellipsoid('metal eyelet',(side*.026,-.112,z),(.005,.005,.005),gold,12,8)
        curve('corset lacing',[(-.022,-.119,z),(.022,-.119,z+.04)],.0025,gold)
    for side in [-1,1]:
        shoulder=(side*.20,0,1.50);elbow=(side*.275,-.015,1.28);wrist=(side*.17,-.11,1.15) if side==1 else (side*.24,-.02,1.02)
        ellipsoid('shoulder',shoulder,(.065,.065,.072),skin)
        segment('upper arm',shoulder,elbow,.046,skin,.035);ellipsoid('elbow',elbow,(.037,.037,.04),skin)
        segment('forearm',elbow,wrist,.034,skin,.024);hands(side,wrist,skin)
        ellipsoid('earring',(side*.143,-.008,1.75),(.012,.008,.025),gold,12,8)
    ellipsoid('hair crown',(0,.028,1.92),(.142,.10,.086),hair)
    for side in [-1,1]:
        for j in range(6):
            x=side*(.105+j*.014);y=.025+(j%3)*.027
            points=[(side*.07,y,1.975),(x,y-.015,1.91),(x+side*.025,y-.018,1.81),(x,y-.015,1.72),(x+side*.026,y-.01,1.60),(x-side*.007,y-.015,1.45),(x+side*.015,y,1.34)]
            curve('long wavy hair',points,.019+(j%2)*.004,hair if j%2 else highlight)

def elisa(white):
    skin=material('dark warm skin',(.28,.135,.078));hair=material('black hair',(.014,.012,.017),.72)
    beard=material('beard',(.026,.017,.018));red=material('red coat and scarf',(.57,.008,.026),.52)
    coat=material('cream striped robe',(.83,.81,.72)) if white else red
    shirt=material('white shirt',(.86,.85,.78));dark=material('navy trousers and tie',(.018,.028,.041))
    face(skin,hair);boots_and_trousers(dark,skin)
    body('long coat',[(.68,.22,.13),(.83,.23,.14),(1.04,.20,.135),(1.28,.19,.13),(1.49,.25,.14),(1.54,.20,.12)],coat,.3 if white else .55)
    bpy.ops.mesh.primitive_cube_add(size=2,location=(0,-.134,1.32));panel=bpy.context.object;panel.scale=(.088,.014,.22);finish(panel,'shirt front',shirt)
    curve('black necktie',[(0,-.156,1.54),(0,-.159,1.45),(0,-.158,1.16)],.016,dark)
    for side in [-1,1]:
        shoulder=(side*.23,0,1.49);elbow=(side*.28,-.005,1.20);wrist=(side*.27,-.035,.94)
        segment('coat upper sleeve',shoulder,elbow,.076,coat,.069)
        segment('coat lower sleeve',elbow,wrist,.070,coat,.058);hands(side,wrist,skin)
        curve('red lapel',[(side*.18,-.135,1.54),(side*.10,-.158,1.39),(side*.025,-.162,1.18)],.033,red)
    if white:
        for x in [-.185,-.135,.135,.185]:
            curve('robe red stripe',[(x,-.145,.71),(x,-.15,1.15),(x,-.145,1.45)],.007,red)
            curve('robe dark stripe',[(x+.017,-.145,.71),(x+.017,-.152,1.15),(x+.017,-.145,1.45)],.004,dark)
        curve('long red scarf',[(-.025,-.17,1.2),(-.035,-.17,.78)],.033,red)
        for side in [-1,1]:
            for z in [.99,1.1,1.2,1.34]:curve('sleeve stripe',[(side*.23,-.06,z),(side*.29,-.07,z),(side*.34,-.035,z)],.006,red)
        # The angular high-top is deliberately different from the taller actor's locs.
        mesh=bpy.data.meshes.new('angular high top');mesh.from_pydata([(-.13,-.075,1.91),(.13,-.075,1.91),(.13,.09,1.91),(-.13,.09,1.91),(-.13,-.075,2.025),(.13,-.075,2.065),(.13,.09,2.065),(-.13,.09,2.025)],[],[(0,1,2,3),(4,7,6,5),(0,4,5,1),(1,5,6,2),(2,6,7,3),(3,7,4,0)]);mesh.update()
        obj=bpy.data.objects.new('angular 1990s high top',mesh);bpy.context.collection.objects.link(obj);obj.data.materials.append(hair)
        ellipsoid('short chin beard',(0,-.072,1.67),(.082,.04,.04),beard)
    else:
        ellipsoid('full beard',(0,-.035,1.682),(.116,.09,.069),beard)
        for i in range(14):
            a=i/14*math.pi*2
            curve('long loc',[(math.cos(a)*.12,math.sin(a)*.08,1.92),(math.cos(a)*.13,.055+math.sin(a)*.05,2.01),(.035,.13,2.07),(.08+math.cos(a)*.035,.14,2.10+math.sin(a)*.03)],.014,hair)
        ellipsoid('tied loc bun',(.06,.135,2.075),(.071,.065,.06),hair)
        for side in [-1,1]:curve('side loc',[(side*.12,0,1.94),(side*.14,.02,1.84),(side*.13,.035,1.72)],.014,hair)

def preview(path):
    scene=bpy.context.scene;scene.render.engine='CYCLES';scene.cycles.samples=12;scene.cycles.device='CPU'
    scene.render.resolution_x=512;scene.render.resolution_y=768;scene.render.resolution_percentage=100
    scene.world=bpy.data.worlds.new('studio');scene.world.use_nodes=True;scene.world.node_tree.nodes['Background'].inputs[0].default_value=(.045,.045,.045,1);scene.world.node_tree.nodes['Background'].inputs[1].default_value=.6
    scene.view_settings.view_transform='AgX'
    data=bpy.data.cameras.new('preview');data.type='ORTHO';data.ortho_scale=2.6
    camera=bpy.data.objects.new('preview',data);scene.collection.objects.link(camera);camera.location=(2,-5,2.0);target=Vector((0,0,1.05));camera.rotation_euler=(target-camera.location).to_track_quat('-Z','Y').to_euler();scene.camera=camera
    for name,xyz,energy in [('key',(-3,-4,5),450),('fill',(3,-2,3),250)]:
        light=bpy.data.lights.new(name,'AREA');light.energy=energy;light.size=4;obj=bpy.data.objects.new(name,light);scene.collection.objects.link(obj);obj.location=xyz;obj.rotation_euler=(target-obj.location).to_track_quat('-Z','Y').to_euler()
    scene.render.filepath=path;bpy.ops.render.render(write_still=True)

for key,label,scale in [('geografa','Geógrafa',.98),('elisa-branco','Elisa',.94),('elisa-vermelho','Elisa',1.055)]:
    bpy.ops.wm.read_factory_settings(use_empty=True)
    if key=='geografa':geographer()
    else:elisa(key=='elisa-branco')
    objects=list(bpy.context.scene.objects)
    root=bpy.data.objects.new(label,None);bpy.context.collection.objects.link(root)
    for obj in objects:obj.parent=root
    root.scale=(1,1,scale)
    root['reference']=f'assets/intro-game-2/references/{key}.png'
    root['method']='Local stylized modeling from supplied photo; not photogrammetry or AI reconstruction.'
    bpy.ops.export_scene.gltf(filepath=os.path.join(OUT,key+'.glb'),export_format='GLB',export_yup=True,export_apply=True,export_cameras=False,export_lights=False)
    preview(os.path.join(PREVIEW,key+'.png'))
    print('CAST_MODEL_READY:'+key,flush=True)
