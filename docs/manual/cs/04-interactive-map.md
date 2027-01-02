# 4. Interaktivní mapa

[Obsah](index.md) · [English](../en/04-interactive-map.md)

## Okno studia

Studio má na všech kartách stejné rozvržení:

- **Záhlaví** (tmavý pruh nahoře): název aplikace, karty **Mapa**, **Tratě**, **Jízdní doby**, **Tisk
  a export** a **HTML pro web**, vyhledávací pole, souřadnicový systém a jazyk.
- **Boční panel** (vlevo): pohled, scénář, volby zobrazení, vrstvy podkladové mapy a legenda. Boční panel
  platí pro všechny karty: řídí se jím mapa, náhled tisku i export HTML. Popisuje ho
  [kapitola 5](05-scenarios-and-categories.md).
- **Pracovní plocha** (vpravo): na kartě **Mapa** mapa, na ostatních kartách tabulka nebo formulář
  s náhledem.

Karto si pamatuje pohled, scénář, volby zobrazení, souřadnicový systém a jazyk v souboru
`Code/config/karto.local.json`, takže se studio příště otevře ve stejném stavu.

Vedle názvu v záhlaví je číslo verze s označením **Ve vývoji**. Kliknutím na ně otevřete okno
**O aplikaci**.

![Karta Mapa přiblížená na trať 092 s informační kartou úseku Neratovice → Chlumín: délka, obě jízdní doby, cestovní rychlost a nejvyšší dosažená rychlost](../img/04-map-controls.png)

## Pohyb po mapě

| Akce | Myš nebo dotyk | Klávesnice (nejprve klikněte do mapy) |
|---|---|---|
| Posunout mapu | Tažení levým tlačítkem myši nebo jedním prstem | Šipky |
| Přiblížit | Kolečko myši od sebe, dvojklik nebo roztažení dvou prstů | **+** nebo **=** |
| Oddálit | Kolečko myši k sobě nebo stažení dvou prstů | **-** |
| Zobrazit celou síť | Tlačítko **⤢** (**Celá síť**) | **0** |
| Zobrazit celé Česko | Tlačítko **CZ** (**Celé Česko**) | **9** |
| Otevřít nebo zavřít jízdní dobu mezi stanicemi | Tlačítko **A–B** | **Esc** panel zavře |

Tlačítka **+** (**Přiblížit**) a **−** (**Oddálit**) jsou v pravém horním rohu spolu s tlačítky **⤢**,
**CZ** a **A–B**. Pod nimi je směrovka, která ukazuje na zeměpisný sever ve středu zobrazení. Tlačítko
**CZ** oddálí mapu na celý stát, i když data obsahují jedinou trať.

Měřítko v levém dolním rohu ukazuje vzdálenost a měřítko zobrazení, například `20 km · 1 : 1 497 000`.
V pravém dolním rohu je aktuální **Úroveň detailu**.

Popisky se po každém pohybu umisťují znovu, proto mohou během tažení nebo přibližování na chvíli zmizet.

## Úrovně detailu

Co mapa zobrazuje, závisí na měřítku:

| Úroveň | Měřítko | Stanice a jízdní doby | Podkladová mapa |
|---|---|---|---|
| LOD 1 | 1 : 1 000 000 a menší | hlavní uzly a jízdní doby mezi nimi | státní hranice, hranice krajů, hlavní řeky, dálnice |
| LOD 2 | mezi 1 : 1 000 000 a 1 : 350 000 | navíc zastavení Sp a doby mezi nimi | navíc hranice okresů a delší řeky |
| LOD 3 | 1 : 350 000 a větší | všechna zastavení Os a doby mezi sousedními zastaveními | navíc hranice obcí a další řeky |

Na úrovních LOD 1 a 2 zahrnuje doba mezi dvěma uzly i pobyty v mezilehlých zastaveních. Každá jízdní doba
má šipku, která ukazuje směr, pro který platí.

Hranice měřítek lze změnit v konfiguraci (viz [kapitolu 10](10-configuration.md)).

## Informační karta

Najeďte myší na objekt v mapě a zobrazí se karta s jeho podrobnostmi.

- **Úsek mezi dvěma zastaveními:** číslo a název trati, **Úsek** (odkud → kam), **Délka**, **Jízdní doba
  T_sch**, **Jízdní doba T_raw-th**, **Cestovní rychlost** (délka dělená dobou podle jízdního řádu)
  a **Max. dosažená rychlost** ze simulace COYPU. Poslední řádek karty uvádí vozidlo, způsob zastavování,
  rychlostní profil a zdroj jízdních dob.
- **Stanice:** trať nebo tratě, které ji obsluhují, **Obec**, **Počet obyvatel** a pro každou trať způsoby
  zastavování (Os, Sp, Ex), které v ní zastavují.
- **Trať** (v pohledu síťové mapy, také její číslo): **Kategorie**, **Trakce**, **Rozchod**, **Délka**
  a **Zastávky Os / Sp / Ex**.

Čas zobrazený jako **bez dat** znamená, že soubor pro tento úsek ve zvoleném scénáři nemá výsledek.

## Hledání

1. Klikněte do vyhledávacího pole **Hledat trať, stanici nebo obec…** v záhlaví.
2. Napište číslo trati, název stanice nebo obec. Na velikosti písmen a diakritice nezáleží.
3. Vyberte jeden z výsledků (nejvýše osm) myší nebo šipkami a klávesou **Enter**.

Karto přepne na kartu **Mapa** a přiblíží trať, stanici nebo obec. **Nic nenalezeno** znamená, že žádná
načtená trať, stanice ani obec hledanému textu neodpovídá.

## Jízdní doba mezi stanicemi (A–B)

Nástroj **Jízdní doba mezi stanicemi** najde nejrychlejší spojení mezi dvěma stanicemi po načtených tratích.

1. Klikněte na tlačítko **A–B** pod tlačítky přiblížení. V levém horním rohu mapy se otevře panel.
2. Klikněte v mapě na výchozí stanici. Dostane značku **A** a její název se objeví v poli **Odkud**.
3. Klikněte na cílovou stanici. Dostane značku **B** a objeví se v poli **Kam**.
4. Přečtěte si výsledek v panelu. Trasa je v mapě zvýrazněna.
5. Chcete-li stanice prohodit, klikněte na **⇅** (**Prohodit stanice**).
6. Panel zavřete kliknutím na **×** (**Zavřít**) nebo klávesou **Esc**.

Místo klikání můžete název stanice napsat do pole **Odkud** nebo **Kam** a vybrat ho z návrhů. Za názvy,
které se vyskytují vícekrát, následují v závorce čísla tratí. Třetí kliknutí do mapy začne novou dvojici:
kliknutá stanice se znovu stane stanicí **A**.

![Panel Jízdní doba mezi stanicemi se spojením z Praha hl. n. do Brno hl. n. po třech tratích a trasou zvýrazněnou v mapě](../img/04-map-route-tool.png)

Panel ukazuje:

- jízdní dobu ve veličině zvolené v bočním panelu (**Jízdní řád (T_sch)** nebo **Teoretická (T_raw-th)**)
  velkými číslicemi a pod ní druhou veličinu;
- **Vzdálenost**, **Cestovní rychlost** a **Přestupy**;
- každou jízdu spojení: číslo trati, odkud → kam, jízdní dobu, **mezilehlé zastávky**, nejvyšší dosaženou
  rychlost a vozidlo, způsob zastavování a rychlostní profil dané trati.

Jak se spojení hledá:

- Používají se jen tratě s výsledky v aktuálním scénáři, a to v obou směrech.
- Přestupovat lze ve stanicích společných dvěma tratím. **Čas na přestup se nepočítá.**
- Doba jedné jízdy je součtem jejích úseků a pobytů mezi nimi, takže pro jedinou trať se rovná době
  z počátku do cíle v COYPU.

Zprávy v panelu:

| Zpráva | Význam |
|---|---|
| **Vyberte dvě různé stanice.** | **Odkud** a **Kam** označují stejnou stanici. |
| **…: vybraný scénář zde nezastavuje nebo pro tuto trať nemá výsledky.** | Stanice není ve zvoleném způsobu zastavování obsluhována nebo trať nemá výsledky. Zvolte jiný způsob zastavování nebo jinou stanici. |
| **Mezi stanicemi není spojení po tratích s výsledky vybraného scénáře.** | Obě stanice nespojují tratě, které mají výsledky. |
| **Stanici „…“ se nepodařilo najít.** | Napsaný název neodpovídá žádné stanici. Vyberte název z návrhů. |

## Pohled síťové mapy

V horní části bočního panelu přepíná **Pohled** mezi **Jízdní doby** a **Síťová mapa**. Síťová mapa kreslí
železniční síť ve stylu mapy sítě z českého železničního jízdního řádu:

- bílé pozadí, státní hranice jako světle šedý pás a utlumené ostatní vrstvy;
- hlavní tratě (TEN-T a celostátní) silně, vedlejší tratě (regionální, vlastní kategorie a nezařazené)
  tence;
- elektrizované tratě s příčnými čárkami, úzkorozchodné tratě čárkovaně;
- oranžová čísla tratí opakovaná podél každé trati, při přiblížení častěji;
- stanice jako malá kolečka s tmavomodrými názvy, krajská města velkými písmeny (PRAHA, BRNO …);
- legenda, která uvádí jen značky, jež se v mapě skutečně vyskytují.

Zaškrtnutím **Zobrazit jízdní doby** pod polem **Pohled** přidáte do síťové mapy jízdní doby aktuálního
scénáře. V bočním panelu se pak objeví část se scénářem.

![Pohled síťové mapy s hlavními a vedlejšími tratěmi, elektrizovanými tratěmi s čárkami, oranžovými čísly tratí, krajskými městy velkými písmeny a legendou v bočním panelu](../img/04-map-network-view.png)

Elektrizace a úzký rozchod pocházejí z karty **Tratě** ([kapitola 6](06-lines-table.md)); trať bez
nastavení se kreslí jako neelektrizovaná trať normálního rozchodu.

## Souřadnicový systém

Výběr vedle vyhledávacího pole nastavuje kartografické zobrazení mapy. Na výběr jsou:

- **EPSG:5514 · S-JTSK / Krovak East North** (výchozí)
- **EPSG:25833 · ETRS89 / UTM zone 33N**
- **EPSG:3035 · ETRS89-extended / LAEA Europe**
- **EPSG:3857 · WGS 84 / Pseudo-Mercator**

Volba platí pro mapu, tištěný list i export HTML. Grafické měřítko a měřítko na tištěném listu jsou
opraveny o měřítkový faktor zobrazení.

---

Předchozí: [Příprava dat](03-preparing-data.md) · Další: [Scénáře, kategorie tratí a styl mapy](05-scenarios-and-categories.md)
