# 5. Scénáře, kategorie tratí a styl mapy

[Obsah](index.md) · [English](../en/05-scenarios-and-categories.md)

Boční panel vlevo určuje, co mapa zobrazuje. Každá změna se okamžitě projeví v mapě, v náhledu tisku
i v exportu HTML a Karto si ji ponechá pro příští spuštění.

## Scénář

Projekt COYPU ukládá jízdní doby pro mnoho kombinací vozidla, způsobu zastavování, rychlostního profilu
a směru. Část **Scénář** vybírá kombinaci, kterou mapa zobrazuje.

### Zdroj jízdních dob

| Volba | Co zobrazuje |
|---|---|
| **Matice scénářů** | Matici scénářů COYPU. Volíte vozidlo, způsob zastavování, rychlostní profil a směr. |
| **Klasická simulace** | Jízdu, kterou COYPU nasimulovalo ve své hlavní simulaci, pro každé vozidlo. Volíte jen vozidlo; rychlostní profil, způsob zastavování a směr jsou ty, které jsou uloženy se simulací v souboru. |

Při volbě **Klasická simulace** poznámka uvádí, kolik tratí klasickou simulaci obsahuje, například
**Rychlostní profil, zastavování a směr podle simulace uložené v souboru COYPU. Klasickou simulaci obsahuje
1 z 20 tratí.**

### Jednotný scénář nebo podle kategorie tratí

- **Jednotný** používá pro všechny tratě jedno vozidlo, jeden způsob zastavování a jeden rychlostní profil
  (skupina **Všechny tratě**).
- **Podle kategorie tratí** dává každé kategorii tratí v datech vlastní skupinu s vlastním vozidlem,
  způsobem zastavování a rychlostním profilem (viz [Kategorie tratí](#kategorie-tratí) níže).

### Vozidlo, zastavování a rychlostní profil

- **Vozidlo**: vozidla COYPU se podle svých názvů řadí do tříd **RS1**, **BEMU** a **Expres 230** (seznam je
  v souboru `Code/config/vehicleAliases.json`). První vozidlo každé třídy se nabízí pod názvem třídy, takže
  jedna volba platí pro všechny tratě. Každé další vozidlo se nabízí pod vlastním názvem. Obsahují-li data
  jen tyto tři třídy, zobrazí se jako tlačítka, jinak jako rozbalovací seznam.
- **Zastavování**: **Os** (osobní), **Sp** (spěšný), **Ex** (expres).
- **Rychlostní profil**: **TTP (traťové rychlosti)**, **V100**, **V130**, **V150**, **VK**.

Karto nabízí jen to, pro co načtené soubory obsahují výsledky:

- jen vozidla s výsledky;
- způsoby zastavování bez výsledků pro zvolené vozidlo jsou přeškrtnuté (s popiskem **V datech není**);
- jen rychlostní profily s výsledky pro zvolené vozidlo a způsob zastavování; profily, pro které vozidlo
  není homologováno, se nenabízejí.

Pokud volba v datech už není (například po změně vozidla nebo odebrání souboru), Karto ji přesune na
nejbližší dostupnou. Mají-li výsledky pro danou volbu jen některé tratě, panel to uvede, například
**Výsledky pro tuto volbu má 12 z 20 tratí s daty.** Tratě bez výsledků se kreslí šedě čárkovaně a legenda je
uvádí jako **Bez dat pro zvolený scénář**.

### Jízdní doba

- **Jízdní řád** (na mapách a v tisku **Jízdní řád (T_sch)**) je jízdní doba podle jízdního řádu vypočtená podle pravidel jízdního řádu COYPU:
  s přirážkou a krokem zaokrouhlení nastavenými v projektu COYPU každé trati. Celá jízda se zaokrouhluje
  jednou, takže se zaokrouhlení jednotlivých úseků nesčítá. Každá doba podle jízdního řádu je celým
  násobkem kroku zaokrouhlení a nikdy není kratší než teoretická doba.
- **Teoretická** (na mapách a v tisku **Teoretická (T_raw-th)**) je čistá jízdní doba ze simulace COYPU.

Legenda uvádí použité pravidlo, například **T_sch dle COYPU: přirážka 5 %, zaokrouhlení 0,5 min**. Pokud
tratě používají různá nastavení COYPU, uvádí **T_sch dle nastavení COYPU jednotlivých tratí** a karta
**Tratě** zobrazí upozornění.

Mapy, tisk a exportovaná webová mapa píší časy jako COYPU: `mm:ss`, minuty na dvě místa a celé sekundy, bez
převodu na hodiny (například `03:30` nebo `165:30`). Studio píše tytéž časy s jednotkou, například
`3:30 min:s`, a od jedné hodiny `2:45:30 h:min:s`. Sekundy se odříznou, nezaokrouhlují se.


### Směr

**Směr** nabízí **Tam, po staničení**, **Zpět, proti staničení** a **Oba směry**. Každý čas v mapě má šipku
ukazující směr, pro který platí. Při volbě **Klasická simulace** je směr dán simulací a výběr je skrytý.

![Boční panel se scénářem Podle kategorie tratí: samostatné vozidlo, zastavování a rychlostní profil pro tratě TEN-T, celostátní dráhy, regionální dráhy a vlastní kategorii; mapa obarvená podle kategorie](../img/05-scenario-by-category.png)

## Kategorie tratí

COYPU umožňuje přiřadit každé trati kategorii. Karto ji čte z datasetu Karto v souboru:

| Kategorie v COYPU | V Karto se zobrazí jako | Barva při volbě **Podle kategorie tratě** |
|---|---|---|
| TEN-T | **TEN-T** (skupina **Tratě TEN-T**) | karmínová, nejsilnější čára |
| celostátní | **Celostátní** (skupina **Celostátní dráhy**) | tmavě modrá |
| regionální | **Regionální** (skupina **Regionální dráhy**) | modrá |
| vlastní | název kategorie | barva uložená v COYPU, jinak barva odvozená z názvu |
| žádná | **Nezařazená** | šedá |

Karto porovnává kód kategorie bez ohledu na velikost písmen, diakritiku a oddělovače, takže `TEN-T`, `tent`
a `Ten T` jsou totéž. Soubory ze starších verzí COYPU s kategorií „celostátní/TEN-T“ se čtou jako
celostátní.

Ve scénáři **Podle kategorie tratí**:

- pro každou kategorii, která se v datech vyskytuje, existuje jedna skupina;
- **Tratě TEN-T** používají volbu skupiny **Celostátní dráhy** a vlastní kategorie volbu skupiny
  **Regionální dráhy**, dokud nezměníte jejich vlastní skupinu;
- nezařazené tratě používají volbu skupiny **Regionální dráhy**.

Kategorie se zobrazuje také na kartě **Tratě** (sloupec, filtr a řazení), v informační kartě trati,
v legendě a v podnadpisu tištěné mapy. V pohledu síťové mapy jsou tratě TEN-T a celostátní tratě hlavními
tratěmi.

## Zobrazení

Část **Zobrazení** obsahuje:

- **Zobrazené tratě**: jedno zaškrtávací pole pro každou kategorii v datech. Zrušením zaškrtnutí skryjete
  tratě dané kategorie. Jednotlivé tratě lze skrýt ve sloupci **Zobrazit** na kartě **Tratě**.
- **Barvy tratí** (jen v pohledu **Jízdní doby**):

| Volba | Barvy |
|---|---|
| **Klasická modrá** | všechny tratě jednou modrou barvou (v legendě **Železniční trať**) |
| **Podle kategorie tratě** | barvy kategorií z tabulky výše |
| **Podle vozidla** | jedna barva pro každou třídu vozidel (RS1, BEMU, Expres 230), šedá pro vozidla zvolená pod vlastním názvem |
| **Podle cestovní rychlosti** | pět tříd: < 50, 50–70, 70–90, 90–120 a ≥ 120 km/h, od světlé po tmavou, vypočtené ze zvolené jízdní doby |
| **Podle elektrizace** | elektrizované a neelektrizované tratě (nastavené na kartě **Tratě**) |

![Mapa obarvená Podle cestovní rychlosti s třídami rychlosti v legendě](../img/05-colour-by-speed.png)

## Vrstvy

Část **Vrstvy** zapíná a vypíná vrstvy podkladové mapy: **Státní hranice**, **Hranice krajů**, **Hranice
okresů** (kreslí se od úrovně detailu 2), **Hranice obcí** (kreslí se od úrovně detailu 3), **Řeky** a **Dálnice**. Každá hranice
se kreslí jen jednou, jako hranice nejvyšší úrovně, kterou tvoří.

Podkladová mapa je součástí Karto: hranice ze správních jednotek ČÚZK INSPIRE (CC BY 4.0), řeky a dálnice
z OpenStreetMap (ODbL) prostřednictvím Overture Maps. Vrstva, která je zašedlá s popiskem **vrstva není
sestavena (npm run basemap)**, v nainstalované podkladové mapě chybí.

## Legenda

Legenda v dolní části bočního panelu se sestavuje z toho, co mapa právě zobrazuje: barvy tratí, značky
zastavení (**Významný uzel**, **Uzlová stanice / zastavení Ex**, **Zastavení Sp**, **Zastavení Os**), ukázková
jízdní doba se šipkou, scénář každé skupiny, zdroj jízdních dob, směr, pravidlo jízdního řádu a vrstvy
podkladové mapy. Tištěná mapa i export HTML používají stejnou legendu.

![Legenda pro scénář Podle kategorie tratí: barvy tratí čtyř kategorií, zastavení, jízdní doba, scénář každé kategorie, zdroj, směr, pravidlo jízdního řádu a podklad](../img/05-legend-by-category.png)

---

Předchozí: [Interaktivní mapa](04-interactive-map.md) · Další: [Karta Tratě](06-lines-table.md)
