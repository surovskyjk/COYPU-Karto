# Data/CZ

Sem vkládejte soubory `.coypu` jednotlivých tratí české sítě. COYPU Karto prohledává tuto složku včetně podsložek a při každé změně ji automaticky načte znovu.

- Podporovány jsou soubory formátu COYPU v2 (COYPU od verze s commitem „Karto dataset“), které obsahují položku `karto/dataset.json`.
- Starší soubory (formát v1) Karto ohlásí jako „bez datasetu Karto“. Stačí je otevřít v aktuálním COYPU a znovu uložit.
- Volitelná složka `_karto/` může obsahovat soubor `stationOverrides.json` s ručními úpravami slučování stanic (viz `Code/README.md`).

Place the `.coypu` files of individual Czech railway lines here. COYPU Karto scans this folder recursively and reloads it whenever a file changes.
