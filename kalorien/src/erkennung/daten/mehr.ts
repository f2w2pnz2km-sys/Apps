// Ergänzung: Fast-Food-Ketten, Supermarkt-Theken, Discounter, mehr Obst & Gemüse.
// Richtwerte pro 100 g/ml. Ketten-Produkte wurden aus Werten pro Stück umgerechnet;
// Rezepturen und Größen ändern sich – im Zweifel die Angaben der Kette prüfen.
export const MEHR = `
# McDonald's (pro Stück umgerechnet; Richtwerte, Rezepturen ändern sich)
mc-double-cheeseburger;Double Cheeseburger;doppel cheeseburger|double cheeseburger|mc double cheeseburger|doppelcheeseburger;double cheeseburger;257;15.1;17.9;13.4;179;179;;
mc-double-big-mac;Double Big Mac;double big mac|doppel big mac;double big mac burger;248;14.5;15.2;14.1;290;290;;
mc-mccrispy;McCrispy;mc crispy|mccrispy|crispy chicken mcdonalds;crispy chicken burger;239;10.9;26.4;9.5;220;220;;
mc-big-tasty;Big Tasty Bacon;big tasty|big tasty bacon;big tasty bacon burger;263;14;15;16.3;300;300;;
mc-filet-o-fish;Filet-o-Fish;filet o fish|fishmac|fisch burger mcdonalds;filet-o-fish fish burger;236;10.7;25.7;9.3;140;140;;
mc-chickenburger;McDonald's Chickenburger;chickenburger|chicken burger mcdonalds|mc chickenburger;small chicken burger;225;8.5;27.7;8.5;130;130;;
mc-mcrib;McRib;mc rib|mcrib;mcrib sandwich;224;11;21.4;10.5;210;210;;
mc-hash-brown;Hash Brown;hash browns|hashbrown|kartoffelrösti mcdonalds;hash brown;264;2.7;27.3;16.4;55;55;;
mc-pancakes;Pancakes mit Sirup (McDonald's);hotcakes|mc pancakes|pancakes mcdonalds;pancakes with syrup;226;3.9;39.1;5.7;230;230;;
mc-apfeltasche;Apfeltasche (McDonald's);mc apfeltasche|apple pie mcdonalds|heiße apfeltasche;apple pie pastry;300;3.1;37.5;15;80;80;;
mc-sundae;Sundae;sundae|mcsundae|sundae schoko|sundae karamell|sundae erdbeer;sundae ice cream;194;4.1;30.6;5.9;170;170;;
mc-dip;Dip-Sauce (Fast Food);dip|mc dip|sweet sour dip|süß sauer dip|curry dip|bbq dip|barbecue dip|nugget sauce;dipping sauce cup;180;0.8;40;2;25;25;;
mc-shake;Milchshake (McDonald's);mc shake|mcshake|shake mcdonalds;milkshake cup;110;3;18;3;300;;D;klein=250/groß=400

# Burger King (pro Stück umgerechnet; Richtwerte)
bk-whopper-jr;Whopper Jr.;whopper jr|whopper junior|kleiner whopper;small whopper burger;217;10.6;20.2;9.2;145;145;;
bk-double-whopper;Double Whopper;double whopper|doppel whopper;double whopper burger;233;13.2;13.8;13.8;363;363;;
bk-whopper-cheese;Whopper Cheese;whopper mit käse|cheese whopper;whopper with cheese;229;10.5;15.9;13.3;315;315;;
bk-plant-whopper;Plant-based Whopper;plant based whopper|veggie whopper|vegan whopper;plant based burger;207;7.4;19.3;11.1;270;270;;
bk-big-king;Big King;big king;big king burger;261;14.1;19.8;13.5;192;192;;
bk-big-king-xxl;Big King XXL;big king xxl;big king xxl burger;259;15.2;13.8;15.7;363;363;;
bk-chili-cheese-burger;Chili Cheese Burger;chili cheese burger|chili cheeseburger;chili cheese burger;254;12;22;12.7;150;150;;
bk-cheeseburger;Burger-King-Cheeseburger;bk cheeseburger|cheeseburger burger king;cheeseburger;240;12;24;10.4;125;125;;
bk-hamburger;Burger-King-Hamburger;bk hamburger|hamburger burger king;hamburger;236;11.8;27.3;8.2;110;110;;
bk-crispy-chicken;Crispy Chicken (Burger King);crispy chicken|bk crispy chicken|chicken royale;crispy chicken burger;267;10.5;23.8;14.3;210;210;;
bk-steakhouse;Steakhouse Burger;steakhouse|steakhouse burger|bk steakhouse;steakhouse burger with onion rings;279;13.8;19;16.2;290;290;;
bk-chili-cheese-nuggets;Chili Cheese Nuggets;chili cheese nuggets|chili cheese bites|cheese nuggets;chili cheese nuggets;303;9.5;28.6;16.2;105;105;;6er=105/9er=158/20er=350
bk-king-nuggets;King Nuggets;king nuggets|bk nuggets|nuggets burger king;chicken nuggets;253;14.7;15.8;13.7;95;95;;6er=95/9er=143/20er=317
bk-onion-rings;Onion Rings (Burger King);bk onion rings|zwiebelringe burger king;onion rings;300;4;35;16;90;;;6er=90/9er=135
bk-king-fusion;King Fusion;king fusion|bk eis|sundae burger king;ice cream cup with toppings;194;3.9;27.8;7.2;180;180;;

# Bäckerei, Backstation, Backautomat (Discounter & Supermarkt)
kuerbiskernbroetchen;Kürbiskernbrötchen;kürbisbrötchen|kürbiskern brötchen;pumpkin seed bread roll;290;11;40;9;75;75;;
dinkelbroetchen;Dinkelbrötchen;dinkel brötchen|dinkelsemmel;spelt bread roll;260;10;46;3;65;65;;
mehrkornstange;Mehrkornstange;körnerstange|mehrkorn stange|sonnenblumenstange;multigrain bread stick;270;10;44;5;90;90;;
kaesekruste;Käsekrusten-Brötchen;käsebrötchen überbacken|käsekrustenbrötchen|käsesemmel|käsestange brötchen;cheese crust bread roll;300;13;40;9;85;85;;
rosinenbroetchen;Rosinenbrötchen;rosinenweck|rosinensemmel;raisin bun;290;8;52;5;70;70;;
laugenbroetchen;Laugenbrötchen;laugensemmel|laugenweck|laugenknoten;pretzel roll;270;9;50;3;70;70;;
schokobroetchen;Schokobrötchen;schoko brötchen|schokobrötchen;chocolate chip bun;360;8;52;13;70;70;;
puddingplunder;Puddingplunder;puddingschnecke|puddingbrezel|vanilleplunder|puddingteilchen;custard danish pastry;340;5;42;17;100;100;;
nussschnecke;Nussschnecke;nusszopf|nusshörnchen|nussplunder|nussecke;hazelnut pastry;420;7;45;23;100;100;;
quarktasche;Quarktasche;quarkplunder|quarkteilchen|topfentasche;quark pastry;320;8;38;15;100;100;;
kirschtasche;Kirschtasche;kirschplunder|kirschteilchen;cherry danish pastry;300;5;42;12;100;100;;
pizzaecke;Pizzaecke;pizza ecke|pizzastück backshop|pizzaschnitte;pizza slice;250;10;30;10;150;150;;
baguette-belegt;Belegtes Baguette;baguette mit salami|baguette mit schinken|baguette belegt|thunfisch baguette|käse baguette;filled baguette sandwich;250;11;30;9;200;200;;
eibroetchen;Eibrötchen;brötchen mit ei|eiersalat brötchen|ei brötchen;egg salad roll;230;10;28;8;120;120;;
aufbackbroetchen;Aufbackbrötchen;brötchen zum aufbacken|aufback brötchen;bake-off bread roll;250;8;50;1.5;60;60;;
roggenmischbrot;Roggenmischbrot;bauernbrot|mischbrot|graubrot;rye bread slice;220;7;43;1.5;50;50;;Scheibe=50

# Heiße Theke (Supermarkt, Metzgerei)
schnitzelbroetchen;Schnitzelbrötchen;schnitzel brötchen|schnitzelsemmel|schnitzelweck|schnitzel im brötchen;schnitzel sandwich;260;13;28;10;180;180;;
spiessbraten;Spießbraten;spiessbraten|spießbraten brötchen;roast pork neck;210;22;1;13;150;;;
krustenbraten;Krustenbraten;schweinekrustenbraten|krustenbraten mit kruste;crispy pork roast;280;22;0;21;150;;;
rostbratwurst;Thüringer Rostbratwurst;thüringer|rostbratwurst|thüringer bratwurst;grilled thuringian sausage;290;15;1;25;100;100;;
nuernberger;Nürnberger Würstchen;nürnberger|nürnberger rostbratwürstchen|drei im weckla|3 im weggla;small nuremberg sausages;310;14;1;28;75;25;;3 Stück=75/6 Stück=150
schupfnudeln;Schupfnudeln;schupfnudeln gebraten|bubespitzle;fried potato noodles;190;4;30;6;250;;;
schupfnudeln-kraut;Schupfnudeln mit Sauerkraut;schupfnudel pfanne|schupfnudeln kraut;potato noodles with sauerkraut;150;4;20;6;350;;;

# Fleischtheke (roh)
schweinehack;Schweinehack;schweinehackfleisch|hack vom schwein;minced pork;260;17;0;21;125;;;
gyros-roh;Gyrosfleisch (roh, gewürzt);gyros roh|gyrospfanne roh|gyros fleisch roh;raw marinated pork strips;160;19;2;8;150;;;
putensteak;Putensteak;putenschnitzel|putenbrustfilet|puten steak;turkey steak;105;24;0;1;150;150;;
schaschlik;Schaschlik-Spieß;schaschlik|fleischspieß|grillspieß|schaschlikspieß;meat skewer;180;18;3;11;150;150;;
rumpsteak;Rumpsteak;roastbeef steak|entrecote|ribeye|rib eye;rump steak;160;22;0;8;200;200;;
rinderfilet;Rinderfilet;filetsteak|rinderfiletsteak;beef tenderloin steak;120;21;0;4;180;180;;
hueftsteak;Hüftsteak;rinderhüfte|hüftsteak rind;beef sirloin steak;115;22;0;3;180;180;;

# Aufschnitt & Wurst (Theke)
mortadella;Mortadella;mortadella aufschnitt;mortadella slices;300;15;1;27;30;;;Scheibe=15
fleischwurst;Fleischwurst;lyoner|gelbwurst|extrawurst|schinkenwurst|fleischwurst ring;bologna sausage slices;270;12;1;24;30;;;Scheibe=15/Ring=400
jagdwurst;Jagdwurst;jagdwurst scheibe;hunting sausage slices;220;15;1;17;30;;;Scheibe=15
teewurst;Teewurst;rügenwalder teewurst|teewurst grob|teewurst fein;spreadable sausage;360;14;1;34;25;;;
blutwurst;Blutwurst;rotwurst|blunzen|flönz;blood sausage;300;13;1;27;50;;;
suelze;Sülze;sülzwurst|schwartenmagen|presssack;head cheese aspic;140;16;1;8;80;;;
landjaeger;Landjäger;pfefferbeißer|bifi|minisalami|mini salami|kabanos;dried sausage stick;450;25;1;39;40;40;;
roastbeef;Roastbeef (Aufschnitt);roastbeef|roastbeef aufschnitt;roast beef slices;130;22;0;4;50;;;
haehnchenbrust-aufschnitt;Hähnchenbrust-Aufschnitt;hähnchenbrustfilet aufschnitt|geflügelaufschnitt|hähnchen aufschnitt|hähnchenbrust geräuchert;chicken breast slices;105;22;1;1.5;30;;;Scheibe=15

# Käsetheke
bergkaese;Bergkäse;allgäuer bergkäse|alpkäse|bergkäse würzig;mountain cheese;400;28;0;32;30;;;Scheibe=20
tilsiter;Tilsiter;tilsiter käse;tilsit cheese;350;26;0;27;30;;;Scheibe=20
edamer;Edamer;edamer käse|edamer scheibe;edam cheese;340;26;0;26;30;;;Scheibe=20
brie;Brie;brie de meaux|weißschimmelkäse;brie cheese;330;20;0;28;30;;;
appenzeller;Appenzeller;appenzeller käse;appenzeller cheese;390;25;0;32;30;;;
gruyere;Gruyère;greyerzer|gruyere|comté|comte;gruyere cheese;410;29;0;33;30;;;
manchego;Manchego;manchego käse;manchego cheese;440;26;0;37;30;;;
pecorino;Pecorino;pecorino romano|grana padano;pecorino cheese;390;28;0;31;20;;;
limburger;Limburger;romadur|stinkekäse|weinkäse;limburger cheese;270;22;0;20;30;;;

# Salat- und Feinkosttheke
eiersalat;Eiersalat;eier salat;egg salad;220;7;3;20;100;;;
thunfischsalat;Thunfischsalat;thunfisch salat|thunfischcreme;tuna salad;200;13;4;15;100;;;
heringssalat;Heringssalat;roter heringssalat|rote bete heringssalat;herring salad;180;7;10;12;150;;;
krabbensalat;Krabbensalat;nordseekrabbensalat|shrimpsalat|garnelensalat;shrimp salad;210;9;4;17;100;;;
gefluegelsalat;Geflügelsalat;hähnchensalat|chicken salat|geflügelsalat mit mayo;chicken salad;230;10;5;19;100;;;
gurkensalat;Gurkensalat;gurken salat|gurkensalat mit dill;cucumber salad;40;1;4;2.5;150;;;
tomatensalat;Tomatensalat;tomaten salat|tomaten zwiebel salat;tomato salad;45;1;4;3;150;;;
couscous-salat;Couscous-Salat;couscoussalat|taboulé fertig;couscous salad;150;4;22;5;150;;;
kartoffelsalat-essig;Kartoffelsalat (Essig & Öl);schwäbischer kartoffelsalat|kartoffelsalat ohne mayo|kartoffelsalat essig öl|kartoffelsalat mit brühe;potato salad with vinaigrette;110;2;15;5;200;;;
krautsalat-essig;Krautsalat (Essig & Öl);bayrischer krautsalat|krautsalat mit speck|weißkrautsalat;cabbage salad vinaigrette;55;1.3;7;2.5;100;;;
matjes;Matjes;matjesfilet|matjes hausfrauenart|matjesbrötchen;matjes herring;260;16;0;22;100;;;
bismarckhering;Bismarckhering;rollmops|brathering|marinierter hering;pickled herring;210;16;3;15;100;;;

# Supermarkt & Discounter: Fertiges, Kühlregal, TK
mini-schnitzel;Hähnchen-Minischnitzel;mini schnitzel|hähnchen mini schnitzel|chicken schnitzel snack|hähnchen snack;breaded chicken mini schnitzel;220;17;12;11;100;;;
wrap-fertig;Wrap belegt (fertig);fertig wrap|wrap belegt|chicken wrap|wrap to go;filled wrap;210;9;25;8;180;180;;
salat-bowl;Salat-Bowl (fertig);salatbowl|salat to go|salatschale|salat box;salad bowl;120;5;12;6;300;;;
fertiggericht;Fertiggericht (Mikrowelle);mikrowellengericht|tellergericht fertig|fertig menü|fertigmahlzeit;microwave ready meal;130;6;16;5;400;;;
pizza-baguette;Pizza-Baguette (TK);baguette pizza|pizzabaguette|ofenbaguette|bistro baguette;frozen pizza baguette;230;9;30;8;125;125;;
skyr-drink;Trink-Skyr;skyr drink|trinkskyr|protein drink skyr;drinkable skyr;60;6;8;0.3;350;;D;
kaffee-becher;Kaffeegetränk (Becher, Kühlregal);eiskaffee becher|kaffeebecher kühlregal|caffe latte becher|latte becher|cold coffee;iced coffee cup;65;3;10;1.5;250;;D;
muesli-becher;Joghurt mit Müsli (Becher);müsli to go|joghurt müsli becher|müslibecher|joghurt mit müsli;yogurt with granola cup;120;4;17;4;200;;;
rahmspinat;Rahmspinat;spinat mit sahne|cremespinat|rahm spinat;creamed spinach;70;3;4;4.5;200;;;
gemuesepfanne-tk;Gemüsepfanne (TK);pfannengemüse|wok gemüse|asia gemüse|gemüsepfanne tk;stir fried vegetables;60;2;7;2.5;300;;;
erbsen-moehren;Erbsen und Möhren;erbsen möhren|erbsen und karotten|leipziger allerlei;peas and carrots;50;3;8;0.4;150;;;
baked-beans;Baked Beans;bohnen in tomatensauce|weiße bohnen in tomatensoße;baked beans;80;5;13;0.5;200;;;
ofengemuese;Ofengemüse;grillgemüse|gemüse aus dem ofen|ofen gemüse;roasted vegetables;80;2;9;4;250;;;
dosenobst;Dosenobst;dosenpfirsiche|pfirsich dose|ananas dose|fruchtcocktail|obst aus der dose;canned fruit;70;0.5;16;0;150;;;

# Obst (zusätzlich)
nektarine;Nektarine;nektarinen;nectarine;50;1;11;0.3;140;140;;
brombeeren;Brombeeren;brombeere;blackberries;45;1.3;6;1;125;;;Schale=125/Handvoll=60
stachelbeeren;Stachelbeeren;stachelbeere;gooseberries;40;0.8;7;0.2;125;;;
wassermelone;Wassermelone;wasser melone;watermelon slice;30;0.6;8;0.2;300;;;Scheibe=300/Stück=150
honigmelone;Honigmelone;cantaloupe|galiamelone|zuckermelone;honeydew melon;54;0.9;12;0.1;200;;;Scheibe=200
kaki;Kaki;sharon|sharonfrucht|persimone;persimmon fruit;70;0.6;16;0.2;200;200;;
physalis;Physalis;kapstachelbeere|andenbeere;physalis berries;70;1.9;13;1;50;;;
drachenfrucht;Drachenfrucht;pitaya|pitahaya;dragon fruit;55;1.2;12;0.4;200;200;;
guave;Guave;guava;guava fruit;70;2.5;12;1;150;150;;
quitte;Quitte;quitten;quince;40;0.4;8;0.5;200;200;;
mirabellen;Mirabellen;mirabelle|renekloden|reneclauden;mirabelle plums;65;0.7;14;0.2;125;;;
pomelo;Pomelo;pampelmuse;pomelo fruit;40;0.8;9;0;200;;;
cranberries-getrocknet;Cranberries (getrocknet);getrocknete cranberries|cranberries;dried cranberries;330;0.2;80;1.4;30;;;
clementine;Clementine;clementinen|klementine;clementine;47;0.9;10;0.2;70;70;;
blutorange;Blutorange;blutorangen;blood orange;45;0.9;9;0.2;150;150;;

# Gemüse & Salat (zusätzlich)
weisskohl;Weißkohl;weißkraut|kohl|spitzkohl;white cabbage;25;1.4;4;0.2;200;;;
rotkohl;Rotkohl (gekocht);rotkohl|blaukraut|rotkraut|apfelrotkohl;cooked red cabbage;55;1.2;10;1;150;;;
sauerkraut;Sauerkraut;sauerkraut gekocht|weinsauerkraut;sauerkraut;25;1.5;3;0.3;150;;;
wirsing;Wirsing;wirsingkohl|wirsing gemüse;savoy cabbage;30;3;3;0.4;200;;;
gruenkohl;Grünkohl;grünkohl gemüse|braunkohl;kale;50;4;3;1;250;;;
gruenkohl-pinkel;Grünkohl mit Pinkel;grünkohl mit wurst|grünkohl mit kassler|grünkohl mit mettwurst|grünkohlessen;kale stew with sausage;180;9;8;13;450;;;
chinakohl;Chinakohl;china kohl;napa cabbage;15;1.2;2;0.3;150;;;
pak-choi;Pak Choi;pak choy|bok choy|senfkohl;bok choy;15;1.5;2;0.2;150;;;
mangold;Mangold;mangold gemüse;swiss chard;20;2;3;0.3;150;;;
feldsalat;Feldsalat;rapunzel|ackersalat|nüsslisalat;lamb's lettuce;20;2;1;0.4;80;;;
kopfsalat;Kopfsalat;blattsalat|grüner salat|eichblattsalat|lollo rosso;lettuce leaves;15;1.2;1.5;0.2;80;;;
romana;Romanasalat;romana|römersalat|romana herzen;romaine lettuce;18;1.6;2;0.3;100;;;
chicoree;Chicorée;chicoree|chicorée salat;chicory;17;1.3;2.5;0.2;100;;;
radicchio;Radicchio;radicchio salat;radicchio;20;1.2;2.5;0.2;80;;;
fruehlingszwiebel;Frühlingszwiebel;lauchzwiebel|frühlingszwiebeln|schlotten;spring onions;30;1.8;5;0.2;30;;;
schalotte;Schalotte;schalotten;shallots;70;2.5;16;0.1;30;;;
rettich;Rettich;weißer rettich|radi|daikon;white radish;15;1;2.5;0.2;100;;;
pastinake;Pastinake;pastinaken;parsnip;75;1.2;15;0.4;150;;;
petersilienwurzel;Petersilienwurzel;wurzelpetersilie;parsley root;40;2.3;6;0.5;100;;;
steckruebe;Steckrübe;kohlrübe|wruke|steckrüben;rutabaga;30;1;6;0.2;200;;;
okra;Okra;okraschoten;okra pods;30;2;4;0.2;100;;;
zuckerschoten;Zuckerschoten;zuckererbsen|kaiserschoten|zuckerschote;snow peas;40;3;7;0.2;100;;;
sojasprossen;Sojasprossen;mungobohnensprossen|sprossen|keimlinge;bean sprouts;30;3;3;0.7;100;;;
kirschtomaten;Kirschtomaten;cocktailtomaten|cherrytomaten|datteltomaten|cherry tomaten;cherry tomatoes;20;1;3;0.2;100;;;Handvoll=100/Stück=15
tomaten-getrocknet;Getrocknete Tomaten (in Öl);getrocknete tomaten|sonnengetrocknete tomaten;sun dried tomatoes in oil;220;4;15;15;30;;;
jalapenos;Jalapeños;jalapeno|jalapenos|chilis eingelegt;sliced jalapenos;30;1;4;0.5;30;;;
kapern;Kapern;kapernäpfel;capers;25;2;2;1;10;;;
maiskolben;Maiskolben;maiskolben gegrillt|corn on the cob|mais am kolben;corn on the cob;110;3.5;19;1.5;200;200;;
kresse;Kresse;gartenkresse|brunnenkresse;cress;30;4;2;0.7;10;;;
kraeuter;Frische Kräuter;petersilie|schnittlauch|basilikum|dill|koriander|minze;fresh herbs;40;3;5;0.8;10;;;
pfifferlinge;Pfifferlinge;eierschwammerl|pfifferling;chanterelle mushrooms;20;1.6;0.2;0.5;150;;;
shiitake;Shiitake;shiitake pilze;shiitake mushrooms;35;2.2;6;0.5;100;;;
austernpilze;Austernpilze;kräuterseitlinge|seitlinge;oyster mushrooms;35;2.5;4;0.2;150;;;
schwarzwurzel;Schwarzwurzeln;schwarzwurzel|winterspargel;salsify;20;1.4;2;0.4;150;;;
`
