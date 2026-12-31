// Getränke aus dem Supermarkt-Regal (Rewe, Edeka, Aldi, Lidl …) – Richtwerte pro 100 ml.
// Markenwerte sind Näherungen, Rezepturen ändern sich (Zuckerreduktion!) – für exakte Werte Barcode scannen.
// Mischgetränke/Cocktails: typisches Rezept (Longdrink = 4 cl Spirituose + ca. 210 ml Mixer), pro 100 ml Getränk.
// Format wie grund.ts: id;Name;Synonyme;Foto;kcal;Eiweiß;KH;Fett;Portion ml;Stück;Flags;Portionen
export const GETRAENKE = `
# Wasser
wasser-sprudel;Wasser mit Kohlensäure;sprudel|sprudelwasser|classic wasser|medium wasser|gerolsteiner|apollinaris|vio wasser|adelholzener|saskia|aqua culinaris|selters|rheinfels|bad vilbeler|staatl fachingen|vittel|evian|volvic|san pellegrino|sodastream;;0;0;0;0;250;;DW;Glas=250/Flasche=500/Flasche groß=1000/Kiste=12000
leitungswasser;Leitungswasser;kranwasser|wasser aus der leitung|hahnenwasser;;0;0;0;0;250;;DW;Glas=250/Flasche=500/Karaffe=1000

# Cola
coca-cola;Coca-Cola;coca cola|cocacola|coke|cola classic|coca cola classic;;42;0;10.6;0;330;;D;Dose=330/Flasche=500/Glasflasche=330/Flasche groß=1000/1,5 l=1500/Glas=200
coca-cola-zero;Coca-Cola Zero;coke zero|cola zero|coca cola zero|zero cola|cola zero zucker|coca cola zero zucker;;0.3;0;0;0;330;;D;Dose=330/Flasche=500/Flasche groß=1000/Glas=200
coca-cola-light;Coca-Cola light;cola light|coke light|diet coke|coca cola light;;0.4;0;0;0;330;;D;Dose=330/Flasche=500/Flasche groß=1000/Glas=200
cherry-coke;Cherry Coke;coca cola cherry|cola kirsch|kirsch cola|cherry cola;;45;0;11.2;0;330;;D;Dose=330/Flasche=500
pepsi;Pepsi;pepsi cola;;43;0;11;0;330;;D;Dose=330/Flasche=500/Flasche groß=1000
pepsi-max;Pepsi Max;pepsi zero|pepsi max zero|pepsi light|pepsi zucker frei;;0.4;0;0;0;330;;D;Dose=330/Flasche=500/Flasche groß=1000
fritz-kola;fritz-kola;fritz kola|fritzkola|fritz cola;;42;0;10.5;0;330;;D;Flasche=330/Flasche groß=500
afri-cola;Afri Cola;afri|afrikola;;42;0;10.5;0;330;;D;Flasche=330/Flasche groß=1000
cola-discounter;Eigenmarken-Cola;river cola|freeway cola|ja cola|gut und günstig cola|k classic cola|club cola|cola eigenmarke|discounter cola;;40;0;10;0;500;;D;Flasche=500/Flasche groß=1500/Dose=330
cola-zero-discounter;Eigenmarken-Cola zero;river cola zero|freeway cola zero|cola zuckerfrei;;0.5;0;0;0;500;;D;Flasche=500/Flasche groß=1500/Dose=330
mezzo-mix;Mezzo Mix;mezzomix|cola orange;;40;0;9.8;0;500;;D;Dose=330/Flasche=500/Flasche groß=1000
mezzo-mix-zero;Mezzo Mix Zero;mezzo mix zero|spezi zero|cola mix zero;;0.5;0;0;0;500;;D;Dose=330/Flasche=500

# Limonade
fanta-sorten;Fanta Exotic & Co.;fanta exotic|fanta lemon|fanta mango|fanta cassis|fanta mandarine|fanta grape|fanta pineapple;;38;0;9;0;330;;D;Dose=330/Flasche=500/Flasche groß=1000
fanta-rot;Fanta Rot (Erdbeere);fanta rot|rote fanta|fanta erdbeere|fanta strawberry|fanta red|fanta berry|fanta kirsche;;51;0;13.5;0;330;;D;Dose=330/Flasche=500/Flasche groß=1000
fanta-rot-zero;Fanta Rot Zero;fanta erdbeere zero|fanta strawberry zero|rote fanta zero|fanta rot zero;;3;0;0.4;0;330;;D;Dose=330/Flasche=500
fanta-zero;Fanta Zero;fanta zero zucker|fanta light|fanta zuckerfrei;;1;0;0.2;0;330;;D;Dose=330/Flasche=500
sprite-zero;Sprite Zero;sprite zero zucker|sprite light|7up free|7up zero;;1;0;0.2;0;330;;D;Dose=330/Flasche=500
mirinda;Mirinda;mirinda orange|sinalco|sinalco orange|orangenlimonade|orangina;;40;0;9.6;0;330;;D;Dose=330/Flasche=500
almdudler;Almdudler;almdudler kräuterlimonade|kräuterlimonade;;33;0;8;0;330;;D;Flasche=330/Flasche groß=500
club-mate;Club-Mate;club mate|mate limo|mio mio mate|flora power|mate eistee;;20;0;5;0;500;;D;Flasche=500/Flasche klein=330
bionade;Bionade;bionade holunder|bionade ingwer orange|bionade litschi;;25;0;6;0;330;;D;Flasche=330/Flasche groß=500
lemonaid;Lemonaid;lemon aid|lemonaid limette|charitea|chari tea;;28;0;7;0;330;;D;Flasche=330
zitronenlimo;Zitronenlimonade;zitronen limo|zitronenlimo|klare limo|limette limo|lemon soda;;35;0;8.5;0;330;;D;Flasche=500/Flasche groß=1000
schwip-schwap;Schwip Schwap;schwipschwap|cola mix pepsi;;38;0;9.4;0;330;;D;Dose=330/Flasche=500
tonic-water;Tonic Water;tonic|schweppes tonic|indian tonic|thomas henry tonic|fever tree tonic|schweppes wild berry|wild berry;;25;0;6;0;200;;D;Flasche=200/Flasche groß=1000/Dose=330
bitter-lemon;Bitter Lemon;schweppes bitter lemon;;38;0;9.3;0;200;;D;Flasche=200/Flasche groß=1000
ginger-beer;Ginger Beer;ingwerlimonade|thomas henry ginger beer|fever tree ginger beer|ginger beer zero;;40;0;9.5;0;200;;D;Flasche=200
cream-soda;Waldmeister-Brause;waldmeisterlimo|brause|ahoj brause|himbeerbrause|kirschlimo;;40;0;10;0;330;;D;Flasche=500
malzbier;Malzbier;vitamalz|karamalz|malztrunk|malz;;45;0.3;11;0;330;;D;Flasche=330/Flasche groß=500

# Energy Drinks
red-bull;Red Bull;redbull|red bull energy|red bull dose|red bull edition|red bull red edition|red bull blue edition|red bull white edition|red bull summer edition|red bull winter edition;;46;0;11;0;250;;D;Dose=250/Dose groß=355/Dose XL=473
red-bull-zero;Red Bull Sugarfree;red bull zero|red bull sugar free|red bull zuckerfrei;;3;0;0;0;250;;D;Dose=250/Dose groß=355
monster;Monster Energy;monster|monster energy original|monster grün|monster green|monster dose|monster mango loco|mango loco|monster juice|monster pipeline punch|pipeline punch|monster khaotic|monster pacific punch;;47;0;11.5;0;500;;D;Dose=500
monster-ultra;Monster Ultra;monster zero|monster ultra white|monster weiß|monster ultra paradise|monster ultra fiesta|monster ultra rosa|monster ultra watermelon|monster zero sugar|monster ultra peachy keen;;2;0;0.5;0;500;;D;Dose=500
goenrgy;Gönrgy;gönrgy|goenrgy|gönnergy|gönergy|gönrgy energy|monte energy|montanablack energy;;4;0;0.6;0;500;;D;Dose=500
rockstar;Rockstar;rockstar energy|rockstar original;;47;0;11;0;500;;D;Dose=500
rockstar-zero;Rockstar Zero;rockstar sugar free|rockstar refresh;;3;0;0.5;0;500;;D;Dose=500
energy-discounter;Eigenmarken-Energy;booster|booster energy|effect|effect energy|28 black|28black|flying power|xixo energy|kong strong|power horse|mixxed up|ja energy|river energy;;46;0;11;0;250;;D;Dose=250/Dose groß=500
energy-zero-discounter;Eigenmarken-Energy zero;booster zero|effect zero|28 black zero|celsius|reign|prime energy|holy energy;;3;0;0.4;0;500;;D;Dose=250/Dose groß=500
prime-hydration;Prime Hydration;prime|prime drink|prime hydration drink;;5;0;1.2;0;500;;D;Flasche=500

# Eistee
lipton-peach;Lipton Ice Tea Pfirsich;lipton|lipton ice tea|lipton peach|lipton pfirsich|lipton eistee|lipton ice tea peach;;19;0;4.5;0;500;;D;Flasche=500/Flasche groß=1250/Dose=330
lipton-lemon;Lipton Ice Tea Zitrone;lipton lemon|lipton zitrone|lipton ice tea lemon;;19;0;4.5;0;500;;D;Flasche=500/Flasche groß=1250/Dose=330
lipton-green;Lipton Green Ice Tea;lipton green|lipton grüntee|lipton green tea|lipton green ice tea;;18;0;4.3;0;500;;D;Flasche=500/Flasche groß=1250
lipton-zero;Lipton Ice Tea Zero;lipton zero|lipton zuckerfrei|lipton peach zero;;1;0;0.2;0;500;;D;Flasche=500/Flasche groß=1250
fuze-peach;Fuze Tea Pfirsich-Hibiskus;fuze|fuze tea|fuzetea|fuze pfirsich|fuze peach|fuze tea pfirsich|fuze pfirsich hibiskus;;19;0;4.4;0;400;;D;Flasche=400/Flasche groß=1250/Dose=330
fuze-lemon;Fuze Tea Zitrone-Zitronengras;fuze zitrone|fuze lemon|fuze tea zitrone|fuze tea lemon;;19;0;4.4;0;400;;D;Flasche=400/Flasche groß=1250
fuze-green;Fuze Tea Grüntee;fuze grüntee|fuze green tea|fuze mango kamille|fuze tea grüner tee|fuze waldfrucht;;17;0;4;0;400;;D;Flasche=400/Flasche groß=1250
fuze-zero;Fuze Tea Zero;fuze zero|fuze tea zero|fuze zuckerfrei;;1;0;0.2;0;400;;D;Flasche=400
arizona-green;Arizona Green Tea;arizona|arizona grüntee|arizona green tea honig|arizona green tea with honey|arizona ginseng;;26;0;6.4;0;500;;D;Dose=500/Flasche=500/Flasche groß=1500
arizona-mango;Arizona Mucho Mango;arizona mango|mucho mango;;38;0;9.5;0;500;;D;Dose=500
arizona-watermelon;Arizona Watermelon;arizona wassermelone|arizona watermelon fruit juice;;33;0;8.2;0;500;;D;Dose=500
arizona-peach;Arizona Peach Iced Tea;arizona peach|arizona pfirsich;;37;0;9.2;0;500;;D;Dose=500
arizona-lemon;Arizona Lemon Iced Tea;arizona lemon|arizona zitrone|arizona iced tea lemon;;37;0;9.2;0;500;;D;Dose=500
arizona-palmer;Arizona Arnold Palmer;arnold palmer|arizona half and half|arizona lemonade iced tea;;33;0;8.2;0;500;;D;Dose=500
arizona-kiwi;Arizona Kiwi Strawberry;arizona kiwi|arizona kiwi erdbeer|kiwi strawberry;;40;0;10;0;500;;D;Dose=500
arizona-pomegranate;Arizona Pomegranate;arizona granatapfel|arizona pomegranate green tea;;28;0;7;0;500;;D;Dose=500
arizona-blueberry;Arizona Blueberry White Tea;arizona blueberry|arizona heidelbeere|arizona white tea;;28;0;7;0;500;;D;Dose=500
arizona-zero;Arizona Zero;arizona zero|arizona diet|arizona zuckerfrei;;1;0;0.2;0;500;;D;Dose=500
capri-sun;Capri-Sun;capri sun|capri sonne|capri sun orange|capri sun mystery|capri sun kirsch|capri sun multivitamin;;22;0;5.3;0;200;;D;Beutel=200/Beutel groß=330
eistee-discounter;Eigenmarken-Eistee;pfanner|pfanner eistee|nestea|eistee pfirsich|eistee zitrone|eistee tetrapack|ja eistee|river eistee;;30;0;7;0;500;;D;Tetrapack=500/Flasche groß=1500

# Säfte & Schorlen
ananassaft;Ananassaft;ananas saft;;50;0.3;12;0;200;;D;Glas=200
grapefruitsaft;Grapefruitsaft;grapefruit saft;;40;0.5;9;0.1;200;;D;Glas=200
maracujanektar;Maracujanektar;maracuja saft|maracujasaft;;60;0.4;14;0;200;;D;Glas=200
mangonektar;Mangonektar;mango saft|mangosaft;;60;0.2;14;0;200;;D;Glas=200
cranberrysaft;Cranberrynektar;cranberry saft|cranberrysaft|cranberry juice;;50;0;12;0;200;;D;Glas=200
pfirsichnektar;Pfirsichnektar;pfirsich saft|pfirsichsaft;;50;0.3;12;0;200;;D;Glas=200
johannisbeernektar;Johannisbeernektar;johannisbeersaft|schwarze johannisbeere saft;;55;0.2;13;0;200;;D;Glas=200
karottensaft;Karottensaft;möhrensaft|karotten saft|rote bete saft|rote beete saft;;30;0.6;6;0.1;200;;D;Glas=200
granatapfelsaft;Granatapfelsaft;granatapfel saft;;65;0.2;15;0;200;;D;Glas=200
zitronensaft;Zitronensaft;limettensaft|zitrone gepresst;;25;0.4;2.5;0.1;20;;D;Schuss=10/Glas=200
rhabarberschorle;Rhabarberschorle;rhabarber schorle;;25;0;6;0;500;;D;Glas=300/Flasche=500
johannisbeerschorle;Johannisbeerschorle;johannisbeer schorle|traubenschorle|maracujaschorle|mangoschorle|orangenschorle|kirschschorle|vio schorle|vio bio schorle;;25;0;6;0;500;;D;Glas=300/Flasche=500
lift-apfelschorle;Lift Apfelschorle;lift|lift apfel|lift apfelschorle|apollinaris lift;;21;0;5;0;500;;D;Flasche=500/Flasche groß=1000/Dose=330
aromawasser;Wasser mit Geschmack;volvic touch|volvic zitrone|volvic tee|aquarius|vio limo|gerolsteiner naturell zitrone|wasser zitrone|wasser mit zitrone geschmack|flavoured water;;15;0;3.6;0;500;;D;Flasche=500/Flasche groß=1500
sirup-wasser;Wasser mit Sirup;sirupwasser|holundersirup wasser|himbeersirup|teekanne sirup;;25;0;6;0;250;;D;Glas=250

# Kaffee & Tee
cold-brew;Cold Brew;cold brew coffee|kalter kaffee;;2;0.2;0.3;0;300;;D;
iced-latte;Iced Latte;eis latte|iced latte macchiato|eiskaffee ohne eis|ice latte;;40;2;3.5;1.8;400;;D;Becher=400/Grande=470
kaffee-hafer;Kaffee mit Hafermilch;hafer latte|oat latte|hafer cappuccino|cappuccino hafer;;30;0.6;3.5;1.3;250;;D;Tasse=250
eistee-selbst;Eistee selbstgemacht;eistee ohne zucker|ungesüßter eistee;;3;0;0.6;0;300;;D;
mate-tee;Mate-Tee;mate tee|yerba mate;;1;0;0.2;0;250;;D;Tasse=250/Kanne=1000
tee-schwarz;Schwarzer Tee;schwarztee|schwarz tee|earl grey|english breakfast|darjeeling|assam tee|chai tee|ostfriesentee;;1;0;0.2;0;250;;D;Tasse=250/Becher=300/Kanne=1000
tee-gruen;Grüner Tee;grüntee|grün tee|sencha|jasmintee|weißer tee;;1;0;0.2;0;250;;D;Tasse=250/Becher=300/Kanne=1000

# Milch & Milchdrinks
ayran;Ayran;ayran trinkjoghurt|yayla ayran;;35;1.7;2.4;1.8;250;;D;Becher=250
lassi;Mango Lassi;lassi|mango lassi;;90;2.7;15;2;300;;D;Glas=300
bubble-tea;Bubble Tea;boba|boba tea|milk tea mit perlen|milchtee;;70;0.8;14;1.5;500;;D;Becher=500/Becher groß=700
oatly-barista;Oatly Barista;oatly|oatly barista|haferdrink barista|barista hafer;;59;1;6.6;3;250;;D;Glas=200/Schuss=30
reisdrink;Reisdrink;reismilch;;50;0.1;10;1;250;;D;Glas=200
kokosdrink;Kokosdrink;kokosmilch drink|alpro kokos;;20;0.1;2.7;0.9;250;;D;Glas=200
nesquik;Nesquik fertig;nesquik|kaba fertig|kakaodrink|kakao tetrapack|schoko drink;;75;3.2;11;1.6;250;;D;Becher=250/Tetrapack=500

# Bier
pils;Pils;pilsener|pilsner|krombacher|warsteiner|bitburger|veltins|beck's|becks|jever|radeberger|könig pilsener|oettinger|wernesgrüner|hasseröder|holsten|astra|flensburger|rothaus|sternburg|landbier;;42;0.5;3;0;500;;D;Flasche=500/kleine Flasche=330/Dose=500/Glas=300/Maß=1000/Kiste=10000
helles;Helles;augustiner|augustiner hell|tegernseer|paulaner hell|lager|lagerbier|zwickel|kellerbier|märzen|export|dortmunder export;;44;0.5;3.3;0;500;;D;Flasche=500/Maß=1000/Glas=300
koelsch;Kölsch;früh kölsch|reissdorf|gaffel|sion kölsch|mühlen kölsch;;42;0.5;3;0;200;;D;Stange=200/Glas=200/Flasche=500/Kranz=2200
altbier;Altbier;alt|diebels|frankenheim|uerige|schlösser alt;;43;0.5;3.2;0;250;;D;Glas=250/Flasche=500
weizen-hell;Weizenbier;weißbier hell|paulaner weißbier|erdinger|franziskaner|schöfferhofer weizen|maisels|weihenstephaner|hefeweizen hell|kristallweizen;;46;0.5;3.4;0;500;;D;Glas=500/Flasche=500/kleine Flasche=330
weizen-dunkel;Dunkles Weizen;weizen dunkel|dunkles weißbier|hefeweizen dunkel;;48;0.5;3.8;0;500;;D;Glas=500/Flasche=500
dunkel;Dunkles Bier;dunkles|schwarzbier|köstritzer|stout|guinness|porter;;42;0.4;3.5;0;500;;D;Flasche=500/Glas=300/Pint=568
bockbier;Bockbier;bock|doppelbock|weizenbock|salvator|maibock;;65;0.6;5;0;500;;D;Flasche=500/Glas=300
heineken;Heineken;heineken bier|amstel|carlsberg|tuborg|stella artois|grolsch;;42;0.4;3.2;0;330;;D;Flasche=330/Dose=500/Flasche groß=500
corona;Corona Extra;corona|corona bier|sol bier|modelo|san miguel;;42;0.4;3.5;0;355;;D;Flasche=355
desperados;Desperados;desperados bier|tequila bier;;63;0.4;6;0;330;;D;Flasche=330/Flasche groß=650
bier-alkfrei-pils;Alkoholfreies Pils;krombacher 0,0|bitburger 0,0|becks blue|clausthaler|jever fun|veltins alkoholfrei|warsteiner alkoholfrei|alkoholfreies bier pils;;25;0.4;5;0;500;;D;Flasche=500/kleine Flasche=330
bier-alkfrei-weizen;Alkoholfreies Weizen;erdinger alkoholfrei|paulaner alkoholfrei|franziskaner alkoholfrei|maisels alkoholfrei|weizen 0,0;;25;0.5;5.3;0;500;;D;Flasche=500/Glas=500
radler-alkfrei;Radler alkoholfrei;alkoholfreies radler|radler 0,0|krombacher radler 0,0|alster alkoholfrei;;28;0.2;6.5;0;500;;D;Flasche=500/kleine Flasche=330
diesel;Diesel (Bier + Cola);colabier|cola bier|krefelder|cola weizen|schmutziges|bier mit cola|biercola;;43;0.3;6.8;0;500;;D;Glas=500/Flasche=500
russ;Russ (Weizen + Limo);russn|russe|russ maß|weizen mit sprite|weizen mit limo|weizenradler;;40;0.3;6;0;500;;D;Glas=500
mixery;Mixery;mixery bier|mixery cola|bier mix cola|karlsberg mixery;;48;0.3;7.5;0;330;;D;Flasche=330/Flasche groß=500
cider-flasche;Cider (Somersby, Strongbow);somersby|strongbow|kingswood|magners|cider flasche|apfel cider|somersby apfel|somersby blackberry;;48;0;5.5;0;330;;D;Flasche=330/Dose=500

# Wein & Sekt
rotwein-trocken;Rotwein trocken;trockener rotwein|merlot|cabernet|primitivo|spätburgunder|dornfelder|rioja|chianti|shiraz|tempranillo|malbec|montepulciano|zinfandel|pinot noir;;85;0.1;2.5;0;200;;D;Glas=200/kleines Glas=100/Flasche=750/Schoppen=250
rotwein-lieblich;Rotwein lieblich;lieblicher rotwein|halbtrockener rotwein|rotwein halbtrocken|rotwein süß|lambrusco;;95;0.1;6;0;200;;D;Glas=200/Flasche=750
weisswein-trocken;Weißwein trocken;trockener weißwein|riesling|grauburgunder|weißburgunder|sauvignon blanc|chardonnay|pinot grigio|grüner veltliner|silvaner|müller thurgau|vinho verde;;78;0.1;1.5;0;200;;D;Glas=200/kleines Glas=100/Flasche=750/Schoppen=250
weisswein-lieblich;Weißwein lieblich;lieblicher weißwein|weißwein halbtrocken|halbtrockener weißwein|weißwein süß|spätlese|auslese;;90;0.1;5;0;200;;D;Glas=200/Flasche=750
rose;Roséwein;rosé|rose wein|roséwein|rosewein|weißherbst;;80;0.1;2.5;0;200;;D;Glas=200/Flasche=750
federweisser;Federweißer;federweißer|federweisser|neuer wein|sturm;;70;0.3;10;0;200;;D;Glas=200/Flasche=1000
wein-alkfrei;Wein alkoholfrei;alkoholfreier wein|alkoholfreier rotwein|alkoholfreier weißwein;;25;0;5.5;0;200;;D;Glas=200/Flasche=750
sekt-trocken;Sekt trocken;sekt|rotkäppchen|mumm|henkell|freixenet|söhnlein|schaumwein|crémant;;85;0.2;3;0;100;;D;Glas=100/Flasche=750/Piccolo=200
sekt-halbtrocken;Sekt halbtrocken;sekt süß|rotkäppchen halbtrocken|mumm halbtrocken|sekt mild;;95;0.2;5;0;100;;D;Glas=100/Flasche=750/Piccolo=200
prosecco;Prosecco;prosecco frizzante|prosecco spumante|secco|frizzante|cava;;78;0.1;1.8;0;100;;D;Glas=100/Flasche=750/Piccolo=200
champagner;Champagner;champagne|moët|moet|veuve clicquot|dom perignon;;80;0.2;1.5;0;100;;D;Glas=100/Flasche=750
sekt-alkfrei;Sekt alkoholfrei;alkoholfreier sekt|rotkäppchen alkoholfrei|kindersekt|alkoholfreier secco;;32;0;7.5;0;100;;D;Glas=100/Flasche=750
portwein;Portwein;port|sherry|marsala|dessertwein|madeira;;150;0.2;12;0;50;;D;Glas=50/Flasche=750
sangria;Sangria;sangria eimer|tinto de verano|bowle|erdbeerbowle|maibowle;;85;0.1;9;0;250;;D;Glas=250/Eimer=1500
eierpunsch;Eierpunsch;eierpunsch weihnachtsmarkt;;140;2;14;4;200;;D;Tasse=200

# Spirituosen (pur, pro 100 ml – ein Shot = 2 cl)
wodka;Wodka;vodka|absolut|smirnoff|gorbatschow|puschkin|eristoff|grey goose|belvedere|wodka gorbatschow;;210;0;0;0;20;;D;Shot=20/Doppelter=40/Flasche=700
gin;Gin;bombay|bombay sapphire|gordon's|tanqueray|hendrick's|monkey 47|beefeater|gin pur;;220;0;0;0;40;;D;Shot=20/Doppelter=40/Flasche=700
rum;Rum;brauner rum|weißer rum|pott rum|kraken;;210;0;0;0;20;;D;Shot=20/Doppelter=40/Flasche=700
bacardi-razz;Bacardi Razz;bacardi red|bacardi rot|razz|bacardi himbeer|bacardi limón|bacardi coconut|bacardi spiced;;215;0;5;0;20;;D;Shot=20/Doppelter=40/Flasche=700
whisky;Whisky;whiskey|johnnie walker|jameson|ballantine's|bourbon|scotch|single malt|four roses|tullamore;;225;0;0;0;40;;D;Shot=20/Doppelter=40/Flasche=700
tequila;Tequila;tequila silver|tequila gold|mezcal|sierra tequila|jose cuervo;;215;0;0;0;20;;D;Shot=20/Flasche=700
jaegermeister;Jägermeister;jäger|jaegermeister|jägi|kräuterlikör;;245;0;11;0;20;;D;Shot=20/Doppelter=40/Flasche=700/Flachmann=40
ouzo;Ouzo;raki|pastis|pernod|ouzo shot;;225;0;2;0;20;;D;Shot=20/Flasche=700
sambuca;Sambuca;sambuca shot|anislikör;;340;0;35;0;20;;D;Shot=20/Flasche=700
korn;Korn;doppelkorn|klarer|kornbrand|nordhäuser|berentzen korn;;190;0;0;0;20;;D;Shot=20/Flasche=700
obstler;Obstler;obstbrand|williams|williams christ|kirschwasser|himbeergeist|zwetschgenwasser|grappa|slibowitz|mirabellenschnaps;;225;0;0;0;20;;D;Shot=20/Flasche=700
weinbrand;Weinbrand / Cognac;cognac|brandy|asbach|asbach uralt|chantré|metaxa|hennessy|calvados|armagnac;;215;0;1;0;40;;D;Shot=20/Doppelter=40/Flasche=700
absinth;Absinth;absinthe;;320;0;0;0;20;;D;Shot=20/Flasche=700
likoer-sahne;Baileys;baileys|sahnelikör|bailey's|amarula|irish cream;;327;3;25;13;40;;D;Glas=40/Shot=20/Flasche=700
amaretto;Amaretto;disaronno|amaretto likör;;290;0;30;0;20;;D;Shot=20/Glas=40/Flasche=700
eierlikoer;Eierlikör;verpoorten|eierlikör|advocaat;;285;4;24;9;20;;D;Shot=20/Glas=40/Flasche=700
licor-43;Licor 43;licor43|vanillelikör;;300;0;30;0;20;;D;Shot=20/Flasche=700
malibu;Malibu;kokoslikör;;200;0;17;0;40;;D;Shot=20/Glas=40/Flasche=700
pfeffi;Pfeffi;pfefferminzlikör|pfeffi shot;;210;0;25;0;20;;D;Shot=20/Fläschchen=20/Flasche=700
limoncello;Limoncello;limoncino|zitronenlikör;;270;0;25;0;20;;D;Shot=20/Flasche=700
campari;Campari;campari bitter|bitterlikör;;225;0;22;0;40;;D;Shot=20/Glas=40/Flasche=700
aperol-pur;Aperol Likör;aperol pur|aperol flasche;;150;0;22;0;40;;D;Glas=40/Flasche=700
wermut;Wermut;martini bianco|martini rosso|martini extra dry|vermouth|cinzano;;145;0;14;0;50;;D;Glas=50/Flasche=750
blue-curacao;Blue Curaçao;curacao|blue curacao;;250;0;27;0;20;;D;Shot=20/Flasche=700
pfirsichlikoer;Pfirsichlikör;peach schnapps|pfirsich schnaps|cassis|creme de cassis|crème de cassis;;220;0;27;0;20;;D;Shot=20/Flasche=700
berentzen-apfel;Berentzen Apfel;berentzen|berentzen apfelkorn|apfelkorn|apfel korn|beerentzen|berenzen;;173;0;15.2;0;20;;D;Shot=20/Doppelter=40/Flasche=700
berentzen-saurer-apfel;Berentzen Saurer Apfel;saurer apfel|saurer apfel likör;;166;0;20;0;20;;D;Shot=20/Doppelter=40/Flasche=700
berentzen-wildkirsche;Berentzen Wildkirsche;berentzen kirsch|berentzen kirsche|wildkirsch likör|kirschlikör;;166;0;20;0;20;;D;Shot=20/Doppelter=40/Flasche=700
berentzen-waldfrucht;Berentzen Waldfrucht;berentzen beere|berentzen waldfrüchte|waldfruchtlikör;;166;0;20;0;20;;D;Shot=20/Doppelter=40/Flasche=700
berentzen-pflaume;Berentzen Pflaume;berentzen plum|pflaumenlikör;;188;0;20;0;20;;D;Shot=20/Doppelter=40/Flasche=700
berentzen-himbeer-pfirsich;Berentzen Himbeere-Pfirsich;berentzen pfirsich|berentzen himbeere|himbeerlikör;;166;0;20;0;20;;D;Shot=20/Doppelter=40/Flasche=700
berentzen-maracuja;Berentzen Maracuja;berentzen passionsfrucht;;177;0;20;0;20;;D;Shot=20/Doppelter=40/Flasche=700
berentzen-waldmeister;Berentzen Waldmeister;waldmeister likör|waldmeisterlikör;;160;0;20;0;20;;D;Shot=20/Doppelter=40/Flasche=700
kleiner-feigling;Kleiner Feigling;feigling|feigenlikör|feigenwodka;;180;0;18;0;20;;D;Shot=20/Doppelter=40/Flasche=700
ficken-likoer;Ficken Likör;ficken|ficken jostabeere|ficken schnaps;;180;0;25;0;20;;D;Shot=20/Doppelter=40/Flasche=700
berliner-luft;Berliner Luft;luft shot|berliner luft pfefferminz;;196;0;25;0;20;;D;Shot=20/Doppelter=40/Flasche=700
mexikaner;Mexikaner;mexikaner shot|tomatenschnaps;;98;0;4;0;20;;D;Shot=20/Doppelter=40/Flasche=700
bacardi;Bacardi Carta Blanca;bacardi|bacardi weiß|bacardi pur;;206;0;0;0;20;;D;Shot=20/Doppelter=40/Flasche=700
captain-morgan;Captain Morgan Spiced;captain morgan|captain|captain morgan gold|spiced rum;;196;0;1;0;20;;D;Shot=20/Doppelter=40/Flasche=700
havana-club;Havana Club;havana|havana club 3|havana club 7;;220;0;0;0;20;;D;Shot=20/Doppelter=40/Flasche=700
strohrum;Stroh 80;strohrum|stroh rum|80er rum|übersee rum;;440;0;0;0;20;;D;Shot=20/Doppelter=40/Flasche=700
rum-54;Rum 54 %;rum 54|pott 54|hansen rum|rum overproof;;297;0;0;0;20;;D;Shot=20/Doppelter=40/Flasche=700
jack-daniels;Jack Daniel's;jack daniels|jacky|jack daniels pur;;220;0;0;0;20;;D;Shot=20/Doppelter=40/Flasche=700
jack-honey;Jack Daniel's Honey;jack honey|jack daniels honey|whiskylikör|honey whisky|jack daniels fire|jack daniels apple|fireball;;290;0;25;0;20;;D;Shot=20/Doppelter=40/Flasche=700
jim-beam;Jim Beam;jim beam pur|jim beam white;;220;0;0;0;20;;D;Shot=20/Doppelter=40/Flasche=700
southern-comfort;Southern Comfort;southern|soco;;232;0;10;0;20;;D;Shot=20/Doppelter=40/Flasche=700
batida;Batida de Côco;batida|batida de coco|mangaroca;;174;0;22;0;20;;D;Shot=20/Doppelter=40/Flasche=700
kahlua;Kahlúa / Kaffeelikör;kahlua|kahlúa|kaffeelikör|tia maria;;244;0;40;0;20;;D;Shot=20/Doppelter=40/Flasche=700
cointreau;Cointreau / Triple Sec;cointreau|triple sec|grand marnier|orangenlikör;;314;0;24;0;20;;D;Shot=20/Doppelter=40/Flasche=700
passoa;Passoã;passoa|maracujalikör|passionsfruchtlikör;;179;0;22;0;20;;D;Shot=20/Doppelter=40/Flasche=700
ramazzotti;Ramazzotti;averna|amaro|ramazzotti amaro;;282;0;30;0;20;;D;Shot=20/Doppelter=40/Flasche=700
fernet;Fernet-Branca;fernet|fernet branca|magenbitter;;234;0;5;0;20;;D;Shot=20/Doppelter=40/Flasche=700
kuemmerling;Kümmerling;kuemmerling|kräuterbitter;;212;0;5;0;20;;D;Shot=20/Doppelter=40/Flasche=700
underberg;Underberg;underberg flasche;;246;0;1;0;20;;D;Shot=20/Doppelter=40/Flasche=700
cachaca;Cachaça;cachaca|pitu|pitú|cachaca 51;;220;0;0;0;20;;D;Shot=20/Doppelter=40/Flasche=700
aquavit;Aquavit / Linie;aquavit|akvavit|malteserkreuz;;220;0;0;0;20;;D;Shot=20/Doppelter=40/Flasche=700
soju;Soju;soju erdbeere|soju pfirsich|chum churum|jinro;;108;0;8;0;50;;D;Shot=50/Flasche=350
sake;Sake (Reiswein);sake|reiswein;;98;0;4;0;100;;D;Schälchen=100/Flasche=750
lillet;Lillet;lillet blanc|lillet rosé|lillet pur;;140;0;12;0;50;;D;Glas=50/Flasche=750
met;Met (Honigwein);met|honigwein|kirschmet|wikingerblut;;119;0;15;0;100;;D;Becher=200/Glas=100/Flasche=750

# Longdrinks (4 cl + Mixer)
bacardi-cola;Bacardi Cola;bacardi mit cola|rum mit cola|rum cola|cuba libre|bacardi mit cola|havana cola|captain cola|captain morgan cola;;69;0;8.9;0;250;;D;Glas=250/Glas groß=400
bacardi-razz-sprite;Bacardi Razz Sprite;bacardi red sprite|bacardi red mit sprite|bacardi razz mit sprite|razz sprite|bacardi sprite|rum sprite|bacardi rot sprite;;50;0;4.4;0;250;;D;Glas=250/Glas groß=400
bacardi-razz-cola;Bacardi Razz Cola;bacardi red cola|razz cola;;70;0;9.3;0;250;;D;Glas=250/Glas groß=400
bacardi-fanta;Bacardi Fanta;rum fanta|bacardi orange|rum o;;65;0;7.3;0;250;;D;Glas=250
wodka-energy;Wodka Energy;wodka mit red bull|wodka mit energy|vodka mit red bull|wodka bull|vodka bull|wodka red bull|vodka energy|wodka e|vodka red bull|energy wodka;;72;0;9.2;0;250;;D;Glas=250/Glas groß=400
wodka-o;Wodka O;wodka mit o saft|wodka mit orangensaft|wodka orange|vodka orange|wodka o saft|screwdriver;;70;0.3;7.6;0.1;250;;D;Glas=250/Glas groß=400
wodka-lemon;Wodka Lemon;wodka bitter lemon|vodka lemon;;67;0;7.8;0;250;;D;Glas=250
wodka-sprite;Wodka Sprite;vodka sprite|wodka 7up|wodka mit sprite;;50;0;3.9;0;250;;D;Glas=250
wodka-cola;Wodka Cola;vodka cola|wodka mit cola;;69;0;8.9;0;250;;D;Glas=250/Glas groß=400
wodka-maracuja;Wodka Maracuja;vodka maracuja|wodka kirsch|wodka cranberry|vodka cranberry;;80;0.2;11;0;250;;D;Glas=250
whisky-cola;Whisky Cola;jacky mit cola|whisky mit cola|jack daniels mit cola|jacky cola|jack cola|jack daniels cola|jim beam cola|whiskey cola|bourbon cola|asbach cola|cognac cola|jacky coke;;71;0;8.9;0;250;;D;Glas=250/Glas groß=400
whisky-cola-zero;Whisky Cola Zero;jacky cola zero|jack cola zero|whiskey cola zero|bacardi cola zero|rum cola zero|wodka cola zero;;36;0;0;0;250;;D;Glas=250
gin-tonic;Gin Tonic;gin mit tonic|gin and tonic|gin & tonic|g&t|gin tonic;;55;0;5;0;250;;D;Glas=250/Glas groß=400
gin-lemon;Gin Lemon;gin bitter lemon|gin sprite|gin ginger;;60;0;6;0;250;;D;Glas=250
korn-cola;Korn Cola;kornmische|korn mit cola|korn sprite|korn fanta|korn o|korn energy|apfelkorn cola;;60;0;7.5;0;250;;D;Glas=250
jaeger-energy;Jägermeister Energy;jägerbomb|jäger bomb|jäger mit red bull|jägermeister mit red bull|jäger energy|jägermeister red bull|jäger mate;;78;0;11.3;0;250;;D;Glas=250
jaeger-cola;Jägermeister Cola;jäger cola|jägermeister mit cola;;76;0;11;0;250;;D;Glas=250
malibu-maracuja;Malibu Maracuja;malibu orange|malibu kirsch|malibu ananas|malibu cola|batida kirsch|batida maracuja;;78;0.2;12;0;250;;D;Glas=250
tequila-o;Tequila Orange;tequila mit o saft|tequila sprite;;68;0.3;7.6;0;250;;D;Glas=250
ouzo-cola;Ouzo Cola;ouzo mit cola|ouzo sprite;;70;0;9;0;250;;D;Glas=250
campari-orange;Campari Orange;campari o|campari soda;;80;0.4;11;0.1;200;;D;Glas=200
moscow-mule;Moscow Mule;mule|munich mule|gin mule|london mule;;68;0;7.5;0;250;;D;Glas=250
dark-stormy;Dark 'n' Stormy;dark and stormy|rum ginger beer;;68;0;7.5;0;250;;D;Glas=250
lillet-wild-berry;Lillet Wild Berry;lillet berry|lillet tonic|lillet vive|wild berry lillet;;58;0;7;0;250;;D;Glas=250
bloody-mary;Bloody Mary;bloody marry|virgin mary;;60;0.6;2.5;0.1;200;;D;Glas=200

# Cocktails
mojito;Mojito;mojitos|mochito;;68;0;6;0;300;;D;Glas=300
virgin-mojito;Mojito alkoholfrei;virgin mojito|alkoholfreier mojito|nojito;;35;0;8.5;0;300;;D;Glas=300
caipirinha;Caipirinha;caipi|caipiroska|caipi roska|caipirissima;;100;0;10;0;200;;D;Glas=200
aperol-spritz;Aperol Spritz;aperol|spritz|spritzer aperol|campari spritz|veneziano;;88;0;9;0;200;;D;Glas=200/Glas groß=350
hugo;Hugo;hugo cocktail|holunder spritz|sarti spritz|limoncello spritz|lillet spritz;;65;0;7;0;250;;D;Glas=250
sex-on-the-beach;Sex on the Beach;sex on the beach cocktail;;90;0.3;10;0;300;;D;Glas=300
tequila-sunrise;Tequila Sunrise;sunrise;;95;0.4;12;0;250;;D;Glas=250
long-island;Long Island Iced Tea;long island|long island ice tea|liit;;130;0;9;0;250;;D;Glas=250
pina-colada;Piña Colada;pina colada|piña colada|virgin colada|swimming pool;;150;0.6;17;5;250;;D;Glas=250
white-russian;White Russian;black russian|white russian cocktail|espresso martini;;170;1;9;7;150;;D;Glas=150
mai-tai;Mai Tai;zombie|hurricane|planters punch|planter's punch;;150;0.2;14;0;200;;D;Glas=200
margarita;Margarita;frozen margarita|daiquiri|frozen daiquiri|strawberry daiquiri;;160;0;12;0;150;;D;Glas=150
cosmopolitan;Cosmopolitan;cosmo|pornstar martini|french martini;;145;0;10;0;120;;D;Glas=120
negroni;Negroni;americano cocktail|boulevardier|manhattan|old fashioned;;190;0;8;0;100;;D;Glas=100
martini-cocktail;Martini (Cocktail);dry martini|wodka martini|vesper martini;;200;0;1;0;80;;D;Glas=80
whisky-sour;Whisky Sour;whiskey sour|amaretto sour|gin sour|pisco sour|gin basil smash;;145;0.5;11;0;130;;D;Glas=130
blue-lagoon;Blue Lagoon;blue hawaii|blue curacao cocktail;;80;0;9;0;250;;D;Glas=250

# Fertig-Mischgetränke (Dose/Flasche)
longdrink-dose-10;Longdrink-Dose 10 %;jim beam cola dose|jack daniels cola dose|jacky cola dose|whisky cola dose|asbach cola dose|bacardi cola dose|havana cola dose|wodka energy dose|jägermeister dose|mische dose|dosenmische;;88;0;8;0;330;;D;Dose=330
longdrink-dose-5;Mix-Dose 5 %;jack and coke dose|captain cola dose|smirnoff ice|bacardi breezer|breezer|alkopop|mixgetränk dose;;55;0;7;0;275;;D;Flasche=275/Dose=330
hard-seltzer;Hard Seltzer;seltzer|white claw|hard seltzer dose|bon & viv|hard selzer;;25;0;0.5;0;330;;D;Dose=330
`
