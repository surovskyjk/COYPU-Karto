# COYPU Karto — uživatelská příručka

[English](../en/index.md) · [Výběr jazyka](../README.md)

## Co je COYPU Karto

COYPU Karto kreslí kartografické mapy jízdních dob na české železniční síti. Načte projektové soubory
programu COYPU (`.coypu`), spojí tratě, stanice a simulované jízdní doby, které obsahují, do jedné sítě
a zobrazí ji jako interaktivní mapu. Ze stejné mapy vytvoří:

- **vektorové PDF** a **PNG ve vysokém rozlišení** s úplným mapovým listem (nadpis, legenda, měřítko,
  směrovka severu, tiráž, detailní výřezy);
- **samostatnou HTML mapu**, kterou vložíte do stránky ve WordPressu vytvořené v Elementoru;
- **tabulky CSV** s načtenými tratěmi a s maticí scénářů COYPU jedné trati.

Karto běží na vašem počítači. Malý lokální server (Node.js) čte složku dat a zobrazuje uživatelské
rozhraní, nazývané **studio**, v okně prohlížeče. Server naslouchá jen na adrese `127.0.0.1`, takže není
dostupný z jiných počítačů, a nepotřebujete žádný účet ani klíč.

Karto jízdní doby nikdy samo nepočítá. Každý čas v mapě je čas, který COYPU nasimulovalo a uložilo do
projektového souboru, na mapách zobrazený ve stejném formátu `mm:ss`, jaký používá COYPU.

## Místo v rodině COYPU

| Krok | Nástroj | Co předává dál |
|---|---|---|
| 1 | **COYPU Feeder** | Osu železniční trati ve formátu LandXML vytvořenou z dat OpenStreetMap. |
| 2 | **COYPU** | Převýšení, rychlostní profily a simulaci jízdy vlaku jedné trati, uložené jako projekt `.coypu`. |
| 3 | **COYPU Karto** | Načte projekty `.coypu` mnoha tratí a nakreslí mapu sítě s jejich jízdními dobami. |

Karto čte jen soubory `.coypu`, a to pouze soubory uložené ve formátu COYPU v2, které v sobě nesou dataset
Karto (viz [Příprava dat](03-preparing-data.md)). Nikdy je nemění.

## Jazyk rozhraní a této příručky

Studio má v záhlaví přepínač jazyka (**Čeština** / **English**). Výchozím jazykem je čeština. Jazyk určuje
také jazyk tištěného mapového listu a exportované HTML mapy.

Snímky obrazovky v této příručce ukazují **české** rozhraní a text cituje popisky přesně tak, jak je české
rozhraní zobrazuje. Snímky používají ukázková data: testovací projekt trati 092 Kralupy nad Vltavou –
Neratovice a syntetickou síť vytvořenou nástrojem ve zdrojovém kódu. Jejich jízdní doby nejsou skutečná
data jízdního řádu.

## Obsah

1. [Instalace](01-installation.md) — požadavky, stažení a kontrolní součet, první spuštění, kde jsou
   nastavení a data, aktualizace, odinstalace
2. [Rychlý start](02-quick-start.md) — od prázdné složky k exportované mapě v PDF
3. [Příprava dat](03-preparing-data.md) — odkud se berou soubory `.coypu`, složka `Data/CZ`, stavy
   souborů
4. [Interaktivní mapa](04-interactive-map.md) — záhlaví, ovládání mapy, klávesnice, informační karta,
   hledání, jízdní doba mezi stanicemi, pohled síťové mapy
5. [Scénáře, kategorie tratí a styl mapy](05-scenarios-and-categories.md) — panel scénáře, kategorie TEN-T /
   celostátní / regionální / vlastní, barvy tratí, vrstvy, legenda
6. [Karta Tratě](06-lines-table.md) — tabulka načtených souborů, elektrizace a rozchod, vlastní scénář
   trati, export CSV
7. [Karta Jízdní doby](07-travel-times.md) — matice scénářů a klasická simulace jedné trati, CSV matice
8. [Tisk a export: PDF a PNG](08-print-pdf-png.md) — nastavení mapového listu, detailní výřezy, export
9. [HTML pro web a WordPress / Elementor](09-html-for-web.md) — volby exportu HTML a vložení do stránky
10. [Konfigurace a příkazový řádek](10-configuration.md) — konfigurační soubory, volby spuštění, exporty
    z příkazového řádku, proměnné prostředí
11. [Formáty souborů](11-file-formats.md) — všechny soubory, které Karto čte a zapisuje
12. [Řešení problémů](12-troubleshooting.md) — chybová hlášení, typické problémy, otázky a odpovědi

---

Další: [Instalace](01-installation.md)
