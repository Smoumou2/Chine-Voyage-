/* Données du voyage — vérifiées le 13/12/2026. c = confirmé | estimé | à vérifier */
const V = '2026-12-13';
const SRC = {
  airportRest: {t:'Shenzhen Government Online — Shenzhen Daily (06/09/2026)', u:'https://www.sz.gov.cn/en_szgov/news/latest/content/post_12969605.html'},
  airportRestLoc: {t:'Guangzhou Daily / Xinhuacheng (07/09/2026)', u:'https://huacheng.gz-cmc.com/pages/2026/09/07/a97cd727d59340c3b2c6d22fa3dde4e4.html'},
  visa: {t:'Brussels Times — prolongation exemption de visa', u:'https://www.brusselstimes.com/2430933/china-extends-belgiums-visa-exemption-for-short-term-stays'},
  visaEmb: {t:'Centre de visa chinois Bruxelles — avis officiel', u:'https://bio.visaforchina.cn/BRU3_EN/tongzhigonggao/448818735713751040.html'},
  l11: {t:'Shenzhen Government Online — stations ligne 11', u:'https://www.sz.gov.cn/en_szgov/life/transport/metro/content/post_12870342.html'},
  l11h: {t:'China Airline Travel — métro aéroport', u:'https://www.chinaairlinetravel.com/airport-guide/shenzhen-airport/metro.html'},
  l4: {t:'Travel China Guide — ligne 4', u:'https://www.travelchinaguide.com/cityguides/guangdong/shenzhen/subway/line4.htm'},
  hong: {t:'Wikipedia — Hongshan station (lignes 4 et 6)', u:'https://en.wikipedia.org/wiki/Hongshan_station_(Shenzhen_Metro)'},
  fare: {t:'Trip.com — tarifs métro Shenzhen', u:'https://www.trip.com/guide/transport/shenzhen-metro.html'},
  card: {t:'Shenzhen Government Online — cartes bancaires étrangères au métro', u:'https://www.sz.gov.cn/en_szgov/news/infocus/Shopping/News/content/post_12925362.html'},
  free: {t:'Real China Trip — Shenzhen gratuit 2026', u:'https://realchinatrip.com/blogs/city-guide/cheap-shenzhen-free-things-to-do'},
  bay: {t:'East China Trip — Shenzhen Bay Park', u:'https://www.eastchinatrip.com/things-to-do-in-shenzhen-travel-guide/'},
  nantou: {t:'Trip.com — Nantou Ancient City', u:'https://sg.trip.com/guide/activity/where-to-go-in-shenzhen.html'},
  lian: {t:'Trip.com Moments — Lianhuashan Park', u:'https://ca.trip.com/moments/shenzhen-26'},
  sky: {t:'Trip.com — Free Sky (prix du jour)', u:'https://www.trip.com/t/6j4BqRJstU2'},
  hqbNight: {t:'Travel of China — Huaqiangbei (rue piétonne, LED)', u:'https://www.travelofchina.com/huaqiangbei-shenzhen-china/'}
};

const TRIP = {
  start:'2026-12-18', end:'2026-12-21', tz:8,
  arrival:'2026-12-18T03:50:00+08:00', back:'2026-12-21T04:00:00+08:00',
  engaged:[],
  bookings:[{"k": "Vol aller", "v": "Hanoï → Shenzhen, arrivée ven. 18/12 à 03:50", "s": "ok", "n": "Cabine 7 kg. Non remboursable, non modifiable. Compagnie, numéro et terminal : à compléter depuis ton billet."}, {"k": "Vol retour", "v": "Shenzhen → Hanoï, lun. 21/12 à 04:00", "s": "ok", "n": "Arriver au comptoir international (T3, niveau 4) très tôt. Heure d’ouverture de l’enregistrement : à vérifier auprès de la compagnie."}]
};

const DAYS_V = 4;
// Étapes retirées lors d’une mise à jour (si l’utilisateur ne les a pas renommées)
const DAYS_DROP = {3: ['Métro vers Hongshan', 'Dépôt éventuel du sac à l’auberge']};
const DAYS = [
 {
  "d": "2026-12-18",
  "t": "Vendredi 18",
  "h": "Arrivée, lever de soleil, Huaqiangbei",
  "last": "Dernier métro L4 vers Hongshan (红山) : ≈ 23:06 à Civic Center (市民中心), ≈ 23:07 à Children’s Palace (少年宫), horaire de semaine. Quitte Huaqiangbei avant 22:30.",
  "items": [
   {
    "at": "03:50",
    "k": "Atterrissage à Shenzhen Bao’an (T3)",
    "n": "Immigration au niveau 1 du T3."
   },
   {
    "at": "04:15",
    "k": "Immigration, sortie",
    "n": "Bagage cabine uniquement : pas d’attente au tapis."
   },
   {
    "at": "04:30",
    "k": "Attente du premier métro",
    "n": "Zone de repos gratuite ouverte jusqu’à 06:00, GTC niveau 1, à côté du point VTC zone B."
   },
   {
    "at": "05:20",
    "k": "Station Airport (机场), ligne 11",
    "n": "Sous le GTC, sorties B ou C. Direction Hongling South (红岭南). Voiture standard, pas « Business ».",
    "tr": "quelques minutes à pied (sous le GTC)",
    "v": 3
   },
   {
    "at": "05:36",
    "k": "Premier métro L11 vers Houhai (后海)",
    "n": "Horaire de semaine : 05:36 à Airport, 05:58 à Houhai.",
    "tr": "≈ 22 min · L11, 7 stations",
    "v": 3
   },
   {
    "at": "06:00",
    "k": "Marche vers le Sunrise Theater (日出剧场)",
    "n": "Suivre la carte de l’app, hors ligne.",
    "tr": "≈ 40 min à pied (2,3 km, estimé)",
    "v": 3
   },
   {
    "at": "06:58",
    "k": "Lever du soleil sur la baie de Shenzhen",
    "n": "Aube 06:33, lever 06:58 (calcul astronomique). Gratuit. Hong Kong en face.",
    "v": 3
   },
   {
    "at": "07:20",
    "k": "Oiseaux migrateurs sur la vasière",
    "n": "Spatules à face noire possibles. Meilleur ±1 h autour de la marée basse.",
    "tr": "sur place",
    "v": 3
   },
   {
    "at": "08:00",
    "k": "Pause au chaud : 24 h Book Bar du Central Book City",
    "n": "深圳书城中心城 24小时书吧, 2e étage, hall central côté ouest. Ouvert 24 h/24 : sièges au calme, prendre une boisson.",
    "tr": "≈ 45 min · à pied jusqu’à Houhai, puis L2 → Civic Center (市民中心)",
    "v": 4
   },
   {
    "at": "10:00",
    "k": "UpperHills : robots humanoïdes EngineAI",
    "n": "深业上城, 5001 Huanggang Rd. Entrée libre.",
    "tr": "≈ 15 min · L3 Children’s Palace → Lianhuacun (莲花村, sortie C), puis ≈ 700 m à pied",
    "v": 2
   },
   {
    "at": "11:30",
    "k": "Passerelle vers Lianhuashan",
    "n": "Vue sur Futian depuis le sommet, gratuit. Option si tu as faim ici : déjeuner livré par drone (Meituan, mot-clé 无人机, retrait au casier de la zone camping).",
    "tr": "≈ 10 min à pied (passerelle)",
    "v": 2
   },
   {
    "at": "13:30",
    "k": "Temps personnel",
    "tr": "≈ 30 min · L4 Lianhuabei ou Children’s Palace → Hongshan (红山)",
    "pv": "perso",
    "pid": "sz-pe-11",
    "v": 4
   },
   {
    "at": "16:30",
    "k": "Prospection",
    "tr": "≈ 40 min · L4 → Civic Center, L2 → Huaqiangbei (华强北)",
    "pv": "prospect",
    "pid": "sz-pr-2"
   },
   {
    "at": "18:00",
    "k": "Huaqiangbei de nuit",
    "n": "Écrans LED de la rue piétonne.",
    "tr": "sur place"
   },
   {
    "at": "19:30",
    "k": "Option : Bibliothèque Nord de Shenzhen (深圳图书馆北馆)",
    "n": "Bibliothèque futuriste : robots de tri, réserve automatisée de 21 m de haut, mur de livres sur 6 étages. Gratuite, sans réservation. Tout le bâtiment ouvert jusqu’à 21:00 (mardi–dimanche), rez-de-chaussée 07:00–23:00. À ≈ 300 m de la station Hongshan.",
    "tr": "≈ 40 min · L2 → Civic Center, L4 → Hongshan (红山)",
    "v": 4
   }
  ]
 },
 {
  "d": "2026-12-19",
  "t": "Samedi 19",
  "h": "Journée Huaqiangbei",
  "last": "Dernier métro L4 vers Hongshan (红山) : ≈ 23:06 à Civic Center (市民中心), ≈ 23:07 à Children’s Palace (少年宫), horaire de semaine. Quitte Huaqiangbei avant 22:30.",
  "items": [
   {
    "at": "05:45",
    "k": "Temps personnel",
    "pv": "perso",
    "pid": "sz-pe-3",
    "v": 3
   },
   {
    "at": "06:14",
    "k": "Premier métro L4 Hongshan → Children’s Palace",
    "n": "Arrivée 06:30. Horaire de semaine : celui du samedi est à vérifier. Sortie F1, ≈ 400 m jusqu’au parc, ouvert dès 06:00.",
    "tr": "≈ 3 min à pied jusqu’à la station",
    "v": 3
   },
   {
    "at": "06:35",
    "k": "Montée au sommet de Lianhuashan",
    "n": "Statue de Deng Xiaoping, vue sur le CBD de Futian.",
    "tr": "≈ 20 min à pied",
    "v": 3
   },
   {
    "at": "06:58",
    "k": "Lever du soleil sur Futian",
    "n": "Aube 06:33, lever 06:58 (calcul astronomique). Gratuit.",
    "v": 3
   },
   {
    "at": "07:30",
    "k": "Kite Square (风筝广场)",
    "n": "Descente par la place des cerfs-volants.",
    "tr": "≈ 10 min à pied",
    "v": 4
   },
   {
    "at": "09:30",
    "k": "Prospection",
    "tr": "≈ 15 min · L3 Children’s Palace → Huaxin (华新)",
    "pv": "prospect",
    "pid": "sz-pr-4"
   },
   {
    "at": "11:30",
    "k": "Prospection",
    "tr": "≈ 5 min à pied (passerelle)",
    "pv": "prospect",
    "pid": "sz-pr-5"
   },
   {
    "at": "14:00",
    "k": "Prospection",
    "tr": "≈ 5 min à pied",
    "pv": "prospect",
    "pid": "sz-pr-6"
   },
   {
    "at": "16:00",
    "k": "Prospection",
    "tr": "≈ 5 min à pied",
    "pv": "prospect",
    "pid": "sz-pr-7"
   },
   {
    "at": "18:00",
    "k": "Prospection",
    "tr": "sur place",
    "pv": "prospect",
    "pid": "sz-pr-8"
   },
   {
    "at": "18:45",
    "k": "Temps personnel",
    "tr": "≈ 10 min à pied",
    "pv": "perso",
    "pid": "sz-pe-9",
    "v": 2
   },
   {
    "at": "20:00",
    "k": "Spectacle de lumière du CBD de Futian",
    "n": "19:00, 20:00 ou 21:00, ≈ 15 min, gratuit. Place du Civic Center : réservation ; sommet de Lianhuashan : sans réservation.",
    "tr": "≈ 15 min · L2 Huaqiangbei → Civic Center (2 stations)",
    "v": 3
   },
   {
    "at": "21:00",
    "k": "Retour vers Hongshan",
    "n": "Si tu veux souffler avant de dormir : rez-de-chaussée de la Bibliothèque Nord ouvert jusqu’à 23:00, à ≈ 300 m de la station.",
    "tr": "≈ 30 min · L4 Civic Center → Hongshan (红山)",
    "v": 4
   }
  ]
 },
 {
  "d": "2026-12-20",
  "t": "Dimanche 20",
  "h": "Sac au dos : Huaqiangbei, baie, aéroport",
  "last": "Dernier métro L11 vers l’aéroport : ≈ 23:42 à Houhai (后海), ≈ 23:48 à Qianhaiwan (前海湾), arrivée à Airport vers minuit (horaire de semaine). Le dimanche, vérifie dans l’appli 深圳地铁.",
  "items": [
   {
    "at": "10:00",
    "k": "Temps personnel",
    "pv": "perso",
    "pid": "sz-pe-10"
   },
   {
    "at": "11:00",
    "k": "Prospection",
    "tr": "≈ 40 min · L4 → Civic Center, L2 → Huaqiangbei (华强北)",
    "pv": "prospect",
    "pid": "sz-pr-11"
   },
   {
    "at": "14:00",
    "k": "Futian CBD et Civic Center",
    "n": "Architecture, gratuit.",
    "tr": "≈ 15 min · L2 Huaqiangbei → Civic Center"
   },
   {
    "at": "15:00",
    "k": "Pause assise : Bibliothèque de Shenzhen (深圳图书馆)",
    "n": "Gratuite, mardi–dimanche 09:00–21:00, à côté du Civic Center. Sinon le 24 h Book Bar du Central Book City, juste à côté.",
    "tr": "≈ 5 min à pied",
    "v": 4
   },
   {
    "at": "16:30",
    "k": "Shenzhen Bay Park au coucher du soleil",
    "n": "Gratuit. Vue sur Hong Kong.",
    "tr": "≈ 30 min · L2 Civic Center → Houhai (后海), puis à pied"
   },
   {
    "at": "17:30",
    "k": "Talent Park : drones de livraison en file d’attente",
    "n": "人才公园, place 潮汐广场. Option : commander une boisson par drone si le service du soir fonctionne.",
    "tr": "≈ 15 min à pied",
    "v": 2
   },
   {
    "at": "19:00",
    "k": "Zhongshuge (钟书阁), librairie en spirale",
    "n": "Escaliers-bibliothèques en spirale et plafond miroir, l’adresse photo du moment. 10:00–22:00. Dans OH Bay (欢乐港湾), L5 Linhai (临海), sortie B2.",
    "tr": "≈ 35 min · L11 Houhai → Qianhaiwan (前海湾), L5 → Linhai (临海)",
    "v": 4
   },
   {
    "at": "20:00",
    "k": "Spectacle d’eau de Happy Harbour",
    "n": "Même lieu (欢乐港湾). 20:00 et 21:00, ≈ 15 min, gratuit. Relâche le lundi.",
    "tr": "≈ 5 min à pied",
    "v": 3
   },
   {
    "at": "21:00",
    "k": "Métro vers l’aéroport",
    "n": "L5 Linhai → Qianhaiwan, puis L11 → Airport (机场). Ne pas dépendre du dernier train.",
    "tr": "≈ 30 min · L5 puis L11"
   },
   {
    "at": "22:00",
    "k": "Zone de repos gratuite (si accès confirmé)",
    "n": "GTC niveau 1, à côté du point VTC zone B. 22:00–06:00."
   }
  ]
 },
 {
  "d": "2026-12-21",
  "t": "Lundi 21",
  "h": "Retour à Hanoï",
  "items": [
   {
    "at": "01:00",
    "k": "Monter au niveau 4 du T3, enregistrement international",
    "n": "Horaire d’ouverture du comptoir : à vérifier."
   },
   {
    "at": "04:00",
    "k": "Vol retour vers Hanoï"
   }
  ]
 }
];

const PLACES = [
 {n:'Lianhuashan Park', zh:'莲花山公园', g:'Vue', free:true, price:'Gratuit', h:'06:00–23:00, dernière entrée 22:30', best:'Lever du soleil (sam. 06:58) ou fin d’après-midi', m:'Children’s Palace (L3/L4)', ll:[22.55613,114.05432], from:'≈ 30 min (L4 direct)', score:5, c:'confirmé', src:'lianH', photo:'Skyline du CBD depuis la statue de Deng Xiaoping'},
 {n:'Shenzhen Bay Park', zh:'深圳湾公园', g:'Bord de mer', free:true, price:'Gratuit', h:'06:00–23:00', best:'Coucher du soleil', m:'Shenzhen Bay Park', ll:[22.50238,113.948], from:'≈ 50–60 min', score:5, c:'confirmé', src:'bayH', photo:'Pont de la baie, Hong Kong en face'},
 {n:'Futian CBD et Civic Center', zh:'福田中心区·市民中心', g:'Architecture', free:true, price:'Gratuit (extérieurs)', h:'Espaces publics', best:'Heure bleue', m:'Civic Center (L2/L4)', ll:[22.54414,114.05458], from:'≈ 25 min (L4 direct)', score:5, c:'estimé', src:'free', photo:'Toit ondulé du Civic Center, axe vers Lianhuashan'},
 {n:'Ping An Finance Centre (extérieur)', zh:'平安金融中心', g:'Gratte-ciel', free:true, price:'Gratuit vu d’en bas · Free Sky 116e étage ≈ 190–210 CNY (Trip.com, déc. 2026)', h:'Observatoire : horaires à vérifier', best:'Nuit, depuis Coco Park', m:'Shopping Park (L1/L3) sortie 8', ll:[22.53641,114.05047], from:'≈ 35 min', score:4, c:'estimé', src:'sky', photo:'Contre-plongée depuis le pied de la tour'},
 {n:'Nantou Ancient City', zh:'南头古城', g:'Histoire', free:true, price:'Gratuit', h:'Ouvert 24 h · musée mar.–dim. 10:00–17:00', best:'Matin ou fin de journée', m:'Zhongshan Park', ll:[22.5432,113.91857], from:'≈ 60 min', score:4, c:'estimé', src:'nantou', photo:'Portes Ming au milieu des tours'},
 {n:'OCT Harbour', zh:'欢乐海岸', g:'Promenade', free:true, price:'Gratuit (promenade)', h:'Espaces publics', best:'Soir', m:'Shenzhen Bay Park (L9), sortie E', ll:[22.5285,113.98426], from:'≈ 50 min', score:3, c:'estimé', src:'free', photo:'Front de lac illuminé'},
 {n:'Dafen Oil Painting Village', zh:'大芬油画村', g:'Art', free:true, price:'Gratuit (entrée du village)', h:'Boutiques : horaires variables', best:'Après-midi', m:'Dafen (L3)', ll:[22.61691,114.13336], from:'≈ 50 min', score:3, c:'à vérifier', src:'free', photo:'Ruelles d’ateliers de copistes'},
 {n:'Talent Park (Houhai)', zh:'人才公园', g:'Skyline', free:true, price:'Gratuit', h:'Espaces publics · spectacle de lumière ven. et sam. 19:00, 20:00, 21:00', best:'Nuit, reflets des tours de Houhai', m:'Houhai (L2/L11) sortie H, 1,2 km', ll:[22.51366,113.94417], from:'≈ 55 min', score:4, c:'confirmé', src:'lights', photo:'Skyline de Nanshan sur l’eau'}
];

const NIGHT = [
 {n:'Huaqiangbei after dark', ll:[22.54739,114.08154], dom:'soir', zh:'华强北步行街', m:'Huaqiangbei (L2/L7)', h:'Rue 24 h, LED dès 18:00', b:'0 CNY', vibe:'Néons, écrans géants, foule tech', crowd:'Élevée en soirée', back:'L2 → Civic Center, L4 → Hongshan', c:'estimé'},
 {n:'Dongmen', ll:[22.54465,114.11817], dom:'food', zh:'东门步行街', m:'Laojie (L1/L3)', h:'Commerces en soirée — horaires à vérifier', b:'Street food : à noter sur place', vibe:'Quartier commerçant historique, snacks', crowd:'Très élevée le week-end', back:'L3 → Children’s Palace, L4 → Hongshan', c:'à vérifier'},
 {n:'Coco Park / Futian', ll:[22.53371,114.05545], dom:'soir', zh:'购物公园 COCO Park', m:'Shopping Park (L1/L3)', h:'Centre commercial et bars — horaires à vérifier', b:'Bars : prix élevés, boire peu', vibe:'Expat, terrasses, vue sur Ping An', crowd:'Élevée ven./sam.', back:'L3 → Children’s Palace, L4 → Hongshan', c:'à vérifier'},
 {n:'Sea World, Shekou', ll:[22.48639,113.91197], dom:'soir', zh:'海上世界', m:'Sea World (L2/L8)', h:'Place publique — horaires des commerces à vérifier', b:'Balade gratuite ; restaurants chers', vibe:'Paquebot illuminé, place piétonne', crowd:'Moyenne', back:'Long trajet : prévoir 60–75 min et partir tôt', c:'à vérifier'},
 {n:'Shenzhen Bay Park de nuit', ll:[22.50238,113.948], dom:'soir', zh:'深圳湾公园', m:'Shenzhen Bay Park', h:'Parc ouvert jusqu’à 23:00', b:'0 CNY', vibe:'Calme, vent marin, pont éclairé', crowd:'Faible', back:'Éloigné de Hongshan : surveiller le dernier métro', c:'estimé'}
];

const FOOD = [
 {k:'Nouilles halal (兰州拉面 / 清真)', v:'Option sans porc la plus simple : cuisine 清真 (halal). Chercher « 兰州拉面 » ou « 清真 » sur Amap ou Apple Plans.', tag:'Sans porc — vérifier l’enseigne 清真'},
 {k:'Supérettes (7-Eleven, FamilyMart, 美宜佳)', v:'Petit-déjeuner, eau, œufs, onigiri. Lire les étiquettes : 猪肉 = porc.', tag:'Bon marché'},
 {k:'Cantines et fast-foods locaux', v:'Plats au poulet (鸡), bœuf (牛), poisson (鱼). Le bouillon et le saindoux peuvent contenir du porc : demander.', tag:'Demander systématiquement'},
 {k:'Supermarchés', v:'Fruits, pain, yaourts : budget repas le plus bas.', tag:'Économie max'},
 {k:'Autour de Huaqiangbei', v:'Ruelles derrière la rue piétonne : nombreux petits restaurants. Prix à saisir dans le Budget pour avoir de vraies références.', tag:'Prix : à relever'},
 {k:'Près du métro Hongshan', v:'Centre commercial à la sortie du métro selon les annonces des hôtels voisins. Enseignes à repérer sur place.', tag:'À compléter'}
];

const PHRASES = [
 {g:'Repas', fr:'Est-ce qu’il y a du porc ?', zh:'有猪肉吗？', py:'Yǒu zhūròu ma?'},
 {g:'Repas', fr:'Je ne mange pas de porc.', zh:'我不吃猪肉。', py:'Wǒ bù chī zhūròu.'},
 {g:'Repas', fr:'Sans porc, sans saindoux, sans bouillon de porc.', zh:'不要猪肉、猪油、猪骨汤。', py:'Bú yào zhūròu, zhūyóu, zhūgǔtāng.'},
 {g:'Repas', fr:'Combien coûte ce plat ?', zh:'这个菜多少钱？', py:'Zhège cài duōshǎo qián?'},
 {g:'Repas', fr:'Je peux payer avec Alipay ?', zh:'可以用支付宝吗？', py:'Kěyǐ yòng Zhīfùbǎo ma?'},
 {g:'Repas', fr:'À emporter, s’il vous plaît.', zh:'打包，谢谢。', py:'Dǎbāo, xièxie.'},
 {g:'Marché', fr:'Quel est le prix pour 10 / 50 / 100 pièces ?', zh:'十个、五十个、一百个多少钱？', py:'Shí gè, wǔshí gè, yìbǎi gè duōshǎo qián?'},
 {g:'Marché', fr:'Quelle est la quantité minimum ?', zh:'最少起订量是多少？', py:'Zuìshǎo qǐdìngliàng shì duōshǎo?'},
 {g:'Marché', fr:'Pouvez-vous mettre mon logo ?', zh:'可以印我的logo吗？', py:'Kěyǐ yìn wǒ de logo ma?'},
 {g:'Marché', fr:'Livrez-vous en Belgique / au Niger ?', zh:'可以寄到比利时／尼日尔吗？', py:'Kěyǐ jì dào Bǐlìshí / Nírì’ěr ma?'},
 {g:'Marché', fr:'Votre WeChat, s’il vous plaît ?', zh:'可以加你微信吗？', py:'Kěyǐ jiā nǐ wēixìn ma?'},
 {g:'Marché', fr:'Moins cher, c’est possible ?', zh:'可以便宜一点吗？', py:'Kěyǐ piányi yìdiǎn ma?'},
 {g:'Transport', fr:'Où est le métro ?', zh:'地铁站在哪里？', py:'Dìtiě zhàn zài nǎlǐ?'},
 {g:'Transport', fr:'Je vais à l’aéroport, terminal 3.', zh:'我去机场T3航站楼。', py:'Wǒ qù jīchǎng T3 hángzhànlóu.'},
 {g:'Transport', fr:'Où est la zone de repos gratuite de nuit ?', zh:'免费过夜休息区在哪里？', py:'Miǎnfèi guòyè xiūxiqū zài nǎlǐ?'},
 {g:'Urgence', fr:'Aidez-moi, s’il vous plaît.', zh:'请帮帮我。', py:'Qǐng bāngbang wǒ.'},
 {g:'Urgence', fr:'J’ai perdu mon passeport.', zh:'我的护照丢了。', py:'Wǒ de hùzhào diū le.'}
];

const ROUTES = [
 {id:'air-hong', t:'Aéroport T3 → Hongshan (Longhua)', cost:'≈ 6–7 CNY (estimé)', dur:'≈ 75–90 min (estimé)', c:'à vérifier', steps:[
  'Sous le T3 et le GTC : station Airport (机场), ligne 11.',
  'Ligne 11 direction Futian / Hongling South → descendre à Futian (福田).',
  'Ligne 3 → 1 station jusqu’à Children’s Palace (少年宫).',
  'Ligne 4 direction Niuhu (牛湖) → Hongshan (红山), juste après Shenzhen North.',
  'Premier train ligne 11 à Airport : 05:36 en semaine, direction Hongling South (红岭南).'], src:['l11t','l11','l4','hong']},
 {id:'hong-hqb', t:'Hongshan → Huaqiangbei', cost:'≈ 4–5 CNY (estimé)', dur:'≈ 35–40 min (estimé)', c:'à vérifier', steps:[
  'Hongshan (红山), ligne 4 direction Futian Checkpoint (福田口岸).',
  'Descendre à Civic Center (市民中心).',
  'Ligne 2 direction Xinxiu (新秀) → Huaqiangbei (华强北), 2 stations.',
  'Sortie A : rue piétonne et SEG.',
  'Variante : L4 → Children’s Palace, L3 → Huaxin (华新), entrée nord du quartier.'], src:['l4','hong']},
 {id:'hqb-air', t:'Huaqiangbei → Aéroport Bao’an T3', cost:'≈ 8–10 CNY (estimé)', dur:'≈ 50–60 min (estimé)', c:'à vérifier', steps:[
  'Marcher jusqu’à Huaqiang South (华强南), ligne 11 (au sud de Shennan Road).',
  'Ligne 11 direction Bitou (碧头) → Airport (机场), sans correspondance.',
  'Ne pas prendre la voiture « Business » (jaune) : supplément.',
  'Sortir au GTC. Zone de repos : niveau 1, à côté du point VTC zone B.',
  'Variante : L2 → Futian, puis L11 direction Bitou.'], src:['l11','l11h']}
];

const ESSENTIALS = [
 {g:'Paiement', items:[
  'Alipay : installer et lier la carte Visa/Mastercard avant le départ. Les stands n’acceptent pas les cartes physiques.',
  'Métro : QR code « Shenzhen Metro » (深圳地铁乘车码) dans Alipay. Les portiques acceptent aussi le sans-contact des cartes étrangères (service en test, juillet 2026).',
  'WeChat Pay : vérification plus lourde pour les étrangers.',
  'Espèces : garder un petit montant en CNY pour les stands et imprévus.',
  'Frais : vérifier les frais de ta banque à l’étranger et ceux d’Alipay pour les cartes étrangères (seuil de frais à vérifier dans l’app).']},
 {g:'Internet', items:[
  'Google, WhatsApp, Instagram sont bloqués sur les réseaux chinois. Une eSIM itinérante étrangère passe par l’opérateur d’origine.',
  'Le Wi-Fi public demande souvent un numéro chinois.',
  'Télécharger avant : Alipay, Amap (高德) ou Apple Plans, traduction hors ligne (pack chinois Google Traduction ou Apple Traduire).']},
 {g:'Frontière', items:[
  'Passeports belge, français et de nombreux pays européens : entrée sans visa jusqu’à 30 jours, politique prolongée jusqu’au 31/12/2028.',
  'Passeport valide 6 mois recommandé.',
  'Carte d’arrivée : formulaire papier ou en ligne — à vérifier avant le vol.']},
 {g:'Sécurité', items:[
  'Shenzhen est réputée sûre ; garder téléphone et passeport sur soi en foule (Huaqiangbei, Dongmen).',
  'Prévoir le retour avant le dernier métro (vers 23:00–00:00 selon les lignes).',
  'Faux produits « de marque » nombreux : tester avant de payer.']},
 {g:'Documents à garder', items:[
  'Passeport (+ photo dans l’app Photos, hors ligne).',
  'Billet aller-retour et réservation de l’auberge en capture d’écran.',
  'Adresse de l’auberge en chinois (à compléter dans Réglages).',
  'Coordonnées de la carte bancaire à bloquer en cas de perte.']}
];

const SOS = [
 {k:'Police', v:'110'},{k:'Ambulance', v:'120'},{k:'Pompiers', v:'119'},{k:'Accident de la route', v:'122'}
];

const AIRPORT = {zh:'深圳宝安国际机场 T3航站楼', en:'Shenzhen Bao’an International Airport, Terminal 3', rest:'地面交通中心（GTC）一层 网约车B区旁 免费过夜休息区',
 facts:[
  {k:'Existence', v:'Confirmée — zone gratuite de nuit, 100 fauteuils inclinables', c:'confirmé', s:'airportRest'},
  {k:'Emplacement', v:'GTC (centre de transport) niveau 1, à côté du point VTC zone B', c:'confirmé', s:'airportRestLoc'},
  {k:'Horaires', v:'Tous les jours 22:00 → 06:00', c:'confirmé', s:'airportRest'},
  {k:'Conditions d’accès', v:'Non publiées (zone côté ville, avant contrôle)', c:'à vérifier'},
  {k:'Justificatifs', v:'Non publiés — avoir passeport et billet du vol de 04:00 à portée de main', c:'à vérifier'},
  {k:'Sac cabine', v:'Aucune règle publiée — un sac de 7 kg devrait passer, à confirmer', c:'à vérifier'},
  {k:'Alternative payante', v:'Capsules « Yunxiaoxi 云小息 », ≈ 300 CNY, sur Trip.com', c:'confirmé', s:'airportRest'}
 ]};

const BUDGET_CATS = ['Alimentation','Transports','Activités','Achats','Imprévus'];

/* Catégories communes : Scout et carnet d'adresses */
const CATS = [
 {k:'Composants & électronique', s:'Composants', subs:['Composants','Modules & capteurs','LED & éclairage','Outils & soudure']},
 {k:'Téléphonie & accessoires', s:'Téléphonie', subs:['Chargeurs','Câbles','Batteries externes','Coques & protections','Écouteurs','Supports','Accessoires USB-C','Pièces de réparation']},
 {k:'Informatique & gaming', s:'Informatique', subs:['PC & pièces','Consoles','Périphériques','Reconditionné Apple']},
 {k:'Gadgets & maison connectée', s:'Gadgets', subs:['Montres connectées','Mini-projecteurs','Enceintes Bluetooth','Objets connectés','Gadgets auto','Accessoires de bureau']},
 {k:'Photo & vidéo', s:'Photo', subs:['Appareils photo','Objectifs','Drones & caméras']},
 {k:'Beauté & cosmétiques', s:'Beauté', subs:['Soins','Maquillage','Parfums']},
 {k:'Mode & vêtements', s:'Mode', subs:['Prêt-à-porter','Chaussures','Sacs']},
 {k:'Textile & mercerie', s:'Textile', subs:['Tissus','Boutons & fermetures','Étiquettes & emballages','Rideaux']},
 {k:'Bijoux & or', s:'Bijoux', subs:['Or','Argent & fantaisie','Pierres & jade']},
 {k:'Jouets, papeterie & cadeaux', s:'Jouets & cadeaux', subs:['Jouets','Papeterie','Cadeaux & artisanat']},
 {k:'Art, déco & céramique', s:'Art & déco', subs:['Peintures & cadres','Céramique','Déco']},
 {k:'Lunettes', s:'Lunettes', subs:['Montures','Solaires']},
 {k:'Épicerie & produits secs', s:'Épicerie', subs:['Produits secs','Thé']},
 {k:'Équipement restaurant & grill', s:'Resto & grill', subs:['Grills au charbon','Plaques en pierre','Charbon de bois','Extraction des fumées','Inox & plans de travail','Vaisselle & ustensiles']},
 {k:'Pharmacie & baumes', s:'Baumes', subs:['Baumes','Huiles médicinales','Patchs']},
 {k:'Robots & drones', s:'Robots', subs:['Robots','Drones','Objets à tester']},
 {k:'Autre', s:'Autre', subs:['Autre']}
];
const OLD_CATS = {'Téléphonie':'Téléphonie & accessoires','Gadgets':'Gadgets & maison connectée','Maison et lifestyle':'Gadgets & maison connectée','Pièces détachées':'Composants & électronique'};

Object.assign(SRC, {
  shuibeiGov:{t:'Shenzhen Government Online — Shuibei, adresses et horaires', u:'https://www.sz.gov.cn/en_szgov/news/infocus/SZCitywalk/Explore/Attractions/content/post_12465458.html'},
  eyesz:{t:'Eye Shenzhen — Shuibei (métro)', u:'https://www.eyeshenzhen.com/content/2024-05/10/content_30929915.htm'},
  drones:{t:'China Daily HK — itinéraires de drones Meituan dans les parcs (août 2024)', u:'https://chinadailyhk.com/hk/article/590059'},
  droneApec:{t:'TimesLIVE — drones suspendus pendant l’APEC (nov. 2026)', u:'https://www.timeslive.co.za/news/world/2026-11-13-shenzhens-novel-drone-deliveries-on-hold-during-apec-summit/'},
  upper:{t:'Bendibao — UpperHills : adresse et métro', u:'https://m.bendibao.com/show807315.html'},
  engineai:{t:'Winshang — boutique EngineAI × JD à UpperHills', u:'https://m.winshang.com/news737029.html'},
});

/* Zones : tout ce qui se fait à pied au même endroit */
const ZONES = [
 {id:'hqb', n:'Huaqiangbei', zh:'华强北', d:'Futian', m:'Huaqiangbei (L2/L7), Huaqiang Road (L1), Huaxin (L3/L7)', from:'≈ 35–40 min depuis le nord (L4)', ll:[22.5446,114.0855]},
 {id:'upper', n:'UpperHills et Lianhuashan', zh:'深业上城 · 莲花山', d:'Futian', m:'Lianhuacun (L3, sortie C, ≈ 700 m) ou Dongguanling (L10, sortie E, ≈ 500 m)', from:'≈ 35 min (estimé) : L4 → Children’s Palace, L3 → Lianhuacun', ll:[22.556,114.068]},
 {id:'dongmen', n:'Dongmen et Shaibu', zh:'东门 · 晒布', d:'Luohu', m:'Laojie (L1/L3), Shaibu (L3)', from:'≈ 45 min (estimé) : L4 → Children’s Palace, puis L3', ll:[22.548,114.122]},
 {id:'shuibei', n:'Shuibei et Tianbei', zh:'水贝 · 田贝', d:'Luohu', m:'Shuibei (L3), Tianbei (L3, sortie C)', from:'≈ 50 min (estimé) : L4 → Children’s Palace, puis L3', ll:[22.572,114.124]},
 {id:'luohu', n:'Gare de Luohu', zh:'罗湖口岸', d:'Luohu', m:'Luohu (L1, sortie A)', from:'≈ 50 min (estimé)', ll:[22.532,114.117]},
 {id:'sungang', n:'Sungang et Bagualing', zh:'笋岗 · 八卦岭', d:'Luohu / Futian', m:'Hongling North (L7/L9) ; station Bagualing : à vérifier sur Amap', from:'≈ 40 min (estimé)', ll:[22.564,114.099]},
 {id:'nanshan', n:'Nanshan et Shekou', zh:'南山 · 蛇口', d:'Nanshan', m:'Selon le marché : vérifier sur Amap', from:'≈ 60 min (estimé)', ll:[22.505,113.93]},
 {id:'longgang', n:'Longgang (loin)', zh:'龙岗', d:'Longgang', m:'Dafen (L3) ; autres : à vérifier', from:'≈ 50–90 min (estimé)', ll:[22.62,114.16]}
];

// Adresses de prospection : privées, chargées depuis Firestore pour les comptes autorisés.
const SHOPS = [];

/* Baumes et huiles à montrer en pharmacie */
const BALMS = [
 {zh:'虎标万金油', py:'Hǔbiāo wànjīnyóu', fr:'Tiger Balm (baume du tigre), blanc ou rouge'},
 {zh:'虎标镇痛药膏', py:'Hǔbiāo zhèntòng yàogāo', fr:'Patchs Tiger Balm'},
 {zh:'白花油', py:'Báihuāyóu', fr:'Huile White Flower'},
 {zh:'正红花油', py:'Zhèng hónghuāyóu', fr:'Huile rouge (carthame)'},
 {zh:'跌打万花油', py:'Diēdǎ wànhuāyóu', fr:'Huile pour coups et entorses'},
 {zh:'正骨水', py:'Zhènggǔshuǐ', fr:'Lotion articulations et os'},
 {zh:'活络油', py:'Huóluòyóu', fr:'Huile « Wood Lock » pour muscles'},
 {zh:'云南白药膏', py:'Yúnnán báiyào gāo', fr:'Patchs Yunnan Baiyao'},
 {zh:'清凉油', py:'Qīngliángyóu', fr:'Baume mentholé chinois, petit format'}
];
const BALM_TIPS = [
 'Acheter en pharmacie de chaîne (海王星辰, 一致, 中联, 大参林…), pas aux stands de rue : moins de contrefaçons.',
 'Prix : aucune source fiable pour les prix en Chine continentale. Relever le prix dans 2 pharmacies, l’enregistrer dans Scout, catégorie Baumes.',
 'Les marques chinoises (清凉油, 跌打万花油, 正骨水) sont souvent moins chères que Tiger Balm, marque de Singapour : comparer sur place.',
 'Bagage cabine : huiles, baumes et crèmes comptent comme liquides. Contenant de 100 ml maximum, tous dans un sac transparent d’1 litre. Pas d’aérosol (云南白药气雾剂).',
 'Garder l’emballage d’origine et la notice.'
];

const RESTO_TIPS = []; // privé : chargé depuis Firestore (prospection)
const GRILL_TERMS = []; // privé : chargé depuis Firestore (prospection)

/* ---------- v6 : carte réelle, lever du soleil, insolite ---------- */
Object.assign(SRC, {
  l11t:{t:'Bendibao — horaires ligne 11 (Airport 05:36, Houhai 05:58)', u:'https://sz.bendibao.com/ditie/xl_285.shtml'},
  l4t:{t:'Bendibao — horaires ligne 4 (Hongshan 06:14, Children’s Palace 06:30)', u:'https://sz.bendibao.com/ditie/xl_195.shtml'},
  l4early:{t:'Shenzhen News — ligne 4 : premiers trains avancés (sept. 2025)', u:'https://www.sznews.com/news/content/2025-08/29/content_31678274.htm'},
  sunrise:{t:'The Paper / Beautiful Shenzhen — Sunrise Theater et Haiyun Park', u:'https://m.thepaper.cn/baijiahao_13699294'},
  bayH:{t:'Bendibao — Shenzhen Bay Park : 06:00–23:00, oiseaux de décembre à février', u:'https://m.bendibao.com/jingdian/shenzhenwangongyuan/'},
  lianH:{t:'Shenzhen Government Online — Lianhuashan Park : 06:00–23:00', u:'https://www.sz.gov.cn/en_szgov/news/infocus/park/csgy/content/post_11190503.html'},
  lianUp:{t:'Bendibao — Lianhuashan : ≈ 20 min jusqu’au sommet', u:'https://sz.bendibao.com/tour/2023418/ly918372.html'},
  lights:{t:'Bendibao — spectacles de lumière du Civic Center et de Talent Park (nov. 2026)', u:'https://m.bendibao.com/news/kuanian/'},
  seaworld:{t:'Bendibao — fontaine musicale de Sea World (2026)', u:'https://m.bendibao.com/show781857_15.html'},
  ohbay:{t:'Bendibao — spectacles d’eau de Happy Harbour', u:'https://m.bendibao.com/show867575.html'},
  dji:{t:'DJI — flagship store d’OCT Harbour', u:'https://www.dji.com/cn/newsroom/news/dji-flagship-store'},
  birds:{t:'HK01 / ShenzhenLOOK — saison des oiseaux migrateurs', u:'https://global.hk01.com/%E6%97%85%E6%B8%B8/60408376/%E6%B7%B1%E5%9C%B3%E9%BB%84%E9%87%91%E8%A7%82%E9%B8%9F%E5%AD%A34%E5%A4%A7%E7%83%AD%E9%97%A8%E5%85%AC%E5%9B%AD%E6%8E%A8%E4%BB%8B-%E7%A6%8F%E7%94%B0%E7%BA%A2%E6%A0%91%E6%9E%97%E7%94%9F%E6%80%81%E5%85%AC%E5%9B%AD%E7%9C%8B%E9%BB%91%E8%84%B8%E7%90%B5%E9%B9%AD'},
  osm:{t:'OpenStreetMap (ODbL), extrait Protomaps du 14/12/2026 — fond de carte', u:'https://www.openstreetmap.org/copyright'}
});

// Calcul astronomique (bibliothèque astral), horizon plat, heure de Shenzhen (UTC+8)
const SUN = [
 {d:'2026-12-18', t:'Ven. 18', spot:'Sunrise Theater', dawn:'06:33', rise:'06:58', set:'17:43'},
 {d:'2026-12-19', t:'Sam. 19', spot:'Lianhuashan', dawn:'06:33', rise:'06:58', set:'17:43'},
 {d:'2026-12-20', t:'Dim. 20', spot:'Talent Park', dawn:'06:34', rise:'06:59', set:'17:44'}
];
const SUNPLANS = [
 {id:'ven', d:'2026-12-18', t:'Vendredi : lever en arrivant', spot:'Sunrise Theater (日出剧场), Shenzhen Bay Park', ll:[22.50238,113.948], c:'estimé', src:['l11t','sunrise','bayH'],
  steps:[['05:20','Station Airport (机场), ligne 11, sous le GTC.'],['05:36','Premier train direction Hongling South (红岭南), horaire de semaine.'],['05:58','Descendre à Houhai (后海).'],['06:00','Marcher vers le sud : ≈ 2,3 km à vol d’oiseau, ≈ 40 min (estimé).'],['06:33','Aube civile : le ciel s’éclaire au-dessus de Hong Kong.'],['06:58','Lever du soleil (calcul). Le disque dépasse les collines de Hong Kong quelques minutes plus tard.'],['07:20','Oiseaux sur la vasière, puis Houhai : L2 → Civic Center, L4 → Hongshan.']],
  note:'Arrivée vers 06:40 : ≈ 18 min de marge avant le lever. Sac cabine sur le dos. Parc ouvert dès 06:00.'},
 {id:'sam', d:'2026-12-19', t:'Samedi : lever sur Futian', spot:'Sommet de Lianhuashan (莲花山顶), statue de Deng Xiaoping', ll:[22.55613,114.05432], c:'à vérifier', src:['l4t','l4early','lianH','lianUp'],
  steps:[['05:45','Réveil, marche jusqu’à la station Hongshan (红山).'],['06:14','Premier train L4 direction Futian Checkpoint (福田口岸). Horaire de semaine : le samedi est à vérifier.'],['06:30','Children’s Palace (少年宫), sortie F1, ≈ 400 m jusqu’au parc.'],['06:33','Aube civile.'],['06:35','Montée : ≈ 20 min jusqu’au sommet.'],['06:58','Lever du soleil (calcul) sur Futian et Luohu.'],['07:30','Descente par le Kite Square (风筝广场).']],
  note:'Arrivée au sommet vers 06:55 : serré, marcher d’un bon pas. Si le train du samedi part plus tard, l’aube et la lumière dorée restent visibles.'}
];
const VUES = [
 {id:'v-lian', s:'Sommet Lianhuashan', n:'Sommet de Lianhuashan', zh:'莲花山顶', ll:[22.55613,114.05432], cost:'Gratuit', when:'Lever du soleil · spectacle de lumière ven. et sam.', h:'Parc 06:00–23:00, dernière entrée 22:30', m:'Children’s Palace (L3/L4), sortie F1', c:'confirmé', src:'lianH', tip:'Vue sur l’axe du CBD et le Civic Center. Pas de réservation pour le spectacle de lumière.'},
 {id:'v-sun', s:'Sunrise Theater', n:'Sunrise Theater', zh:'日出剧场 · 深圳湾公园', ll:[22.50238,113.948], cost:'Gratuit', when:'Lever du soleil', h:'Shenzhen Bay Park 06:00–23:00', m:'Houhai (L11) à pied ≈ 40 min, ou Wanxia (L2/L8) + bus M493', c:'confirmé', src:'sunrise', tip:'Grande pelouse face à la mer, Hong Kong en face.'},
 {id:'v-talent', s:'Talent Park', n:'Talent Park', zh:'人才公园', ll:[22.51366,113.94417], cost:'Gratuit', when:'Coucher du soleil · spectacle de lumière ven. et sam.', h:'Espaces publics', m:'Houhai (L2/L11) sortie H, 1,2 km ; Dengliang (L2) sortie C, 1 km', c:'confirmé', src:'lights', tip:'Tours de Houhai reflétées dans le lac. Meilleurs points : 无忧广场, 星光桥, π桥.'},
 {id:'v-haiyun', s:'Haiyun Park', n:'Haiyun Park', zh:'海韵公园', ll:[22.52169,113.97686], cost:'Gratuit', when:'Nuit, baie illuminée', h:'Espaces publics', m:'Dengliang (L2) sortie C ; Houhai (L11) sortie G, ≈ 1 km', c:'estimé', src:'sunrise', tip:'Vue de nuit sur la baie, sans foule.'},
 {id:'v-sky', s:'Free Sky (payant)', n:'Free Sky, Ping An Finance Centre', zh:'平安金融中心 云际观光层', ll:[22.53641,114.05047], cost:'≈ 190–210 CNY (Trip.com, déc. 2026)', when:'Coucher du soleil', h:'À vérifier', m:'Shopping Park (L1/L3)', c:'estimé', src:'sky', tip:'Payant : seulement si le budget le permet.'}
];
const INSOLITE = [
 {id:'sunrise', s:'Lever du soleil', n:'Lever du soleil sur la mer, en arrivant', zh:'日出剧场', where:'Sunrise Theater, Shenzhen Bay Park', when:'Ven. 06:58', cost:'Gratuit', ll:[22.50238,113.948], c:'confirmé', src:'sunrise', tip:'Plan minute par minute plus haut.'},
 {id:'drone', s:'Repas par drone', n:'Repas livré par drone', zh:'美团无人机外卖', where:'Lianhuashan, zone camping', when:'Ven. vers 11:30', cost:'Prix du repas', ll:[22.55663,114.05324], c:'à vérifier', src:'drones', tip:'App Meituan, mot-clé 无人机. Service suspendu par mauvais temps.'},
 {id:'robots', s:'Robots EngineAI', n:'Robots humanoïdes EngineAI', zh:'众擎机器人 · 深业上城', where:'UpperHills, Futian', when:'Ven. 10:00', cost:'Entrée libre', ll:[22.55884,114.06419], c:'à vérifier', src:'engineai', tip:'Horaires de la boutique à vérifier.'},
 {id:'dji', s:'DJI flagship', n:'Flagship DJI de la « pyramide »', zh:'大疆旗舰店 · 欢乐海岸', where:'OCT Harbour, Nanshan', when:'En journée, horaires à vérifier', cost:'Entrée libre', ll:[22.52488,113.98701], c:'estimé', src:'dji', tip:'Zone de démonstration de vol. Shenzhen Bay Park (L9), sortie E.'},
 {id:'cbd', s:'Spectacle de lumière', n:'Spectacle de lumière du CBD de Futian', zh:'福田中心区灯光秀', where:'Sommet de Lianhuashan ou place du Civic Center', when:'Ven. et sam. 19:00, 20:00, 21:00', cost:'Gratuit', ll:[22.54414,114.05458], c:'confirmé', src:'lights', tip:'Pas de spectacle le dimanche. Place du Civic Center : réservation par le mini-programme WeChat 福田中心区夜景灯光预约导引服务. Sommet : sans réservation.'},
 {id:'talent', s:'Lumières Talent Park', n:'Gratte-ciel reflétés à Talent Park', zh:'人才公园灯光秀', where:'Houhai, Nanshan', when:'Ven. et sam. 19:00, 20:00, 21:00', cost:'Gratuit, sans réservation', ll:[22.51366,113.94417], c:'confirmé', src:'lights', tip:'Annulé en cas de pluie.'},
 {id:'birds', s:'Oiseaux migrateurs', n:'Spatules à face noire et oiseaux migrateurs', zh:'黑脸琵鹭 · 深圳湾', where:'Shenzhen Bay Park et Talent Park', when:'Oct. à avr. · ±1 h autour de la marée basse', cost:'Gratuit', ll:[22.50238,113.948], c:'confirmé', src:'birds', tip:'Plus de 100 000 oiseaux chaque hiver. Marée : prévisions de l’Observatoire météo de Shenzhen.'},
 {id:'ohbay', s:'Spectacle d’eau', n:'Spectacle d’eau de Happy Harbour', zh:'欢乐港湾 水秀', where:'Bao’an, sur la route de l’aéroport', when:'Dim. 20:00 et 21:00 (≈ 15 min)', cost:'Gratuit', ll:[22.54843,113.88031], c:'confirmé', src:'ohbay', tip:'L11 Bao’an (宝安), ≈ 1,1 km à pied. Relâche le lundi.'},
 {id:'fountain', s:'Fontaine Sea World', n:'Fontaine devant le paquebot Minghua', zh:'海上世界音乐喷泉', where:'Sea World, Shekou', when:'Dim. 19:00–21:00 toutes les 30 min · ven. et sam. jusqu’à 21:30', cost:'Gratuit', ll:[22.48639,113.91197], c:'confirmé', src:'seaworld', tip:'Sea World (L2/L8/L12), sortie A. Relâche le lundi.'},
 {id:'leds', s:'Façades LED', n:'Façades LED de Huaqiangbei', zh:'华强北步行街', where:'Rue piétonne Huaqiangbei', when:'Dès 18:00', cost:'Gratuit', ll:[22.54739,114.08154], c:'estimé', src:'hqbNight', tip:'Rue ouverte 24 h.'},
 {id:'gold', s:'Or au gramme', n:'L’or vendu au gramme', zh:'水贝黄金', where:'Shuibei, IBC Mall', when:'En journée', cost:'Gratuit pour regarder', ll:[22.57773,114.11924], c:'estimé', src:'shuibeiGov', tip:'Prix = cours du gramme + façon : demander le détail.'},
 {id:'nantou', s:'Nantou, portes Ming', n:'Portes Ming au pied des tours', zh:'南头古城', where:'Nantou, Nanshan', when:'Matin ou fin de journée', cost:'Gratuit', ll:[22.5432,113.91857], c:'estimé', src:'nantou', tip:'Ouvert 24 h, musée du mardi au dimanche.'}
];

// Quartiers (districts) : centre approximatif, pour ranger les adresses par quartier
const DISTRICTS = [
 {id:'futian', n:'Futian', zh:'福田区', ll:[22.545,114.055], d:'CBD, Huaqiangbei, Lianhuashan'},
 {id:'nanshan', n:'Nanshan', zh:'南山区', ll:[22.52,113.93], d:'Baie de Shenzhen, Shekou, OCT Harbour'},
 {id:'luohu', n:'Luohu', zh:'罗湖区', ll:[22.55,114.12], d:'Dongmen, Shuibei, gare de Luohu'},
 {id:'longhua', n:'Longhua', zh:'龙华区', ll:[22.655,114.03], d:'Hongshan, Shenzhen Nord'},
 {id:'baoan', n:'Bao’an', zh:'宝安区', ll:[22.57,113.86], d:'Aéroport, Happy Harbour'},
 {id:'longgang', n:'Longgang', zh:'龙岗区', ll:[22.65,114.18], d:'Dafen, Buji'}
];
// Page d'introduction : villes du carnet (la suivante s'ajoute à la suite)
const CITIES = [
 {id:'shenzhen', n:'Shenzhen', zh:'深圳', tag:'Guangdong · baie de Shenzhen', start:'2026-12-18', end:'2026-12-21', open:'#home', live:true},
 {id:'next', n:'Prochaine ville', zh:'下一站', tag:'Ajoute ta prochaine étape en Chine', live:false}
];
// Points d'attractivité (Chine), faits stables ou vérifiés dans les sources du carnet
const CHINA_PTS = [
 {k:'30 jours', t:'Sans visa', d:'Passeport belge : entrée sans visa jusqu’à 30 jours, politique prolongée jusqu’au 31/12/2028.'},
 {k:'UTC+8', t:'Une seule heure', d:'Toute la Chine vit à l’heure de Pékin : pas de décalage entre les villes.'},
 {k:'Alipay', t:'Payer avec le téléphone', d:'Alipay et WeChat Pay acceptent les cartes Visa et Mastercard étrangères.'},
 {k:'TGV', t:'Le plus grand réseau du monde', d:'Les grandes villes sont reliées par la grande vitesse : Shenzhen–Canton en moins d’une heure.'},
 {k:'Tech', t:'La capitale du matériel', d:'Shenzhen fabrique l’électronique du monde : drones, robots, composants à Huaqiangbei.'},
 {k:'Mer', t:'Baie et levers de soleil', d:'Un parc continu longe la baie de Shenzhen, face à Hong Kong : levers de soleil sur la mer.'}
];

// Pauses : où s’asseoir, souffler, recharger (gratuit ou presque)
const PAUSES = [{"id": "bookbar", "n": "24 h Book Bar, Central Book City", "zh": "深圳书城中心城 24小时书吧", "ll": [22.5493, 114.05447], "h": "24 h/24", "d": "2e étage, hall central côté ouest. Sièges au calme ; prendre une boisson.", "m": "L3/L4 Children’s Palace (少年宫)", "c": "Gratuit"}, {"id": "lib", "n": "Bibliothèque de Shenzhen", "zh": "深圳图书馆", "ll": [22.5486, 114.05205], "h": "Mardi–dimanche 09:00–21:00", "d": "Grandes salles de lecture, à côté du Civic Center.", "m": "L2/L4 Civic Center (市民中心)", "c": "Gratuit"}, {"id": "libnorth", "n": "Bibliothèque Nord de Shenzhen", "zh": "深圳图书馆北馆", "ll": [22.62709, 114.01758], "h": "Tout le bâtiment : mardi–dimanche 09:00–21:00 · rez-de-chaussée : 07:00–23:00", "d": "Bibliothèque futuriste : robots de tri, réserve automatisée de 21 m, mur de livres sur 6 étages.", "m": "L4/L6 Hongshan (红山), ≈ 300 m", "c": "Gratuit, sans réservation"}, {"id": "6979", "n": "Hongshan 6979", "zh": "红山6979", "ll": [22.62476, 114.02019], "h": "Espaces ouverts 24 h/24", "d": "Rue commerçante à ciel ouvert, bancs et cafés, à côté de la station.", "m": "L4/L6 Hongshan (红山), sortie D", "c": "Gratuit"}, {"id": "yuxin", "n": "Yuxin Bookstore (Möbius)", "zh": "愈欣书店 · 龙华印象汇", "ll": [22.608, 114.04267], "h": "10:00–22:00", "d": "Librairie aux miroirs : anneau de Möbius, tunnel de livres, sol miroir. 3e étage du mall Longhua Inreach.", "m": "L4 Baishilong (白石龙)", "c": "Gratuit"}, {"id": "zsg", "n": "Zhongshuge, OH Bay", "zh": "钟书阁 · 欢乐港湾", "ll": [22.54631, 113.88101], "h": "10:00–22:00", "d": "Escaliers-bibliothèques en spirale et plafond miroir. Position approximative dans OH Bay.", "m": "L5 Linhai (临海), sortie B2", "c": "Gratuit", "ap": true}, {"id": "lianhua", "n": "Parc Lianhuashan", "zh": "莲花山公园", "ll": [22.55663, 114.05324], "h": "Ouvert dès 06:00", "d": "Pelouses et bancs à l’ombre, vue sur Futian.", "m": "L3/L4 Children’s Palace (少年宫)", "c": "Gratuit"}];
