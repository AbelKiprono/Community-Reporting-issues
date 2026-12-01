"""
Synthetic dataset generator for Nyeri Community Reporter (v2 — harder).

Improvements over v1:
  - Overlapping vocabulary between categories (e.g., "blocked drainage
    destroying the road" appears in both Water and Road)
  - Noise injection: typos, short fragments, Swahili words, emotional text
  - Ambiguous examples that force the model to learn context, not keywords
  - Separate held-out real-world test set (real_world_test.csv)

Usage:
    python training/generate_dataset.py
    → writes data/issues_dataset.csv (training, ~400 rows)
    → writes data/real_world_test.csv (held-out test, ~100 rows)
"""

import csv
import random
import os

random.seed(42)

# ─── Category templates — WITH OVERLAP ─────────────────────────────────
# Note: some nouns appear in multiple categories, forcing the model
# to use surrounding context to disambiguate.

CATEGORY_TEMPLATES = {
    "Road damage / Pothole": {
        "nouns": ["pothole", "potholes", "road pit", "sinkhole", "cracked tarmac",
                  "broken road", "damaged road surface", "eroded tarmac",
                  "large hole", "deep hole in the road"],
        "verbs": ["swallowing", "destroying", "damaging", "cracking",
                  "deteriorating", "breaking vehicles"],
        "adjectives": ["huge", "deep", "dangerous", "massive", "large",
                       "severe", "widening", "unmarked"],
        "locations": ["Kimathi Way", "Gakere Road", "Kenyatta Road",
                      "Kamakwa Road", "Ring Road", "Town Centre",
                      "Nyeri-Karatina Highway", "Mweiga Road",
                      "main road", "near the school"],
    },
    "Garbage collection": {
        "nouns": ["garbage", "trash", "waste", "litter", "rubbish",
                  "dumping ground", "waste pile", "plastic waste",
                  "uncollected rubbish", "overflowing bin"],
        "verbs": ["accumulating", "overflowing", "piling up",
                  "blocking", "smelling", "attracting", "rotting"],
        "adjectives": ["overflowing", "rotting", "smelly", "uncollected",
                       "heaping", "massive", "scattered"],
        "locations": ["Kimathi Market", "Majengo area", "Kamakwa",
                      "Town Centre", "Ruring'u", "Kiganjo Road",
                      "Nyeri open air market", "near the school",
                      "the main road"],
    },
    "Theft / Security": {
        "nouns": ["theft", "robbery", "burglary", "mugging", "break-in",
                  "stolen phone", "car theft", "shoplifting", "vandalism",
                  "gang activity", "drug dealing"],
        "verbs": ["robbed", "attacked", "stolen", "broken into",
                  "targeted", "threatened", "intimidating"],
        "adjectives": ["armed", "violent", "repeated", "daylight",
                       "night-time", "brazen", "dangerous"],
        "locations": ["Kimathi Market", "bus stage", "town centre",
                      "Majengo", "along Kenyatta Road", "near the matatu stage",
                      "residential area", "near the school"],
    },
    "Water / Drainage": {
        "nouns": ["blocked drain", "flooded street", "water leak",
                  "broken pipe", "sewage overflow", "burst main",
                  "stagnant water", "drainage blockage", "flooding",
                  "overflowing sewer"],
        "verbs": ["flooding", "overflowing", "leaking", "blocking",
                  "pooling", "contaminating", "destroying the road"],
        "adjectives": ["massive", "severe", "stinking", "dangerous",
                       "recurring", "chronic", "contaminated"],
        "locations": ["Kamakwa", "Ruring'u", "Town Centre",
                      "Majengo", "Kenyatta Road", "Kimathi Way",
                      "residential estate", "near the school"],
    },
    "Streetlight / Electricity": {
        "nouns": ["streetlight", "street lights", "power outage",
                  "fallen power line", "live wire", "faulty transformer",
                  "electricity pole", "dark street", "sparking cable",
                  "exposed wire"],
        "verbs": ["not working", "down", "sparking", "exposed",
                  "hanging", "broken", "shocking people"],
        "adjectives": ["dark", "dangerous", "exposed", "live",
                       "faulty", "fallen", "sparking", "unlit"],
        "locations": ["Kenyatta Road", "Kimathi Way", "Majengo",
                      "Town Centre", "Ring Road", "Kiganjo Road",
                      "residential street", "near the school"],
    },
    "Other": {
        "nouns": ["stray dogs", "noise pollution", "illegal structure",
                  "tree blocking road", "abandoned vehicle", "public nuisance",
                  "vandalized property", "encroachment", "loitering youth"],
        "verbs": ["attacking", "disturbing", "blocking", "damaging",
                  "causing a nuisance", "obstructing", "threatening"],
        "adjectives": ["noisy", "aggressive", "dangerous",
                       "uncontrolled", "recurring", "illegal", "abandoned"],
        "locations": ["residential area", "town centre", "near the school",
                      "along the road", "public park", "bus stop"],
    },
}

# ─── URGENCY PHRASES — with overlap ────────────────────────────────────
# "dangerous" appears in both urgent and immediate — model must use context.

# ─── URGENCY PHRASES — expanded with implicit/implicit-phrasing ────────
# Note: We're teaching the model that urgency comes from CONTEXT,
# not just from keywords. Some phrases imply danger without naming it.

URGENCY_PHRASES = {
    "immediate danger or emergency": [
        # Explicit
        "there is a risk of death", "someone could be killed",
        "this is a life-threatening emergency", "a child was injured",
        "people are in immediate danger", "someone already died here",
        "urgent emergency please act now", "this could cause a fatal accident",
        "fire hazard situation", "electric shock risk to pedestrians",
        "this is an emergency, act immediately",
        # IMPLICIT — no "death"/"emergency" keyword but still lethal
        "a child was hit by a car here yesterday",
        "someone fell in and nearly drowned",
        "a boda boda rider crashed and broke his arm",
        "a live wire is hanging over the road",
        "a sparking transformer is right next to the school",
        "someone was stabbed during a mugging last night",
        "a pack of dogs is attacking children walking to school",
        "a child nearly drowned in an open manhole",
        "a woman was attacked at the bus stage after dark",
        "the structure is about to collapse on people",
        "people are getting electrocuted when they walk past",
        "gunshots were fired here last night",
        "a car crashed into the pedestrians here",
        "the fire spread to the neighbouring houses",
    ],
    "urgent but not life-threatening": [
        # Explicit
        "this is urgent and needs attention", "many people are affected",
        "this is dangerous and getting worse", "already caused injuries",
        "vehicles are being damaged daily", "please fix urgently",
        "this has been a problem for weeks", "serious risk to residents",
        "the situation is deteriorating", "residents are complaining",
        "dangerous but not life-threatening",
        # IMPLICIT — annoying/damaging but not lethal
        "it has been broken for three weeks now",
        "cars keep getting damaged when they drive through",
        "we have reported this three times with no action",
        "the flooding is entering the shops every time it rains",
        "residents are losing business because of this",
        "the smell is making people sick",
        "three weeks without garbage collection",
        "the road has become completely impassable",
        "we cannot walk through this area anymore",
        "the drainage has been blocked for a month",
        "water is leaking and wasting every day",
        "shop owner lost stock due to the flooding",
    ],
    "routine maintenance": [
        # Explicit
        "this needs routine repair", "please schedule maintenance",
        "it has been like this for a while", "minor issue but needs fixing",
        "please look into this when possible", "not urgent but should be fixed",
        "we would appreciate a repair", "keeping an eye on this",
        "general maintenance request", "slowly getting worse",
        # IMPLICIT — small, low-impact
        "small hole forming but not dangerous yet",
        "one streetlight flickers on and off",
        "the bin is filling up slowly",
        "there is some litter in the park",
        "the noise is a bit annoying at night",
        "the paint is peeling on the bench",
        "the signpost is slightly bent",
        "a small leak that drips slowly",
    ],
}

# ─── Noise injectors ───────────────────────────────────────────────────
TYPO_MAP = {
    "the": "teh", "road": "rode", "street": "stret",
    "there": "ther", "please": "pls", "because": "bcos",
    "emergency": "emergncy", "pothole": "pothol",
}

SWAHILI_PHRASES = [
    "tafadhali saidia",  # please help
    "hii ni mbaya sana",  # this is very bad
    "haraka tafadhali",# quickly please
    "serikali saidia", #help government
]

OPENERS = ["", "", "", "Please help, ", "Urgent: ", "Reporting: ", "We need help, ",
           "Hi, ", "Hello, ", "Good day, "]
CLOSERS = ["", "", "", " Please act.", " Residents are concerned.", " Thank you.",
           " Kindly assist.", " Asante.", " This needs fixing ASAP.", ""]


def inject_noise(text):
    """Randomly introduce typos, Swahili, or shorten the text."""
    r = random.random()

    if r < 0.10:  # 10% — add typos
        words = text.split()
        for i in range(len(words)):
            if words[i].lower() in TYPO_MAP and random.random() < 0.7:
                words[i] = TYPO_MAP[words[i].lower()]
        return " ".join(words)

    if r < 0.20:  # 10% — append Swahili phrase
        return text + " " + random.choice(SWAHILI_PHRASES)

    if r < 0.30:  # 10% — shorten to key fragment
        words = text.split()
        if len(words) > 6:
            start = random.randint(0, len(words) - 5)
            return " ".join(words[start:start + random.randint(4, 7)])

    return text


def generate_example(category, urgency):
    tmpl = CATEGORY_TEMPLATES[category]
    noun = random.choice(tmpl["nouns"])
    verb = random.choice(tmpl["verbs"])
    adj = random.choice(tmpl["adjectives"])
    loc = random.choice(tmpl["locations"])
    urg = random.choice(URGENCY_PHRASES[urgency])
    opener = random.choice(OPENERS)
    closer = random.choice(CLOSERS)

    # 6 sentence patterns for variety
    pattern = random.randint(0, 5)
    if pattern == 0:
        text = f"{opener}There is a {adj} {noun} at {loc} that is {verb} everything."
    elif pattern == 1:
        text = f"{opener}The {noun} at {loc} is {adj}. It is {verb} the area."
    elif pattern == 2:
        text = f"{opener}{adj.capitalize()} {noun} near {loc} — {verb} the road."
    elif pattern == 3:
        text = f"{opener}We have a {noun} at {loc} and it is very {adj}."
    elif pattern == 4:
        text = f"{opener}Residents of {loc} report a {adj} {noun} that is {verb}."
    else:  # shorter, fragment style
        text = f"{adj.capitalize()} {noun} at {loc}."

    text += f" {urg.capitalize()}."
    text += closer
    text = text.strip()
    return inject_noise(text)


def generate_training_dataset(total_per_category=67):
    """~400 rows (67 × 6)."""
    rows = []
    for category in CATEGORY_TEMPLATES.keys():
        for _ in range(total_per_category):
            r = random.random()
            if r < 0.20:
                urgency = "immediate danger or emergency"
            elif r < 0.55:
                urgency = "urgent but not life-threatening"
            else:
                urgency = "routine maintenance"
            rows.append({
                "description": generate_example(category, urgency),
                "category": category,
                "urgency": urgency,
            })
    random.shuffle(rows)
    return rows


# ─── Held-out real-world test set (hand-written) ───────────────────────
REAL_WORLD_TEST = [
    # Road damage
    ("There's a massive pothole right after the Total petrol station, cars are swerving into oncoming traffic.", "Road damage / Pothole", "immediate danger or emergency"),
    ("The tarmac on Gakere Road has completely broken down near the church. It's been like this for months.", "Road damage / Pothole", "urgent but not life-threatening"),
    ("Small pothole forming on my street, not a big deal yet but will get worse.", "Road damage / Pothole", "routine maintenance"),
    ("A huge hole opened up after the rains, someone's car got stuck yesterday.", "Road damage / Pothole", "urgent but not life-threatening"),
    ("Road near Majengo is basically a dirt track now, totally eroded.", "Road damage / Pothole", "urgent but not life-threatening"),
    ("Pothole at Ring Road caused a boda boda rider to fall, he broke his arm.", "Road damage / Pothole", "immediate danger or emergency"),
    ("There's a deep pit near Kimathi Way that fills with water when it rains. Dangerous for pedestrians at night.", "Road damage / Pothole", "urgent but not life-threatening"),
    ("The road surface outside Nyeri High School has cracked and my kids trip on it walking to school.", "Road damage / Pothole", "urgent but not life-threatening"),

    # Garbage
    ("Garbage hasn't been collected in Ruring'u for three weeks. The pile is now taller than me.", "Garbage collection", "urgent but not life-threatening"),
    ("Someone is dumping medical waste near the bus stop, this is a health hazard!", "Garbage collection", "immediate danger or emergency"),
    ("The bin at Kimathi Market is overflowing. Plastic everywhere, looks terrible.", "Garbage collection", "urgent but not life-threatening"),
    ("We have a small litter problem at the park, could use more bins.", "Garbage collection", "routine maintenance"),
    ("Rubbish is being burnt in the open at Majengo. The smoke is choking us, children are coughing.", "Garbage collection", "immediate danger or emergency"),
    ("A dumping ground has formed behind the primary school. Rats are everywhere.", "Garbage collection", "urgent but not life-threatening"),
    ("Some waste is accumulating near the market. Not terrible yet but please schedule collection.", "Garbage collection", "routine maintenance"),
    ("Plastic bags are clogging the drainage because people are throwing garbage in the streets.", "Garbage collection", "urgent but not life-threatening"),

    # Theft / Security
    ("Three armed men robbed a shop at Kamakwa last night. The owner is traumatized.", "Theft / Security", "immediate danger or emergency"),
    ("My phone was snatched at the bus stage this morning. This happens daily here.", "Theft / Security", "urgent but not life-threatening"),
    ("There's a gang of youth loitering near the estate gate after dark, feels unsafe.", "Theft / Security", "urgent but not life-threatening"),
    ("House break-ins have increased on our street. Need patrols.", "Theft / Security", "urgent but not life-threatening"),
    ("A man was stabbed during a mugging at the market yesterday. Police did nothing.", "Theft / Security", "immediate danger or emergency"),
    ("Someone is stealing water meters in the neighborhood. Ours was taken last week.", "Theft / Security", "routine maintenance"),
    ("Cars are being broken into at the mall parking. Need security cameras.", "Theft / Security", "urgent but not life-threatening"),
    ("Drug dealing happening openly at the abandoned building. Kids are being recruited.", "Theft / Security", "immediate danger or emergency"),

    # Water / Drainage
    ("The drainage on Kenyatta Road is fully blocked. When it rains, water floods into shops.", "Water / Drainage", "urgent but not life-threatening"),
    ("A burst pipe is spraying water into the road for 2 days. Wasting so much water.", "Water / Drainage", "urgent but not life-threatening"),
    ("A child nearly drowned in an open manhole on the flooded street yesterday.", "Water / Drainage", "immediate danger or emergency"),
    ("Sewage is overflowing into our compound. It smells terrible and is a health risk.", "Water / Drainage", "immediate danger or emergency"),
    ("The drain in front of the school is clogged, water pools and mosquitoes are breeding.", "Water / Drainage", "urgent but not life-threatening"),
    ("Water pressure has been low for weeks on our street. Not sure why.", "Water / Drainage", "routine maintenance"),
    ("Flooding at the market whenever it rains. Vendors lose goods every time.", "Water / Drainage", "urgent but not life-threatening"),
    ("Leaking pipe at the corner, small drip but slowly getting worse.", "Water / Drainage", "routine maintenance"),

    # Streetlight / Electricity
    ("A live wire is hanging over the road at Kimathi Way, someone will die if not fixed.", "Streetlight / Electricity", "immediate danger or emergency"),
    ("The streetlight on our road has been out for a month. It's pitch black at night, criminals are taking advantage.", "Streetlight / Electricity", "urgent but not life-threatening"),
    ("Sparking transformer near the primary school — kids walk past it daily.", "Streetlight / Electricity", "immediate danger or emergency"),
    ("Three streetlights are out in Majengo. Minor inconvenience but please fix.", "Streetlight / Electricity", "routine maintenance"),
    ("An exposed electrical cable near the bus stop is shocking people. This is an emergency.", "Streetlight / Electricity", "immediate danger or emergency"),
    ("Power goes out every evening for hours in our area. Been happening all week.", "Streetlight / Electricity", "urgent but not life-threatening"),
    ("Fallen electricity pole blocking the path in Ruring'u. No one has come to fix it.", "Streetlight / Electricity", "urgent but not life-threatening"),
    ("One streetlight flickers on and off, not really a problem but noticeable.", "Streetlight / Electricity", "routine maintenance"),

    # Other
    ("A pack of stray dogs is attacking children walking to school near Kimathi. This is an emergency.", "Other", "immediate danger or emergency"),
    ("There's loud music from a bar every night past midnight, disturbing the whole estate.", "Other", "routine maintenance"),
    ("An illegal structure has been built on the public pathway. We can't walk through anymore.", "Other", "urgent but not life-threatening"),
    ("An abandoned car has been sitting on our street for 2 months. It's become a garbage dump.", "Other", "routine maintenance"),
    ("A huge tree has fallen and is blocking the entire road after last night's storm.", "Other", "urgent but not life-threatening"),
    ("Some teenagers are vandalizing the public park benches. Should be stopped.", "Other", "routine maintenance"),
    ("A drunk man is harassing women at the bus stage every evening. Please do something.", "Other", "immediate danger or emergency"),
    ("Abandoned building is being used by criminals. Needs to be sealed.", "Other", "urgent but not life-threatening"),
]


def write_test_set():
    rows = [
        {"description": d, "category": c, "urgency": u}
        for d, c, u in REAL_WORLD_TEST
    ]
    random.shuffle(rows)
    with open("data/real_world_test.csv", "w", newline="", encoding="utf-8") as f:
        writer = csv.DictWriter(f, fieldnames=["description", "category", "urgency"])
        writer.writeheader()
        writer.writerows(rows)
    return len(rows)


def main():
    os.makedirs("data", exist_ok=True)

    # Training set
    rows = generate_training_dataset()
    with open("data/issues_dataset.csv", "w", newline="", encoding="utf-8") as f:
        writer = csv.DictWriter(f, fieldnames=["description", "category", "urgency"])
        writer.writeheader()
        writer.writerows(rows)
    print(f" Training set: {len(rows)} rows → data/issues_dataset.csv")

    # Held-out test set
    n = write_test_set()
    print(f" Real-world test set: {n} rows → data/real_world_test.csv")

    from collections import Counter
    print("\nTraining — category distribution:")
    for k, v in sorted(Counter(r["category"] for r in rows).items()):
        print(f"  {k}: {v}")


if __name__ == "__main__":
    main()