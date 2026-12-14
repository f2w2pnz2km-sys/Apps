// Grundnahrungsmittel – Richtwerte pro 100 g (Getränke pro 100 ml).
// Format je Zeile: id;Name;Synonyme(|);Foto-Beschreibung(englisch);kcal;Eiweiß;KH;Fett;Portion g;Stück g;Flags;Portionen
// Flags: D = Getränk. Portionen: Name=g, mit / getrennt (z. B. „Scheibe=40/Packung=200“)
export const GRUND = `
# Obst
aprikose;Aprikose;aprikosen|marille|marillen;apricots;43;0.9;8.5;0.1;120;40;;
pfirsich;Pfirsich;pfirsiche|nektarine|nektarinen;a peach;41;0.8;9;0.1;150;150;;
pflaume;Pflaume;pflaumen|zwetschge|zwetschgen|zwetschken;plums;47;0.6;10;0.2;150;35;;
kirschen;Kirschen;kirsche|süßkirschen|sauerkirschen;cherries;63;1;13;0.3;150;8;;Handvoll=80
grapefruit;Grapefruit;pampelmuse|pomelo;a grapefruit half;38;0.6;8;0.1;200;300;;Hälfte=150
zitrone;Zitrone;zitronen|limette|limetten|zitronensaft;lemons;35;0.7;3;0.6;15;80;;
granatapfel;Granatapfel;granatapfelkerne;pomegranate seeds;83;1.7;19;1.2;100;250;;
feige;Feige;feigen;figs;74;0.8;16;0.3;100;50;;
papaya;Papaya;;papaya;43;0.5;10;0.3;150;;;
maracuja;Maracuja;passionsfrucht;passion fruit;97;2.2;13;0.7;40;40;;
litschi;Litschi;litschis|lychee;lychees;66;0.8;16;0.4;100;10;;
heidelbeeren;Heidelbeeren;blaubeeren;blueberries;57;0.7;14;0.3;125;;;Schale=125
himbeeren;Himbeeren;himbeere;raspberries;43;1.3;5;0.3;125;;;Schale=125
johannisbeeren;Johannisbeeren;;red currants;45;1.1;7;0.2;100;;;
rhabarber;Rhabarber;;rhubarb;21;0.6;1.4;0.1;100;;;
kokosnuss;Kokosnuss;kokos|kokosraspeln|kokosflocken;coconut pieces;360;3.5;6;36;30;;;
apfelmus;Apfelmus;apfelmark;applesauce;75;0.3;17;0.1;100;;;Glas=355
kompott;Kompott;obstkompott|pflaumenkompott|kirschkompott;fruit compote;80;0.4;19;0.1;150;;;
datteln;Datteln;dattel|medjool;dates;282;2.5;64;0.4;40;8;;
rosinen;Rosinen;sultaninen;raisins;299;3;68;0.5;30;;;
banane-gross;Banane (groß);große banane;;89;1.1;21;0.3;150;150;;
fruchtmus;Quetschie;quetschie|fruchtmus|fruchtpüree;;70;0.5;15;0.3;100;100;;Beutel=100
acai;Acai-Bowl;acai bowl|açaí;an acai bowl;110;1.5;20;3;350;;;

# Gemüse
kartoffel-roh;Kartoffel (roh);rohe kartoffel;raw potatoes;77;2;16;0.1;150;100;;
suesskartoffel;Süßkartoffel;süßkartoffeln|sweet potato|süßkartoffelpommes;sweet potato;86;1.6;20;0.1;200;250;;
blumenkohl;Blumenkohl;karfiol;cauliflower;25;2;3;0.3;200;;;
zucchini;Zucchini;zucchino;zucchini;19;1.6;2;0.4;200;250;;
aubergine;Aubergine;melanzani;eggplant;24;1.2;3;0.2;200;300;;
spinat;Spinat;blattspinat|rahmspinat;spinach;23;2.9;0.6;0.4;150;;;
gruene-bohnen;Grüne Bohnen;bohnen|brechbohnen|prinzessbohnen|keniabohnen;green beans;32;2;5;0.2;150;;;
erbsen;Erbsen;erbsen und möhren|tiefkühlerbsen;green peas;81;5.4;12;0.4;100;;;
rosenkohl;Rosenkohl;;brussels sprouts;43;3.4;3.5;0.3;150;;;
spargel;Spargel;weißer spargel|grüner spargel;asparagus;20;2;2;0.1;250;;;
kohlrabi;Kohlrabi;;kohlrabi;27;2;4;0.1;150;;;
lauch;Lauch;porree;leeks;31;2;3;0.3;100;;;
sellerie;Sellerie;staudensellerie|knollensellerie;celery;18;1;2;0.2;100;;;
radieschen;Radieschen;rettich;radishes;16;1;2;0.1;50;10;;
rote-bete;Rote Bete;rote beete|rote rüben;beetroot;43;1.6;9;0.2;100;;;
kuerbis;Kürbis;hokkaido|butternut;pumpkin;26;1;5;0.1;200;;;
champignons-gebraten;Gebratene Pilze;pilzpfanne|rahmchampignons;fried mushrooms;70;3;2;5.5;150;;;
fenchel;Fenchel;;fennel;24;2.4;3;0.3;150;;;
artischocke;Artischocke;artischocken;artichoke;47;3.3;10;0.2;100;;;
oliven;Oliven;olive|grüne oliven|schwarze oliven;olives;145;1;1;15;30;4;;
peperoni;Peperoni;peperoncini|jalapeno|jalapeños|chili schote;pickled peppers;25;1;4;0.4;30;;;
gewuerzgurke;Gewürzgurke;essiggurke|essiggurken|saure gurke|gewürzgurken|cornichons;pickles;20;0.5;3.5;0.1;50;40;;
eisberg;Eisbergsalat;eisberg;iceberg lettuce;14;0.9;2;0.2;100;;;
rucola;Rucola;rauke;arugula;25;2.6;2;0.7;50;;;
knoblauch;Knoblauch;knoblauchzehe;garlic;140;6;28;0.5;5;4;;
ingwer;Ingwer;;ginger;80;1.8;15;0.8;5;;;
mais-dose;Mais (Dose);dosenmais;canned corn;80;2.5;14;1.2;70;;;Dose=140
kidneybohnen;Kidneybohnen;rote bohnen|schwarze bohnen|weiße bohnen;kidney beans;105;8;15;0.5;150;;;Dose=250
kichererbsen;Kichererbsen;;chickpeas;130;7;18;2.5;150;;;Dose=240
linsen;Linsen (gekocht);rote linsen|berglinsen|tellerlinsen;cooked lentils;115;9;17;0.4;150;;;
edamame;Edamame;sojabohnen;edamame beans;120;11;7;5;100;;;
gemuesesticks;Gemüsesticks;rohkost|gemüse roh|crudités;vegetable sticks;25;1;4;0.2;150;;;
pommes-ofen;Ofenpommes;backofenpommes|ofen pommes|airfryer pommes|heißluftfritteuse pommes;oven fries;170;2.5;25;6;150;;;
wedges;Kartoffelwedges;wedges|potato wedges|kartoffelspalten;potato wedges;160;2.5;22;7;150;;;
kartoffelgratin;Kartoffelgratin;;potato gratin;140;4;12;8;250;;;
reis-vollkorn;Vollkornreis (gekocht);naturreis gekocht;brown rice;125;2.8;26;1;200;;;
milchreis;Milchreis;;rice pudding;115;3.5;19;2.8;250;;;Becher=200
risotto;Risotto;pilzrisotto;a plate of risotto;150;3.5;20;6;350;;;
polenta;Polenta;maisgrieß;polenta;85;2;18;0.5;250;;;
bulgur;Bulgur (gekocht);;cooked bulgur;83;3;18;0.2;200;;;
quinoa;Quinoa (gekocht);;cooked quinoa;120;4.4;21;1.9;200;;;
hirse;Hirse (gekocht);;cooked millet;120;3.5;23;1;200;;;
nudeln-roh;Nudeln (roh);trockene nudeln|ungekochte nudeln|nudeln trocken;dry pasta;355;12.5;71;1.5;125;;;
reis-roh;Reis (roh);ungekochter reis|reis trocken;uncooked rice;350;7;78;0.6;75;;;
vollkornnudeln;Vollkornnudeln (gekocht);;whole wheat pasta;140;6;26;1;250;;;
gnocchi;Gnocchi;schupfnudeln;gnocchi;150;3.5;32;0.5;250;;;Packung=500
tortellini;Tortellini;ravioli|tortelloni;tortellini;230;9;34;6;250;;;Packung=250
glasnudeln;Glasnudeln;reisnudeln;rice noodles;110;0.5;26;0.1;200;;;
mie-nudeln;Mie-Nudeln (gekocht);mie nudeln|eiernudeln|udon;cooked egg noodles;140;5;26;1.5;200;;;
fladenbrot;Fladenbrot;pide|türkisches brot|pita|pitabrot;flatbread;250;8.5;50;1.5;100;;;Stück=100
naan;Naan;naanbrot;naan bread;290;9;50;6;90;90;;
tortilla;Tortilla-Fladen;tortillafladen|wrap fladen;flour tortilla;300;8;50;7;60;60;;
toastbrot-vollkorn;Vollkorntoast;;whole wheat toast;245;9;41;4;50;25;;
dinkelbrot;Dinkelbrot;;spelt bread;240;9;43;2.5;90;45;;
roggenbroetchen;Roggenbrötchen;;rye roll;230;7;45;1.5;60;60;;
laugenstange;Laugenstange;laugenbrötchen|laugenecke|laugenknoten;pretzel roll;270;8;52;3;80;80;;
koernerbroetchen;Körnerbrötchen;kürbiskernbrötchen|sonnenblumenbrötchen;seeded roll;290;11;40;9;70;70;;
milchbroetchen;Milchbrötchen;rosinenbrötchen|brioche;brioche bun;320;8;50;9;50;50;;
burgerbroetchen;Burgerbrötchen;burger bun|burgerbun;burger bun;270;9;48;4.5;80;80;;
hotdog-broetchen;Hot-Dog-Brötchen;;hot dog bun;270;9;48;4;60;60;;
reiswaffel;Reiswaffel;reiswaffeln|maiswaffel;rice cakes;385;8;81;3;20;8;;
zwieback;Zwieback;;rusk;410;10;75;7;20;10;;
paniermehl;Paniermehl;semmelbrösel;breadcrumbs;360;11;73;2;20;;;

# Milch & Käse
buttermilch;Buttermilch;;buttermilk;37;3.5;4;0.5;250;;D;Becher=500
kefir;Kefir;ayran|trinkjoghurt;kefir;55;3.3;4;3;250;;D;
sojamilch;Sojadrink;sojamilch|soja drink;;40;3.5;1.5;2;250;;D;
mandelmilch;Mandeldrink;mandelmilch;;25;0.5;3;1.1;250;;D;
kondensmilch;Kondensmilch;kaffeesahne|bärenmarke;;130;6.5;10;7.5;10;;;
schmand;Schmand;crème fraîche|creme fraiche|saure sahne|sauerrahm;sour cream;240;2.5;3.5;24;30;;;Becher=200
mascarpone;Mascarpone;;mascarpone;435;5;4;44;30;;;
ricotta;Ricotta;;ricotta;150;9;3;11;50;;;
joghurt-1-5;Joghurt (1,5 %);fettarmer joghurt|joghurt 1,5;;47;4.3;5;1.5;150;;;Becher=150/Becher groß=500
joghurt-0;Joghurt (0,1 %);magerjoghurt|joghurt 0,1|fettfreier joghurt;;37;4.5;4.5;0.1;150;;;
protein-pudding;Proteinpudding;high protein pudding|ehrmann high protein|protein pudding;protein pudding;80;10;6;1.5;200;;;Becher=200
proteinquark;Proteinquark;high protein quark|protein quark;;75;10;6;1;200;;;Becher=200
quark-20;Quark (20 %);sahnequark|speisequark 20;;110;12;3;5;250;;;Becher=250
quark-40;Quark (40 %);rahmquark;;160;11;3;11;250;;;
kraeuterquark;Kräuterquark;;herb quark;120;8;3;8;100;;;
griess;Grießbrei;griessbrei|grießpudding;semolina pudding;110;4;17;3;250;;;
gouda;Gouda (45 %);gouda jung|gouda alt;gouda cheese;360;25;0;28;30;25;;Scheibe=25
butterkaese;Butterkäse;;;340;22;0;28;30;25;;Scheibe=25
leerdammer;Leerdammer;maasdamer|light käse|käse light;;300;28;0;20;30;25;;Scheibe=25
parmesan;Parmesan;grana padano|pecorino|reibekäse|geriebener käse;grated parmesan;390;35;0;28;10;;;EL=6
cheddar;Cheddar;;cheddar cheese;400;25;1;33;30;20;;Scheibe=20
schmelzkaese;Schmelzkäse;scheiblettenkäse|toastkäse|kraft käse|burgerkäse;processed cheese slices;290;14;6;23;20;20;;Scheibe=20
raclette-kaese;Raclettekäse;raclette käse;raclette cheese;350;23;0;28;50;25;;
halloumi;Halloumi;grillkäse;grilled halloumi;320;22;2;25;100;;;Packung=225
harzer;Harzer Käse;harzer roller|handkäse|quargel;;110;27;0;0.5;50;;;
ziegenkaese;Ziegenkäse;ziegenfrischkäse;goat cheese;300;19;1;25;40;;;
gorgonzola;Blauschimmelkäse;gorgonzola|roquefort|bavaria blu;blue cheese;360;19;0;31;30;;;
babybel;Mini-Käse;babybel|mini babybel;mini babybel cheese;300;22;0;24;20;20;;
streichkaese;Streichkäse;käsecreme|kiri|la vache qui rit;;250;10;5;21;20;;;
eiweiss-ei;Eiklar;eiweiß|eiklar|egg white;egg whites;48;11;0.7;0.2;33;33;;
eigelb;Eigelb;dotter;egg yolk;340;16;0.3;31;18;18;;
pochiertes-ei;Pochiertes Ei;eggs benedict;a poached egg;145;12.5;0.8;10;60;60;;
eier-speck;Eier mit Speck;bacon and eggs|ham and eggs|strammer max;bacon and eggs;250;15;1;21;200;;;

# Fleisch
huehnerschenkel;Hähnchenschenkel;hähnchenkeule|chicken drumstick|hühnerkeule;chicken drumsticks;210;24;0;13;200;120;;
chicken-wings;Chicken Wings;hot wings|hähnchenflügel|wings;buffalo chicken wings;260;20;3;18;200;35;;
putenbrust;Putenbrust;pute gebraten|truthahn|putensteak;turkey breast;115;24;0;2;150;;;
haehnchen-paniert;Hähnchen paniert;chicken crispy|crispy chicken|chicken tenders|hähnchenschnitzel paniert|chicken strips;crispy fried chicken strips;250;17;14;14;150;30;;
rinderhack;Rinderhack;;;220;20;0;15;125;;;Packung=500
haehnchen-hack;Geflügelhack;putenhack|hähnchenhack;;150;20;0;7.5;125;;;
schweinefilet;Schweinefilet;schweinefleisch filet;pork tenderloin;125;22;0;4;150;;;
kotelett;Kotelett;schweinekotelett|stielkotelett;a pork chop;230;24;0;15;200;;;Stück=200
nackensteak;Nackensteak;schweinenacken|grillsteak;grilled pork neck steak;250;20;0;19;200;;;
spareribs;Spareribs;ribs|rippchen|schälrippchen;bbq spare ribs;300;20;6;22;350;;;
pulled-pork;Pulled Pork;;pulled pork;220;20;6;12;150;;;
rindfleisch-gekocht;Rindfleisch (gekocht);tafelspitz|suppenfleisch|siedfleisch;boiled beef;180;28;0;7;150;;;
lamm;Lammfleisch;lamm|lammkotelett|lammkeule;lamb chops;230;20;0;17;150;;;
ente;Ente;entenbrust|gans|gänsebraten;roast duck;280;19;0;23;200;;;
wild;Wild;hirsch|reh|wildschwein;venison;130;22;0;4;150;;;
leber;Leber;hühnerleber|rinderleber|kalbsleber;liver;140;20;4;5;150;;;
kassler;Kassler;kasseler;smoked pork chop;170;21;1;9;150;;;
schweinebauch;Schweinebauch;bauchfleisch|krustenbraten bauch|wammerl;pork belly;400;16;0;37;150;;;
haxe;Schweinshaxe;haxn|eisbein|schweinehaxe;roasted pork knuckle;260;20;0;20;400;;;
doener-fleisch;Dönerfleisch;döner fleisch|kebabfleisch;doner kebab meat;220;17;3;16;150;;;
chorizo;Chorizo;;chorizo;450;24;2;38;30;;;
mettwurst;Mettwurst;teewurst|streichwurst|zwiebelmett;;400;14;0.5;38;30;;;
leberwurst;Leberwurst;leberpastete|pastete;liver sausage spread;310;13;1;28;30;;;
bierschinken;Bierschinken;jagdwurst|gelbwurst|bierwurst;;210;15;0.5;17;30;15;;Scheibe=15
putenwurst;Geflügelwurst;geflügelaufschnitt|putensalami|hähnchenbrust aufschnitt;;140;18;1;7;30;10;;
rohschinken;Rohschinken;serrano|parma|prosciutto|schwarzwälder schinken|katenschinken;prosciutto slices;250;26;0;16;30;10;;
weisswurst;Weißwurst;weißwürste;bavarian white sausages;270;11;0;25;80;80;;Paar=160
krakauer;Krakauer;cabanossi|knacker|mettenden|landjäger;;310;16;1;27;100;100;;
wiener-gegrillt;Grillwurst;grillwürstchen|nürnberger|nürnberger rostbratwurst;grilled sausages;310;14;1;28;100;25;;
cevapcici;Cevapcici;cevapi|köfte|kofte|adana;cevapcici grilled minced meat;240;17;3;18;200;35;;
sucuk;Sucuk;knoblauchwurst;sucuk sausage;400;20;2;35;50;;;
corned-beef;Corned Beef;;;160;22;0;8;50;;;
wurstsalat;Wurstsalat;straßburger wurstsalat;sausage salad;220;10;3;19;200;;;
fleischsalat;Fleischsalat;;meat salad;300;8;5;28;50;;;

# Fisch
forelle;Forelle;forellenfilet|räucherforelle;trout fillet;110;20;0;3;150;;;
kabeljau;Kabeljau;dorsch|skrei;cod fillet;80;18;0;0.7;150;;;
seelachs;Seelachs;alaska seelachs|pollack;;80;18;0;0.9;150;;;
hering;Hering;matjes|bismarckhering|rollmops;pickled herring;210;17;3;15;100;;;
makrele;Makrele;räuchermakrele;smoked mackerel;220;19;0;16;100;;;
sardinen;Sardinen;sardellen|anchovis;sardines;210;24;0;12;100;;;Dose=105
backfisch;Backfisch;fish and chips|bratfisch|panierter fisch|schollenfilet paniert;battered fried fish;220;14;14;12;200;;;
fischbroetchen;Fischbrötchen;matjesbrötchen|backfischbrötchen|lachsbrötchen;a fish sandwich;230;11;25;9;150;150;;
tintenfisch;Tintenfisch;calamari|calamares|tintenfischringe|octopus;fried calamari rings;200;12;15;10;150;;;
muscheln;Muscheln;miesmuscheln;mussels;90;12;4;2.5;250;;;
lachs-geraeuchert;Räucherlachs;graved lachs|lachsscheiben;smoked salmon slices;180;21;0;10;50;;;Packung=100
thunfisch-steak;Thunfischsteak;thunfisch frisch;seared tuna steak;140;25;0;4;150;;;
garnelen-gebraten;Knoblauchgarnelen;gambas al ajillo|scampi gebraten;garlic shrimp;160;17;2;9;150;;;
surimi;Surimi;krebsfleisch|crab sticks;crab sticks;100;8;14;1;50;15;;
fischfrikadelle;Fischfrikadelle;fischbulette;;180;12;12;9;100;100;;

# Eier, Fette, Nüsse, Samen
olivenoel;Olivenöl;natives olivenöl;olive oil;884;0;0;100;10;;;EL=10/TL=4
rapsoel;Rapsöl;sonnenblumenöl|pflanzenöl|bratöl;;884;0;0;100;10;;;EL=10/TL=4
kokosoel;Kokosöl;kokosfett;;890;0;0;99;10;;;EL=10
butterschmalz;Butterschmalz;ghee|schmalz|griebenschmalz;;890;0.3;0;99;10;;;EL=12
walnuesse;Walnüsse;walnuss;walnuts;690;15;11;65;30;;;Handvoll=30
cashews;Cashewkerne;cashew|cashews;cashew nuts;580;18;30;44;30;;;Handvoll=30
haselnuesse;Haselnüsse;haselnuss;hazelnuts;640;15;11;61;30;;;Handvoll=30
pistazien;Pistazien;pistazie;pistachios;580;20;28;45;30;;;Handvoll=30
erdnuesse-gesalzen;Erdnüsse (geröstet, gesalzen);erdnüsse geröstet|ültje;salted peanuts;610;25;12;50;30;;;Handvoll=30/Tüte=200
macadamia;Macadamia;;macadamia nuts;730;8;14;76;30;;;
paranuesse;Paranüsse;;brazil nuts;670;14;12;67;30;;;
studentenfutter;Studentenfutter;trail mix|nuss frucht mix;trail mix;460;12;40;29;40;;;Handvoll=40
sonnenblumenkerne;Sonnenblumenkerne;kürbiskerne|pinienkerne;sunflower seeds;590;22;12;50;15;;;EL=10
chiasamen;Chiasamen;chia|chia samen;chia seeds;480;17;8;31;15;;;EL=12
leinsamen;Leinsamen;geschroteter leinsamen;flax seeds;530;18;2;42;10;;;EL=10
sesam;Sesam;tahini|sesampaste;sesame;600;18;10;55;10;;;EL=10
mandelmus;Mandelmus;nussmus|cashewmus|haselnussmus;almond butter;640;24;7;55;15;;;EL=15/TL=7
kokosmilch;Kokosmilch;coconut milk;coconut milk;180;1.8;3;18;100;;;Dose=400

# Backen & Zutaten
mehl;Mehl;weizenmehl|dinkelmehl|type 405;flour;345;10;72;1;30;;;EL=10
zucker-brauner;Brauner Zucker;rohrzucker|kokosblütenzucker;brown sugar;380;0;98;0;10;;;TL=5/EL=12
puderzucker;Puderzucker;;powdered sugar;400;0;100;0;10;;;EL=8
ahornsirup;Ahornsirup;agavendicksaft|sirup|dattelsirup|reissirup;maple syrup;260;0;67;0;20;;;EL=20/TL=7
suessstoff;Süßstoff;stevia|erythrit|xylit|süßungsmittel;;0;0;0;0;1;;;
backpulver;Backpulver;hefe|trockenhefe|natron;;100;0;25;0;5;;;
speisestaerke;Speisestärke;maisstärke|mondamin;cornstarch;350;0.5;86;0.1;10;;;EL=10
kakaopulver;Kakaopulver;backkakao;cocoa powder;350;20;11;21;10;;;EL=7
schokodrops;Schokodrops;schokostreusel|schokoraspel|streusel;;480;5;63;24;10;;;EL=12
proteinpulver;Proteinpulver;whey|whey pulver|eiweißpulver|protein pulver|veganes protein;protein powder scoop;380;75;8;5;30;30;;Scoop=30/Messlöffel=30
haferkleie;Haferkleie;;oat bran;360;17;55;7;30;;;EL=8
`
