"""Illustrated lessons and their links to the term browser.

Each step gives a heading, then a sentence with one linked phrase, in the
same format as the module stories (identifier, before, phrase, after).
"""

cases = [
    dict(
        key="maritime", number="01", title="Shipping", area="Maritime transport",
        image="harbor", size=(1983, 793),
        alt="A vessel carrying freight under a suspension bridge",
        pins=[("ont00001099", 80.1, 34, 14), ("ont00000440", 72, 88, 15), ("ont00000556", 58, 79.5, 17)],
        short="A shipping report names a vessel and a channel. What can the report tell us about the vessel’s location?",
        titlelong="A vessel and a reported location",
        question="Where was the ship?",
        teaser="A port report mentions a ship and a channel. Does that put the ship there?",
        observation="A port report discusses Vessel 9 and the North Channel. A separate position record shows the ship’s outline at 08:15 against the channel boundaries.",
        finding="The position record places the whole ship inside the North Channel at 08:15. The port report alone could be describing a planned route.",
        limit="One position leaves the rest of the voyage open. The ship may have turned back before reaching the other end.",
        steps=[
            ("Describe the report", "ont00001808", "Report 5 ", "is about", " Vessel 9 and the North Channel. Link the report to each."),
            ("Record the location", "BFO_0000171", "Use the position record to say that Vessel 9 was ", "located in", " the North Channel at 08:15."),
            ("Keep the time", "ont00000904", "The location link alone leaves the time unspecified. To reconstruct the ship’s ", "track", ", keep the time of each position and the reference system for its coordinates."),
        ],
        classes=["ont00002043", "ont00000440", "ont00000472", "ont00000904", "ont00000469", "ont00000373"],
        relations=["ont00001808", "BFO_0000171"],
        tutorial="geospatial-tracking", project="ogc-tb21-alignment",
    ),
    dict(
        key="manufacturing", number="02", title="Manufacturing", area="Dimensional inspection",
        image="factory", size=(1983, 793),
        alt="A machined steel shaft, a vernier caliper and a ball bearing on a machinist’s workbench",
        pins=[("ont00000249", 70.2, 61.7, 14.5), ("ont00000160", 61.4, 33, 13), ("ont00001370", 86.5, 84, 14)],
        short="A shop records the length and mass of a machined shaft. Both readings refer to the same part.",
        titlelong="One shaft, two measurements",
        question="Which reading records the shaft’s length?",
        teaser="An inspector measures the length and mass of one shaft. Each reading describes a different quality.",
        observation="An inspector measures Shaft 7 from end to end with a vernier caliper and then weighs it on a balance. The report lists Reading 7 in millimeters and Reading 8 in grams.",
        finding="Reading 7 gives the shaft’s length. It comes from the caliper. Reading 8 gives the shaft’s mass and comes from the balance.",
        limit="The shaft had a length before the inspector picked up the caliper. Measuring it again can produce a new reading even if the length stays the same.",
        steps=[
            ("Identify the part", "ont00000249", "Use the same identifier for the ", "shaft", " throughout the report."),
            ("Describe its features", "ont00000738", "Record the shaft’s ", "length", " and mass separately. Both belong to Shaft 7."),
            ("Match each reading", "ont00001983", "Link ", "Reading 7 to length", " and Reading 8 to mass. A link to Shaft 7 alone would leave out what each reading describes."),
        ],
        classes=["ont00000249", "ont00000738", "ont00000614", "ont00001022", "ont00000345", "ont00001100"],
        relations=["BFO_0000197", "ont00001983"],
        tutorial="measurements", project="igcv-mao",
    ),
    dict(
        key="clinical", number="03", title="Medical imaging", area="Healthcare",
        image="clinical", size=(1983, 793),
        alt="An MRI scanner, a technologist and a monitor showing a cross section of the head",
        pins=[("ont00000771", 76.7, 33, 13), ("ont00001262", 59.7, 44, 15), ("ont00002068", 83, 77, 15)],
        short="A radiologist reviews an MRI image on screen. A colleague with a printout needs to find the report for that image.",
        titlelong="One image on screen and on paper",
        question="Which report goes with the print?",
        teaser="A radiologist reviews an image on screen. A colleague needs to find the report for a print of the same image.",
        observation="A radiologist reviews Image 8 on a monitor and describes it in Report 12. A colleague has a paper copy of the image. The hospital’s print log identifies it as Image 8.",
        finding="Report 12 describes the image listed in the print log. The colleague can find it by looking up Image 8, even if the report never mentions the printout.",
        limit="One MRI study can contain many images. A study identifier alone would leave open which image the report discusses.",
        steps=[
            ("Identify the image", "ont00002004", "Use the same identifier for ", "Image 8", " on screen and on paper."),
            ("Identify the screen and paper", "BFO_0000101", "Give the monitor and the printed sheet separate identifiers. Link both to ", "the image they carried", ", even if the monitor now displays something else."),
            ("Connect the report", "ont00001808", "Record that Report 12 ", "is about", " Image 8. A reader can now start with the print, find the image and follow it to the report."),
        ],
        classes=["ont00002004", "ont00002043", "ont00002068", "ont00000702", "ont00000798", "ont00001381"],
        relations=["ont00001808", "BFO_0000101"],
        tutorial="information", project="prov-cco",
    ),
    dict(
        key="airlift", number="04", title="Airfield imagery", area="Imagery intelligence",
        image="air", size=(1774, 887),
        alt="Overhead view of a transport aircraft parked beside a truck on an airfield apron",
        pins=[("ont00001043", 74.5, 41, 17), ("ont00000533", 91.5, 47.5, 14), ("ont00000606", 84, 85, 14)],
        short="An overhead image shows a truck beside an aircraft. A separate report identifies the aircraft as AC-17.",
        titlelong="An aircraft in two records",
        question="Does the image establish a cargo transfer?",
        teaser="An overhead image shows a truck beside an aircraft. An analyst needs to decide what to put in the report.",
        observation="Image 14 shows a truck beside a parked aircraft. An analyst confirms that the aircraft is the one listed as AC-17 in Report 7.",
        finding="No. The image shows where the vehicles were in relation to each other. They could have been parked together without anyone moving cargo.",
        limit="To record a transfer, look for evidence of the action itself, such as video showing a crew moving cargo from the truck into the aircraft.",
        steps=[
            ("Describe the image", "ont00001938", "Record that Image 14 ", "shows", " two vehicles. Link it to the truck and to the aircraft."),
            ("Connect the report", "ont00001808", "The analyst confirms that Report 7 ", "is about", " the same aircraft. Use one entry for that aircraft across both records."),
            ("Add the identifier", "ont00001916", "In the local register, AC-17 ", "identifies", " that aircraft. The image and the report each have their own identifiers."),
        ],
        classes=["ont00002004", "ont00002043", "ont00000292", "ont00001043", "ont00000606", "ont00000595", "ont00000556", "ont00000151"],
        relations=["ont00001938", "ont00001808", "ont00001916"],
        tutorial="information", project="draft-imagery-domain",
    ),
    dict(
        key="orbital", number="05", title="Satellite sensing", area="Earth observation",
        image="space", size=(1983, 793),
        alt="An imaging satellite with an optical camera and two solar arrays above Earth",
        pins=[("ont00000352", 73, 30, 15), ("ont00000199", 61, 49, 17), ("ont00000843", 89, 57, 16)],
        short="A collection log names a satellite. The camera’s own records show which images it captured.",
        titlelong="A satellite and its sensor",
        question="Which instrument did the sensing?",
        teaser="The equipment list tells us what was on board. The camera’s records show which instrument captured the image.",
        observation="A log lists Camera 2 and Solar Panel 1 as parts of Satellite 3 during Collection 6. The camera’s own records show that it captured an image during the collection.",
        finding="Camera 2 did the sensing. The equipment list tells us what was on board. The camera’s records tell us what it did.",
        limit="A camera can also send an older image. A record of transmission alone would leave open when the camera took the image.",
        steps=[
            ("List the equipment", "BFO_0000178", "Link Satellite 3 to ", "each of its parts", ", including Camera 2 and Solar Panel 1. Keep the equipment list for the time of the collection."),
            ("Describe the camera", "ont00001241", "Link Camera 2 to its ", "sensing function", ". It can detect light from the scene and record an image."),
            ("Record what happened", "BFO_0000055", "Record that Camera 2 took part in Collection 6. Link that event to the specific ", "function the camera performed", " when it captured the image."),
        ],
        classes=["ont00000352", "ont00000199", "ont00000569", "ont00000843", "ont00001241", "ont00002075", "ont00000037", "ont00000021", "ont00002004", "ont00002073"],
        relations=["BFO_0000178", "BFO_0000196", "BFO_0000057", "BFO_0000055"],
        tutorial="information", project="sosa-bfo",
    ),
]


def build_cases(terms):
    """Check the linked vocabulary and prepare one term filter per lesson."""
    index = {row["id"]: row for row in terms}
    for case in cases:
        classes = case["classes"] + [key for key, *_ in case["pins"]]
        for kind, keys in (("Class", classes), ("Object property", case["relations"])):
            for key in keys:
                term = index[key]
                base = "http://purl.obolibrary.org/obo/" if key.startswith("BFO_") else "https://www.commoncoreontologies.org/"
                if term["deprecated"] or term["kind"] != kind or term["iri"] != base + key:
                    raise ValueError(f"Check the linked term {key} in {case['key']}.")
        case["used"] = list(dict.fromkeys(classes + case["relations"]))
        for heading, key, _, phrase, _ in case["steps"]:
            if key not in case["used"] or not heading.strip() or not phrase.strip():
                raise ValueError(f"Check the modeling step for {key} in {case['key']}.")
    return index
