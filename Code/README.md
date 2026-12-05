# COYPU Karto – Code

Kartografická aplikace pro mapy jízdních dob české železniční sítě z projektů COYPU. Lokální aplikace (studio) slouží ke kontrole dat, interaktivní prohlídce a exportu do **vektorového PDF**, **PNG ve vysokém rozlišení** a **samostatné HTML mapy pro WordPress / Elementor**.

*English summary at the end of this file.*

---

## 1. Instalace z vydání (doporučeno)

Hotové balíčky jsou na stránce **Releases** repozitáře (<https://github.com/surovskyjk/COYPU-Karto/releases>). Repozitář je soukromý, proto se stahuje po přihlášení do GitHubu.

| Soubor | Pro koho |
|---|---|
| `COYPU-Karto-<verze>-win-x64.zip` | Windows 10/11 x64. Obsahuje vlastní ověřený Node.js, **nic se neinstaluje**. |
| `COYPU-Karto-<verze>-portable.zip` | Windows, macOS i Linux s nainstalovaným Node.js 22.18+. |
| `SHA256SUMS.txt` | Kontrolní součty archivů. |

**Postup:**

1. Stáhněte archiv a ověřte kontrolní součet. V PowerShellu: `Get-FileHash .\COYPU-Karto-0.1.3-win-x64.zip`. Hodnota se musí shodovat s řádkem v `SHA256SUMS.txt`.
2. Pokud Windows u staženého archivu hlásí původ z internetu, otevřete *Vlastnosti* archivu a zaškrtněte *Odblokovat*.
3. Rozbalte archiv kamkoli, například do `Dokumenty\COYPU Karto`.
4. Soubory `.coypu` vložte do `Data\CZ`.
5. Spusťte `Code\Karto.cmd`, na macOS/Linuxu `Code/karto.sh`.

**Aktualizace na novou verzi:** zavřete Karto, rozbalte nový archiv do stejné složky a potvrďte přepsání souborů. Archiv neobsahuje vaše data v `Data/` (včetně `Data/CZ/_karto`), nastavení `Code/config/karto.local.json` ani exporty v `Code/exports/`, takže zůstanou zachované.

**Co balíček obsahuje a co dělá:**

- sestavené studio, zdrojové kódy hostitele a jen běhové závislosti; bez testů, nástrojů a vývojových balíčků
- ve Windows verzi oficiální podepsaný `node.exe` ověřený při sestavení podle SHA-256
- žádné spustitelné soubory kromě `node.exe`, jen čitelné skripty `.cmd` a `.sh`
- `THIRD_PARTY_NOTICES.txt` s licencemi přibalených součástí a `Code/release.json` s verzí a commitem, ze kterého balíček vznikl
- aplikace se nepřipojuje k internetu, server naslouchá jen na `127.0.0.1`

## 2. Spuštění ze zdrojových kódů

- Windows 10/11 s Microsoft Edge (je součástí systému) nebo libovolný systém s Chrome/Chromium.
- [Node.js](https://nodejs.org) **22.18 nebo novější** (spouští TypeScript přímo, bez překladu).

Spuštění: dvojklik na **`Code/Karto.cmd`** (Windows) nebo `./karto.sh` (macOS/Linux).

Při prvním spuštění se nainstalují závislosti (`npm ci`) a sestaví se studio. Pak se otevře samostatné okno Edge (režim aplikace bez adresního řádku). Zavřením okna se Karto ukončí. Po každé aktualizaci zdrojových kódů se studio při startu sestaví znovu automaticky.

Další možnosti spuštění:

```
node src/host/main.ts --no-browser        # jen server, adresu otevřete v libovolném prohlížeči
node src/host/main.ts --data <složka>     # jiná složka s daty než Data/CZ
node src/host/main.ts --port 47800        # pevný port místo náhodného
```

## 3. Data: `Data/CZ/*.coypu`

- Karto čte soubory **COYPU formátu v2**, které obsahují položku `karto/dataset.json` (COYPU od commitu „Expres 230 preset, Os/Sp/Ex stopping patterns, scenario matrix and .coypu v2 with Karto dataset“).
- Z archivu se čte tato položka a z `project.json` jen části s jízdními dobami: nezaokrouhlená matice scénářů a výsledky klasické simulace. `project.json` se čte proudově, takže ani velké projekty nezatěžují paměť.
- Nové a změněné soubory se načtou automaticky (sledování složky). Neměněné soubory se berou z mezipaměti `Code/.cache/`.

**Stav souboru** (karta *Tratě*):

| Stav | Význam |
|---|---|
| `v pořádku` | jízdní doby jsou aktuální |
| `zastaralé jízdní doby` | COYPU hlásí, že se vstupy od výpočtu matice scénářů změnily (`stale`) |
| `bez jízdních dob` | v COYPU nebyla spuštěna matice scénářů |
| `bez datasetu Karto` | soubor formátu v1 – otevřete a uložte jej v aktuálním COYPU |
| `chybný soubor` | poškozený archiv nebo neplatný dataset (zpráva vysvětluje proč) |

**Co Karto z datasetu přebírá:**

- číslo, název a kategorii trati (viz *Kategorie tratí* níže)
- osu trati (WGS84, vzorkování 10 m)
- zastávky se staničením, obcí, počtem obyvatel a příznaky Os/Sp/Ex
- matici scénářů: rychlostní profil × vozidlo × zastavování × směr

**Jízdní doby jsou přesně ty, které ukazuje COYPU**, ve stejném formátu **mm:ss** (minuty a celé sekundy, sekundy se nezaokrouhlují, ale odříznou, hodiny se nepřevádějí). Karto umí oba způsoby, kterými COYPU jízdní doby ukládá:

- **Matice scénářů** (COYPU *Simulace › Matice scénářů*): každá kombinace rychlostního profilu, vozidla, zastavování a směru. Karto bere nezaokrouhlené hodnoty z `project.json`, protože `karto/dataset.json` je zaokrouhluje na desetiny sekundy a v zobrazení mm:ss by se asi každá dvacátá hodnota lišila o sekundu. Bez `project.json` použije hodnoty z datasetu.
- **Klasická simulace** (COYPU *Simulace*, panel *Statistika trati › Rozpis jízdní doby*): pro každé vozidlo celkový čas jízdy, doba Počátek → Cíl, jízdní řád O→D a mezistaniční časy. Karto je odečte z uložené křivky čas–dráha stejným postupem jako COYPU (nejbližší vzorek do 2 m, pobyty). Rychlostní profil, zastavování a směr jsou ty, se kterými byla simulace spuštěna.

Teoretická doba T_raw-th je čistá jízdní doba ze simulace. Jízdní doba podle jízdního řádu T_sch se počítá pravidly COYPU (`schedule_rules.py`, přeneseno se stejným pořadím operací):

- přirážky podle `scheduleSettings` a **jedno zaokrouhlení celé jízdy** O→D na krok (např. 30 s), takže se zaokrouhlení jednotlivých úseků nesčítá
- **jízdní doba podle jízdního řádu nikdy není kratší než čistá jízdní doba**: každý úsek dostane svou čistou dobu zaokrouhlenou nahoru
- **pobyty v celých krocích**: pobyt kratší než krok (např. 15 s) se zaokrouhlí dolů (0 s), pokud následující úsek po zaokrouhlení nahoru pokryje i jeho zbytek. Jinak se zaokrouhlí nahoru (30 s). Žádný úsek ani žádný sloučený úsek s pobyty tak není kratší než čistá doba.
- Pokud se úseky a pobyty vejdou do jednou zaokrouhlené doby O→D, ta se nemění a zbylé kroky dostanou úseky podle své čisté doby. Jinak se O→D prodlouží o nejmenší potřebný počet kroků a karta *Jízdní doby* to oznámí. Na trati 110 Kralupy – Louny se to týká poloviny jízd Os, o 30 s nebo 60 s.

Každá doba T_sch v mapě, kartě i tisku je tak násobkem kroku a není kratší než T_raw-th, a to pro úsek, sloučený úsek na LOD 1 a 2 (úseky plus pobyty mezi nimi) i celou trať (přímo hodnota O→D). COYPU počítá stejně od verze s commitem `9d67c0c` (starší COYPU úseky Os s mnoha zastávkami nezaokrouhloval a zbytek pobytu přičítal jednomu úseku). Shodu s COYPU hlídají jednotkové testy proti referenci, kterou vytváří přímo kód COYPU (`tools/fixture/makeCoypuReference.py`, `tools/fixture/makeScheduleFixture.py`), a proti hodnotám, které COYPU uložil do testovacího souboru.

**Maximální dosažená rychlost** úseku je v inspekční kartě a v kartě *Jízdní doby*. U klasické simulace se odečte z uložené křivky rychlosti, u matice scénářů ji ukládá COYPU od commitu `9d67c0c` (`maxSpeedKmh` u každého úseku v `project.json` i v `karto/dataset.json`). Matici je po aktualizaci COYPU potřeba spustit znovu a projekt uložit, starší soubory ji nemají a karta ukáže „není v souboru COYPU“.

**Kategorie tratí.** COYPU rozlišuje tratě regionální, celostátní, TEN-T a kategorie definované uživatelem. Karto čte kategorii z `line.lineCategory` v `karto/dataset.json`:

- `tent` (také `TEN-T`), `national` (také `celostátní`) a `regional` (také `regionální`), bez ohledu na velikost písmen, diakritiku a oddělovače
- vlastní kategorie: kód `custom` s názvem v `line.lineCategoryLabel` (nebo `lineCategoryName`), nebo přímo název kategorie v `lineCategory`. Barvu lze uložit do `line.lineCategoryColor` (`#RRGGBB`), jinak ji Karto odvodí z názvu.
- prázdná hodnota nebo `none` znamená nezařazenou trať. Soubory ze starších COYPU (`national` = „celostátní/TEN-T“) se čtou jako celostátní.

Barvy v režimu *podle kategorie*: TEN-T karmínová a nejsilnější, celostátní tmavě modrá, regionální modrá, vlastní kategorie vlastní barvou, nezařazené šedá. Panel *Zobrazení* má zaškrtávátko pro každou kategorii v datech. Kategorii trati ukazuje i karta *Tratě* (sloupec, filtr a řazení), inspekční karta, legenda a podtitul tisku.

**Vozidla.** První vozidlo každé třídy RS1 / BEMU / Expres (podle `config/vehicleAliases.json`) se vybírá pod názvem třídy, takže jedna volba platí pro všechny tratě. Každé další vozidlo (jiné vozidlo nebo druhé vozidlo stejné třídy) se nabízí pod svým názvem, nic se nezahazuje.

**Slučování stanic.** Stanice se stejným názvem do 300 m se sloučí do jednoho uzlu. Ruční přejmenování pro sloučení zadejte do `Data/CZ/_karto/stationOverrides.json`:

```json
{ "aliases": { "Kralupy n. Vlt.": "Kralupy nad Vltavou" } }
```

**Atributy tratí, které COYPU neobsahuje.** Elektrizaci a úzký rozchod nastavíte zaškrtnutím v kartě *Tratě*. Karto je ukládá do `Data/CZ/_karto/lineAttributes.json`, takže zůstanou u dat i po přenesení složky. Klíčem je relativní cesta souboru bez přípony `.coypu`. Chybějící záznam znamená neelektrizovanou trať normálního rozchodu.

```json
{
  "version": 1,
  "lines": {
    "trat010": { "electrified": true, "narrowGauge": false },
    "jhmd228": { "electrified": false, "narrowGauge": true }
  }
}
```

**Evidence souborů.** Karto si do `Data/CZ/_karto/fileRegistry.json` zapisuje, kdy každý soubor poprvé uviděl (`firstSeenAt`) a kdy se naposledy změnil jeho dataset (`contentChangedAt`). Pro soubory, které už ve složce byly, použije datum vytvoření souboru. Soubor se spravuje automaticky, záznamy smazaných souborů zmizí a ručně ho upravovat není potřeba.

## 4. Studio

| Karta | Obsah |
|---|---|
| **Mapa** | Interaktivní mapa v pohledu *Jízdní doby* nebo *Síťová mapa*: posun, zoom kolečkem a gesty, klávesnice (+ − šipky, 0 celá síť, 9 celé Česko). Tlačítko **CZ** oddálí mapu na celé Česko, i když data obsahují jedinou trať. Najetí na stanici, úsek nebo trať zobrazí inspekční kartu, u úseku s oběma jízdními dobami, cestovní a maximální dosaženou rychlostí. Vyhledávání trati, stanice nebo obce s přiblížením. Tlačítko **A–B** otevře *jízdní dobu mezi stanicemi* (viz níže). |
| **Tratě** | Tabulka všech souborů a tratí s atributy, daty a stavem, filtry, řazením a exportem CSV. |
| **Jízdní doby** | Všechny jízdní doby jedné trati tak, jak je ukazuje COYPU: *Matice scénářů* (profily × vozidlo · zastavování, čisté nebo jízdní řád, směr, po kliknutí na buňku úseky s délkou, čistou dobou, dobou podle JŘ a pobytem) a *Klasická simulace* (celkový čas, Počátek → Cíl, jízdní řád O→D a mezistaniční časy po vozidlech). *Exportovat matici scénářů do CSV* uloží stejné CSV jako export v COYPU. |
| **Tisk a export** | Skladba mapového listu s živým náhledem, detailními výřezy a export PDF/PNG. |
| **HTML pro web** | Deterministický export samostatné HTML mapy pro Elementor. |

**Scénář:**

- *Zdroj jízdních dob*: *Matice scénářů* (volí se vozidlo, zastavování, rychlostní profil a směr), nebo *Klasická simulace* (volí se jen vozidlo, ostatní je dáno simulací uloženou v souboru). Pro jednotlivou trať lze v kartě *Tratě* zvolit vlastní scénář včetně klasické simulace.
- *Jednotný*: jedno vozidlo, zastavování a rychlostní profil pro všechny tratě.
- *Podle kategorie tratí*: zvlášť pro každou kategorii tratí v datech (TEN-T, celostátní, regionální a vlastní kategorie z COYPU). Tratě TEN-T přebírají volbu celostátních a vlastní kategorie volbu regionálních drah, dokud pro ně nezvolíte vlastní. Nezařazené tratě se berou jako regionální (`network.uncategorizedAs`).
- Nabízejí se jen vozidla, zastavování a rychlostní profily, pro které mají načtená data výsledky: vozidla s výsledkem, zastavování zvoleného vozidla (ostatní jsou přeškrtnutá) a rychlostní profily zvoleného vozidla a zastavování (bez profilů, pro které vozidlo není homologováno). Pokud volba v datech není, například po změně vozidla nebo dat, přepne se na nejbližší dostupnou. Když má volba výsledky jen u části tratí, panel to uvede („Výsledky pro tuto volbu má 12 z 20 tratí s daty“). Stejně se omezuje i vlastní scénář trati v kartě *Tratě*.

**Jízdní doba mezi stanicemi (A–B):** tlačítko **A–B** pod ovládáním zoomu otevře panel. Výchozí a cílovou stanici zvolíte kliknutím v mapě nebo napsáním názvu (Esc panel zavře).

- Spojení se hledá po tratích s výsledky aktuálního scénáře v obou směrech, nejrychlejší podle zobrazené jízdní doby (JŘ nebo teoretické). Přestupuje se ve sdílených stanicích, čas na přestup se nepočítá.
- Panel ukáže jízdní dobu podle JŘ i teoretickou, vzdálenost, cestovní rychlost, počet přestupů a jednotlivé jízdy (trať, úsek, doba, počet mezilehlých zastávek, maximální rychlost, vozidlo · zastavování · profil). Trasa se v mapě zvýrazní.
- Jízdní doba jedné jízdy je součet úseků a pobytů mezi nimi, takže na jedné trati se shoduje s dobou O→D v COYPU.

**Přepínače:**

- jízdní doba: *Jízdní řád (T_sch)* / *Teoretická (T_raw-th)*
- směr: tam (rostoucí staničení) / zpět / oba
- barvy tratí: klasická modrá / podle kategorie / podle vozidla / podle cestovní rychlosti / podle elektrizace
- vrstvy podkladu: státní hranice, hranice krajů, okresů a obcí, řeky a dálnice, každou lze vypnout (u vrstev je uvedeno, od které úrovně detailu se kreslí)
- souřadnicový systém: S-JTSK EPSG:5514 (výchozí), ETRS89/UTM 33N, ETRS89-LAEA, Web Mercator

**Úrovně detailu podle měřítka:**

| LOD | Měřítko | Obsah | Podklad |
|---|---|---|---|
| LOD 1 | 1 : 1 000 000 a menší | uzly a jízdní doby mezi uzly | státní hranice, hranice krajů, hlavní řeky, dálnice |
| LOD 2 | do 1 : 350 000 | zastavení Sp a úseky Sp | navíc hranice okresů a delší řeky |
| LOD 3 | větší než 1 : 350 000 | všechny zastávky Os a mezizastávkové doby | navíc hranice obcí a další řeky |

Každá hranice se kreslí jen jednou, a to jako hranice nejvyšší úrovně: úsek státní hranice není zároveň hranicí kraje, hranice kraje není zároveň hranicí okresu nebo obce.

Prahy lze změnit v `config/karto.config.json` → `lod`.

U každé jízdní doby je šipka, která ukazuje směr, pro který doba platí.

### Síťová mapa

Pohled *Síťová mapa* (přepínač *Pohled* nahoře v panelu) kreslí síť ve stylu mapy SŽ „Jízdní řád“:

- bílý podklad, státní hranice jako světle šedý pás a tlumené ostatní vrstvy
- tratě v modré SŽ: hlavní (TEN-T a celostátní) silně, vedlejší (regionální, vlastní kategorie a nezařazené) slabě
- **elektrizované tratě s příčnými čárkami**, úzkorozchodné čárkovaně
- oranžová čísla tratí opakovaná podél trati, při přiblížení častěji
- stanice jako malé kroužky s tmavomodrými názvy, krajská města velkými písmeny (PRAHA, BRNO…)
- legenda obsahuje jen značky, které se v mapě skutečně vyskytují

Volba *Zobrazit jízdní doby* přidá nad síťovou mapu jízdní doby zvoleného scénáře. Najetí na trať nebo na její číslo ukáže kartu s kategorií, trakcí, rozchodem, délkou a počty zastávek.

### Tabulka tratí

Karta *Tratě* nahrazuje původní kartu *Data*. Pro každý soubor ukazuje:

- zobrazení v mapě, číslo, název a kategorii
- **Elektrizovaná** a **Úzkorozchodná**: zaškrtnutí se hned uloží do `_karto/lineAttributes.json` a mapa, legenda i náhled tisku se překreslí
- délku, počty zastávek Os/Sp/Ex, rychlostní profily, vozidla, scénáře ok/celkem a stav jízdních dob
- vlastní scénář pro konkrétní trať
- soubor s velikostí a verzí COYPU (v bublině název projektu, zdrojový CRS a čas změny souboru)
- **Přidáno**, **Změna dat**, **Uloženo v COYPU** a **Matice vyhodnocena**
- poznámky a upozornění

Sloupce lze řadit kliknutím na záhlaví. Filtrovat lze textem (číslo, název, soubor), kategorií, elektrizací a stavem. Patička sčítá délku, elektrizované kilometry s podílem a úzkorozchodné kilometry. *Export CSV* uloží viditelné řádky (UTF-8 s BOM, středníky a desetinné čárky, takže soubor otevře přímo český Excel).

## 5. Tisk: PDF a PNG

V kartě *Tisk a export* nastavíte:

- papír A4–A0 a orientaci
- měřítko: přizpůsobit výřezu (zaokrouhlí se na „hezké“ měřítko) nebo pevné
- úroveň detailu: automaticky podle měřítka, nebo ručně
- roh legendy
- nadpis a podnadpis (prázdné = automaticky podle scénáře, v síťové mapě „Železniční síť Česka“ a „Stav dat k …“)
- autora a datum
- rozlišení PNG: 150 / 300 / 600 dpi

Tlačítkem *Převzít výřez z mapy* se použije výřez z karty Mapa.

**Detailní výřezy** se tisknou jen do PDF a PNG:

- Výchozí jsou Praha, Ostravsko (Ostrava, Havířov, Karviná, Bohumín, Frýdek-Místek) a Brno. V síťové mapě jsou zapnuté automaticky, dokud je ručně nezměníte.
- Výřez se najde podle obcí stanic v datech. Když data žádnou z jeho obcí neobsahují, výřez se vynechá a náhled to ohlásí.
- U každého výřezu lze měnit název, roh a velikost (malý / střední / velký podle šířky mapového pole).
- *Přidat výřez z aktuálního zobrazení* vytvoří výřez z výřezu karty Mapa.
- Výřezy v jednom rohu se skládají pod sebe i s legendou. Měřítko a severka se jim vyhnou a popisky hlavní mapy do nich nezasahují. Každý výřez má vlastní úroveň detailu a popisky a jeho rozsah je v hlavní mapě vyznačen čárkovaným rámečkem.

**Mapový list obsahuje:**

- nadpis a podnadpis podle scénáře
- mapové pole s ořezem
- automatickou legendu (jen skutečně použité prvky)
- grafické a číselné měřítko (skutečné měřítko opravené o měřítkový koeficient zobrazení)
- severku natočenou na zeměpisný sever (meridiánová konvergence)
- tiráž: autor, zdroje dat, souřadnicový systém, data vytvoření a dat, verze a otisk dat

**Výstup:**

- **PDF** je vektorové: cesty, text s vloženou podmnožinou písma a tabulkové číslice.
- **PNG** má přesně rozměr papíru × dpi a vzniká vykreslením stejné vektorové stránky.

Soubory se ukládají do `Code/exports/`. Tu lze změnit v `exportFolder` a Git ji ignoruje.

## 6. HTML mapa pro WordPress / Elementor

1. Karta **HTML pro web** → zvolte výšku mapy, ovládání (plné / pevný scénář), podrobnou geometrii, hranice obcí a rychlostní profily. Hranice obcí přidají asi 1,2 MB, proto jsou ve výchozím stavu vypnuté. Ostatní vrstvy podkladu (hranice států, krajů a okresů, řeky, dálnice) jsou součástí exportu vždy.
2. *Vygenerovat HTML* uloží do `Code/exports/` tři soubory:
   - `<název>.elementor.html` – kód pro vložení
   - `<název>.standalone.html` – samostatná stránka (pro náhled nebo `<iframe>`)
   - `<název>.preset.json` – nastavení, ze kterého lze přesně stejný výstup vygenerovat znovu
3. *Zkopírovat kód pro Elementor* → ve WordPressu přidejte do stránky widget **HTML** a obsah vložte.

Vlastnosti exportu:

- **Bez připojení k WordPressu a bez přihlašovacích údajů.** Karto nic nenahrává; kód jen zkopírujete.
- **Samostatný:** data, program mapy i záložní písmo jsou uvnitř. Mapa nestahuje nic z internetu a nepoužívá žádné API klíče.
- **Izolovaný:** mapa běží v Shadow DOM, takže styly šablony Hello Elementor a Elementoru ji neovlivní a naopak.
- **Deterministický:** stejná data a stejný preset dají bajtově shodný soubor.
  - Neobsahuje časové razítko.
  - Pořadí je stabilní.
  - Komprese je deterministická (fflate).
  - Identifikátor instance je otisk SHA-256 obsahu.
- Opakované spuštění skriptu, například při úpravách v editoru Elementoru, mapu nevloží dvakrát. Na jedné stránce může být více map.
- Velikost se zobrazí před exportem. Výchozí doporučený limit je 1 500 kB (`export.htmlBudgetKb`). Velikost sníží vypnutí LOD 3, pevný scénář nebo méně rychlostních profilů.

**Aktualizace webu po přidání nových tratí:** vložte nové `.coypu` do `Data/CZ`, vygenerujte HTML znovu a nahraďte obsah widgetu. Bez studia lze export zopakovat z presetu:

```
node src/host/cli.ts export --format html --preset exports/coypuKarto.preset.json
```

**Písmo:**

- Na Windows se použije nainstalovaný **Bahnschrift**.
- Návštěvníci bez Bahnschriftu (macOS, iOS, Android) dostanou vložené záložní písmo **Barlow Semi Condensed** (SIL OFL, `assets/fonts/OFL.txt`).
- Bahnschrift se do webu nevkládá, protože to licence Microsoftu nedovoluje.

## 7. Podkladová mapa

`assets/basemap/basemap.json` obsahuje generalizované vrstvy ve WGS84 (kompaktně: souřadnice v jednotkách 0,00001° s rozdílovým kódováním), každou ve třech úrovních detailu:

| Vrstva | Zdroj | LOD |
|---|---|---|
| státní hranice | ČÚZK INSPIRE územní správní jednotky (CC BY 4.0) | 1–3 |
| hranice krajů | totéž | 1–3 |
| hranice okresů | totéž | 2–3 |
| hranice obcí | totéž | 3 |
| řeky | OpenStreetMap (ODbL) přes Overture Maps | hlavní řeky od LOD 1, řeky nad 40 km od LOD 2, nad 15 km od LOD 3 |
| dálnice | OpenStreetMap (ODbL) přes Overture Maps | 1–3 |

**Hranice bez zdvojení.** Všechny administrativní hranice vznikají z jedné topologie obcí: obce se vyčistí (`mapshaper -clean`), každé se přiřadí okres a kraj a hranice se rozdělí podle nejvyšší úrovně, kterou tvoří (`-lines`). Generalizace probíhá pro každou úroveň detailu na společných obloucích, takže státní hranice, hranice krajů, okresů i obcí se nikdy nekreslí dvakrát.

**Sestavení:**

```
npm run basemap -- --municipalities obce.json --districts okresy.json --regions kraje.json --admin-label "ČÚZK INSPIRE územní správní jednotky (CC BY 4.0)"
npm run basemap -- --rivers rivers.geojson --rivers-label "© přispěvatelé OpenStreetMap (ODbL), Overture Maps 2026-10-21"
npm run basemap -- --highways motorways.geojson --highways-label "© přispěvatelé OpenStreetMap (ODbL), Overture Maps 2026-10-21"
```

- Hranice: GeoJSON obcí, okresů a krajů z ČÚZK INSPIRE (například z repozitáře `siwekm/czech-geojson`) nebo SHP z RÚIAN (s `.prj`). Stačí i jen kraje nebo jen okresy, nejjemnější zadaná úroveň je základem topologie.
- Řeky a dálnice: `tools/basemap/overtureExtract.py` stáhne z veřejného vydání Overture Maps jen řádky v okolí Česka (HTTP range požadavky, bez přihlášení). Potřebuje Python s `pyarrow`, `fsspec`, `aiohttp` a `shapely`:

  ```
  python tools/basemap/overtureExtract.py --release 2026-10-21.0 --rivers rivers.geojson --motorways motorways.geojson
  ```

- Hlavní řeky (LOD 1) jsou vyjmenované v `tools/buildBasemap.ts`. Ostatní řeky se řadí podle délky souvislého toku v Česku.
- Každá skupina vrstev (hranice, řeky, dálnice) se dá sestavit samostatně, ostatní zůstanou zachovány. Bez vstupů a s `--reset-defaults` se hranice sestaví ze startovních dat Natural Earth.
- Popisky `--admin-label`, `--rivers-label` a `--highways-label` se objeví v tiráži.

## 8. Konfigurace

| Soubor | Účel |
|---|---|
| `config/karto.config.json` | Výchozí nastavení: autor, jazyk, souřadnicový systém, složky, prahy LOD, slučování stanic, výchozí scénář, limit velikosti HTML. Je verzovaný. |
| `config/karto.local.json` | Vaše změny ze studia. Neverzuje se a nikdy neobsahuje přihlašovací údaje. |
| `config/vehicleAliases.json` | Mapování názvů vozidel COYPU na RS1 / BEMU / Expres. |
| `Data/CZ/_karto/stationOverrides.json` | Ruční aliasy názvů stanic. |
| `Data/CZ/_karto/lineAttributes.json` | Elektrizace a úzký rozchod tratí (zapisuje karta *Tratě*). |
| `Data/CZ/_karto/fileRegistry.json` | Data přidání a změn souborů (spravuje Karto automaticky). |

Proměnné prostředí pro testy a automatizaci:

- `KARTO_LOCAL_CONFIG`: cesta k místnímu nastavení
- `KARTO_EXPORT_FOLDER`: složka exportů
- `KARTO_BROWSER`: cesta k prohlížeči

## 9. Příkazová řádka

```
node src/host/cli.ts compile [--data <složka>] [--crs EPSG:5514] [--out network.json]
node src/host/cli.ts export --format pdf|png|html --preset <preset.json> [--data <složka>] [--out <složka>]
```

Preset pro PDF/PNG má tvar tiskové úlohy studia (viz `src/core/print/printJob.ts`). Preset pro HTML je soubor `*.preset.json` z HTML exportu.

## 10. Architektura

```
src/core/     sdílené jádro bez DOM: model, scénáře, jízdní doby, LOD, scéna, popisky, SVG, legenda, vyhledávání, kodek, tisk, i18n
src/viewer/   interaktivní mapa (Canvas + SVG popisky), ovládací panel, legenda, vyhledávání, inspekční karta, styly
src/studio/   desktopové studio (vanilla TypeScript, bez UI frameworku)
src/print/    tisková stránka, kterou vykresluje headless Edge/Chromium
src/embed/    runtime exportované HTML mapy (Shadow DOM)
src/host/     Node server: čtení .coypu, kompilace sítě, projekce, export PDF/PNG/HTML, CLI
tools/        podkladová mapa, generátor syntetické sítě, lint komentářů, kontrola úniku tajemství
```

- **Jedno vykreslovací jádro** pro obrazovku, tisk i web, takže tisk odpovídá náhledu a web odpovídá studiu.
- **Rovinné zobrazení** ve zvoleném systému, výchozí S-JTSK (Křovák) s transformací WGS84 shodnou s pyproj na milimetry. Mřížka meridiánové konvergence a měřítkového koeficientu se vypočítá při kompilaci, takže prohlížeč nepotřebuje projekční knihovnu.
- **Umisťování popisků** je deterministické:
  - jména stanic v osmi polohách podle Imhofa, upřednostňují polohy kolmé k trati
  - jízdní doby vodorovně vedle svého úseku se šipkou směru
  - v síťové mapě čísla tratí opakovaná podle délky trati na obrazovce
  - kolizní mřížka, priority (uzly → čísla tratí → jízdní doby → stanice Sp → zastávky Os)
  - opravný průchod, který přesune jednoho souseda
  - v tisku navíc odkazové čáry
  - v interaktivní mapě se popisky přepočítají po skončení gesta a zachovávají předchozí polohy

## 11. Vývoj a testy

```
npm run build          # studio, tisková stránka a runtime pro HTML
npm test               # jednotkové testy (Vitest)
npm run test:e2e       # end-to-end testy (Playwright, po npm run build)
npm run check          # typecheck + ESLint + lint komentářů + kontrola tajemství + testy
```

- Testovací data: skutečný soubor COYPU v2 trati 092 (`tests/fixtures/kralupyNeratovice092.coypu`) vygenerovaný headless během COYPU (`tools/fixture/makeCoypuFixture.py`, naposledy COYPU `9d67c0c`, takže obsahuje i `maxSpeedKmh` a `scheduledDwellAtToS`). Generátor potřebuje závislosti COYPU (`numpy`, `pyproj`, `pyclothoids`). Bez PySide6 ho spustí `python tools/fixture/runWithoutQt.py tools/fixture/makeCoypuFixture.py --coypu <COYPU> --source tests/fixtures/kralupyNeratovice092.coypu --meta tools/fixture/kralupyNeratovice092.meta.json --output <nový soubor>`. Obce a počty obyvatel v něm jsou ilustrativní. Referenci jízdních dob tak, jak je ukazuje COYPU (`tests/fixtures/kralupyNeratovice092.reference.json`), vytváří přímo kód COYPU: `python tools/fixture/makeCoypuReference.py --coypu <COYPU> --source tests/fixtures/kralupyNeratovice092.coypu --output tests/fixtures/kralupyNeratovice092.reference.json` (stačí `numpy`). Úseky a jízdní řád matice trati 110 Kralupy – Louny (Os s pobyty 15 s, krok 30 s) jsou v `tests/fixtures/kralupyLouny110.schedule.json` z `tools/fixture/makeScheduleFixture.py`. Dále syntetická síť (`node tools/makeSyntheticNetwork.ts <složka> [kopie]`).
- Konvence:
  - camelCase pro proměnné, funkce, vlastnosti, konstanty, soubory i CSS třídy
  - komentáře jen anglicky a jednořádkové
  - kontroluje ESLint a `npm run lint:comments`

**Vydání nové verze:**

1. Zvyšte verzi v `package.json` a `src/host/version.ts` a doplňte oddíl do `CHANGELOG.md`.
2. Commit sloučte do `main`.
3. Na GitHubu spusťte workflow **Release** (*Actions → Release → Run workflow*) s číslem verze, nebo pushněte značku `v<verze>`.
4. Workflow:
   - spustí všechny kontroly a testy
   - sestaví reprodukovatelné archivy (`node tools/packageRelease.ts --version <verze>`)
   - ověří Windows balíček na čistém Windows bez nainstalovaného Node.js
   - vytvoří vydání s archivy a `SHA256SUMS.txt`
5. Existující vydání se nepřepisuje. Nové sestavení stejné verze z aktuálního `main` vznikne jen se zaškrtnutou volbou *replace*, která původní vydání i značku smaže a vytvoří znovu.
6. Používá jen dočasný `GITHUB_TOKEN`, žádné uložené přihlašovací údaje.

Balíčky lze sestavit i lokálně stejným příkazem. Výsledek je v `release/` a stejný commit dá bajtově shodné archivy.

**Bezpečnost:**

- Server poslouchá jen na `127.0.0.1`, kontroluje hlavičky `Host` a `Origin` a nepovoluje CORS.
- Projekt neukládá žádná hesla, tokeny ani API klíče.
- Soubory `.env*`, `*.local.*`, klíče a certifikáty jsou v `.gitignore`.
- `npm run check:secrets` je hlídá i v obsahu.

---

## English summary

COYPU Karto turns COYPU v2 projects (`karto/dataset.json` and the travel time parts of `project.json` inside each `.coypu`) into cartographic travel time maps of the Czech railway network.

- **Install:** download `COYPU-Karto-<version>-win-x64.zip` from the private Releases page (bundled, checksum-verified Node.js, nothing to install) or the portable ZIP (needs Node.js 22.18+). Verify it against `SHA256SUMS.txt`, unzip, put `.coypu` files into `Data/CZ` and run `Code/Karto.cmd`. To update, extract the new archive over the same folder; your data, local settings and exports are not part of the archive and stay.
- **Run from source:** `Code/Karto.cmd` (Node.js 22.18+). It opens the studio in a chromeless Edge window.
- **Release:** run the *Release* workflow with a version. It tests, builds reproducible archives, smoke tests the Windows package and publishes the release using only the temporary `GITHUB_TOKEN`. An existing release is never overwritten unless the run sets *replace*, which rebuilds that version from the current `main`.
- **Studio:**
  - three-tier semantic zoom
  - uniform or category-based composite scenarios
  - raw (T_raw-th) or scheduled (T_sch) times exactly as COYPU shows them, in its mm:ss format, from the scenario matrix (unrounded values of `project.json`) or from the classical simulation (track statistics per vehicle); every vehicle of the data can be chosen
  - every scheduled time a whole rounding step and never below the raw time: the run with its margins is rounded once, every leg is rounded up, and a short dwell is rounded down where the next leg covers it. The run is raised by the fewest steps only when its rounded time cannot hold that. COYPU computes the same since commit `9d67c0c`.
  - the highest simulated speed of each section in the hover card and the *Travel times* tab, from the classical simulation or from scenario matrices of COYPU `9d67c0c` or later
  - only the vehicles, stopping patterns and speed profiles the loaded results contain are offered, a selection the data lacks moves to the nearest available one, and partial coverage is reported
  - a travel time tool (button **A–B**): two stations picked on the map or typed. It finds the fastest connection over the lines with results of the current scenario in both directions, changing at shared stations without a change time, and shows both times, distance, speed and the rides, with the route highlighted.
  - a *Travel times* tab with the COYPU scenario matrix and track statistics of each line and the COYPU matrix CSV export
  - direction arrows
  - five track colour modes including electrification
  - a network view in the style of the SŽ timetable network map: main and secondary lines, electrified lines with ticks, dashed narrow gauge, orange line numbers and regional capitals in capitals
  - a lines table with editable electrified and narrow gauge flags (stored in `Data/CZ/_karto/lineAttributes.json`), file dates (`_karto/fileRegistry.json`), sorting, filters and CSV export
  - search and hover inspector
  - selectable CRS (S-JTSK default)
- **Print:** vector PDF and exact-size PNG with title, legend, graphic and numerical scale, true-north arrow, colophon and detail insets (Praha, Ostravsko, Brno by default in the network view).
- **Web:** a deterministic, self-contained HTML snippet (Shadow DOM, embedded data and OFL fallback font, no network requests) that you paste into an Elementor HTML widget. There is no WordPress connection and no credentials are stored anywhere.
- **Basemap:** state, region, district (LOD 2+) and municipality (LOD 3) borders from one ČÚZK INSPIRE topology, so every boundary is drawn once; main rivers and motorways from OpenStreetMap via Overture Maps; each layer can be switched off. The map zooms out to the whole of Czechia (button **CZ**, key 9) even with a single line loaded. Rebuild with `npm run basemap` and `tools/basemap/overtureExtract.py`.
- **Tests:** `npm run check` and `npm run test:e2e`.
