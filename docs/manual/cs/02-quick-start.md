# 2. Rychlý start

[Obsah](index.md) · [English](../en/02-quick-start.md)

Tato kapitola popisuje jedno úplné první sezení: od prázdné složky dat k mapě jízdních dob uložené jako PDF.
Potřebujete Karto rozbalené podle [kapitoly 1](01-installation.md) a alespoň jeden soubor `.coypu` uložený
aktuálním programem COYPU (formát v2, viz [kapitolu 3](03-preparing-data.md)).

## Načtení dat

1. Zkopírujte své soubory `.coypu` do složky `Data/CZ` ve složce Karto.
2. Dvakrát klikněte na `Code\Karto.cmd` (v macOS nebo Linuxu spusťte `./karto.sh` ve složce `Code`).
3. Počkejte, až se okno studia otevře na kartě **Mapa**.

Mapa je přiblížena na celou síť. Pokrývají-li soubory velkou část státu, začne na úrovni detailu 1: hlavní
uzly, tratě mezi nimi a na každém úseku jízdní doba se šipkou směru.

![Karta Mapa s načtenou sítí: vlevo boční panel se scénářem, vpravo mapa jízdních dob Česka, v pravém horním rohu tlačítka přiblížení, vlevo dole měřítko a vpravo dole úroveň detailu](../img/02-quick-start-map.png)

## Výběr toho, co mapa zobrazuje

4. V bočním panelu v části **Scénář** ponechte **Zdroj jízdních dob** na hodnotě **Matice scénářů** a režim
   na **Jednotný**.
5. V části **Všechny tratě** klikněte na vozidlo, například **BEMU**.
6. V části **Zastavování** klikněte na **Os**.
7. V poli **Rychlostní profil** zvolte profil, například **V150**.
8. V části **Jízdní doba** klikněte na **Jízdní řád (T_sch)**.
9. V poli **Směr** zvolte **Tam (rostoucí staničení)**.

Mapa se změní po každém kliknutí. Karto nabízí jen ta vozidla, způsoby zastavování a rychlostní profily,
pro které načtené soubory obsahují výsledky ([kapitola 5](05-scenarios-and-categories.md)).

## Prohlížení mapy

10. Otáčením kolečka myši nad mapou ji přibližte. Ve větších měřítkách Karto zobrazí zastavení Sp (úroveň
    detailu 2) a potom všechna zastavení Os (úroveň detailu 3).
11. Najeďte myší na trať mezi dvěma stanicemi. Karta ukáže trať, úsek, jeho délku, obě jízdní doby,
    cestovní rychlost a nejvyšší dosaženou rychlost.
12. Stiskněte **0** (mapa musí mít fokus) nebo klikněte na **⤢**; znovu uvidíte celou síť.

## Export PDF

13. Klikněte na kartu **Tisk a export**. V pravé polovině je živý náhled mapového listu.
14. V poli **Papír** zvolte **A3**, v poli **Orientace** zvolte **Na šířku**.
15. Chcete-li automatický nadpis a podnadpis s názvem scénáře, nechte pole **Nadpis** a **Podnadpis**
    prázdná; jinak napište vlastní.
16. Chcete-li mít v tiráži své jméno nebo organizaci, napište je do pole **Autor**.
17. Klikněte na **Exportovat PDF**.
18. Počkejte, až se stav pod tlačítky změní z **Exportuji…** na **Uloženo:** s cestou k souboru.

PDF najdete ve složce `Code/exports`. Jeho název obsahuje papír, orientaci, datum a krátký kód, například
`coypuKarto-A3-landscape-2026-12-04-1a2b3c4d.pdf`. Název souboru pod stavem je odkaz: kliknutím stáhnete
kopii prostřednictvím prohlížeče.

## Co dál

- Seznamte se se všemi ovládacími prvky mapy: [Interaktivní mapa](04-interactive-map.md).
- Přiřaďte každé kategorii tratí vlastní vozidlo: [Scénáře, kategorie tratí a styl mapy](05-scenarios-and-categories.md).
- Umístěte mapu na web: [HTML pro web a WordPress / Elementor](09-html-for-web.md).

---

Předchozí: [Instalace](01-installation.md) · Další: [Příprava dat](03-preparing-data.md)
