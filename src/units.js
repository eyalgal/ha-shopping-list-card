// Units people and other apps write next to an amount, such as "Milk (4 bottles)" or "2 kg tomatoes".
// All languages count at once, since a list can mix them. The words are the same as in units.py of
// Shopping List Catalog, so the card and the catalog read a list the same way.
export const UNITS = `
  mg g gr kg kgs hg ml cl dl l
  gram grams kilo kilos kilogram kilograms liter liters litre litres lb lbs pound pounds oz ounce ounces
  gallon gallons quart quarts pint pints cup cups pc pcs piece pieces pack packs packet packets package
  packages pkg roll rolls bottle bottles can cans tin tins jar jars box boxes bag bags carton cartons tub tubs
  tube tubes loaf loaves bunch bunches head heads dozen dozens unit units serving servings slice slices case
  cases
  stk styk stykker pakke pakker pk pose poser æske æsker kasse kasser flaske flasker dåse dåser glas karton
  kartoner tuber net bundt bundter rulle ruller skive skiver dusin bakke bakker bæger bægre
  pond ons stuk stuks pak pakken pakje pakjes zak zakken zakje zakjes blik blikken blikje blikjes fles flessen
  flesje flesjes doos doosje doosjes pot potten potje potjes bakje bakjes kuipje kuipjes krat kratten beker
  bekers bos bosje bosjes tros trossen krop kroppen rol rollen reep repen plak plakken plakje plakjes sneetje
  sneetjes netje netjes
  gramme grammes kilogramme kilogrammes pièce pièces tranche tranches douzaine douzaines bouteille bouteilles
  canette canettes brique briques boîte boîtes paquet paquets sachet sachets sac sacs barquette barquettes
  bocal bocaux pots botte bottes bouquet bouquets rouleau rouleaux tablette tablettes unité unités caisse
  caisses filet filets gousse gousses
  gramm kilogramm pfund stück stücke packung packungen päckchen paket pakete pck beutel tüte tüten schachtel
  schachteln kartons dose dosen gläser flasche flaschen becher tuben kiste kisten kasten kästen sack säcke
  netz netze schale schalen bund kopf köpfe laib laibe rolle tafel tafeln scheibe scheiben dutzend
  ק"ג קג קילו גרם ליטר מ"ל יח' יחידה יחידות חבילה חבילות מארז מארזים שקית שקיות קופסה קופסא קופסאות פחית פחיות
  צנצנת צנצנות בקבוק בקבוקים קרטון קרטונים כיכר כיכרות פרוסה פרוסות ראש ראשים צרור צרורות גליל גלילים תריסר
  grammo grammi chilo chilogrammo chilogrammi etto etti litro litri pz pezzo pezzi dozzina dozzine pacco
  pacchi pacchetto pacchetti confezione confezioni bottiglia bottiglie lattina lattine scatola scatole
  scatoletta scatolette barattolo barattoli vasetto vasetti vaschetta vaschette cassa casse mazzo mazzi cespo
  cespi spicchio spicchi rotolo rotoli busta buste sacchetto sacchetti fetta fette tubetto tubetti cartone
  cartoni
  gramy gramów kilogramy kilogramów deko dag litr litry litrów tuzin tuziny szt sztuka sztuki sztuk opakowanie
  opakowania opakowań paczka paczki paczek puszka puszki puszek butelka butelki butelek słoik słoiki słoików
  kartony kartonów zgrzewka zgrzewki zgrzewek skrzynka skrzynki skrzynek torebka torebki torebek siatka siatki
  siatek tubka tubki tubek rolka rolki rolek tabliczka tabliczki tabliczek bochenek bochenki bochenków kromka
  kromki kromek plasterek plasterki plasterków pęczek pęczki pęczków główka główki główek kubek kubki kubków
  grama gramas quilo quilos quilograma quilogramas litros un und unidade unidades peça peças dúzia dúzias
  pacote pacotes garrafa garrafas lata latas frasco frascos pote potes boião boiões caixa caixas bandeja
  bandejas saco sacos saqueta saquetas sacola sacolas rolo rolos fatia fatias maço maços cacho cachos
  embalagem embalagens tubo tubos barra barras cabeça cabeças
  gramo gramos kilogramo kilogramos unidad ud uds pieza piezas docena docenas paquete paquetes botella
  botellas bote botes tarro tarros brik briks caja cajas cartón cartones sobre sobres malla mallas manojo
  manojos loncha lonchas rebanada rebanadas rodaja rodajas bolsa bolsas rollo rollos racimo racimos
  hekto st styck stycken pkt förpackning förpackningar förp påse påsar ask askar låda lådor flaska flaskor
  burk burkar kartong kartonger nät knippe knippen bunt buntar rullar back backar säck säckar skiva skivor
  dussin limpa limpor bit bitar
`.trim().split(/\s+/);

// Chinese is written without spaces, as in 2瓶牛奶.
export const CHINESE_UNITS = `
  公斤 千克 台斤 斤 克 公升 升 毫升 瓶 盒 包 袋 罐 个 個 只 隻 支 条 條 箱 打 片 块 塊 卷 捆 把 颗 顆 份 桶 件 串 根 排
`.trim().split(/\s+/);
