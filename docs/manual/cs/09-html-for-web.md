# 9. HTML pro web a WordPress / Elementor

[Obsah](index.md) · [English](../en/09-html-for-web.md)

Karta **HTML pro web** exportuje mapu jako samostatný úryvek HTML. Úryvek vložíte do widgetu **HTML** editoru
stránek Elementor ve WordPressu a návštěvníci stránky dostanou interaktivní mapu: přibližování, hledání,
informační karty, legendu a, pokud to povolíte, i ovládání scénáře.

## Vlastnosti exportované mapy

- **Žádné připojení k WordPressu a žádné přihlašovací údaje.** Karto nic nenahrává. Kód zkopírujete
  a vložíte sami.
- **Samostatnost.** Data, program mapy i záložní písmo jsou součástí úryvku. Mapa nic nenačítá z internetu
  a nepoužívá žádné klíče API.
- **Izolace.** Mapa běží ve stínovém DOM (Shadow DOM), takže ji neovlivňují styly šablony WordPressu ani
  Elementoru a mapa neovlivňuje stránku.
- **Determinismus.** Stejná data a stejná nastavení dávají bajtově shodný soubor: není v něm časové razítko,
  pořadí je stálé, komprese je deterministická a identifikátor mapy se odvozuje z jejího obsahu.
- Pokud se skript spustí znovu (například během úprav stránky v Elementoru), mapa se nevloží dvakrát.
  Jedna stránka může obsahovat několik map.
- **Písmo:** návštěvníci s nainstalovaným písmem Bahnschrift (Windows) vidí Bahnschrift. Ostatní (například
  v macOS, iOS nebo Androidu) dostanou vložené záložní písmo Barlow Semi Condensed (SIL Open Font License).
  Samotné písmo Bahnschrift vloženo není, protože to jeho licence nedovoluje.

## Nastavení exportu

![Karta HTML pro web: název souborů, nadpis, výška mapy, ovládání v mapě, volby podrobnosti, rychlostní profily, tabulka velikostí, tlačítka Vytvořit HTML a Zkopírovat kód pro Elementor, vygenerovaný kód a náhled exportované mapy](../img/09-html-export.png)

Exportovaná mapa zobrazuje pohled, scénář, volby zobrazení a vrstvy zvolené v bočním panelu, a to v jazyce
studia. Přímo na kartě nastavíte:

| Ovládací prvek | Co dělá | Výchozí hodnota |
|---|---|---|
| **Název souborů** | Základní název exportovaných souborů. Zachovají se jen písmena bez diakritiky, číslice, `_` a `-`. | `coypuKarto` |
| **Nadpis** | Nadpis v horní části bočního panelu exportované mapy a název samostatné stránky. | prázdné |
| **Výška mapy** | Výška mapy na stránce jako číslo s jednotkou `px`, `vh`, `rem`, `em` nebo `%`, například `600px`. Jiná hodnota se nahradí výchozí. Mapa je vždy vysoká nejméně 420 px. | `80vh` |
| **Ovládání v mapě** | **Plné ovládání**: návštěvníci dostanou stejný boční panel jako ve studiu (pohled, scénář, zobrazení, vrstvy). **Pevný scénář**: návštěvníci vidí jen legendu a mapa ukazuje vámi zvolený scénář. | **Plné ovládání** |
| **Zahrnout podrobnou geometrii (úroveň detailu 3)** | Přidá podrobnosti potřebné pro úroveň detailu 3 (všechna zastavení Os). | zapnuto |
| **Zahrnout hranice obcí** | Přidá vrstvu hranic obcí. Soubor se tím výrazně zvětší. Ostatní vrstvy podkladové mapy jsou zahrnuty vždy. | vypnuto |
| **Rychlostní profil** | Rychlostní profily, které si návštěvníci mohou zvolit. | profily použité v aktuálním scénáři |
| **Převzít výřez z mapy** | Použije aktuální zobrazení karty **Mapa** jako výchozí zobrazení exportované mapy. | celá síť |

Tabulka pod nastavením ukazuje velikost jednotlivých částí — **Program mapy**, **Data sítě**, **Podkladová
mapa**, **Záložní písmo** — a celkovou **Velikost** a aktualizuje se po každé změně. Pokud celková velikost
přesáhne doporučený limit, objeví se upozornění **Velikost přesahuje doporučený limit 1500 kB**. Limit je
hodnota `export.htmlBudgetKb` v konfiguraci. Soubor zmenšíte, když zrušíte zaškrtnutí **Zahrnout podrobnou
geometrii (úroveň detailu 3)**, zvolíte **Pevný scénář** nebo zaškrtnete méně rychlostních profilů.

## Vygenerování HTML

1. Nastavte boční panel a nastavení exportu.
2. Klikněte na **Vytvořit HTML**.

Karto zapíše do složky `Code/exports` tři soubory:

| Soubor | Použití |
|---|---|
| `<název souborů>.elementor.html` | Kód, který vložíte do widgetu **HTML** v Elementoru. |
| `<název souborů>.standalone.html` | Úplná webová stránka s mapou přes celé okno, pro náhled nebo pro `<iframe>`. |
| `<název souborů>.preset.json` | Všechna nastavení tohoto exportu, abyste mohli znovu vytvořit přesně stejný výstup (viz [kapitolu 10](10-configuration.md#exporty-z-příkazového-řádku)). |

Vygenerovaný kód se objeví v textovém poli pod tlačítky, cesty k uloženým souborům pod ním a samostatná
stránka v náhledu vpravo.

![Samostatná stránka exportované mapy v prohlížeči na počítači: mapa s hledáním a tlačítky přiblížení, boční panel s volbami zobrazení a legendou a dole řádek s uvedením zdrojů](../img/09-html-standalone.png)

## Vložení mapy do stránky WordPressu s Elementorem

1. Na kartě **HTML pro web** klikněte na **Vytvořit HTML**.
2. Klikněte na **Zkopírovat kód pro Elementor**. Zobrazí se zpráva **Zkopírováno do schránky**.
3. Ve WordPressu otevřete stránku v editoru Elementor.
4. Přidejte widget **HTML** na místo, kde má mapa být.
5. Vložte kód do pole pro kód ve widgetu.
6. Uložte nebo publikujte stránku.

Pokud kopírování do schránky nefunguje, otevřete soubor `<název souborů>.elementor.html` ze složky
`Code/exports` v textovém editoru, označte vše a zkopírujte.

Vložte celý kód: jeden prvek `<div>` a dva prvky `<script>`. Mapa potřebuje JavaScript; bez něj stránka
zobrazí **Interaktivní mapa vyžaduje JavaScript.**

## Jak se exportovaná mapa chová

- Návštěvníci mohou mapu posouvat a přibližovat, používat tlačítka **+**, **−**, **⤢**, **CZ** a **A–B**,
  hledat tratě, stanice a obce a najetím myší na objekty zobrazit informační karty, stejně jako ve studiu
  ([kapitola 4](04-interactive-map.md)).
- Volby návštěvníků se neukládají; každé načtení stránky začíná s exportovaným nastavením.
- Pod legendou je řádek s uvedením zdrojů: verze Karto, `© OpenStreetMap contributors` (přispěvatelé
  OpenStreetMap) a zdroje podkladové mapy. Neskrývejte ho.
- Je-li mapa užší než 720 px (například na telefonu), boční panel se skryje a otevře ho tlačítko **Legenda**
  nad mapou.

![Exportovaná mapa na úzké obrazovce: tlačítko Legenda a vyhledávací pole nad mapou, panel je skrytý](../img/09-html-narrow.png)

## Aktualizace mapy na webu

Když přidáte nebo aktualizujete tratě:

1. Vložte nové soubory `.coypu` do složky `Data/CZ`.
2. Vygenerujte HTML znovu se stejným nastavením.
3. Nahraďte obsah widgetu **HTML** novým kódem a stránku uložte.

Bez otevření studia lze export zopakovat z uložené předvolby na příkazovém řádku (viz
[kapitolu 10](10-configuration.md#exporty-z-příkazového-řádku)).

---

Předchozí: [Tisk a export: PDF a PNG](08-print-pdf-png.md) · Další: [Konfigurace a příkazový řádek](10-configuration.md)
