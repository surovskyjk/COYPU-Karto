# 7. Karta Jízdní doby

[Obsah](index.md) · [English](../en/07-travel-times.md)

Karta **Jízdní doby** ukazuje všechny jízdní doby jedné trati tak, jak je zobrazuje COYPU, abyste mohli mapu
porovnat s programem COYPU nebo vyhledat hodnotu, kterou mapa nezobrazuje. Hodnoty jsou v `min:s` (od jedné hodiny
`h:min:s`), sekundy se odříznou stejně jako v COYPU.


## Výběr trati a zobrazení

1. Klikněte na kartu **Jízdní doby**.
2. V poli **Trať** zvolte trať, například `092 · Kralupy nad Vltavou – Neratovice`.
3. V části **Zobrazení** klikněte na **Matice scénářů** nebo **Klasická simulace (Statistika trati)**.

Matice scénářů odpovídá panelu **Matice scénářů** v COYPU, klasická simulace jeho panelu **Statistika trati ›
Rozpis jízdní doby**.

## Matice scénářů

![Karta Jízdní doby s maticí scénářů trati 092: řádky vozidlo a zastavování, sloupce rychlostní profily, jedna vybraná buňka a pod maticí její úseky mezi zastávkami](../img/07-travel-times-matrix.png)

1. V poli **Jízdní doba** zvolte **Teoretická** nebo **Jízdní řád**.
2. V poli **Směr** zvolte **Tam** nebo **Zpět**. Každá možnost uvádí koncové stanice, například
   **Tam: Neratovice → Kralupy nad Vltavou**.
3. Přečtěte si matici: jeden řádek pro každé vozidlo a způsob zastavování, jeden sloupec pro každý
   rychlostní profil.
4. Kliknutím na buňku zobrazíte pod maticí její úseky mezi zastávkami.

Buňka bez času ukazuje, proč COYPU nemá výsledek:

| Text v buňce | Význam |
|---|---|
| **není homologováno** | Vozidlo není pro tento rychlostní profil homologováno. |
| **žádná dovolená rychlost** | Některý úsek nemá dovolenou rychlost. |
| **chybí data trati** | Trať nemá pro jízdu data trati. |
| **méně než 2 zastávky** | Způsob zastavování má na této trati méně než dvě zastavení. |
| **vlak je delší než trať** | Vlak je delší než trať. |

Tabulka úseků má sloupce **Úsek**, **Délka [km]**, **Teoretická [min:s]**, **Podle JŘ [min:s]**, **Pobyt [s]**,
**Pobyt podle JŘ [s]** a **Nejvyšší rychlost [km/h]** a řádek **Celkem**.

Mohou se objevit tyto poznámky:

- **Tyto výsledky jsou zastaralé: od výpočtu se změnily zastávky, vozidla, rychlostní profily nebo trasa.**
  COYPU označilo matici jako zastaralou. Spusťte ji v COYPU znovu a projekt uložte.
- **Doba z počátku do cíle je delší než zaokrouhlená doba s přirážkami, aby žádný úsek ani úsek s pobyty nebyl kratší než
  jeho teoretická jízdní doba.** Pravidla jízdního řádu musela k celé jízdě přidat kroky zaokrouhlení; doba
  z počátku do cíle podle jízdního řádu je proto delší než jednou zaokrouhlená jízda.
- **Soubor neobsahuje matici scénářů. V COYPU spusťte Simulace › Matice scénářů a projekt uložte.**

## Klasická simulace

![Karta Jízdní doby s klasickou simulací trati 092: výběr vozidla, karty Celková jízdní doba, Z počátku do cíle a Z počátku do cíle podle jízdního řádu a jízdní doby mezi zastaveními](../img/07-travel-times-classical.png)

1. V poli **Vozidlo** zvolte jedno ze simulovaných vozidel (`Vozidlo 1: …`, `Vozidlo 2: …`).
2. Přečtěte si tři karty: **Celková jízdní doba**, **Z počátku do cíle** a **Z počátku do cíle podle jízdního řádu** se způsobem
   zastavování a směrem simulace.
3. Přečtěte si tabulku **Jízdní doby mezi zastaveními** se sloupci **Úsek**, **Teoretická [min:s]**, **Podle JŘ [min:s]**
a **Nejvyšší rychlost [km/h]**.

Karto čte tyto hodnoty z křivky čas–dráha uložené programem COYPU stejným způsobem jako COYPU. Pokud soubor
klasickou simulaci neobsahuje, karta uvede **Soubor neobsahuje výsledky klasické simulace. V COYPU spusťte
simulaci a projekt uložte.**

## Export matice scénářů do CSV

1. V poli **Trať** zvolte trať.
2. Klikněte na **Export matice scénářů do CSV**.

Prohlížeč stáhne soubor `scenario_matrix_<číslo trati>.csv`. Je to stejný soubor CSV jako export matice
scénářů v COYPU: hodnoty oddělené čárkou, jeden řádek pro každý úsek každé buňky matice. Sloupce uvádí
kapitola [Formáty souborů](11-file-formats.md#csv-matice-scénářů).

---

Předchozí: [Karta Tratě](06-lines-table.md) · Další: [Tisk a export: PDF a PNG](08-print-pdf-png.md)
