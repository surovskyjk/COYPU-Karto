# 11. Formáty souborů

[Obsah](index.md) · [English](../en/11-file-formats.md)

## Přehled

| Soubor | Směr | Vytváří | Používá | Kde |
|---|---|---|---|---|
| `*.coypu` | vstup | COYPU | Karto (jen čtení) | `Data/CZ/` a podsložky |
| `lineAttributes.json` | vstup i výstup | Karto (karta **Tratě**) nebo vy | Karto | `Data/CZ/_karto/` |
| `stationOverrides.json` | vstup | vy | Karto | `Data/CZ/_karto/` |
| `fileRegistry.json` | vstup i výstup | Karto | Karto | `Data/CZ/_karto/` |
| `karto.config.json`, `karto.local.json`, `vehicleAliases.json` | vstup (lokální soubor i výstup) | Karto, vy | Karto | `Code/config/` |
| `coypuKarto-….pdf` | výstup | Karto | libovolný prohlížeč PDF, tisk | `Code/exports/` |
| `coypuKarto-….png` | výstup | Karto | libovolný prohlížeč obrázků, dokumenty | `Code/exports/` |
| `<název>.elementor.html` | výstup | Karto | widget **HTML** v Elementoru ve WordPressu | `Code/exports/` |
| `<název>.standalone.html` | výstup | Karto | webový prohlížeč, `<iframe>` | `Code/exports/` |
| `<název>.preset.json` | výstup i vstup | Karto | příkazový řádek Karto | `Code/exports/` |
| `coypuKartoLines-<datum>.csv` | výstup | Karto (karta **Tratě**) | tabulkové procesory | složka pro stažené soubory prohlížeče |
| `scenario_matrix_<trať>.csv` | výstup | Karto (karta **Jízdní doby**) | tabulkové procesory, skripty | složka pro stažené soubory prohlížeče |

## `.coypu` — projekt COYPU

Archiv ZIP uložený programem COYPU, jedna železniční trať v každém souboru. Karto ho otevírá jen pro čtení
a používá z něj:

- `karto/dataset.json`, dataset Karto (formát COYPU v2). Karto podporuje schéma datasetu verze 1. Obsahuje
  trať (číslo, název, kategorii a volitelně název a barvu kategorie), osu koleje ve WGS 84 vzorkovanou po
  10 m, zastavení se staničením, obcí, počtem obyvatel a příznaky Os/Sp/Ex a matici scénářů (rychlostní
  profil × vozidlo × způsob zastavování × směr) s jejím stavem.
- `project.json`, čtený jako proud a jen v částech s jízdními dobami: nezaokrouhlenou matici scénářů
  a výsledky klasické simulace (křivky čas–dráha a rychlosti každého vozidla) s nastavením jízdního řádu.
  Dataset zaokrouhluje časy na desetiny sekundy; Karto použije nezaokrouhlené hodnoty, pokud `project.json`
  patří ke stejné matici.

Soubor bez `karto/dataset.json` je soubor ve formátu COYPU v1 (stav **starý formát, uložte znovu v COYPU**, v CSV **bez datasetu Karto (formát v1)**).

## `Data/CZ/_karto/lineAttributes.json`

Elektrizace a úzký rozchod tratí, zapisuje se při zaškrtávání polí na kartě **Tratě**. Klíčem je cesta
k souboru `.coypu` uvnitř složky dat bez přípony. Chybějící trať znamená neelektrizovanou trať normálního
rozchodu.

```json
{
  "version": 1,
  "lines": {
    "trat010": { "electrified": true, "narrowGauge": false },
    "jhmd228": { "electrified": false, "narrowGauge": true }
  }
}
```

## `Data/CZ/_karto/stationOverrides.json`

Volitelný soubor, který píšete sami. Přiřazuje názvu zastavení tak, jak je v souboru COYPU, název, pod kterým
se stanice spojují:

```json
{ "aliases": { "Kralupy n. Vlt.": "Kralupy nad Vltavou" } }
```

## `Data/CZ/_karto/fileRegistry.json`

Spravuje ho Karto; neupravujte ho. Pro každý soubor ukládá, kdy ho Karto poprvé zaznamenalo (`firstSeenAt`)
a kdy se jeho dataset naposledy změnil (`contentChangedAt`); karta **Tratě** tyto údaje zobrazuje jako
**Přidáno** a **Změna dat**. U souborů, které ve složce byly již dříve, se použije čas vytvoření souboru.
Záznamy smazaných souborů se odstraní.

## Konfigurační soubory

`Code/config/karto.config.json` (výchozí hodnoty), `Code/config/karto.local.json` (vaše nastavení)
a `Code/config/vehicleAliases.json` (třídy vozidel) jsou soubory JSON popsané v
[kapitole 10](10-configuration.md#konfigurační-soubory).

## Mapové listy PDF a PNG

Zapisují je tlačítka **Exportovat PDF** a **Exportovat PNG** na kartě **Tisk a export** nebo příkazový
řádek. Název: `coypuKarto-<papír>-<orientace>-<datum vytvoření>-<kód>.<pdf|png>`, kde kód je krátký otisk
nastavení tisku.

- PDF: jedna stránka zvolené velikosti papíru, vektorová grafika, text s vloženou podmnožinou písma.
- PNG: velikost papíru × rozlišení v pixelech (150, 300 nebo 600 dpi), nejvýše 16 000 pixelů na delší straně.

## Export HTML

Zapisuje ho tlačítko **Vytvořit HTML** na kartě **HTML pro web** nebo příkazový řádek.

- `<název>.elementor.html`: prvek `<div class="coypuKarto">` a dva prvky `<script>`, jeden s komprimovanými
  daty (síť, podkladová mapa, záložní písmo) a jeden s programem mapy. Vložte ho do widgetu HTML. Nic se
  nenačítá z internetu.
- `<název>.standalone.html`: stejný úryvek v úplné stránce HTML, s mapou přes celé okno.
- `<název>.preset.json`: všechna nastavení exportu (název souborů, souřadnicový systém, jazyk, scénář,
  zobrazení, výška, ovládání, zahrnuté podrobnosti, rychlostní profily, výchozí výřez, nadpis). Použijte ho
  s příkazem `cli.ts export --format html --preset …` a vytvoříte znovu stejný výstup.

## CSV tratí

Soubor `coypuKartoLines-<datum>.csv` zapisuje tlačítko **Export CSV** na kartě **Tratě**: zobrazené řádky
v zobrazeném pořadí. Kódování UTF-8 se značkou pořadí bajtů (BOM), oddělovač `;`, řádky končí znaky CR LF.
V českém rozhraní používají desetinná čísla čárku.

Záhlaví je v jazyce studia. V českém rozhraní jsou sloupce: **Číslo**, **Název**, **Kategorie**,
**Elektrizovaná**, **Úzkorozchodná** (ano/ne), **Délka [km]** (3 desetinná místa), **Zastavení Os**,
**Zastavení Sp**, **Zastavení Ex**, **Rychlostní profily**, **Vozidla**, **Scénáře ok/celkem**, **Klasická
simulace**, **Stav**, **Soubor**, **Velikost [B]**, **COYPU** (verze), **Zdrojový CRS**, **Přidáno**,
**Změna dat**, **Změna souboru**, **Uloženo v COYPU**, **Matice vyhodnocena** (všechna data jako časové
údaje ISO 8601) a **Poznámka**.

## CSV matice scénářů

Soubor `scenario_matrix_<trať>.csv` zapisuje tlačítko **Export matice scénářů do CSV** na kartě **Jízdní
doby**. Je to stejný soubor CSV jako export matice scénářů v COYPU: oddělovač `,`, řádky končí znakem LF,
čísla s desetinnou tečkou. Pro každý úsek každé buňky matice je jeden řádek, v pořadí, v jakém COYPU matici
počítá (způsob zastavování, rychlostní profil, směr, vozidlo); buňka bez úseků má jeden řádek s prázdnými
sloupci úseku.

Sloupce: `scenarioId`, `profileKey`, `vehicleIndex`, `vehicleName`, `patternKey`, `direction`,
`directionLabel`, `status`, `rawTotalRunS`, `rawOriginDestS`, `rawRunningS`, `dwellTotalS`,
`scheduledOriginDestS`, `fromStopId`, `toStopId`, `fromStationingKm`, `toStationingKm`, `lengthKm`,
`rawRunS`, `scheduledRunS`, `dwellAtToS`. Časy jsou v sekundách, staničení a délky v kilometrech.

## Soubory, které si Karto ponechává pro sebe

- `Code/.cache/` — normalizovaný obsah každého souboru `.coypu`, aby se nezměněné soubory nemusely číst
  znovu. Složku můžete smazat, když je Karto zavřené; vytvoří se znovu.
- `%LOCALAPPDATA%\COYPU Karto\edge` nebo `~/.local/share/COYPU Karto/edge` — profil prohlížeče pro okno
  aplikace.

---

Předchozí: [Konfigurace a příkazový řádek](10-configuration.md) · Další: [Řešení problémů](12-troubleshooting.md)
