// sketch.js: The map exactly as drawn on paper (pixel coords of the scanned sketch) plus the pixel-to-world conversion. No THREE, so map.js, mapview.js and map.html all share it.
// Scan frame: x runs left to right, y runs top to bottom. World: the sketch is stretched to fill the 100x100 town; sketch-top is +z (German end), sketch-bottom is -z (US base), sketch-right is -x.
const SKETCH={box:[105,213,830,672],
 // trench centre lines (axis-aligned bends). Ladder stars next to them are matched to the nearest trench wall.
 trenches:[[[334,255],[592,255]],[[148,256],[148,444],[283,444]],[[727,330],[727,515],[787,515],[787,612]],[[433,538],[433,640]]],
 // wooden plank bridges: centre of each (crossing whichever trench is under it)
 bridges:[[459,255],[148,349],[233,444],[727,415],[751,515],[780,575],[433,587]],
 // ladders: the blue stars ('e' = at the end of a trench). The last two are not in the sketch: that trench had none, so it would be a trap.
 ladders:[[152,248,'e'],[140,383],[164,383],[322,258,'e'],[602,250,'e'],[476,243],[470,263],[293,444,'e'],[725,325,'e'],[716,440],[741,440],[719,507],[795,517],[783,617,'e'],[434,534,'e'],[434,644,'e']],
 roads:[[[355,300],[355,515],[540,515]],[[533,292],[533,640]],[[533,292],[700,292]]],
 // buildings: [x0,y0,x1,y1,storeys]
 buildings:[[387,312,503,424,2],[558,322,614,375,1],[565,512,683,631,1]],
 // small gun house with a roof gun, ladder on its bottom wall
 gunhouse:{rect:[376,457,426,505],ladder:[401,505]},
 // big hills (centre, radii in px, height in metres). The bunker hill has the entrance corridor, gun room and firing window cut in.
 hills:[{c:[622,438],r:[52,52],h:1.7},{c:[243,573],r:[92,68],h:3.2,bunker:true}],
 bunker:{room:[237,544,250,603],corridor:[168,555,237,585]},
 guns:[[601,433,'hill'],[400,481,'roof']],
 cars:[[352,433,'v'],[503,518,'h']],
 // dirt and rubble walls for cover, as little polylines
 walls:[[[626,330],[626,360]],[[626,381],[626,413]],[[633,450],[633,472]],[[291,369],[291,398]],[[255,287],[276,310]],[[493,452],[493,486],[460,487]],[[374,544],[374,580]],[[340,610],[357,628]],[[519,566],[519,600]],[[703,585],[739,591]]],
 deadTrees:[[287,262],[230,282],[374,293],[504,232],[635,242],[723,288],[806,287],[674,359],[812,431],[177,511],[145,625],[300,523],[373,653],[574,489],[714,618],[760,639],[620,655],[815,656]],
 stumps:[[762,242],[758,331],[808,353],[496,290],[571,406],[703,439],[284,344],[221,368],[241,520],[126,540],[259,626],[326,588],[491,634],[507,562],[661,484],[751,556],[770,465]]};
const SKW={ox:467.5,oy:442.5,kx:100/725,kz:100/459,trenchW:3.4,trenchD:1.3};
const sk=(px,py)=>({x:(SKW.ox-px)*SKW.kx,z:(SKW.oy-py)*SKW.kz});
