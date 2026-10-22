# Data/CZ

Sem vkládejte soubory `.coypu` jednotlivých tratí české sítě. COYPU Karto prohledává tuto složku včetně podsložek a při každé změně ji automaticky načte znovu.

- Podporovány jsou soubory formátu COYPU v2 (COYPU od verze s commitem „Karto dataset“), které obsahují položku `karto/dataset.json`.
- Starší soubory (formát v1) Karto ohlásí jako „bez datasetu Karto“. Stačí je otevřít v aktuálním COYPU a znovu uložit.
- Složka `_karto/` patří Karto:
  - `lineAttributes.json`: elektrizace a úzký rozchod tratí, které nastavíte v kartě *Tratě*
  - `fileRegistry.json`: kdy byl soubor přidán a kdy se změnila jeho data, spravuje se automaticky
  - volitelně `stationOverrides.json` s ručními úpravami slučování stanic (viz `Code/README.md`)

Place the `.coypu` files of individual Czech railway lines here. COYPU Karto scans this folder recursively and reloads it whenever a file changes. The `_karto/` folder holds the line attributes edited in the studio (electrification, narrow gauge) and an automatically maintained registry of when each file was added and changed.
