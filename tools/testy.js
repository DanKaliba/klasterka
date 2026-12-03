// Skriptované průchody hrou pro headless Chrome (Playwright tu nejde). Spouští se ?test&skript=<jméno>.
// Kroky: ['ceka', ms] | ['klik', x, y] | ['klikOvce', i] | ['klikChalupa', id] | ['cekaVolno'] (busy 0)
//        | ['bezLesa'] (les jako prošlý, ať dlouhé procházky po louce nečekají na lesní scénu)
// Na konci zapíše render_game_to_text() do <pre id="stav"> a do titulku.
// strom: 1. pootevře oči, 2. probudí se, 3. „co je?“ + bublina s klíči + batoh
// od třetího kliku na strom do začátku herbáře: bublina „?“ (2,0 s) + panáček ukáže sníh (2,1 s), viz treeTalk v les.js
const TREE_TALK = 4100;
const STROM = [['klik', 312, 280], ['cekaVolno'], ['klik', 312, 280], ['cekaVolno'], ['klik', 312, 280], ['cekaVolno']];
// lesní scéna (bez stromu — probudí ho až rána padající soušky): stáhnout větev z lávky (vysvitne
// slunce), rampouch nad krkem berana → trk do opěry, souška spadne přes mezeru; pak utrhnout rampouch
// (do batohu) a přejít po kmeni → louka
// (konec čeká jen na odchod z lesa: rozběhnutá cesta do chalupy drží busy až do jejího detailu)
const VETEV = [['klik', 890, 585], ['cekaVolno']];
const KRK = ['klik', 1040, 690];
const PRES = [['cekaVolno'], ['klik', 900, 690], ['cekaVolno'], ['klik', 1500, 600]];
const LES = [['ceka', 300], ['cekaVolno'], ...VETEV, KRK, ...PRES, ['cekaMimo', 'les']];
// kuchyně: kouř → pohrabáč z tyče sporáku → okno; pak roští od dveří babce → … → semínka z koše
const OKNO = [['cekaVolno'], ['klik', 772, 760], ['cekaVolno'], ['klik', 1515, 520], ['cekaVolno']];
// … kocour skočí dědovi na hlavu, fajfka spadne → panáček sebere fajfku a pak semínka s hrnkem z koše
const KUCHYNE = [...OKNO, ['klik', 1735, 900], ['cekaVolno'], ['klik', 1010, 995], ['cekaVolno'], ['klik', 446, 920]];
const LES_BERAN = [['cekaScena', 'les'], ['cekaVolno'], ...VETEV, KRK];
// studánka u božích muk (js/muka.js)
// vrchol: oko bere s tetřívkem, pak 3× na hrudku (semínka, voda, rampouch)
const VRCHOL_HRA = [['cekaVolno'], ['vrcholHraj'], ['cekaVolno'], ['klik', 1480, 600], ['cekaVolno'], ['klik', 1480, 600], ['cekaVolno'], ['klik', 1480, 600]];
const MUKA_VETVE = [['cekaVolno'], ['klik', 1030, 752], ['cekaVolno'], ['klik', 1115, 764], ['cekaVolno'], ['klik', 1205, 754], ['cekaVolno']];
const MUKA_ZABA = [['klik', 1060, 752], ['cekaVolno']];
const MUKA_HRNEK = [['klikNastroj', 'hrnecek'], ['klik', 1677, 815]]; // hrnek z batůžku pod konec žlábku
const MUKA_DYM = [['klikNastroj', 'fajfka'], ['klik', 1060, 752]]; // fajfka z batůžku na žábu
// žába: 1. se nafoukne, 2. cvrkne, 3. panáček na ni foukne dým z dědovy fajfky
const MUKA_FAJFKA = [...MUKA_VETVE, ...MUKA_ZABA, ...MUKA_ZABA, ...MUKA_DYM, ['cekaVolno']];
const MUKA_CELA = [...MUKA_FAJFKA, ...MUKA_HRNEK];
window.SCENARE = {
  uvod: [['ceka', 3000]],
  ovce: [['ceka', 2500], ['klikOvce', 0], ['ceka', 600]],
  // z louky do lesa (otevře se sám na kraji lesa), po vyřešení dojde panáček až na Kantorskou
  cesta: [['ceka', 2500], ['klikOvce', 0], ['ceka', 300], ['klikChalupa', 'kantorska'], ['cekaScena', 'les'], ...LES,
    ['cekaScena', 'kantorska'], ['ceka', 500]],
  // ?scena=les: nejdřív špatně (ledová voda, ve stínu se rampouch jen zachvěje, konec lávky,
  // chrápající beran), screenshot před stažením větve
  les: [['cekaScena', 'les'], ['cekaVolno'], ['klik', 900, 950], ['cekaVolno'], ['klik', 900, 690], ['cekaVolno'],
    ['klik', 1500, 600], ['cekaVolno'], ['klik', 1040, 830], ['ceka', 400]],
  lesIntro: [['ceka', 2600]],
  lesStrom: [['cekaScena', 'les'], ['cekaVolno'], ['klik', 312, 280], ['ceka', 600]],
  lesOtazka: [['cekaScena', 'les'], ['cekaVolno'], ...STROM.slice(0, 5), ['ceka', 1500]],
  // otazník: rozepsaný tah, tečka v přerůstání
  lesOtazka1: [['cekaScena', 'les'], ['cekaVolno'], ...STROM.slice(0, 5), ['ceka', 450]],
  lesOtazka2: [['cekaScena', 'les'], ['cekaVolno'], ...STROM.slice(0, 5), ['ceka', 1020]],
  // herbář: strom ukazuje postup (semínka, voda, rampouch, zasazení, růst, pyl) — snímky v čase smyčky
  lesHerbar1: [['cekaScena', 'les'], ['cekaVolno'], ...STROM.slice(0, 5), ['ceka', TREE_TALK + 2000]],
  lesHerbar2: [['cekaScena', 'les'], ['cekaVolno'], ...STROM.slice(0, 5), ['ceka', TREE_TALK + 7200]],
  lesHerbar3: [['cekaScena', 'les'], ['cekaVolno'], ...STROM.slice(0, 5), ['ceka', TREE_TALK + 9800]],
  // odlet bublin do HUD (hold 0,9 s po 11 s vyprávění, let 0,9 s), Daniel 2026-11-24
  lesHerbarT2: [['cekaScena', 'les'], ['cekaVolno'], ...STROM.slice(0, 5), ['cekaBublina', 2.2]],
  lesHerbarT5: [['cekaScena', 'les'], ['cekaVolno'], ...STROM.slice(0, 5), ['cekaBublina', 5]],
  lesHerbarT75: [['cekaScena', 'les'], ['cekaVolno'], ...STROM.slice(0, 5), ['cekaBublina', 7.5]],
  lesHerbarT45: [['cekaScena', 'les'], ['cekaVolno'], ...STROM.slice(0, 5), ['cekaBublina', 4.6]],
  lesHerbarT55: [['cekaScena', 'les'], ['cekaVolno'], ...STROM.slice(0, 5), ['cekaBublina', 5.6]],
  lesHerbarT7: [['cekaScena', 'les'], ['cekaVolno'], ...STROM.slice(0, 5), ['cekaBublina', 6.9]],
  lesHerbarT95: [['cekaScena', 'les'], ['cekaVolno'], ...STROM.slice(0, 5), ['cekaBublina', 9.8]],
  lesHerbarLet: [['cekaScena', 'les'], ['cekaVolno'], ...STROM.slice(0, 5), ['cekaLet', 0.4]],
  lesHerbarLet2: [['cekaScena', 'les'], ['cekaVolno'], ...STROM.slice(0, 5), ['cekaLet', 0.75]],
  lesHerbarLet3: [['cekaScena', 'les'], ['cekaVolno'], ...STROM.slice(0, 5), ['cekaLet', 1.5]],
  // připomínka (4. klik na strom, batoh už má): bubliny po vyprávění odletí do HUD
  lesHerbarZnovu: [['cekaScena', 'les'], ['cekaVolno'], ...STROM, ['klik', 312, 280], ['ceka', 500], ['cekaLet', 0.5]],
  lesKlice: [['cekaScena', 'les'], ['cekaVolno'], ...STROM.slice(0, 5), ['ceka', TREE_TALK + 3300]],
  lesVoda: [['cekaScena', 'les'], ['cekaVolno'], ['klik', 900, 950], ['ceka', 1500]],
  lesKonecLavky: [['cekaScena', 'les'], ['cekaVolno'], ['klik', 700, 590], ['cekaVolno'], ['klik', 1500, 600], ['ceka', 1300]],
  lesVetev: [['cekaScena', 'les'], ['cekaVolno'], ['klik', 890, 585], ['ceka', 1500]],
  lesVetevPad: [['cekaScena', 'les'], ['cekaVolno'], ['klik', 890, 585], ['ceka', 3300]], // větev padá, listí se sype
  lesVetevPluje: [['cekaScena', 'les'], ['cekaVolno'], ['klik', 890, 585], ['ceka', 4600]],
  // bez batohu se rampouch jen zachvěje (nic do batohu); s batohem od stromu ho první dupnutí utrhne,
  // další na slunci kápne
  lesRampouch: [['cekaScena', 'les'], ['cekaVolno'], ['klik', 830, 690], ['ceka', 1200]],
  lesRampouchBatoh: [['cekaScena', 'les'], ['cekaVolno'], ...STROM, ['klik', 830, 690], ['cekaVolno'], ['ceka', 300]],
  lesSlunce: [['cekaScena', 'les'], ['cekaVolno'], ...STROM, ...VETEV, ['klik', 830, 690], ['cekaVolno'], ['klik', 900, 690], ['ceka', 1250]],
  // bez rampouchu po kmeni nepřejde (bublina s rampouchem)
  lesBezRampouchu: [['cekaScena', 'les'], ['cekaVolno'], ...VETEV, KRK, ['cekaVolno'], ['klik', 1500, 600], ['ceka', 1500]],
  lesBeran: [...LES_BERAN, ['ceka', 4000]],
  lesBokem: [...LES_BERAN, ['ceka', 5500]],
  lesTrk: [...LES_BERAN, ['ceka', 6800]],
  lesVrze: [...LES_BERAN, ['ceka', 10500]],
  lesPad: [...LES_BERAN, ['ceka', 13050]],
  lesLavka: [...LES_BERAN, ['ceka', 13800]],
  lesOdchod: [...LES_BERAN, ['ceka', 30000]],
  // ovce, která se ptá po beranovi (poslední), a tetřívek na sloupu (klik = zatoká)
  beranOvce: [['ceka', 2500], ['klikOvce', 5], ['ceka', 800]],
  tetrivek: [['ceka', 2500], ['klik', 539, 592], ['ceka', 700]],
  // chůze kamkoli: po dolní louce rovnou, na horní louku přes cestu lesem (les přeskočený)
  chuze: [['bezLesa'], ['ceka', 2500], ['klik', 250, 800], ['ceka', 5000], ['klik', 1100, 370], ['ceka', 26000]],
  chuze1: [['bezLesa'], ['ceka', 2500], ['klik', 250, 800], ['ceka', 5000]],
  lesKonec: [['cekaScena', 'les'], ...LES, ['ceka', 1500]],
  skocka: [['ceka', 800], ['klik', 1450, 480], ['ceka', 300], ['klik', 1450, 480], ['ceka', 300], ['klik', 1450, 480], ['ceka', 1500], ['klik', 1360, 830], ['ceka', 600]],
  // kuchyně: kouř (kašel) → bez pohrabáče na okno nedosáhne → s pohrabáčem okno otevře, kouř vytáhne
  kantorska: [['ceka', 2600]],
  kuchKasel: [['cekaVolno'], ['klik', 1250, 750], ['ceka', 300]],
  kuchOknoBez: [['cekaVolno'], ['klik', 1515, 520], ['cekaVolno'], ['ceka', 300]],
  kuchPohrabac: [['cekaVolno'], ['klik', 772, 760], ['cekaVolno'], ['klik', 1515, 520], ['ceka', 1900]],
  kuchHak: [['cekaVolno'], ['klik', 772, 760], ['cekaVolno'], ['klik', 1515, 520], ['ceka', 2900]],
  kuchVzduch: [...OKNO, ['ceka', 300]],
  kuchHacek: [['cekaVolno'], ['klik', 772, 760], ['cekaVolno'], ['klik', 1515, 520], ['ceka', 2400]], // háček pohrabáče u okna
  // pak děda (nápověda z kouře), roští od dveří babce → oheň → kocour shodí hrnek → semínka z koše
  kuchDedaTah: [...OKNO, ['klik', 1250, 750], ['ceka', 1900]], // „sníh“, děda táhne z dýmky
  kuchDedaSnih: [...OKNO, ['klik', 1250, 750], ['ceka', 500]], // kluk: „sníh“
  kuchDedaFouk: [...OKNO, ['klik', 1250, 750], ['ceka', 3500]], // vyfukuje: dva malé obláčky
  kuchDeda: [...OKNO, ['klik', 1250, 750], ['ceka', 5600]], // hlavní obláček s květinou (pak hrnek)
  kuchBabka: [...OKNO, ['klik', 300, 750], ['cekaVolno'], ['ceka', 300]],
  kuchPolice: [...OKNO, ['klik', 560, 290], ['ceka', 900]],
  kuchNesu: [...OKNO, ['klik', 1735, 900], ['ceka', 4500]],
  kuchPrilozi: [...OKNO, ['klik', 1735, 900], ['ceka', 7050]],
  kuchOhen: [...OKNO, ['klik', 1735, 900], ['ceka', 9000]],
  kuchKocour: [...OKNO, ['klik', 1735, 900], ['ceka', 15000]],
  kuchPolicka: [...OKNO, ['klik', 1735, 900], ['ceka', 20800]], // kocour po polici (loutka: přikrčení, tlapka +1,3 s)
  kuchHrnek: [...OKNO, ['klik', 1735, 900], ['ceka', 25400]],
  kuchHlava: [...OKNO, ['klik', 1735, 900], ['ceka', 31850]],
  kuchHlava2: [...OKNO, ['klik', 1735, 900], ['ceka', 32750]], // kocour na hlavě, děda vyskočí, fajfka letí
  kuchKos: [...OKNO, ['klik', 1735, 900], ['cekaVolno'], ['ceka', 500]],
  // po kocourovi (fajfka na zemi) děda na „sníh“ jen mávne rukou (ruka nahoře, 0,6 s po „sníh“)
  kuchDedaMava: [...OKNO, ['klik', 1735, 900], ['cekaVolno'], ['klik', 1250, 750], ['ceka', 1750]],
  kuchDedaMava2: [...OKNO, ['klik', 1735, 900], ['cekaVolno'], ['klik', 1250, 750], ['ceka', 1950]],
  kuchFajfka: [...OKNO, ['klik', 1735, 900], ['cekaVolno'], ['klik', 1010, 995], ['cekaVolno'], ['ceka', 300]],
  kuchHotovo: [...KUCHYNE, ['cekaScena', 'louka'], ['ceka', 300]],
  // zpět: rovnou prolnutí na louku, žádná chůze přes celou kuchyni
  kuchZpet: [['cekaScena', 'kantorska'], ['cekaVolno'], ['klik', 90, 990], ['ceka', 900]],
  // studánka u božích muk: větvičky → žába; kořen panáčka vyleká; žába se postaví, pak cvrkne;
  // had z kořene ji vyžene → pramen se vyčistí → hrnek z kuchyně pod žlábek
  kriz: [['cekaVolno'], ['ceka', 300]],
  krizOci: [...MUKA_VETVE.slice(0, 3), ['ceka', 300]],
  krizZaba: [...MUKA_VETVE, ['ceka', 300]],
  krizVelka: [...MUKA_VETVE, ['klik', 1060, 752], ['ceka', 800]],
  krizCvrk: [...MUKA_VETVE, ...MUKA_ZABA, ['klik', 1060, 752], ['ceka', 700]],
  krizVytazena: [...MUKA_VETVE, ['klikNastroj', 'fajfka'], ['ceka', 300]], // fajfka v ruce u kurzoru
  krizDym: [...MUKA_VETVE, ...MUKA_DYM, ['ceka', 2600]],
  krizSmrad: [...MUKA_VETVE, ...MUKA_DYM, ['ceka', 3100]],
  krizUtek: [...MUKA_VETVE, ...MUKA_DYM, ['ceka', 5000]],
  // holou rukou: žába pořád jen cvrká (bez nápovědy)
  krizRukou: [...MUKA_VETVE, ...MUKA_ZABA, ...MUKA_ZABA, ['klik', 1060, 752], ['ceka', 3300]],
  krizCista: [...MUKA_FAJFKA, ['ceka', 300]],
  krizSucho: [['cekaVolno'], ...MUKA_HRNEK, ['ceka', 1300]],
  // klik na žlábek bez hrnku v ruce: dlaně pod tekoucím žlábkem, voda proteče mezi prsty
  krizDlane: [...MUKA_VETVE, ...MUKA_DYM, ['cekaVolno'], ['klik', 1677, 815], ['ceka', 2600]],
  krizNalevani: [...MUKA_FAJFKA, ...MUKA_HRNEK, ['ceka', 2600]],
  krizHotovo: [...MUKA_CELA, ['cekaScena', 'louka'], ['ceka', 300]],
  jelinek: [['ceka', 800], ['klik', 800, 800], ['ceka', 1600], ['klik', 1150, 800], ['ceka', 1600], ['klik', 1500, 800], ['ceka', 1600]],
  klinovka: [['ceka', 800], ['klik', 690, 810], ['ceka', 800], ['klik', 690, 810], ['ceka', 800], ['klik', 1000, 800], ['ceka', 1500]],
  // semínka, voda, rampouch na hrudku → květina vyroste a práší
  vrchol: [['cekaVolno'], ['ceka', 300]], // tetřívek toká na hrudce
  vrcholProsba: [['cekaVolno'], ['klik', 1460, 480], ['ceka', 900]], // kluk prosí o hrudku
  vrcholOdmita: [['cekaVolno'], ['klik', 1460, 480], ['ceka', 2300]], // tetřívek odmítne
  vrcholNabidka: [['cekaVolno'], ['klik', 1460, 480], ['ceka', 3700]], // nabídne karty
  vrcholStrach: [['cekaVolno'], ['klik', 1500, 950], ['ceka', 2650]], // kluk jde k hrudce, tetřívek ho zastraší
  vrcholStrachPo: [['cekaVolno'], ['klik', 1500, 950], ['cekaVolno'], ['klik', 1460, 480], ['cekaVolno'], ['ceka', 200]], // po zastrašení hra jde
  vrcholKarta: [['cekaVolno'], ['klik', 1460, 480], ['cekaVolno'], ['ceka', 200]], // první karta klukovi
  vrcholDve: [['cekaVolno'], ['klik', 1460, 480], ['cekaVolno'], ['klik', 1520, 360], ['cekaVolno'], ['ceka', 200]],
  vrcholStaci: [['cekaVolno'], ['klik', 1460, 480], ['cekaVolno'], ['klik', 1520, 360], ['cekaVolno'], ['klik', 520, 830], ['ceka', 2600]],
  vrcholZolik: [['cekaVolno'], ['vrcholZolik'], ['klik', 1460, 480], ['cekaVolno'], ['ceka', 200]], // kluk dostane Krakonoše
  vrcholLek: [['cekaVolno'], ['vrcholZolik'], ['klik', 1460, 480], ['cekaLek'], ['ceka', 250]], // tetřívek se lekne Krakonoše
  vrcholPrask: [['cekaVolno'], ['vrcholPraskni'], ['ceka', 900]], // zlomená rabuše s třískami
  vrcholOdlet: [['cekaVolno'], ['vrcholHraj'], ['ceka', 300]], // tetřívek odletěl, kluk u hrudky
  vrcholRust1: [...VRCHOL_HRA, ['cekaVrchol', 'grow', 0.15]],
  vrcholRust2: [...VRCHOL_HRA, ['cekaVrchol', 'grow', 0.45]],
  vrcholRust3: [...VRCHOL_HRA, ['cekaVrchol', 'grow', 0.7]],
  vrcholRust4: [...VRCHOL_HRA, ['cekaVrchol', 'grow', 1]],
  vrcholRust5: [...VRCHOL_HRA, ['cekaVrchol', 'bloom', 0.6]],
  vrcholRust6: [...VRCHOL_HRA, ['cekaVrchol', 'snow', 0.5]],
  vrcholKvetina: [...VRCHOL_HRA, ['ceka', 6500]],
  // položky přetažené z batohu na hrudku: nejdřív voda (špatně → bublina se semínky), pak semínka, voda, rampouch
  vrcholSpatne: [['cekaVolno'], ['vrcholHraj'], ['cekaVolno'], ['klik', 178, 32], ['ceka', 400], ['klik', 1480, 600], ['ceka', 800]],
  // fajfka z batůžku na hrudku se nezasadí (Daniel 2026-11-26): kluk si potáhne a vyfoukne dým (screenshot při fouknutí)
  vrcholFajfka: [['cekaVolno'], ['vrcholHraj'], ['cekaVolno'], ['dejNastroj', 'fajfka'], ['klikNastroj', 'fajfka'],
    ['klik', 1480, 600], ['ceka', 2900]],
  vrcholFajfkaPak: [['cekaVolno'], ['vrcholHraj'], ['cekaVolno'], ['dejNastroj', 'fajfka'], ['klikNastroj', 'fajfka'],
    ['klik', 600, 900], ['cekaVolno'], ['klik', 1480, 600], ['cekaVolno']], // dokouří, fajfka zpět; pak klik na hrudku zasadí semínka
  vrcholDrzi: [['cekaVolno'], ['vrcholHraj'], ['cekaVolno'], ['klik', 128, 32], ['ceka', 400]],
  vrcholPretah: [['cekaVolno'], ['vrcholHraj'], ['cekaVolno'], ['klik', 178, 32], ['klik', 1480, 600], ['cekaVolno'],
    ['klik', 128, 32], ['klik', 1480, 600], ['cekaVolno'], ['klik', 178, 32], ['klik', 1480, 600], ['cekaVolno'],
    ['klik', 228, 32], ['klik', 1480, 600], ['ceka', 6500]],
  finale: [['ceka', 1000]],
  konec: [['ceka', 3000]],
  dokonce: [['cekaVlek'], ['ceka', 200], ['klikVlek'], ['cekaKonec'], ['ceka', 3000]],
  vlek: [['cekaVlek'], ['klikVlek'], ['ceka', 9000]],
  lyzovani: [['cekaVlek'], ['klikVlek'], ['ceka', 24000]],
  lyzovani2: [['cekaVlek'], ['klikVlek'], ['ceka', 31000]],
  stopy: [['ceka', 2500], ['klik', 866, 809], ['ceka', 4000], ['klik', 519, 931], ['ceka', 1500]],
  ptacek: [['cekaVlek'], ['ceka', 600]],
  odlet: [['cekaVlek'], ['ceka', 300], ['klikVlek'], ['ceka', 900]],
  daleko: [['bezLesa'], ['ceka', 2500], ['klikOvce', 0], ['ceka', 300], ['klikChalupa', 'klinovka'], ['ceka', 14000]],
  daleko2: [['bezLesa'], ['ceka', 2500], ['klikOvce', 0], ['ceka', 300], ['klikChalupa', 'klinovka'], ['ceka', 24000]],
};

// les: probudí berana a hned jde přes spadlou soušku, rampouch si neutrhne
window.SCENARE.lesBezRampouchu = [['ceka', 300], ['cekaVolno'], ...VETEV, KRK, ['cekaVolno'], ['klik', 1500, 600], ['ceka', 6000]];
// z lesa levým krajem zpátky k ovcím (větev už stažená); pak znovu do lesa: větev pořád pryč
window.SCENARE.lesZpatky = [['ceka', 300], ['cekaVolno'], ...VETEV, ['cekaVolno'], ['klik', 50, 700], ['cekaScena', 'louka'], ['ceka', 2500]];
// bez zeptání ovcí se na kraji lesa otočí (scéna zůstane louka); po zeptání projde do lesa
window.SCENARE.lesNevi = [['ceka', 2500], ['jdiPresLes'], ['ceka', 9000]];
window.SCENARE.lesNeviStado = [['ceka', 2500], ['jdiPresLes'], ['cekaVolani'], ['ceka', 1000]];
// opakovaně ke kraji lesa (stádo znovu zavolá až po 2,5 s), pak se zeptá ovcí a do lesa projde
window.SCENARE.lesNeviPakVi = [['ceka', 2500], ['jdiPresLes'], ['cekaVolani'], ['ceka', 800], ['jdiPresLes'], ['ceka', 3000],
  ['jdiPresLes'], ['ceka', 1500], ['klikOvce', 0], ['ceka', 300], ['jdiPresLes'], ['cekaScena', 'les'], ['ceka', 1500]];
window.SCENARE.lesVi = [['ceka', 2500], ['klikOvce', 0], ['ceka', 300], ['jdiPresLes'], ['cekaScena', 'les'], ['ceka', 1500]];
window.SCENARE.lesZpatky2 = [...window.SCENARE.lesZpatky, ['jdiPresLes'], ['cekaScena', 'les'], ['ceka', 2500]];
// na louce bez rampouchu: bílý kruh u lesa; klik → zpátky do lesa (souška leží), rampouch, přejít → louka
window.SCENARE.lesZpet = [['bezRampouchu'], ['ceka', 2500]];
window.SCENARE.lesZpet2 = [['bezRampouchu'], ['ceka', 2500], ['klikLes'], ['cekaScena', 'les'], ['ceka', 2500]];
window.SCENARE.lesZpet3 = [['bezRampouchu'], ['ceka', 2500], ['klikLes'], ['cekaScena', 'les'], ['cekaVolno'],
  ['klik', 900, 690], ['cekaVolno'], ['klik', 1500, 600], ['cekaScena', 'louka'], ['ceka', 1500]];
// loutka hrdiny (?scena=loutka&test&skript=loutka…): tlačítka pohybů nahoře, klik jinam = otočka
const LOUTKA_BTN = (i) => ['klik', 120 + i * 210, 130]; // 0 stoj, 1 chuze, 2 saha, 3 drzi, 4 fajfka, 5 mava, 6 lek, 7 mokry
Object.assign(window.SCENARE, {
  loutkaChuze: [['ceka', 300], LOUTKA_BTN(1), ['ceka', 1250]],
  loutkaChuze2: [['ceka', 300], LOUTKA_BTN(1), ['ceka', 1500]],
  loutkaSaha: [['ceka', 300], LOUTKA_BTN(2), ['ceka', 800]],
  loutkaDrzi: [['ceka', 300], LOUTKA_BTN(3), ['ceka', 800]],
  loutkaFajfka: [['ceka', 300], LOUTKA_BTN(4), ['ceka', 800]],
  loutkaMava: [['ceka', 300], LOUTKA_BTN(5), ['ceka', 800]],
  loutkaLekSkok: [['ceka', 300], LOUTKA_BTN(6), ['ceka', 330]],
  loutkaLek: [['ceka', 300], LOUTKA_BTN(6), ['ceka', 1500]],
  loutkaKlobouk: [['ceka', 300], LOUTKA_BTN(6), ['ceka', 1500], LOUTKA_BTN(0), ['ceka', 420]],
  loutkaMokry: [['ceka', 300], LOUTKA_BTN(7), ['ceka', 900]],
  loutkaOtrepani: [['ceka', 300], LOUTKA_BTN(7), ['ceka', 900], LOUTKA_BTN(0), ['ceka', 330]],
  loutkaOtocka: [['ceka', 500], ['klik', 960, 500], ['ceka', 100]],
  loutkaDrobnost: [['ceka', 3900]],
  loutkaOtocit: [['ceka', 300], ['klik', 960, 600], ['ceka', 800]], // děda: klik = otočí se (fajfka zrcadlově)
});

// vrchol bez všech tří věcí: klik na něj nic neotevře, kluk jen dojde po louce (Daniel 2026-12-03)
window.SCENARE.vrcholZavreno = [['ceka', 2500], ['klikOvce', 0], ['ceka', 300], ['klikVrchol'], ['ceka', 4000]];

// přípravy scén pro hudební klipy (js/klip.js, tools/klip.py): scéna v tom stavu, ve kterém hraje její skladba
Object.assign(window.SCENARE, {
  klipLouka: [['ceka', 2500]],
  klipPochod: [['bezLesa'], ['ceka', 2500]],
  klipLes: [['ceka', 300], ['cekaVolno'], ...VETEV, ['cekaVolno'], ['ceka', 1500]], // větev v potoce, slunce svítí
  klipKour: [['ceka', 1500], ['cekaVolno']],
  klipOhen: [...OKNO, ['klik', 1735, 900], ['cekaVolno']], // okno, roští od dveří, oheň hoří
  klipZaba: [...MUKA_VETVE],
  klipUtekla: [...MUKA_VETVE, ...MUKA_DYM, ['ceka', 5000]],
  klipVrchol: [['cekaVolno']],
  klipKytka: [...VRCHOL_HRA],
});

// celá hra od začátku do titulku
const navstiv = (id, kroky) => [['klikChalupa', id], ['cekaScena', id], ['ceka', 700], ...kroky, ['cekaScena', 'louka'], ['ceka', 1500]];
window.SCENARE.cela = [
  ['ceka', 2500], ['klikOvce', 0], ['ceka', 300],
  ['klikChalupa', 'kantorska'], ['cekaScena', 'les'], ...LES, ['cekaScena', 'kantorska'], ['ceka', 700],
  ...KUCHYNE, ['cekaScena', 'louka'], ['ceka', 1500],
  ...navstiv('kriz', MUKA_CELA),
  ['klikVrchol'], ['cekaScena', 'vrchol'], ['ceka', 700], ...VRCHOL_HRA,
  ['cekaScena', 'finale'], ['cekaVlek'], ['ceka', 500], ['klikVlek'], ['cekaKonec'], ['ceka', 2500],
];

(async () => {
  const name = K.params.get('skript');
  const steps = window.SCENARE[name] || [];
  const tick = () => new Promise((r) => setTimeout(r, 0));
  // update po 50 ms, mezi tím tick pro doběhnutí awaitů ve scénkách; kreslí se jen na konci kroku
  const wait = async (ms) => {
    for (let t = 0; t < ms; t += 50) {
      for (let i = 0; i < 3; i++) K.update(1 / 60);
      await tick();
    }
    window.advanceTime(1);
  };
  const target = K.params.get('scena') || 'louka';
  while (K.scene !== K.scenes[target]) await new Promise((r) => setTimeout(r, 20));
  // čekání na podmínku, nejvýš 60 s herního času
  const waitFor = async (cond, label) => {
    for (let t = 0; t < 60000 && !cond(); t += 50) await wait(50);
    if (!cond()) console.log('TIMEOUT ' + label);
  };
  const sceneIs = (n) => () => K.scene === K.scenes[n] && K.busy === 0;
  for (const s of steps) {
    if (s[0] === 'ceka') await wait(s[1]);
    else if (s[0] === 'cekaScena') await waitFor(sceneIs(s[1]), s[1]);
    else if (s[0] === 'cekaMimo') await waitFor(() => K.scene !== K.scenes[s[1]], 'mimo ' + s[1]);
    else if (s[0] === 'cekaVolno') await waitFor(() => K.busy === 0, 'volno');
    else if (s[0] === 'bezLesa') K.forestDone();
    else if (s[0] === 'jdiPresLes') K.hero.walkTo(K.forestSpan()[1] + 1); // po cestě přes les na horní louku
    else if (s[0] === 'bezRampouchu') { // les prošlý, ale rampouch si nevzal (bílý kruh u lesa)
      K.forestDone();
      K.state.items = K.state.items.filter((it) => it !== 'rampouch');
      delete K.state.solved.rampouch;
    }
    else if (s[0] === 'vrcholHraj') {
      // oko bere za kluka (táhne do 16, pak „stačí“), dokud tetřívek neodletí; nejvýš 10 min herního času
      const V = K.scenes.vrchol;
      for (let t = 0; t < 600000 && !['plant', 'bloom', 'done'].includes(V.st.phase); t += 100) {
        if (K.busy === 0) {
          const v = V.st;
          if (v.phase === 'idle') K.click({ x: 1460, y: 480 }); // tetřívek
          else if (v.phase === 'hero') K.click(V.total(v.heroCards) < 16 ? { x: 1520, y: 360 } : { x: 520, y: 830 }); // ocas / tlačítko stačí
        }
        await wait(100);
      }
      if (V.st.phase !== 'plant') console.log('TIMEOUT vrchol');
    }
    else if (s[0] === 'cekaLek') await waitFor(() => K.time - K.scenes.vrchol.st.grouse.scareT < 2, 'lek');
    else if (s[0] === 'vrcholZolik') {
      // Krakonoš navrch balíčku (příští karta)
      const d = K.scenes.vrchol.st.deck, i = d.findIndex((c) => c.joker);
      if (i >= 0) d.push(d.splice(i, 1)[0]);
    }
    else if (s[0] === 'vrcholPraskni') {
      // kluk 23 (kamínek padá), tetřívkova rabuše zlomená
      const V = K.scenes.vrchol, v = V.st;
      Object.assign(v.stick, { hero: 23, grouse: 17, grouseBreakT: K.time });
      V.dropPebble('hero');
      V.dropPebble('grouse');
    }
    else if (s[0] === 'cekaBublina' || s[0] === 'cekaLet') { // herbář stromu: s od začátku bubliny / od odletu do HUD
      const key = s[0] === 'cekaLet' ? 'outT' : 't0';
      await waitFor(() => { const b = K.scenes.les.st.bubble; return b && b.kind === 'herbar' && K.time - b[key] >= s[1]; }, s[0]);
    }
    else if (s[0] === 'dejNastroj') K.state.tools.push(s[1]); // nástroj do batůžku bez scény, kde se získá
    else if (s[0] === 'cekaVrchol') await waitFor(() => K.scenes.vrchol.st[s[1]] >= s[2], s[1]); // ['cekaVrchol', 'grow' | 'bloom' | 'snow', 0–1]
    else if (s[0] === 'cekaVolani') await waitFor(() => K.sheep.some((sh) => sh.callUntil > K.time), 'volani'); // stado vola od lesa
    else if (s[0] === 'cekaVlek') await waitFor(() => K.finale.waiting, 'vlek');
    else if (s[0] === 'cekaKonec') await waitFor(() => K.finale.ended, 'konec');
    else {
      let p;
      if (s[0] === 'klik') p = { x: s[1], y: s[2] };
      if (s[0] === 'klikOvce') { const sh = K.sheep[s[1]]; p = { x: sh.x, y: sh.y - 20 * K.scaleAt(sh.x, sh.y) }; }
      if (s[0] === 'klikChalupa') p = K.L.chalupy.find((c) => c.id === s[1]);
      if (s[0] === 'klikKolo') p = K.scene.st.wheel;
      if (s[0] === 'klikVrchol') p = K.L.vrchol;
      if (s[0] === 'klikLes') p = K.forestHintAt();
      if (s[0] === 'klikNastroj') p = K.toolPos(K.TOOLS.indexOf(s[1])); // vytáhne nástroj z batůžku
      if (s[0] === 'klikVlek') { const V = K.L.vlek; p = { x: V.sloup.x, y: (V.sloup.y + V.pata.y) / 2 }; }
      K.mouse = p;
      K.click(p);
      await wait(50);
    }
  }
  const pre = document.createElement('pre');
  pre.id = 'stav';
  pre.textContent = window.render_game_to_text();
  document.body.appendChild(pre);
  document.title = 'HOTOVO';
  console.log('STAV ' + pre.textContent);
})();

