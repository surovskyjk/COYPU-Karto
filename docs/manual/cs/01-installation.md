# 1. Instalace

[Obsah](index.md) · [English](../en/01-installation.md)

## Systémové požadavky

| Balíček | Operační systém | Co dalšího potřebujete |
|---|---|---|
| `COYPU-Karto-<version>-win-x64.zip` | Windows 10 nebo 11, 64bitové | Nic není třeba instalovat. Balíček obsahuje vlastní Node.js. |
| `COYPU-Karto-<version>-portable.zip` | Windows, macOS nebo Linux | Node.js **22.18 nebo novější**, nainstalovaný z <https://nodejs.org>. |

Oba balíčky potřebují také prohlížeč založený na Chromiu. Karto ho používá pro okno aplikace a pro
vykreslení exportů do PDF a PNG. Hledá ho v tomto pořadí:

- **Windows:** Microsoft Edge (součást Windows), potom Google Chrome;
- **macOS:** Microsoft Edge, Google Chrome nebo Chromium ve složce `/Applications`;
- **Linux:** `/usr/bin/microsoft-edge`, `/usr/bin/google-chrome`, `/usr/bin/chromium` nebo
  `/usr/bin/chromium-browser`.

Pokud je váš prohlížeč jinde, nastavte jeho cestu podle kapitoly
[Konfigurace a příkazový řádek](10-configuration.md#který-prohlížeč-karto-používá).

Karto se nepřipojuje k internetu. Lokální server naslouchá jen na adrese `127.0.0.1`.

## Stažení

Vydání se zveřejňují na stránce **Releases** repozitáře COYPU Karto na GitHubu. Repozitář je soukromý,
proto se na GitHub přihlaste účtem, který k němu má přístup.

Každé vydání obsahuje tři soubory:

| Soubor | Obsah |
|---|---|
| `COYPU-Karto-<version>-win-x64.zip` | Aplikace pro Windows 10/11 x64 s přibaleným Node.js ověřeným kontrolním součtem (`Code\runtime\node\node.exe`). |
| `COYPU-Karto-<version>-portable.zip` | Stejná aplikace bez Node.js, pro jakýkoli systém s Node.js 22.18 nebo novějším. |
| `SHA256SUMS.txt` | Kontrolní součty SHA-256 obou archivů. |

Oba archivy obsahují jednu složku `COYPU Karto` se sestaveným studiem, závislostmi potřebnými za běhu,
souborem `README.md`, `LICENSE`, `CHANGELOG.md`, `THIRD_PARTY_NOTICES.txt` (licence přibalených součástí),
`Code/release.json` (verze a commit, ze kterého byl balíček sestaven) a prázdnou složkou dat `Data/CZ`
s vlastním souborem `README.md`.

COYPU Karto bude možné instalovat a aktualizovat také z aplikace COYPU Launcher, až bude vydána.

## Ověření kontrolního součtu

Soubor `SHA256SUMS.txt` má pro každý archiv jeden řádek: kontrolní součet, dvě mezery a název souboru.
Stažený archiv ověřte dříve, než ho rozbalíte.

**Windows (PowerShell):**

1. Otevřete PowerShell ve složce se staženými soubory.
2. Napište `Get-FileHash .\COYPU-Karto-0.1.2-win-x64.zip` (s názvem vašeho souboru) a stiskněte Enter.
3. Porovnejte hodnotu ve sloupci **Hash** s řádkem pro daný soubor v `SHA256SUMS.txt`. Na velikosti písmen
   nezáleží, každý znak se ale musí shodovat.

**macOS:** v Terminálu spusťte `shasum -a 256 COYPU-Karto-0.1.2-portable.zip` a výsledek porovnejte
se souborem `SHA256SUMS.txt`.

**Linux:** ve složce se staženými soubory spusťte `sha256sum -c SHA256SUMS.txt --ignore-missing`. U každého
archivu, který odpovídá, vypíše `OK`.

Pokud se hodnoty liší, archiv smažte a stáhněte znovu. Balíček, jehož kontrolní součet nesouhlasí,
nespouštějte.

## Rozbalení a první spuštění (balíček pro Windows)

1. Pokud Windows označí stažený archiv jako soubor z internetu, klikněte na něj pravým tlačítkem, zvolte
   **Vlastnosti** a zaškrtněte **Odblokovat**.
2. Rozbalte archiv kamkoli, kam máte právo zápisu, například do složky Dokumenty. Vznikne složka
   `COYPU Karto`.
3. Zkopírujte své soubory `.coypu` do složky `COYPU Karto\Data\CZ` (viz [Příprava dat](03-preparing-data.md)).
   Můžete také začít bez dat a soubory přidat později.
4. Otevřete složku `COYPU Karto\Code` a dvakrát klikněte na `Karto.cmd`.

Otevře se okno konzole a vypíše dva řádky podobné těmto:

```text
COYPU Karto: 20 line(s) loaded from <your Karto folder>\Data\CZ
COYPU Karto studio: http://127.0.0.1:<port>/studio/
```

Potom se studio otevře ve vlastním okně Edge (nebo Chrome) bez adresního řádku. Port se při každém spuštění
volí náhodně. Okno konzole nechte během práce otevřené.

![Studio COYPU Karto při prvním spuštění s prázdnou složkou dat: záhlaví s kartami, boční panel a mapa Česka s upozorněním, že nejsou k dispozici žádná data](../img/01-first-start-empty.png)

Je-li složka dat prázdná, mapa ukazuje podkladovou mapu Česka a upozornění **Žádná data – vložte soubory
.coypu do složky Data/CZ**. Jakmile do složky zkopírujete soubory, Karto je načte bez restartu.

## První spuštění přenosného balíčku

1. Pokud Node.js nemáte, nainstalujte Node.js 22.18 nebo novější.
2. Rozbalte archiv. Vznikne složka `COYPU Karto`.
3. Zkopírujte své soubory `.coypu` do složky `COYPU Karto/Data/CZ`.
4. Spusťte Karto:
   - Windows: dvakrát klikněte na `Code\Karto.cmd`;
   - macOS nebo Linux: otevřete terminál ve složce `COYPU Karto/Code` a spusťte `./karto.sh`.

Oba skripty nejprve zkontrolují verzi Node.js. Pokud Node.js chybí nebo je starší než 22.18, skončí
s hlášením a odkazem na <https://nodejs.org>.

## Spuštění ze zdrojového kódu

Pokud místo balíčku vydání pracujete s klonem repozitáře, spusťte stejným způsobem `Code/Karto.cmd`
(Windows) nebo `Code/karto.sh` (macOS, Linux). Při prvním spuštění skript nainstaluje závislosti
(`npm ci`), k čemuž potřebuje přístup k internetu, a sestaví studio. Po každé aktualizaci zdrojového kódu se
studio při dalším spuštění sestaví znovu automaticky.

## Ukončení Karto

Zavřete okno studia. Karto pak zastaví svůj server a okno konzole se zavře.

Pokud studio neběží ve vlastním okně (například po spuštění s volbou `--no-browser`, viz
[kapitolu 10](10-configuration.md)), ukončete Karto klávesami **Ctrl+C** v okně konzole.

## Kde Karto ukládá své soubory

Vše zůstává uvnitř složky `COYPU Karto` s výjimkou profilu okna aplikace.

| Co | Kde |
|---|---|
| Vaše soubory `.coypu` | `Data/CZ/` (prohledávají se i podsložky) |
| Vámi nastavená elektrizace a rozchod, data souborů, alternativní názvy stanic | `Data/CZ/_karto/` |
| Vaše nastavení studia (scénář, zobrazení, jazyk, souřadnicový systém) | `Code/config/karto.local.json` |
| Výchozí nastavení dodávané s Karto | `Code/config/karto.config.json` |
| Exportované mapy PDF, PNG a HTML | `Code/exports/` |
| Mezipaměť načtených souborů `.coypu` | `Code/.cache/` |
| Profil prohlížeče pro okno aplikace | `%LOCALAPPDATA%\COYPU Karto\edge` ve Windows, `~/.local/share/COYPU Karto/edge` v macOS a Linuxu |

Exporty CSV z karet **Tratě** a **Jízdní doby** se stahují prohlížečem a ukládají se do složky pro stažené
soubory vašeho prohlížeče.

## Jakou verzi máte

- Soubor `Code/release.json` v balíčku vydání uvádí verzi, commit a variantu (`win-x64` nebo `portable`).
- Soubor `CHANGELOG.md` uvádí změny všech verzí.
- Každý tištěný mapový list končí textem **Vytvořeno v COYPU Karto** s číslem verze a exportovaná HTML mapa
  zobrazuje verzi pod svou legendou.

## Aktualizace

1. Zavřete Karto.
2. Stáhněte nový archiv a ověřte jeho kontrolní součet.
3. Rozbalte ho na stejné místo přes stávající složku `COYPU Karto` a potvrďte nahrazení souborů.

Archivy neobsahují vaše data ve složce `Data/CZ` (včetně `Data/CZ/_karto`), vaše nastavení
v `Code/config/karto.local.json` ani vaše exporty v `Code/exports`, takže tyto soubory zůstanou beze změny.

## Odinstalace

1. Zavřete Karto.
2. Zkopírujte jinam vše, co si chcete ponechat: soubory `.coypu` a složku `_karto` ze složky `Data/CZ`
   a své mapy ze složky `Code/exports`.
3. Smažte složku `COYPU Karto`.
4. Volitelně smažte složku s profilem okna: `%LOCALAPPDATA%\COYPU Karto` ve Windows,
   `~/.local/share/COYPU Karto` v macOS a Linuxu.

Karto nemá instalační program: smazáním složky aplikaci odstraníte.

---

Předchozí: [Obsah](index.md) · Další: [Rychlý start](02-quick-start.md)
