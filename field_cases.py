"""Fictional field cases. Each record drives the lesson, exported data and SPARQL check."""
from zipfile import ZipFile, ZipInfo, ZIP_DEFLATED
from rdflib import Graph, URIRef

cases = [
 dict(key="maritime",number="01", title="Shipping",area="Maritime transport", image="harbor",size=(1983,793),
      alt="Illustrative view of a vessel carrying freight under a suspension bridge",
      pins=[("ont00001099",80.1,34,14),("ont00000440",72,88,15),("ont00000556",58,79.5,17)],
      toggle="the verified location",
      short="A shipping report names a vessel and a channel. What can the report tell us about the vessel’s location?",
      titlelong="A vessel and a reported location",
      question="Where was the ship?",
      teaser="A port report mentions a ship and a channel. Does that put the ship there?",
      observation="A port report discusses a vessel and the North Channel. A separate, verified position record places the vessel in that channel at one point during its voyage.",
      record="Report 5 mentions Vessel 9 and the North Channel. The exercise stipulates the vessel’s presence in the channel independently of that report.",
      finding="The port report alone leaves the vessel’s location open. A separate position record supports the third assertion in the table, which places Vessel 9 in the North Channel.",
      limit="The report could describe a proposed route. Even one confirmed position in the channel would leave open whether the vessel passed all the way through it.",
      context="The channel here is a geospatial region. The BFO relation located in states that the vessel was there at some time. For a time-stamped track, retain the positions, times and reference system of the source records.",
      lookup="Which reported vessel also has an asserted location in the North Channel?",
      types={"report5":["ont00002043"],"vessel9":["ont00000440"],"northChannel":["ont00000472"]},
      labels={"report5":"Report 5","vessel9":"Vessel 9","northChannel":"North Channel"},
      edges=[("report5","ont00001808","vessel9"),("report5","ont00001808","northChannel"),("vessel9","BFO_0000171","northChannel")],
      query="""SELECT ?vessel WHERE {
  ex:report5 cco:ont00001808 ?vessel, ex:northChannel .
  ?vessel a cco:ont00000440 ;
          bfo:BFO_0000171 ex:northChannel .
}""",result=["vessel9"],related=["ont00000904","ont00000469","ont00000373"],tutorial="geospatial-tracking",project="ogc-tb21-alignment"),
 dict(
    key="manufacturing", number="02", title="Manufacturing",
    area="Dimensional inspection", image="factory", size=(1983,793),
    alt="A machined steel shaft, a vernier caliper and a ball bearing on a machinist’s workbench",
    pins=[("ont00000249",70.2,61.7,14.5),("ont00000160",61.4,33,13),("ont00001370",86.5,84,14)],
    toggle="the length measurement link",
      short="A shop records the length and mass of a machined shaft. Both readings refer to the same part.",
    titlelong="One shaft, two measurements",
    question="Which reading gives the shaft’s length?",
    teaser="An inspector measures the length and mass of one shaft. Each reading describes a different quality.",
    observation="An inspector measures Shaft 7 with a vernier caliper and then weighs it on a balance. The inspection record lists two results for the same part.",
    record="Reading 7 measures the length of Shaft 7. Reading 8 measures its mass.",
    finding="Reading 7 gives the shaft’s length. Reading 8 gives its mass. To find the right reading, follow each measurement to the quality it describes, then follow that quality to the shaft.",
    limit="The shaft already had a length before the inspector picked up the caliper. A second inspection can produce a new reading even if the length stays the same.",
    context="Without the highlighted link, the graph still records the shaft’s length and the measurement of its mass. It no longer identifies which reading gives the length. The example leaves numerical values and units out of the query.",
    lookup="Which reading measures the length of Shaft 7?",
    types={"shaft7":["ont00000249"],"length7":["ont00000738"],"mass7":["ont00000614"],"reading7":["ont00001022"],"reading8":["ont00001022"]},
    labels={"shaft7":"Shaft 7","length7":"Overall length","mass7":"Mass of shaft","reading7":"Reading 7","reading8":"Reading 8"},
    edges=[("length7","BFO_0000197","shaft7"),("mass7","BFO_0000197","shaft7"),("reading8","ont00001983","mass7"),("reading7","ont00001983","length7")],
    query="""SELECT ?reading WHERE {
  ?reading a cco:ont00001022 ;
           cco:ont00001983 ?length .
  ?length a cco:ont00000738 ;
          bfo:BFO_0000197 ex:shaft7 .
}""",
    result=["reading7"], related=["ont00000345","ont00001100"],
    tutorial="measurements", project="igcv-mao"
),
 dict(
    key="clinical", number="03", title="Medical imaging", area="Healthcare",
    image="clinical", size=(1983,793),
    alt="An MRI scanner, a technologist and a monitor showing a cross section of the head",
    pins=[("ont00000771",76.7,33,13),("ont00001262",59.7,44,15),("ont00002068",83,77,15)],
    toggle="the print log entry",
      short="A radiologist reviews an MRI image on screen. A colleague with a printout needs to find the report for that image.",
    titlelong="One image on screen and on paper",
    question="Which report goes with the print?",
    teaser="A radiologist reviews an image on screen. A colleague needs to find the report from a print of the same image.",
    observation="A radiologist describes Image 8 in Report 12. The hospital’s print log confirms that Print 4 reproduces the same image the radiologist reviewed on Monitor 2.",
    record="Monitor 2 displayed Image 8. Print 4 carries the same image. Report 12 discusses Image 8.",
    finding="Report 12 discusses Image 8. The monitor and the print both carry that image. Following those links lets a reader retrieve the report from the print.",
    limit="One MRI study can contain many images. A shared study identifier alone would leave open which image the report discusses.",
    context="The example treats the print log as evidence that the image content is the same. The BFO relation “is carrier of” can hold for a monitor that displayed the image earlier. It leaves open what the monitor displays now.",
    lookup="Which report discusses the image on both Monitor 2 and Print 4?",
    types={"image8":["ont00002004"],"report12":["ont00002043"],"monitor2":["ont00002068"],"print4":["ont00000702"]},
    labels={"image8":"Image 8","report12":"Report 12","monitor2":"Monitor 2","print4":"Print 4"},
    edges=[("report12","ont00001808","image8"),("monitor2","BFO_0000101","image8"),("print4","BFO_0000101","image8")],
    query="""SELECT ?report WHERE {
  ex:monitor2 bfo:BFO_0000101 ?image .
  ex:print4 bfo:BFO_0000101 ?image .
  ?image a cco:ont00002004 .
  ?report a cco:ont00002043 ; cco:ont00001808 ?image .
}""",
    result=["report12"], related=["ont00000798","ont00001381"],
    tutorial="information", project="prov-cco"),
 dict(key="airlift", number="04", title="Airfield imagery", area="Imagery intelligence", image="air", size=(1774,887),
      alt="Illustrative overhead view of a transport aircraft parked beside a truck on an airfield apron",
      pins=[("ont00001043",74.5,41,17),("ont00000533",91.5,47.5,14),("ont00000606",84,85,14)],
      toggle="the identifier link",
      short="An overhead image shows a truck beside an aircraft. A separate report identifies the aircraft as AC-17.",
      titlelong="An aircraft in two records",
      question="Does the image establish a cargo transfer?",
      observation="An overhead image shows a parked aircraft and a truck. An analyst’s report identifies the aircraft as AC-17. The exercise assumes that the identification is correct.",
      record="Image 14 shows an aircraft and a truck on the apron. A separate report refers to the same aircraft by its local identifier, AC-17.",
      finding="No. The image shows the two vehicles together. Once an analyst establishes that the report concerns the same aircraft, a search for AC-17 can retrieve both records.",
      limit="Proximity alone does not establish that anyone loaded the aircraft or moved cargo. Keep the transfer out of the graph until a source supports it.",
      context="In this example AC-17 uniquely identifies one aircraft in the local register. Assigning both sources the same aircraft IRI records a judgment about identity. CCO does not make that judgment for the analyst.",
      lookup="Which image and report refer to the aircraft designated by AC-17?",
      types={"image14":["ont00002004"],"report7":["ont00002043"],"AC-17":["ont00000292"],"aircraft":["ont00001043"],"truck":["ont00000606"]},
      labels={"image14":"Image 14","report7":"Report 7","AC-17":"AC-17","aircraft":"Aircraft","truck":"Truck"},
      edges=[("image14","ont00001938","aircraft"),("image14","ont00001938","truck"),("report7","ont00001808","aircraft"),("AC-17","ont00001916","aircraft")],
      query="""SELECT ?image ?report WHERE {
  ex:AC-17 cco:ont00001916 ?aircraft .
  ?aircraft a cco:ont00001043 .
  ?image a cco:ont00002004 ; cco:ont00001938 ?aircraft .
  ?report a cco:ont00002043 ; cco:ont00001808 ?aircraft .
}""",result=["image14","report7"],related=["ont00000595","ont00000556","ont00000151"],tutorial="information",project="draft-imagery-domain"),
 dict(key="orbital",number="05",title="Satellite sensing",area="Earth observation", image="space",size=(1983,793),
      alt="Illustrative view of an imaging satellite with an optical camera and two solar arrays above Earth",
      pins=[("ont00000352",73,30,15),("ont00000199",61,49,17),("ont00000843",89,57,16)],
      toggle="the participation record",
      short="A collection log names a satellite. Instrument telemetry identifies the camera that collected the data.",
      titlelong="A satellite and its sensor",
      question="Which instrument did the sensing?",
      observation="A satellite carries a camera and a solar panel. Instrument telemetry confirms that the camera functioned as a sensor during collection 6.",
      record="Satellite 3 carries Camera 2 and Panel 1. During collection 6, the camera’s sensing function was realized.",
      finding="Camera 2 performed the sensing during collection 6. The camera is part of Satellite 3, and the collection process realizes the camera’s sensor function.",
      limit="A platform identifier alone cannot tell us which instrument collected data. The presence of a panel on the same satellite provides no evidence that the panel performed the sensing.",
      context="The collection is an automated sensing process. An analyst examining the resulting image performs a separate act of observation. Keeping these events distinct allows a record to identify both the instrument and the analyst.",
      lookup="Which sensor on Satellite 3 participated in collection 6?",
      types={"satellite3":["ont00000352"],"camera2":["ont00000199","ont00000569"],"panel1":["ont00000843"],"function2":["ont00001241"],"collection6":["ont00002075"]},
      labels={"satellite3":"Satellite 3","camera2":"Camera 2","panel1":"Panel 1","function2":"Sensing function","collection6":"Collection 6"},
      edges=[("satellite3","BFO_0000178","camera2"),("satellite3","BFO_0000178","panel1"),("camera2","BFO_0000196","function2"),("collection6","BFO_0000055","function2"),("collection6","BFO_0000057","camera2")],
      query="""SELECT ?sensor WHERE {
  ex:satellite3 bfo:BFO_0000178 ?sensor .
  ?sensor a cco:ont00000569 ;
          bfo:BFO_0000196 ?function .
  ex:collection6 bfo:BFO_0000057 ?sensor ;
                 bfo:BFO_0000055 ?function .
}""",result=["camera2"],related=["ont00000037","ont00000021","ont00002004"],tutorial="information",project="sosa-bfo")
]

def build_cases(out,terms,current):
    idx={row["id"]:row for row in terms}
    cco="https://www.commoncoreontologies.org/"
    bfo="http://purl.obolibrary.org/obo/"
    folder=out/"assets"/"cases"
    folder.mkdir(exist_ok=True)
    if current['version']!='2.2':
        raise ValueError('Recheck field case identifiers, queries and examples before retargeting the release.')
    def token(key,kind):
        t=idx[key]
        prefix,ns=('bfo',bfo) if key.startswith('BFO_') else ('cco',cco)
        if t.get('deprecated') or t['kind']!=kind or t['iri']!=ns+key:raise ValueError(key)
        return prefix+':'+key
    with ZipFile(folder/'CCO-field-cases.zip','w') as z:
        def add(filename,body):
            z.writestr(ZipInfo(filename),body.encode(),ZIP_DEFLATED)
        add('README.txt','Fictional CCO 2.2 examples. Each Turtle file is a standalone data graph. Run its matching SPARQL 1.1 query with simple graph matching, without inference. The query file states the expected result. No source reports, operational data or ontology releases are included.\n')
        for c in cases:
            key=c['key']
            for x,*coords in c['pins']:token(x,'Class')
            for x in c['related']:token(x,'Class')
            e='https://example.org/cco/'+key+'/'
            prefixes={'ex':e,'cco':cco,'bfo':bfo}
            ttl='# Fictional example for CCO 2.2\n'+''.join(f'@prefix {p}: <{v}> .\n' for p,v in prefixes.items())+'\n'
            for name,types in c['types'].items():
                classes=', '.join(token(t,'Class') for t in types)
                ttl+=f'ex:{name} a {classes} .\n'
            ttl+='\n'
            for a,rel,b in c['edges']:
                if a not in c['types'] or b not in c['types']:raise ValueError(key)
                ttl+=f'ex:{a} '+token(rel,'Object property')+f' ex:{b} .\n'
            q='# Expected row: '+'  '.join('ex:'+v for v in c['result'])+'\n'+''.join(f'PREFIX {p}: <{v}>\n' for p,v in prefixes.items())+'\n'+c['query']+'\n'
            g=Graph().parse(data=ttl,format='turtle')
            if [[str(x) for x in row] for row in g.query(q)]!=[[e+x for x in c['result']]]:raise ValueError('Unexpected SPARQL result '+key)
            a,rel,b=c['edges'][-1]
            g.remove((URIRef(e+a),URIRef(idx[rel]['iri']),URIRef(e+b)))
            if list(g.query(q)):raise ValueError('Evidence removal did not affect result '+key)
            c['ttl']=ttl;c['rq']=q
            c['used']=list(dict.fromkeys([x for arr in c['types'].values() for x in arr]+[r for _,r,_ in c['edges']]+[x for x,*_ in c['pins']]+c['related']))
            for ext,body in [('rq',q),('ttl',ttl)]:
                name=f'{key}.{ext}'
                add(name,body)
                (folder/name).write_text(body)
    return idx
