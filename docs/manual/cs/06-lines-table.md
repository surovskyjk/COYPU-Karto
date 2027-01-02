# 6. Karta Tratě

[Obsah](index.md) · [English](../en/06-lines-table.md)

Karta **Tratě** uvádí každý soubor `.coypu` ve složce dat s tratí, kterou obsahuje. Slouží ke kontrole dat,
k nastavení toho, co soubory COYPU neobsahují (elektrizace a úzký rozchod), k volbě jiného scénáře pro
jednotlivou trať a k exportu seznamu do CSV.

Řádek **Složka dat:** nad tabulkou ukazuje, kterou složku Karto čte.

![Karta Tratě: panel nástrojů s filtry, tlačítky Načíst znovu a Export CSV a tabulka se sloupci Zobrazit, Číslo, Název, Kategorie, Elektrizovaná, Úzkorozchodná, Délka, Zastávky, Rychlostní profily a Vozidla](../img/06-lines-table.png)

## Panel nástrojů

| Ovládací prvek | Co dělá |
|---|---|
| **Filtrovat číslo, název nebo soubor** | Zobrazí jen řádky, jejichž číslo trati, název nebo název souboru obsahuje zadaný text. |
| **Kategorie** | Zobrazí jen tratě jedné kategorie (**vše** = bez filtru). |
| **Elektrizace** | **vše**, **elektrizované** nebo **neelektrizované**. |
| **Stav** | Zobrazí jen soubory s jedním stavem (viz [kapitolu 3](03-preparing-data.md#stav-souboru)). |
| **Načíst znovu** | Znovu načte složku dat. Obvykle to není potřeba, protože Karto složku sleduje. |
| **Export CSV** | Stáhne zobrazené řádky jako soubor CSV (viz níže). |

Pokud filtrům neodpovídá žádný řádek, tabulka zobrazí **Žádná trať neodpovídá filtru**.

## Sloupce

Tabulka je širší než okno: posouvejte ji do stran. Sloupce **Zobrazit** a **Číslo** zůstávají na místě.
Kliknutím na záhlaví sloupce podle něj seřadíte, dalším kliknutím pořadí obrátíte. Šipka ↑ nebo ↓ označuje
sloupec, podle kterého je tabulka seřazena.

| Sloupec | Obsah |
|---|---|
| **Zobrazit** | Zrušením zaškrtnutí skryjete trať v mapě, v tisku i v exportu HTML. |
| **Číslo**, **Název** | Číslo a název trati ze souboru COYPU. |
| **Kategorie** | Kategorie trati ([kapitola 5](05-scenarios-and-categories.md#kategorie-tratí)). |
| **Elektrizovaná**, **Úzkorozchodná** | Zaškrtávací pole, která nastavujete sami (viz níže). |
| **Délka [km]** | Délka trati. |
| **Zastávky Os/Sp/Ex** | Počet zastavení obsluhovaných jednotlivými způsoby zastavování. |
| **Rychlostní profily** | Rychlostní profily s výsledky, například `V150, TTP`. |
| **Vozidla** | Názvy vozidel v souboru. |
| **Scénáře s výsledkem / celkem** | Buňky matice scénářů s platným výsledkem / všechny buňky. Popisek **Jízdní doby přesně podle COYPU (nezaokrouhlené hodnoty z project.json)** znamená, že se načetly nezaokrouhlené časy. |
| **Klasická simulace** | Rychlostní profil, způsob zastavování, směr a počet vozidel klasické simulace, například `V150 · Os · tam · vozidla: 2`. |
| **Stav** | Stav souboru ([kapitola 3](03-preparing-data.md#stav-souboru)). |
| **Vlastní scénář** | Scénář jen pro tuto trať (viz níže). |
| **Soubor** | Název souboru, velikost a verze COYPU. Popisek navíc uvádí název projektu, **Souřadnicový systém souboru** a **Změna souboru**. |
| **Přidáno** | Kdy Karto soubor poprvé zaznamenalo. |
| **Změna dat** | Kdy se dataset Karto v souboru naposledy změnil. |
| **Uloženo v COYPU** | Kdy COYPU dataset uložilo. |
| **Matice vyhodnocena** | Kdy COYPU vypočetlo matici scénářů. |
| **Poznámka** | Poznámky a chybová hlášení souboru. |

![Pravá část tabulky Tratě: Vlastní scénář, Soubor s velikostí a verzí COYPU, Přidáno, Změna dat, Uloženo v COYPU a Matice vyhodnocena](../img/06-lines-table-right.png)

Zápatí sčítá tratě, například **20 tratí · 1 650,1 km · elektrizováno 1 030,7 km (62 %) · úzkorozchodné
28,7 km**. Pod ním rámeček **Upozornění** uvádí problémy nalezené při spojování souborů
([kapitola 3](03-preparing-data.md#upozornění)).

## Elektrizace a úzký rozchod

Soubory COYPU neuvádějí, zda je trať elektrizovaná nebo úzkorozchodná. Nastavte to zde:

1. Najděte trať v tabulce.
2. Zaškrtněte nebo zrušte zaškrtnutí pole **Elektrizovaná**.
3. Zaškrtněte nebo zrušte zaškrtnutí pole **Úzkorozchodná**.

Každá změna se okamžitě uloží do souboru `Data/CZ/_karto/lineAttributes.json` a zobrazí se zpráva
**Údaje trati … uloženy**. Mapa, legenda i náhled tisku se překreslí. Trať bez nastavení je
neelektrizovaná a normálního rozchodu.

Elektrizaci používá pohled síťové mapy (příčné čárky), barvy tratí **Podle elektrizace**, informační karta
(**Trakce**), filtr **Elektrizace** a zápatí. Úzký rozchod se v pohledu síťové mapy kreslí čárkovaně.
Protože je soubor ve složce dat, nastavení se přenáší s daty, když složku zkopírujete na jiný počítač.

## Vlastní scénář trati

Sloupec **Vlastní scénář** nahrazuje pro jednu trať scénář z bočního panelu, například když chcete jednu trať
zobrazit s jiným vozidlem.

1. Otevřete seznam ve sloupci **Vlastní scénář** dané trati.
2. Zvolte kombinaci, například `BEMU · Sp`, nebo pro klasickou simulaci `Expres 230 · klasická simulace`.
   Pokud se rychlostní profil liší od profilu v bočním panelu, připojí se k názvu.
3. Pro návrat zvolte **podle nastavení**.

Seznam nabízí jen kombinace, pro které soubor obsahuje výsledky.

## Export CSV

1. Nastavte požadované filtry a řazení.
2. Klikněte na **Export CSV**.

Prohlížeč stáhne soubor `coypuKartoLines-<datum>.csv` se zobrazenými řádky v zobrazeném pořadí. Soubor je
v kódování UTF-8 se značkou pořadí bajtů (BOM), jako oddělovač používá středník a v českém rozhraní
desetinnou čárku, takže ho Microsoft Excel s českým nastavením otevře přímo. Sloupce popisuje kapitola
[Formáty souborů](11-file-formats.md#csv-tratí).

---

Předchozí: [Scénáře, kategorie tratí a styl mapy](05-scenarios-and-categories.md) · Další: [Karta Jízdní doby](07-travel-times.md)
