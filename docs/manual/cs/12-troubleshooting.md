# 12. Řešení problémů

[Obsah](index.md) · [English](../en/12-troubleshooting.md)

Zprávy spouštěcích skriptů a serveru se zobrazují v okně konzole. Zprávy studia se zobrazují ve studiu.
Zprávy serveru jsou v obou jazycích studia anglicky; níže je u nich uveden český význam.

## Karto se nespustí

| Zpráva | Příčina a řešení |
|---|---|
| `COYPU Karto potrebuje Node.js 22.18 nebo novejsi` (`Karto.cmd`) / `COYPU Karto needs Node.js 22.18 or newer` (`karto.sh`) | Node.js není nainstalován (přenosný balíček nebo zdrojový kód). Nainstalujte Node.js 22.18 nebo novější z <https://nodejs.org>, nebo použijte balíček pro Windows, který Node.js obsahuje. |
| `… nainstalovana verze je starsi` / `… the installed version is older` | Nainstalovaný Node.js je starší než 22.18. Aktualizujte ho. |
| `Instalace zavislosti selhala.` (po `Instaluji zavislosti...`) | Jen při spuštění ze zdrojového kódu: `npm ci` selhal, obvykle kvůli chybějícímu připojení k internetu. Připojte se a spusťte Karto znovu. Balíčky vydání nic neinstalují. |
| `The release package is incomplete, download and extract it again` (balíček vydání je neúplný, stáhněte a rozbalte ho znovu) | V balíčku chybějí soubory sestaveného studia. Stáhněte archiv znovu, ověřte kontrolní součet a rozbalte ho. |
| `Build failed, run npm install and npm run build in the Code folder` (sestavení selhalo) | Jen při spuštění ze zdrojového kódu: studio nešlo sestavit. Spusťte oba příkazy ve složce `Code` a přečtěte si jejich výstup. |
| `listen EADDRINUSE` | Port zadaný volbou `--port` používá jiný program. Zvolte jiný port nebo volbu `--port` vynechte. |

## Okno se neotevře

- **`No Edge or Chrome found, open the address above in any browser.`** (nenalezen Edge ani Chrome, otevřete
  adresu výše v libovolném prohlížeči). Karto nenašlo žádný prohlížeč založený na Chromiu. Otevřete adresu
  `http://127.0.0.1:<port>/studio/` z konzole v prohlížeči, nebo nastavte cestu k prohlížeči
  ([kapitola 10](10-configuration.md#který-prohlížeč-karto-používá)). Export do PDF a PNG přesto potřebuje
  Edge, Chrome nebo Chromium.
- **Stránka hlásí `host not allowed` nebo `origin not allowed`** (nepovolený host nebo původ). Karto přijímá
  jen adresy `127.0.0.1` a `localhost` na svém vlastním portu. Z jiného počítače ho otevřít nelze.
- **Studio zobrazí jen `COYPU Karto:` a chybové hlášení.** Studio nemohlo načíst svá data ze serveru.
  Podívejte se na chyby v okně konzole, zavřete okno a spusťte Karto znovu.

## Mapa je prázdná nebo v ní chybí trať

| Co vidíte | Co zkontrolovat |
|---|---|
| **Žádná data – vložte soubory .coypu do složky Data/CZ** | Složka dat neobsahuje žádné soubory `.coypu`. Zkontrolujte řádek **Složka dat:** na kartě **Tratě** — je to složka, kterou očekáváte? |
| Trať není v tabulce **Tratě** | Soubor nemá příponu `.coypu` nebo leží mimo složku dat. |
| Trať je v tabulce, ale ne v mapě | Má stav **chybný soubor** nebo **starý formát, uložte znovu v COYPU**; nebo není zaškrtnuto **Zobrazit**; nebo není její kategorie zaškrtnuta v části **Zobrazené tratě**. |
| Trať je nakreslena šedě čárkovaně | Nemá výsledky pro zvolený scénář (v legendě **Bez dat pro zvolený scénář**). Zvolte jiné vozidlo, způsob zastavování nebo rychlostní profil, nebo trati přiřaďte **Vlastní scénář**. |
| Způsob zastavování je přeškrtnutý | Zvolené vozidlo pro něj v načtených souborech nemá výsledky. |
| **Nejvyšší dosažená rychlost** uvádí **není v souboru COYPU** | Matici scénářů vypočetl starší program COYPU. Spusťte ji znovu v aktuálním programu COYPU a projekt uložte. |
| Úsek ukazuje **bez dat** | Soubor nemá pro tento úsek ve zvoleném scénáři výsledek. |
| Dvě tratě se nepotkávají ve společné stanici | Názvy zastavení se liší nebo jsou zastavení od sebe více než 300 m. Přidejte alternativní název do souboru `Data/CZ/_karto/stationOverrides.json` ([kapitola 3](03-preparing-data.md#jak-karto-spojuje-tratě-do-sítě)). |
| Vrstva podkladové mapy je zašedlá s popiskem **vrstva není sestavena (npm run basemap)** | Nainstalovaná podkladová mapa tuto vrstvu neobsahuje. |

## Chybný soubor

Sloupec **Poznámka** na kartě **Tratě** uvádí, proč má soubor stav **chybný soubor**:

| Poznámka | Význam |
|---|---|
| `not a .coypu archive: …` nebo `cannot read archive: …` | Soubor není archiv ZIP nebo je poškozený, například byl zkopírován dříve, než ho COYPU dokončilo ukládat. Uložte ho v COYPU znovu a znovu ho zkopírujte. |
| `dataset is not valid JSON: …` | Soubor `karto/dataset.json` uvnitř souboru je poškozený. Uložte projekt v COYPU znovu. |
| `dataset does not match the schema: …` | Datasetu chybějí povinná data nebo obsahuje neočekávané hodnoty. Poznámka uvádí první problémy. Uložte projekt znovu v aktuálním programu COYPU. |
| `dataset schema … is newer than supported 1` | Soubor uložil novější program COYPU, než jakému tato verze Karto rozumí. Aktualizujte Karto. |

Stav **starý formát, uložte znovu v COYPU** má poznámku `archive has no karto/dataset.json (COYPU format v1)`:
otevřete soubor v aktuálním programu COYPU a uložte ho.

Pokud nelze přečíst `project.json` uvnitř souboru, soubor se přesto načte a upozornění uvede
`project.json could not be read, times are shown as rounded in the dataset` (jízdní doby se zobrazují
zaokrouhlené tak, jak jsou v datasetu).

## Tisk a export

| Zpráva | Řešení |
|---|---|
| `No Edge, Chrome or Chromium installation found for export` | Nainstalujte Edge, Chrome nebo Chromium, nebo nastavte cestu k prohlížeči ([kapitola 10](10-configuration.md#který-prohlížeč-karto-používá)). |
| `PNG would be … × … px, lower the resolution below … dpi` | PNG by mělo na delší straně více než 16 000 pixelů. Zvolte nižší **Rozlišení PNG** nebo menší **Papír**. |
| **Neumístěno popisků jízdních dob:** a číslo | Některé jízdní doby se nevešly. Použijte větší papír, větší měřítko (**Pevné**), nižší **Úroveň detailu**, nebo přesuňte legendu a výřezy. |
| **Výřez … nebyl umístěn: …** | V datech není žádná z obcí výřezu nebo v jeho rohu není místo. Zvolte jiný roh nebo velikost, nebo výřez vypněte. |
| Stav dlouho ukazuje **Exportuji…** | Vykreslení velkých listů při 600 dpi trvá dlouho. Export se po dvou minutách vzdá; zkuste nižší rozlišení. |

## Export HTML

| Problém | Řešení |
|---|---|
| **Velikost … kB přesahuje doporučený limit 1 500 kB.** | Zrušte zaškrtnutí **Zahrnout podrobnou geometrii (úroveň detailu 3)** nebo **Zahrnout hranice obcí**, zvolte **Pevný scénář** nebo zaškrtněte méně rychlostních profilů. Exportovat můžete i tak; limit je jen doporučení. |
| `The embed runtime is not built yet, run: npm run build` (program vkládané mapy ještě není sestaven) | Jen při spuštění ze zdrojového kódu. Spusťte `npm run build` ve složce `Code`, nebo spusťte Karto přes `Karto.cmd`/`karto.sh`, které ho sestaví. |
| **Zkopírovat kód pro Elementor** nic neudělá | Zkopírujte obsah souboru `<název souborů>.elementor.html` ze složky `Code/exports` v textovém editoru. |
| Mapa se na stránce WordPressu nezobrazí | Vložte celý kód včetně obou prvků `<script>` do widgetu **HTML**. Stránka bez JavaScriptu zobrazí jen **Interaktivní mapa vyžaduje JavaScript.** |

## Karta Tratě

- **Uložení atributů selhalo: …** — Karto nemohlo zapsat soubor `Data/CZ/_karto/lineAttributes.json`,
  například proto, že složka dat je jen pro čtení. Zaškrtávací pole se vrátí do předchozího stavu. Povolte
  zápis do složky.
- Pokud soubor `lineAttributes.json` obsahuje chybu, Karto ji uvede v rámečku **Upozornění** a do opravy
  nebo smazání souboru považuje všechny tratě za neelektrizované a normálního rozchodu.

## Otázky a odpovědi

**Potřebuje Karto internet?**
Ne. Balíčky vydání fungují bez připojení. Jen první spuštění ze zdrojového kódu stahuje závislosti.

**Jsou časy v mapě stejné jako v COYPU?**
Ano. Karto zobrazuje časy, které COYPU uložilo, na mapě ve formátu COYPU `mm:ss`, ve studiu
s jednotkou `min:s` (sekundy se odříznou, nezaokrouhlují se).
Nezaokrouhlené hodnoty z `project.json` použije, pokud patří ke stejné matici; kdy tomu
tak je, uvádí popisek sloupce **Scénáře s výsledkem / celkem** na kartě **Tratě**. Karta **Jízdní doby** zobrazuje
hodnoty ve stejném uspořádání jako COYPU, takže je můžete přímo porovnat.

**Proč je jízdní doba podle jízdního řádu delší než zaokrouhlený součet úseků?**
Pravidla jízdního řádu COYPU nikdy nedovolí, aby úsek nebo sled úseků s pobyty byl kratší než jeho čistá
jízdní doba. Pokud to jednou zaokrouhlená jízda nesplní, jízda se prodlouží o nejmenší počet kroků
zaokrouhlení a karta **Jízdní doby** to uvede.

**Mohu otevřít jednotlivý soubor `.coypu` přímo?**
Ne. Karto vždy čte celou složku. Chcete-li si prohlédnout jen několik souborů, vložte je do samostatné
složky a spusťte Karto s volbou `--data <složka>`.

**Mohu mapu umístit na web bez WordPressu?**
Ano. Soubor `<název souborů>.standalone.html` je úplná webová stránka; zveřejněte ji tak, jak je, nebo ji
vložte pomocí `<iframe>`.

**Kam se ukládají moje exporty?**
PDF, PNG a HTML do složky `Code/exports`. Oba exporty CSV se stahují prohlížečem a ukládají se do složky pro
stažené soubory prohlížeče.

**Může moje studio otevřít někdo jiný v síti?**
Ne. Server naslouchá jen na adrese `127.0.0.1` a jiné názvy hostitele odmítá.

---

Předchozí: [Formáty souborů](11-file-formats.md) · Další: [Obsah](index.md)
