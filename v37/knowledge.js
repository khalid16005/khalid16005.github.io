// Kestrel V37 offline knowledge. Only stable school facts live here; anything that changes goes to web search.
const table = t => t.trim().split("\n").map(l => l.split("|").map(x => x.trim()));

// country EN | страна RU | capital EN | столица RU
export const CAPITALS = table(`
Russia|Россия|Moscow|Москва
France|Франция|Paris|Париж
Germany|Германия|Berlin|Берлин
Italy|Италия|Rome|Рим
Spain|Испания|Madrid|Мадрид
Portugal|Португалия|Lisbon|Лиссабон
United Kingdom|Великобритания|London|Лондон
Ireland|Ирландия|Dublin|Дублин
Iceland|Исландия|Reykjavik|Рейкьявик
Norway|Норвегия|Oslo|Осло
Sweden|Швеция|Stockholm|Стокгольм
Finland|Финляндия|Helsinki|Хельсинки
Denmark|Дания|Copenhagen|Копенгаген
Netherlands|Нидерланды|Amsterdam|Амстердам
Belgium|Бельгия|Brussels|Брюссель
Luxembourg|Люксембург|Luxembourg|Люксембург
Switzerland|Швейцария|Bern|Берн
Austria|Австрия|Vienna|Вена
Poland|Польша|Warsaw|Варшава
Czechia|Чехия|Prague|Прага
Slovakia|Словакия|Bratislava|Братислава
Hungary|Венгрия|Budapest|Будапешт
Romania|Румыния|Bucharest|Бухарест
Bulgaria|Болгария|Sofia|София
Greece|Греция|Athens|Афины
Serbia|Сербия|Belgrade|Белград
Croatia|Хорватия|Zagreb|Загреб
Slovenia|Словения|Ljubljana|Любляна
Montenegro|Черногория|Podgorica|Подгорица
Albania|Албания|Tirana|Тирана
Estonia|Эстония|Tallinn|Таллин
Latvia|Латвия|Riga|Рига
Lithuania|Литва|Vilnius|Вильнюс
Belarus|Беларусь|Minsk|Минск
Ukraine|Украина|Kyiv|Киев
Moldova|Молдавия|Chisinau|Кишинёв
Georgia|Грузия|Tbilisi|Тбилиси
Armenia|Армения|Yerevan|Ереван
Azerbaijan|Азербайджан|Baku|Баку
Kazakhstan|Казахстан|Astana|Астана
Uzbekistan|Узбекистан|Tashkent|Ташкент
Kyrgyzstan|Киргизия|Bishkek|Бишкек
Tajikistan|Таджикистан|Dushanbe|Душанбе
Turkmenistan|Туркменистан|Ashgabat|Ашхабад
Mongolia|Монголия|Ulaanbaatar|Улан-Батор
China|Китай|Beijing|Пекин
Japan|Япония|Tokyo|Токио
South Korea|Южная Корея|Seoul|Сеул
North Korea|Северная Корея|Pyongyang|Пхеньян
Vietnam|Вьетнам|Hanoi|Ханой
Laos|Лаос|Vientiane|Вьентьян
Cambodia|Камбоджа|Phnom Penh|Пномпень
Thailand|Таиланд|Bangkok|Бангкок
Malaysia|Малайзия|Kuala Lumpur|Куала-Лумпур
Philippines|Филиппины|Manila|Манила
India|Индия|New Delhi|Нью-Дели
Pakistan|Пакистан|Islamabad|Исламабад
Bangladesh|Бангладеш|Dhaka|Дакка
Nepal|Непал|Kathmandu|Катманду
Afghanistan|Афганистан|Kabul|Кабул
Iran|Иран|Tehran|Тегеран
Iraq|Ирак|Baghdad|Багдад
Syria|Сирия|Damascus|Дамаск
Lebanon|Ливан|Beirut|Бейрут
Jordan|Иордания|Amman|Амман
Saudi Arabia|Саудовская Аравия|Riyadh|Эр-Рияд
United Arab Emirates|Объединённые Арабские Эмираты|Abu Dhabi|Абу-Даби
Qatar|Катар|Doha|Доха
Kuwait|Кувейт|Kuwait City|Эль-Кувейт
Bahrain|Бахрейн|Manama|Манама
Oman|Оман|Muscat|Маскат
Yemen|Йемен|Sanaa|Сана
Turkey|Турция|Ankara|Анкара
Cyprus|Кипр|Nicosia|Никосия
Egypt|Египет|Cairo|Каир
Libya|Ливия|Tripoli|Триполи
Tunisia|Тунис|Tunis|Тунис
Algeria|Алжир|Algiers|Алжир
Morocco|Марокко|Rabat|Рабат
Sudan|Судан|Khartoum|Хартум
Ethiopia|Эфиопия|Addis Ababa|Аддис-Абеба
Kenya|Кения|Nairobi|Найроби
Tanzania|Танзания|Dodoma|Додома
Uganda|Уганда|Kampala|Кампала
Nigeria|Нигерия|Abuja|Абуджа
Ghana|Гана|Accra|Аккра
Senegal|Сенегал|Dakar|Дакар
Angola|Ангола|Luanda|Луанда
Zambia|Замбия|Lusaka|Лусака
Zimbabwe|Зимбабве|Harare|Хараре
Madagascar|Мадагаскар|Antananarivo|Антананариву
United States|США|Washington, D.C.|Вашингтон
Canada|Канада|Ottawa|Оттава
Mexico|Мексика|Mexico City|Мехико
Cuba|Куба|Havana|Гавана
Jamaica|Ямайка|Kingston|Кингстон
Panama|Панама|Panama City|Панама
Colombia|Колумбия|Bogotá|Богота
Venezuela|Венесуэла|Caracas|Каракас
Ecuador|Эквадор|Quito|Кито
Peru|Перу|Lima|Лима
Brazil|Бразилия|Brasília|Бразилиа
Chile|Чили|Santiago|Сантьяго
Argentina|Аргентина|Buenos Aires|Буэнос-Айрес
Uruguay|Уругвай|Montevideo|Монтевидео
Paraguay|Парагвай|Asunción|Асунсьон
Australia|Австралия|Canberra|Канберра
New Zealand|Новая Зеландия|Wellington|Веллингтон`);

// number | symbol | EN | RU
export const ELEMENTS = table(`
1|H|Hydrogen|Водород
2|He|Helium|Гелий
3|Li|Lithium|Литий
4|Be|Beryllium|Бериллий
5|B|Boron|Бор
6|C|Carbon|Углерод
7|N|Nitrogen|Азот
8|O|Oxygen|Кислород
9|F|Fluorine|Фтор
10|Ne|Neon|Неон
11|Na|Sodium|Натрий
12|Mg|Magnesium|Магний
13|Al|Aluminium|Алюминий
14|Si|Silicon|Кремний
15|P|Phosphorus|Фосфор
16|S|Sulfur|Сера
17|Cl|Chlorine|Хлор
18|Ar|Argon|Аргон
19|K|Potassium|Калий
20|Ca|Calcium|Кальций
22|Ti|Titanium|Титан
24|Cr|Chromium|Хром
25|Mn|Manganese|Марганец
26|Fe|Iron|Железо
27|Co|Cobalt|Кобальт
28|Ni|Nickel|Никель
29|Cu|Copper|Медь
30|Zn|Zinc|Цинк
35|Br|Bromine|Бром
47|Ag|Silver|Серебро
50|Sn|Tin|Олово
53|I|Iodine|Йод
74|W|Tungsten|Вольфрам
78|Pt|Platinum|Платина
79|Au|Gold|Золото
80|Hg|Mercury|Ртуть
82|Pb|Lead|Свинец
92|U|Uranium|Уран`);

// irregular verbs: base | past | participle | RU
export const VERBS = table(`
be|was / were|been|быть
become|became|become|становиться
begin|began|begun|начинать
break|broke|broken|ломать
bring|brought|brought|приносить
build|built|built|строить
buy|bought|bought|покупать
catch|caught|caught|ловить
choose|chose|chosen|выбирать
come|came|come|приходить
cost|cost|cost|стоить
cut|cut|cut|резать
do|did|done|делать
draw|drew|drawn|рисовать
drink|drank|drunk|пить
drive|drove|driven|водить машину
eat|ate|eaten|есть
fall|fell|fallen|падать
feel|felt|felt|чувствовать
fight|fought|fought|сражаться
find|found|found|находить
fly|flew|flown|летать
forget|forgot|forgotten|забывать
get|got|got|получать
give|gave|given|давать
go|went|gone|идти
grow|grew|grown|расти
have|had|had|иметь
hear|heard|heard|слышать
hide|hid|hidden|прятать
hit|hit|hit|ударять
hold|held|held|держать
keep|kept|kept|хранить
know|knew|known|знать
leave|left|left|покидать
lose|lost|lost|терять
make|made|made|делать, создавать
meet|met|met|встречать
pay|paid|paid|платить
put|put|put|класть
read|read|read|читать
ride|rode|ridden|ехать верхом
ring|rang|rung|звонить
run|ran|run|бегать
say|said|said|говорить
see|saw|seen|видеть
sell|sold|sold|продавать
send|sent|sent|отправлять
sing|sang|sung|петь
sit|sat|sat|сидеть
sleep|slept|slept|спать
speak|spoke|spoken|говорить
spend|spent|spent|тратить
stand|stood|stood|стоять
swim|swam|swum|плавать
take|took|taken|брать
teach|taught|taught|учить кого-то
tell|told|told|рассказывать
think|thought|thought|думать
throw|threw|thrown|бросать
understand|understood|understood|понимать
wake|woke|woken|просыпаться
wear|wore|worn|носить одежду
win|won|won|побеждать
write|wrote|written|писать`);

export const PLANETS = [
  ["Mercury", "Меркурий", "the closest planet to the Sun and the smallest one", "ближайшая к Солнцу и самая маленькая планета"],
  ["Venus", "Венера", "the hottest planet, covered by thick clouds", "самая горячая планета, закрыта плотными облаками"],
  ["Earth", "Земля", "our home and the only known planet with life", "наш дом и единственная известная планета с жизнью"],
  ["Mars", "Марс", "the red planet, with the highest known volcano, Olympus Mons", "красная планета, на ней самый высокий известный вулкан — Олимп"],
  ["Jupiter", "Юпитер", "the largest planet, a gas giant with the Great Red Spot storm", "самая большая планета, газовый гигант с бурей Большое Красное Пятно"],
  ["Saturn", "Сатурн", "the planet with the brightest rings, made mostly of ice", "планета с самыми яркими кольцами, в основном из льда"],
  ["Uranus", "Уран", "an ice giant that spins almost on its side", "ледяной гигант, который вращается почти лёжа на боку"],
  ["Neptune", "Нептун", "the farthest planet, with the fastest winds", "самая дальняя планета с самыми быстрыми ветрами"]];

// Russian spelling and punctuation rules: [search words, title, text]
export const RULES = [
  [/(?:^|[\s-])ть?ся(?=$|[\s?.,!-])/, "-тся и -ться", "Задай вопрос к глаголу.\n\n- **Что делает?** (без ь в вопросе) — пишем **-тся**: он *учится*.\n- **Что делать?** (есть ь в вопросе) — пишем **-ться**: хочу *учиться*.\n\nПримеры: *мне нравится*, *надо стараться*."],
  [/жи.{0,3}ши|ча.{0,3}ща|чу.{0,3}щу/, "Жи-ши, ча-ща, чу-щу", "Жи, ши — с **и**: *жизнь, машина*.\nЧа, ща — с **а**: *чашка, роща*.\nЧу, щу — с **у**: *чудо, щука*.\n\nИсключения: *брошюра, жюри, парашют*."],
  [/не с глагол|не с дееприч/, "НЕ с глаголами", "С глаголами и деепричастиями НЕ пишем **раздельно**: *не знал, не думая*.\n\nСлитно — если слово без НЕ не употребляется: *ненавидеть, негодовать, нездоровится*. И приставка **недо-** (значит «меньше нормы») пишется слитно: *недооценить*."],
  [/не с (?:прич|прилаг|сущ|нареч)/, "НЕ с причастиями и прилагательными", "**Раздельно**, если:\n- у причастия есть зависимые слова: *не решённая вчера задача*;\n- есть противопоставление с «а»: *не большой, а маленький*;\n- краткое причастие: *работа не закончена*.\n\n**Слитно**, если:\n- причастие без зависимых слов: *нерешённая задача*;\n- можно заменить словом без НЕ: *невысокий = низкий*;\n- слово без НЕ не живёт: *небрежный*."],
  [/(?:^|\s)н.{0,3}нн|одна.{0,8}две.{0,3}н|две н|(?:^|\s)-?нн-?(?=[\s?.!,]|$)/, "Н и НН", "**НН** пишем:\n- в причастиях от глаголов с приставкой: *прочитанная книга*;\n- при зависимых словах: *жаренная в масле рыба*;\n- в прилагательных с -онн-, -енн-: *станционный, соломенный* (исключение: *ветреный*);\n- когда корень на -н + суффикс -н-: *длинный*.\n\n**Н** пишем:\n- в суффиксах -ан-, -ян-, -ин-: *кожаный, серебряный, гусиный* (исключения: *стеклянный, оловянный, деревянный*);\n- в кратких причастиях: *книга прочитана*."],
  [/причастн/, "Причастный оборот", "Причастный оборот выделяем запятыми, если он стоит **после** определяемого слова: *Мальчик, читающий книгу, улыбнулся.*\n\nЕсли оборот **перед** словом, запятые не нужны: *Читающий книгу мальчик улыбнулся.*"],
  [/деепричаст/, "Деепричастный оборот", "Деепричастный оборот выделяем запятыми **всегда**, где бы он ни стоял: *Закончив уроки, я пошёл гулять.*\n\nВопрос: что делая? что сделав? Не выделяем устойчивые выражения: *работать спустя рукава*."],
  [/корн.{0,20}черед|чередован|лаг.{0,4}лож|раст.{0,4}рос|кас.{0,4}кос|гар.{0,4}гор/, "Чередование гласных в корне", "- **лаг / лож**: *предлагать — предложить* (исключение: *полог*).\n- **раст, ращ / рос**: *растение, выращенный, выросла* (исключения: *росток, отрасль, Ростов, ростовщик*).\n- **кас / кос**: *касаться — коснуться*: А, если дальше суффикс А.\n- **гар / гор**: под ударением А — *загар*, без ударения О — *загорелый*.\n- **бир / бер, тир / тер, мир / мер**: И, если дальше суффикс А: *собирать — соберу*."],
  [/безудар|проверя\S* гласн|гласн\S* в корне/, "Безударная гласная в корне", "Подбери родственное слово, где гласная под ударением: *вода — вОды, гора — гОры, смотреть — смОтрит*.\n\nЕсли проверить нельзя, слово словарное: *собака, корабль, вокзал*."],
  [/приставк\S* (?:на )?(?:з|с)|без.{0,4}бес|раз.{0,4}рас/, "Приставки на З и С", "Перед **звонкой** согласной или гласной пишем **З**: *бездомный, разбить, изучить*.\nПеред **глухой** (п, ф, к, т, ш, с, х, ц, ч, щ) — **С**: *бесполезный, рассказ, исправить*.\n\nПриставки *з-* нет: *сделать, сбить, здание* (в «здание» З — часть корня)."],
  [/(?:^|\s)пре.{0,6}при(?=\s|$|[.,!?])/, "ПРЕ- и ПРИ-", "**ПРИ-**: приближение (*прибежать*), присоединение (*пришить*), близость (*приморский*), неполное действие (*приоткрыть*).\n\n**ПРЕ-**: значение «очень» (*премилый*) или «пере-» (*прервать = перервать*)."],
  [/запят\S* (?:в|при) сложн|сложноподчин|сложносочин|перед (?:что|чтобы|который|и)/, "Запятая в сложном предложении", "Найди грамматические основы. Если их две и больше, части разделяем запятой: *Солнце село, и стало холодно.*\n\nПеред *что, чтобы, который, если, когда, потому что* запятая нужна: *Я знаю, что ты прав.*\n\nЗапятой перед «и» нет, если у частей есть общий член: *Утром светило солнце и пели птицы.*"],
  [/однородн/, "Однородные члены", "Запятая нужна между однородными членами без союза и перед *а, но, да (= но)*: *купил хлеб, сыр, молоко*; *маленький, но тяжёлый*.\n\nПеред **одиночным** «и» запятой нет: *хлеб и сыр*. При повторе «и» ставим: *и хлеб, и сыр*."],
  [/обращени/, "Обращение", "Обращение выделяем запятыми: *Мама, помоги мне.* *Скажи, друг, где ты был?*\n\nОно не является членом предложения."],
  [/вводн/, "Вводные слова", "Вводные слова выделяем запятыми: *конечно, наверное, кажется, во-первых, по-моему, к счастью*.\n\nПример: *Он, наверное, опоздает.*\n\nНе бывают вводными: *вдруг, будто, ведь, вряд ли, даже, именно, как раз*."],
  [/тире (?:между|в)|тире ставит/, "Тире между подлежащим и сказуемым", "Ставим тире, если оба выражены существительным в именительном падеже, числительным или инфинитивом: *Москва — столица. Дважды два — четыре.*\n\nНе ставим, если есть «не» или «как»: *Сердце не камень.*"],
  [/ь после шипящ|мягк\S* знак/, "Ь после шипящих", "**Пишем**: существительные 3-го склонения (*ночь, мышь*), глаголы (*пишешь, беречь, режьте*), наречия (*настежь, сплошь*, кроме *уж, замуж, невтерпёж*).\n\n**Не пишем**: мужской род (*врач, нож*), родительный падеж мн. ч. (*много туч*), краткие прилагательные (*могуч*)."],
  [/падеж/, "Падежи", "- **Именительный** — кто? что?\n- **Родительный** — кого? чего? (*нет*)\n- **Дательный** — кому? чему? (*дать*)\n- **Винительный** — кого? что? (*вижу*)\n- **Творительный** — кем? чем? (*доволен*)\n- **Предложный** — о ком? о чём? (*думаю*)\n\nПодсказка: *Иван Родил Девчонку, Велел Тащить Пелёнку.*"],
  [/склонени/, "Склонение существительных", "- **1-е**: женский и мужской род на -а, -я: *мама, земля, папа*.\n- **2-е**: мужской род с нулевым окончанием и средний на -о, -е: *стол, окно*.\n- **3-е**: женский род на -ь: *ночь, тетрадь*."],
  [/спряжени/, "Спряжение глаголов", "**2-е спряжение** (окончания -ишь, -ит, -ят): глаголы на **-ить** (кроме *брить, стелить*) и 11 исключений: *смотреть, видеть, ненавидеть, терпеть, обидеть, вертеть, зависеть, гнать, дышать, слышать, держать*.\n\nВсе остальные — **1-е спряжение** (-ешь, -ет, -ут)."]];

export const FORMULAS = [
  [/площад\S* круг|area of (?:a )?circle/, "S = πr²", "Circle area", "Площадь круга", ["r"], v => Math.PI * v[0] ** 2],
  [/длин\S* окружн|circumference/, "C = 2πr", "Circumference", "Длина окружности", ["r"], v => 2 * Math.PI * v[0]],
  [/площад\S* квадрат|area of (?:a )?square/, "S = a²", "Square area", "Площадь квадрата", ["a"], v => v[0] ** 2],
  [/периметр\S* квадрат|perimeter of (?:a )?square/, "P = 4a", "Square perimeter", "Периметр квадрата", ["a"], v => 4 * v[0]],
  [/площад\S* прямоуг|area of (?:a )?rectangle/, "S = a·b", "Rectangle area", "Площадь прямоугольника", ["a", "b"], v => v[0] * v[1]],
  [/периметр\S* прямоуг|perimeter of (?:a )?rectangle/, "P = 2(a + b)", "Rectangle perimeter", "Периметр прямоугольника", ["a", "b"], v => 2 * (v[0] + v[1])],
  [/площад\S* треуг|area of (?:a )?triangle/, "S = ½·a·h", "Triangle area", "Площадь треугольника", ["a", "h"], v => v[0] * v[1] / 2],
  [/площад\S* трапец|area of (?:a )?trapez/, "S = ½(a + b)·h", "Trapezoid area", "Площадь трапеции", ["a", "b", "h"], v => (v[0] + v[1]) * v[2] / 2],
  [/объ[её]м\S* куб|volume of (?:a )?cube/, "V = a³", "Cube volume", "Объём куба", ["a"], v => v[0] ** 3],
  [/объ[её]м\S* (?:шар|сфер)|volume of (?:a )?(?:sphere|ball)/, "V = ⁴⁄₃πr³", "Sphere volume", "Объём шара", ["r"], v => 4 / 3 * Math.PI * v[0] ** 3],
  [/объ[её]м\S* цилиндр|volume of (?:a )?cylinder/, "V = πr²h", "Cylinder volume", "Объём цилиндра", ["r", "h"], v => Math.PI * v[0] ** 2 * v[1]],
  [/объ[её]м\S* параллелеп|volume of (?:a )?box/, "V = a·b·c", "Box volume", "Объём параллелепипеда", ["a", "b", "c"], v => v[0] * v[1] * v[2]],
  [/гипотенуз|теорем\S* пифагор|pythagor|hypotenuse/, "c = √(a² + b²)", "Hypotenuse", "Гипотенуза", ["a", "b"], v => Math.hypot(v[0], v[1])]];
export const PHYS = [
  [/формул\S* скорост|как найти скорост|speed formula/, "v = s / t", "Скорость = путь ÷ время. Тогда путь s = v·t, а время t = s / v.", "Speed = distance ÷ time. So s = v·t and t = s / v."],
  [/формул\S* плотност|как найти плотност|density formula/, "ρ = m / V", "Плотность = масса ÷ объём.", "Density = mass ÷ volume."],
  [/втор\S* закон\S* ньютон|newton'?s second|формул\S* сил[ыа]/, "F = m·a", "Сила = масса × ускорение.", "Force = mass × acceleration."],
  [/перв\S* закон\S* ньютон|newton'?s first/, "F = 0 ⇒ v = const", "Если силы уравновешены, тело покоится или движется прямолинейно с постоянной скоростью.", "If the forces are balanced, a body stays at rest or keeps moving at a constant velocity."],
  [/трет\S* закон\S* ньютон|newton'?s third/, "F₁ = −F₂", "Два тела действуют друг на друга с равными по величине и противоположными силами.", "Two bodies push on each other with equal and opposite forces."],
  [/закон\S* ома|ohm'?s law/, "I = U / R", "Сила тока = напряжение ÷ сопротивление.", "Current = voltage ÷ resistance."],
  [/формул\S* мощност|power formula/, "P = A / t", "Мощность = работа ÷ время. Для тока P = U·I.", "Power = work ÷ time. For electricity P = U·I."],
  [/кинетическ\S* энерг|kinetic energy/, "E = m·v² / 2", "Кинетическая энергия растёт с квадратом скорости.", "Kinetic energy grows with the square of speed."],
  [/потенциальн\S* энерг|potential energy/, "E = m·g·h", "g ≈ 9,8 м/с², h — высота.", "g ≈ 9.8 m/s², h is height."],
  [/давлени\S* формул|формул\S* давлени|pressure formula/, "p = F / S", "Давление = сила ÷ площадь.", "Pressure = force ÷ area."],
  [/квадратн\S* уравнени|дискриминант|quadratic formula|discriminant/, "D = b² − 4ac,  x = (−b ± √D) / 2a", "Для ax² + bx + c = 0. Если D > 0 — два корня, D = 0 — один, D < 0 — действительных корней нет. Напиши уравнение, и я решу его.", "For ax² + bx + c = 0. D > 0: two roots, D = 0: one, D < 0: no real roots. Send an equation and I'll solve it."],
  [/формул\S* сокращ/, "(a ± b)² = a² ± 2ab + b²", "И ещё: a² − b² = (a − b)(a + b), a³ ± b³ = (a ± b)(a² ∓ ab + b²).", "Also a² − b² = (a − b)(a + b)."]];

export const TOPICS = [ // short explanations of big school topics
  [/фотосинтез|photosynthes/, "Photosynthesis", "Фотосинтез", "Растения делают себе еду из света. В зелёных листьях есть **хлорофилл**, он ловит солнечный свет.\n\nИз углекислого газа и воды получаются **глюкоза** (пища) и **кислород**:\n\n6CO₂ + 6H₂O → C₆H₁₂O₆ + 6O₂\n\nПоэтому растения так важны: они дают кислород и начало почти всем пищевым цепям.", "Plants make their own food from light. Green leaves hold **chlorophyll**, which catches sunlight.\n\nCarbon dioxide and water become **glucose** (food) and **oxygen**:\n\n6CO₂ + 6H₂O → C₆H₁₂O₆ + 6O₂"],
  [/ч[её]рн\S* дыр|black hole/, "Black holes", "Чёрные дыры", "Чёрная дыра — место, где притяжение такое сильное, что даже **свет** не может вырваться.\n\nМногие появляются, когда огромная звезда сжигает топливо и сжимается под своим весом. Граница, после которой нет возврата, называется **горизонтом событий**.\n\nЧёрные дыры не «пылесосят» космос: издалека они притягивают так же, как звезда той же массы.", "A black hole is a place where gravity is so strong that even **light** can't get out.\n\nMany form when a huge star runs out of fuel and collapses. The point of no return is called the **event horizon**.\n\nThey don't vacuum up space: from far away they pull just like a star of the same mass."],
  [/почему небо (?:голуб|син)|why is the sky blue/, "Why the sky is blue", "Почему небо голубое", "Солнечный свет — смесь всех цветов. Воздух рассеивает **синий** свет сильнее, чем красный, поэтому он приходит к нам со всех сторон неба.\n\nНа закате лучи проходят больше воздуха, синий теряется по пути, и мы видим красный и оранжевый.", "Sunlight is a mix of all colors. Air scatters **blue** light more than red, so blue reaches us from the whole sky.\n\nAt sunset the light crosses more air, the blue is lost on the way, and we see red and orange."],
  [/что такое (?:атом|молекул)|what is an? atom/, "Atoms", "Атомы", "**Атом** — мельчайшая частица химического элемента. В центре — ядро из **протонов** и **нейтронов**, вокруг — **электроны**.\n\nЧисло протонов решает, какой это элемент: 1 — водород, 6 — углерод, 79 — золото.\n\nНесколько соединённых атомов — **молекула**: H₂O — это два атома водорода и один кислорода.", "An **atom** is the smallest piece of an element: a nucleus of **protons** and **neutrons**, with **electrons** around it.\n\nThe number of protons decides the element: 1 is hydrogen, 6 is carbon, 79 is gold."],
  [/круговорот\S* воды|water cycle/, "Water cycle", "Круговорот воды", "1. **Испарение**: солнце греет воду, она становится паром.\n2. **Конденсация**: наверху пар остывает и собирается в облака.\n3. **Осадки**: капли падают дождём или снегом.\n4. **Сток**: вода возвращается в реки, моря и под землю.", "1. **Evaporation**: the Sun warms water into vapor.\n2. **Condensation**: vapor cools into clouds.\n3. **Precipitation**: rain or snow falls.\n4. **Runoff**: water returns to rivers, seas and underground."],
  [/что такое гравитац|как работает гравитац|what is gravity/, "Gravity", "Гравитация", "**Гравитация** — притяжение между всеми телами с массой. Чем больше масса и чем ближе тела, тем сильнее притяжение.\n\nНа Земле всё падает с ускорением около **9,8 м/с²**. На Луне притяжение примерно в 6 раз слабее.", "**Gravity** is the pull between everything that has mass. More mass and less distance mean a stronger pull.\n\nOn Earth things fall at about **9.8 m/s²**. The Moon's pull is about 6 times weaker."],
  [/(?:что такое|как работает|как устроен\S*) (?:днк|dna)|what is dna/, "DNA", "ДНК", "**ДНК** — длинная молекула в клетках, где записана инструкция для организма. Она похожа на закрученную лестницу.\n\nСтупеньки — пары букв: **А—Т** и **Г—Ц**. Участок с отдельной инструкцией называется **геном**.", "**DNA** is a long molecule in cells that stores the instructions for a living thing. It looks like a twisted ladder with letter pairs **A–T** and **G–C**. One instruction is a **gene**."],
  [/как работает (?:интернет|сайт)|how does the internet work/, "The internet", "Как работает интернет", "Когда ты открываешь сайт:\n\n1. Телефон спрашивает у **DNS**, какой адрес у имени сайта.\n2. Отправляет запрос на **сервер** — компьютер, где лежит сайт.\n3. Сервер присылает ответ маленькими **пакетами** через роутеры и кабели.\n4. Браузер собирает из них страницу.", "When you open a site:\n\n1. Your phone asks **DNS** for the site's address.\n2. It sends a request to a **server**.\n3. The answer comes back in small **packets**.\n4. The browser builds the page from them."],
  [/(?:что такое|как работает) (?:нейросет|нейронн|искусственн\S* интеллект|ии(?=[\s?.!]|$))|how do(?:es)? (?:ai|neural networks?) work|what is (?:ai|a neural network)/, "Neural networks", "Нейросети", "**Нейросеть** — программа, которая учится на примерах, а не по готовым правилам.\n\nВнутри много чисел-«весов». Сеть делает предсказание, сравнивает с правильным ответом и чуть меняет веса. После миллионов таких шагов она начинает узнавать закономерности.\n\nЯзыковые модели так учатся предсказывать следующее слово. Поэтому они могут уверенно ошибаться, и важное стоит проверять.", "A **neural network** learns from examples instead of fixed rules.\n\nIt holds many numbers called weights. It guesses, compares with the right answer, and nudges the weights. After millions of steps it picks up patterns.\n\nLanguage models learn to predict the next word this way, so they can be confidently wrong."],
  [/вулкан\S* (?:изверг|работ)|почему изверга|how do volcano/, "Volcanoes", "Вулканы", "Глубоко под землёй порода плавится и становится **магмой**. Она легче твёрдой породы и поднимается вверх. Газы внутри расширяются, давление растёт, и магма вырывается наружу — теперь это **лава**.\n\nБольшинство вулканов стоит на границах литосферных плит.", "Deep underground, rock melts into **magma**. It is lighter than solid rock, so it rises. Gas expands, pressure grows, and it bursts out as **lava**. Most volcanoes sit where tectonic plates meet."]];

export const FACTS = [
  ["Octopuses have three hearts and blue blood.", "У осьминога три сердца и голубая кровь."], ["A day on Venus is longer than its year.", "День на Венере длиннее, чем её год."], ["Honey can stay edible for a very long time if it is sealed.", "Мёд в закрытой банке может не портиться очень долго."],
  ["Bananas are berries, but strawberries are not.", "С точки зрения ботаники банан — ягода, а клубника — нет."], ["Light from the Sun takes about 8 minutes to reach Earth.", "Свет от Солнца летит до Земли около 8 минут."], ["A kestrel can hover almost still in the wind while it looks for food.", "Пустельга умеет почти неподвижно зависать в воздухе, высматривая добычу."],
  ["Sound travels about four times faster in water than in air.", "В воде звук идёт примерно в четыре раза быстрее, чем в воздухе."], ["Sharks are older than trees.", "Акулы появились на Земле раньше деревьев."], ["The heart of a blue whale is about as heavy as a small piano.", "Сердце синего кита весит примерно как небольшое пианино."],
  ["Lake Baikal is the deepest lake in the world.", "Байкал — самое глубокое озеро в мире."], ["Snails can have thousands of tiny teeth.", "У улиток бывают тысячи крошечных зубов."], ["The peregrine falcon is the fastest animal in a dive.", "Сапсан — самое быстрое животное в пикировании."], ["Your bones are, by weight, stronger than steel in some ways.", "Кость при том же весе может выдерживать нагрузку лучше стали."], ["Saturn is less dense than water.", "Средняя плотность Сатурна меньше, чем у воды."]];
export const JOKES = [
  ["Why did the tower quit tower defense? It was tired of standing there under pressure.", "Почему башня уволилась из tower defense? Устала весь день стоять под давлением."], ["My loading bar went to the gym. Now it is stuck at 99 reps.", "Моя полоса загрузки пошла в спортзал. Застряла на 99-м подходе."], ["The robot went on a diet. It only eats micro-chips.", "Робот сел на диету. Теперь ест только микрочипсы."],
  ["A bug walks into a bar. The bar crashes.", "Баг зашёл в кафе. Кафе перестало отвечать."], ["Why was the equation sad? It had too many unknowns.", "Почему уравнение грустило? Слишком много неизвестных."], ["The snowman checked the forecast and asked for a day off.", "Снеговик посмотрел прогноз погоды и попросил отпуск."], ["I told my phone a secret. Now it needs an update.", "Рассказал телефону секрет. Теперь ему нужно обновление."], ["The ghost failed the test. The teacher could see right through his answers.", "Призрак завалил контрольную: учитель видел его насквозь."]];
export const RIDDLES = [
  ["What has keys but can't open a door?", "a piano|keyboard|piano", "Клавиши есть, а печатать не умеет. Что это?", "пианино|рояль|фортепиано"], ["The more you take from it, the bigger it gets. What is it?", "a hole|hole", "Чем больше из неё берёшь, тем больше она становится.", "яма"], ["What gets wetter the more it dries?", "a towel|towel", "Чем больше сушит, тем мокрее становится.", "полотенце"],
  ["It follows you all day but disappears at night.", "a shadow|shadow", "Днём за тобой ходит, в темноте пропадает.", "тень"], ["It has a neck but no head.", "a bottle|bottle", "Горло есть, а головы нет.", "бутылка"], ["What can you break without touching it?", "a promise|promise|silence", "Что можно нарушить, даже не дотронувшись?", "обещание|тишину|тишина|слово"], ["It has many teeth but never bites.", "a comb|comb", "Зубов много, а не кусается.", "расчёска|расческа|гребень|пила"]];

export const CODE = [
  { re: /двойн\S* прыж|double jump/, lang: "lua", t: ["Double jump (LocalScript in StarterCharacterScripts)", "Двойной прыжок (LocalScript в StarterCharacterScripts)"], c: `local UserInputService = game:GetService("UserInputService")
local humanoid = script.Parent:WaitForChild("Humanoid")
local canDouble, used = false, false

humanoid.StateChanged:Connect(function(_, new)
	if new == Enum.HumanoidStateType.Landed then
		canDouble, used = false, false
	elseif new == Enum.HumanoidStateType.Freefall then
		task.wait(0.15)
		canDouble = true
	end
end)

UserInputService.JumpRequest:Connect(function()
	if canDouble and not used then
		used = true
		humanoid:ChangeState(Enum.HumanoidStateType.Jumping)
	end
end)` },
  { re: /leaderstats|таблиц\S* лидер|монет\S* (?:в|для) roblox|leaderboard/, lang: "lua", t: ["Coins in the leaderboard (Script in ServerScriptService)", "Монеты в таблице лидеров (Script в ServerScriptService)"], c: `game.Players.PlayerAdded:Connect(function(player)
	local stats = Instance.new("Folder")
	stats.Name = "leaderstats"
	stats.Parent = player

	local coins = Instance.new("IntValue")
	coins.Name = "Coins"
	coins.Value = 0
	coins.Parent = stats
end)` },
  { re: /datastore|сохран\S* (?:данн|прогресс|монет)|save (?:data|progress)/, lang: "lua", t: ["Saving coins with DataStore (Script in ServerScriptService)", "Сохранение монет через DataStore (Script в ServerScriptService)"], c: `local store = game:GetService("DataStoreService"):GetDataStore("Coins_v1")
local Players = game:GetService("Players")

local function load(player)
	local coins = player:WaitForChild("leaderstats"):WaitForChild("Coins")
	local ok, value = pcall(store.GetAsync, store, player.UserId)
	if ok then
		coins.Value = value or 0
		player:SetAttribute("Loaded", true) -- never overwrite data that failed to load
	else
		warn("Load failed:", value)
	end
end

local function save(player)
	if not player:GetAttribute("Loaded") then return end
	local ok, err = pcall(store.SetAsync, store, player.UserId, player.leaderstats.Coins.Value)
	if not ok then warn("Save failed:", err) end
end

Players.PlayerAdded:Connect(load)
Players.PlayerRemoving:Connect(save)
game:BindToClose(function()
	for _, p in Players:GetPlayers() do save(p) end
end)` },
  { re: /враг\S* (?:по|ид[ёу]т)|по (?:точк|пут)|waypoint|enemy path|враг\S* .{0,12}(?:tower|td|тавер)/, lang: "lua", t: ["Enemy walking along waypoints (tower defense)", "Враг идёт по точкам (tower defense)"], c: `-- workspace.Waypoints holds parts named 1, 2, 3 ...
local waypoints = workspace:WaitForChild("Waypoints")

local function walk(enemy)
	local humanoid = enemy:WaitForChild("Humanoid")
	for i = 1, #waypoints:GetChildren() do
		local target = waypoints[tostring(i)].Position
		repeat
			humanoid:MoveTo(target)
			local reached = humanoid.MoveToFinished:Wait()
		until reached or humanoid.Health <= 0
		if humanoid.Health <= 0 then return end
	end
	enemy:Destroy() -- reached the base: take a life here
end

return walk` },
  { re: /башн\S* (?:стреля|атак|цел)|tower (?:shoot|target|attack)|юнит\S* (?:стреля|атак)/, lang: "lua", t: ["Tower that attacks the enemy in range", "Башня, которая атакует врага в радиусе"], c: `local tower = script.Parent
local RANGE, DAMAGE, COOLDOWN = 25, 10, 0.8

local function target()
	local best, bestDistance = nil, RANGE
	for _, enemy in workspace.Enemies:GetChildren() do
		local root, hum = enemy.PrimaryPart, enemy:FindFirstChild("Humanoid")
		if root and hum and hum.Health > 0 then
			local d = (root.Position - tower.PrimaryPart.Position).Magnitude
			if d < bestDistance then best, bestDistance = enemy, d end
		end
	end
	return best
end

while tower.Parent do
	local enemy = target()
	if enemy then
		local p = enemy.PrimaryPart.Position
		tower:PivotTo(CFrame.lookAt(tower:GetPivot().Position, Vector3.new(p.X, tower:GetPivot().Position.Y, p.Z)))
		enemy.Humanoid:TakeDamage(DAMAGE)
	end
	task.wait(COOLDOWN)
end` },
  { re: /волн\S* (?:враг|монстр|для|в)|спавн\S* (?:враг|волн)|wave spawn|spawn waves/, lang: "lua", t: ["Wave spawner", "Спавн волн врагов"], c: `local ServerStorage = game:GetService("ServerStorage")
local waves = {
	{ name = "Zombie", count = 5, delay = 1 },
	{ name = "Zombie", count = 10, delay = 0.7 },
	{ name = "Boss", count = 1, delay = 1 },
}

for number, wave in waves do
	print("Wave", number)
	for _ = 1, wave.count do
		local enemy = ServerStorage.Enemies[wave.name]:Clone()
		enemy:PivotTo(workspace.SpawnPoint.CFrame)
		enemy.Parent = workspace.Enemies
		task.wait(wave.delay)
	end
	repeat task.wait(0.5) until #workspace.Enemies:GetChildren() == 0
	task.wait(5)
end` },
  { re: /телепорт|teleport/, lang: "lua", t: ["Teleport pad (Script inside the pad)", "Телепорт (Script внутри плиты)"], c: `local pad = script.Parent
local destination = workspace:WaitForChild("Destination")
local busy = {}

pad.Touched:Connect(function(hit)
	local character = hit.Parent
	local player = game.Players:GetPlayerFromCharacter(character)
	if not player or busy[player] then return end
	busy[player] = true
	character:PivotTo(destination.CFrame + Vector3.new(0, 4, 0))
	task.wait(1)
	busy[player] = nil
end)` },
  { re: /угада\S* числ\S*.{0,20}(?:python|питон|код|программ)|(?:python|питон).{0,25}(?:угада|числ|игр)|guess.{0,12}number.{0,20}(?:python|code)/, lang: "python", t: ["Guess the number in Python", "«Угадай число» на Python"], c: `import random

secret = random.randint(1, 100)
tries = 0

while True:
    guess = int(input("Guess 1-100: "))
    tries += 1
    if guess < secret:
        print("Higher")
    elif guess > secret:
        print("Lower")
    else:
        print(f"Yes! Tries: {tries}")
        break` },
  { re: /калькулятор.{0,20}(?:python|питон)|(?:python|питон).{0,20}калькулятор|calculator.{0,12}python/, lang: "python", t: ["Calculator in Python", "Калькулятор на Python"], c: `import operator

ops = {"+": operator.add, "-": operator.sub, "*": operator.mul, "/": operator.truediv}

a = float(input("First number: "))
op = input("+ - * / : ")
b = float(input("Second number: "))

if op not in ops:
    print("Unknown sign")
elif op == "/" and b == 0:
    print("You can't divide by zero")
else:
    print(ops[op](a, b))` },
  { re: /(?:основ\S*|научи|уч\S*|basics).{0,14}(?:python|питон)|(?:python|питон).{0,14}(?:основ|basics|с нуля)/, lang: "python", t: ["Python basics in one page", "Основы Python на одной странице"], c: `name = "Kestrel"          # text
speed = 80                # number
is_bird = True            # True or False

print("Hi,", name)

if speed > 60:            # choice
    print("Fast!")
else:
    print("Slow")

for i in range(3):        # repeat 3 times
    print("Lap", i + 1)

birds = ["falcon", "owl"] # list
birds.append("eagle")

def double(x):            # your own function
    return x * 2

print(double(21), birds)` },
  { re: /(?:html|сайт|страниц).{0,24}(?:код|пример|шаблон|простой)|simple (?:web ?page|website|html)/, lang: "html", t: ["A simple web page", "Простая веб-страница"], c: `<!doctype html>
<html lang="en">
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>My page</title>
<style>
  body { font: 18px system-ui; max-width: 600px; margin: 40px auto; padding: 0 16px; }
  button { padding: 12px 20px; border: 0; border-radius: 12px; background: #c8501e; color: white; }
</style>
<h1>Hello!</h1>
<p>Clicks: <b id="n">0</b></p>
<button onclick="n.textContent = +n.textContent + 1">Click me</button>` }];
