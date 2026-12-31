# 3. Příprava dat

[Obsah](index.md) · [English](../en/03-preparing-data.md)

## Odkud se berou soubory `.coypu`

Soubor `.coypu` je projekt programu COYPU pro jednu železniční trať. COYPU ho ukládá jako archiv ZIP. Karto
z něj čte dvě části:

- `karto/dataset.json`, **dataset Karto**: číslo, název a kategorii trati, osu koleje (WGS 84), zastavení
  s jejich staničením, obcí, počtem obyvatel a příznaky Os/Sp/Ex a jízdní doby z matice scénářů;
- `project.json`, a to jen části s jízdními dobami: nezaokrouhlenou matici scénářů a výsledky klasické
  simulace.

Dataset Karto existuje jen ve **formátu COYPU v2**, který zapisuje verze programu COYPU s podporou datasetu
Karto. Trať pro Karto připravíte takto:

1. Otevřete projekt trati v aktuálním programu COYPU.
2. Chcete-li matici scénářů (všechny kombinace rychlostního profilu, vozidla, způsobu zastavování a směru),
   spusťte v COYPU **Simulace › Matice scénářů**.
3. Chcete-li také výsledky klasické simulace (rozpis jízdní doby každého vozidla), spusťte v COYPU klasickou
   simulaci.
4. Projekt uložte.

Uložený soubor `.coypu` je připraven pro Karto. Soubor uložený starším programem COYPU (formát v1) dataset
Karto nemá: otevřete ho v aktuálním programu COYPU a uložte znovu.

Nejvyšší dosaženou rychlost na každém úseku matice scénářů ukládají jen novější verze COYPU. U starších
souborů Karto místo ní zobrazí **není v souboru COYPU**; spusťte matici scénářů znovu v aktuálním programu
COYPU a projekt uložte.

## Kam soubory uložit

Soubory vložte do složky `Data/CZ` ve složce Karto.

- Prohledávají se i podsložky, takže soubory můžete třídit podle libosti.
- Na názvu souboru pro mapu nezáleží; číslo a název trati pocházejí z datasetu. Jako klíč trati (například
  v souboru `_karto/lineAttributes.json`) Karto používá cestu k souboru uvnitř `Data/CZ` bez přípony
  `.coypu`.
- Pro každou trať mějte jeden soubor. Číslo trati rozdělené do více souborů se zobrazí jako jedno číslo trati
  a ohlásí se v upozorněních na kartě **Tratě**.
- Složka `Data/CZ/_karto` patří Karto (viz [Formáty souborů](11-file-formats.md)).

Chcete-li použít jinou složku, spusťte Karto s volbou `--data <složka>` nebo změňte `dataFolder`
v konfiguraci (viz [kapitolu 10](10-configuration.md)).

## Automatické opětovné načtení

Za běhu Karto sleduje složku dat. Když přidáte, nahradíte nebo smažete soubor `.coypu`, načte složku znovu,
aktualizuje mapu, boční panel i tabulky a zobrazí zprávu **Data se změnila, mapa byla aktualizována**.
Na kartě **Tratě** můžete také kliknout na **Načíst znovu**.

Soubory, které se od posledního spuštění nezměnily, se berou z mezipaměti v `Code/.cache`, takže i velké
projekty se podruhé načtou rychle.

## Stav souboru

Karta **Tratě** ukazuje stav každého souboru ve sloupci **Stav**:

| Stav | Význam | Co dělat |
|---|---|---|
| **v pořádku** | Jízdní doby jsou aktuální. | Nic. |
| **zastaralé jízdní doby** | COYPU hlásí, že se po výpočtu matice scénářů změnily zastávky, vozidla, rychlostní profily nebo trasa. | Spusťte matici scénářů v COYPU znovu a projekt uložte. |
| **bez jízdních dob** | Matice scénářů nebyla v COYPU spuštěna. | Spusťte v COYPU **Simulace › Matice scénářů** a projekt uložte. |
| **starý formát, uložte znovu v COYPU** | Soubor uložil starší program COYPU. | Otevřete soubor v aktuálním programu COYPU a uložte ho. |
| **chybný soubor** | Soubor není čitelný archiv `.coypu` nebo jeho dataset není platný. Sloupec **Poznámka** uvádí proč. | Viz [Řešení problémů](12-troubleshooting.md#chybný-soubor). |

![Karta Tratě seřazená podle souboru: jeden chybný soubor, jeden soubor bez datasetu Karto, jeden soubor se zastaralými jízdními dobami a několik souborů se stavem v pořádku](../img/03-data-statuses.png)

Soubory se stavem **starý formát, uložte znovu v COYPU** nebo **chybný soubor** se v mapě nekreslí. Tratě se
zastaralými nebo chybějícími jízdními dobami se kreslí, ale úseky bez výsledků nemají jízdní dobu.

## Jak Karto spojuje tratě do sítě

- **Stanice.** Zastavení různých tratí se stejným názvem (porovnávaným bez ohledu na velikost písmen
  a diakritiku), která leží do **300 m** od sebe, se stanou jednou stanicí sítě. Zde se tratě setkávají
  a zde může nástroj **Jízdní doba mezi stanicemi** přestupovat.
- **Různé názvy jedné stanice.** Pokud dvě tratě zapisují stanici odlišně, přidejte alternativní název
  do souboru `Data/CZ/_karto/stationOverrides.json`:

  ```json
  { "aliases": { "Kralupy n. Vlt.": "Kralupy nad Vltavou" } }
  ```

  Klíčem je název zastavení tak, jak je v souboru COYPU, hodnotou název, který se má použít. Po uložení
  souboru Karto síť znovu načte.
- **Význam uzlu.** Stanice obsluhovaná třemi a více tratěmi nebo stanice v obci s nejméně 50 000 obyvateli
  se kreslí jako **Významný uzel**. Stanice se dvěma tratěmi, se zastavením Ex nebo v obci s nejméně
  10 000 obyvateli je **Uzlová stanice / zastavení Ex**.
- **Elektrizace a rozchod** nejsou součástí souborů COYPU. Nastavte je na kartě **Tratě**
  ([kapitola 6](06-lines-table.md)).

Vzdálenost 300 m a hranice počtu obyvatel jsou konfigurační hodnoty (viz
[kapitolu 10](10-configuration.md#konfigurační-soubory)).

## Upozornění

Pod tabulkou na kartě **Tratě** je rámeček **Upozornění** s problémy nalezenými při spojování souborů,
například:

- zastavení bez souřadnic, které se vynechá;
- číslo trati rozdělené do více souborů;
- tratě, které používají různé přirážky nebo zaokrouhlení jízdního řádu COYPU, takže jejich jízdní doby
  podle jízdního řádu nejsou přímo srovnatelné;
- soubor `project.json`, který nešlo přečíst; jízdní doby se pak berou z datasetu, kde jsou zaokrouhlené
  na desetiny sekundy.

Upozornění se v obou jazycích studia zobrazují anglicky.

---

Předchozí: [Rychlý start](02-quick-start.md) · Další: [Interaktivní mapa](04-interactive-map.md)
