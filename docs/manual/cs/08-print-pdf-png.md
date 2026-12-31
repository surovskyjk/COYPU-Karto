# 8. Tisk a export: PDF a PNG

[Obsah](index.md) · [English](../en/08-print-pdf-png.md)

Karta **Tisk a export** sestaví úplný mapový list a uloží ho jako vektorové PDF nebo jako obrázek PNG.
Vlevo je formulář, vpravo živý náhled listu. List zobrazuje pohled, scénář, volby zobrazení a vrstvy zvolené
v bočním panelu ([kapitola 5](05-scenarios-and-categories.md)), a to v jazyce studia.

![Karta Tisk a export: formulář s papírem, orientací, měřítkem mapy, úrovní detailu, rohem legendy, nadpisem, autorem, rozlišením PNG a detailními výřezy a náhled listu A3 na šířku](../img/08-print-composer.png)

## Nastavení listu

| Ovládací prvek | Možnosti | Výchozí hodnota |
|---|---|---|
| **Papír** | A4, A3, A2, A1, A0 | A3 |
| **Orientace** | **Na šířku**, **Na výšku** | **Na šířku** |
| **Měřítko mapy** | **Podle výřezu**: měřítko se zvolí tak, aby se výřez vešel do mapového pole, a pak se zaokrouhlí na „pěkné“ měřítko. **Pevné**: měřítko zvolené v seznamu pod ním. | **Podle výřezu** |
| **Pevné měřítko** | 1 : 50 000 až 1 : 5 000 000 | 1 : 1 000 000 |
| **Úroveň detailu** | **Podle měřítka**, **Úroveň detailu 1**, **2** nebo **3** | **Podle měřítka** |
| **Roh legendy** | **Vlevo dole**, **Vpravo dole**, **Vlevo nahoře**, **Vpravo nahoře** | **Vlevo dole** |
| **Nadpis** | váš text; prázdné = **Jízdní doby na železniční síti Česka** (v pohledu síťové mapy **Železniční síť Česka**) | prázdné |
| **Podnadpis** | váš text; prázdné = scénář, například `BEMU · Osobní (Os) · V150 · Jízdní řád (T_sch)` (v pohledu síťové mapy **Stav dat k** a datum dat) | prázdné |
| **Autor** | váš text, vytištěný v tiráži | hodnota `author` z konfigurace (prázdná) |
| **Vytvořeno** | datum vytištěné v tiráži | dnešní datum |
| **Rozlišení PNG** | 150 dpi, 300 dpi, 600 dpi | 300 dpi |

Ve výchozím stavu list zobrazuje celou síť. Jinou oblast vytisknete takto:

1. Přejděte na kartu **Mapa** a posuňte mapu na požadovanou oblast.
2. Vraťte se na kartu **Tisk a export**.
3. Klikněte na **Převzít výřez z mapy**.

Pod tlačítky exportu ukazuje stavový řádek skutečné měřítko a úroveň detailu listu, například
`Měřítko 1 : 1 250 000, úroveň detailu 1`. Pokud se některé jízdní doby na list nevešly, přidá **Neumístěno popisků jízdních
dob:** a jejich počet. Místo uvolníte větším papírem, větším měřítkem nebo nižší úrovní detailu.

## Detailní výřezy

Detailní výřezy jsou malé mapy hustě obsazených oblastí ve větším měřítku, umístěné v rohu listu. Tisknou se
jen do PDF a PNG.

![Sestava tisku v pohledu síťové mapy se zapnutými výřezy Praha, Ostravsko a Brno, viditelnými v náhledu](../img/08-print-network-insets.png)

Výchozí výřezy jsou tři: **Praha**, **Ostravsko** (Ostrava, Havířov, Karviná, Bohumín, Frýdek-Místek)
a **Brno**. V pohledu síťové mapy jsou zapnuté automaticky, dokud sami nezměníte některý výřez. Každý řádek
výřezu obsahuje:

- zaškrtávací pole, které výřez zapíná a vypíná;
- nadpis (prázdný = výchozí název);
- roh: **Vlevo nahoře**, **Vpravo nahoře**, **Vlevo dole**, **Vpravo dole**;
- velikost: **malý**, **střední** nebo **velký** (vzhledem k šířce mapového pole).

Vlastní výřez přidáte takto:

1. Na kartě **Mapa** posuňte mapu na oblast výřezu.
2. Na kartě **Tisk a export** klikněte na **Přidat výřez z mapy**.
3. V novém řádku změňte jeho nadpis, roh a velikost. Kliknutím na **✕** (**Odebrat**) výřez znovu smažete.

Jak se výřezy umisťují:

- Výchozí výřez se určí podle obcí stanic v datech. Pokud data neobsahují žádnou z jeho obcí nebo na stránce
  nezbývá místo, výřez se vynechá a stavový řádek uvede **Výřez … nebyl umístěn: data neobsahují jeho obce
  nebo na stránce nezbývá místo**.
- Výřezy ve stejném rohu se skládají nad sebe, společně s legendou. Grafické měřítko a směrovka se jim
  vyhýbají a popisky hlavní mapy do nich nezasahují.
- Každý výřez má vlastní úroveň detailu a popisky. Jeho oblast je v hlavní mapě vyznačena čárkovaným rámečkem.

## Co mapový list obsahuje

- nadpis a podnadpis;
- mapové pole oříznuté rámem;
- legendu jen s prvky, které se na listu vyskytují;
- grafické a číselné měřítko (skutečné měřítko opravené o měřítkový faktor zobrazení);
- směrovku ukazující na zeměpisný sever (pootočenou o meridiánovou konvergenci);
- tiráž: autor, zdroje dat, souřadnicový systém, datum vytvoření, datum dat, verze Karto a krátký otisk dat;
- případné detailní výřezy.

## Export

1. Nastavte list a zkontrolujte náhled.
2. Klikněte na **Exportovat PDF** nebo **Exportovat PNG**.
3. Počkejte, až se stav změní z **Exportuji…** na **Uloženo:** s cestou k souboru.

Soubor se zapíše do složky `Code/exports` (jak složku změnit, popisuje [kapitola 10](10-configuration.md)).
Jeho název je `coypuKarto-<papír>-<orientace>-<datum vytvoření>-<kód>.pdf` nebo `.png`, kde se kód odvozuje
z nastavení, takže jiné nastavení nikdy nepřepíše dřívější soubor. Název souboru pod stavem je odkaz, který
stáhne kopii prostřednictvím prohlížeče.

- **PDF** je vektorový soubor: čáry jsou křivky a text je skutečný text s vloženou podmnožinou písma.
- **PNG** má přesně velikost papíru ve zvoleném rozlišení (například A4 při 150 dpi dává 1754 × 1240 pixelů)
  a vykresluje se ze stejné vektorové stránky.

Delší strana PNG smí mít nejvýše 16 000 pixelů. Formáty A1 a A0 při 600 dpi jsou větší; Karto se pak zastaví
s hlášením, které uvádí nejvyšší možné rozlišení pro daný papír.

![PNG exportované ve formátu A4 na šířku a 150 dpi v pohledu síťové mapy s výřezy Praha, Ostravsko a Brno, legendou a tiráží](../img/08-print-page-network.png)

Export používá Edge, Chrome nebo Chromium spuštěný bez okna. Pokud žádný z nich není nainstalován, export
skončí hlášením **No Edge, Chrome or Chromium installation found for export** (nenalezena instalace Edge,
Chrome ani Chromium pro export; viz [Řešení problémů](12-troubleshooting.md)).

---

Předchozí: [Karta Jízdní doby](07-travel-times.md) · Další: [HTML pro web a WordPress / Elementor](09-html-for-web.md)
