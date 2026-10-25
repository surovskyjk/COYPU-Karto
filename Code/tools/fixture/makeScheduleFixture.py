# Writes the scenario matrix legs of a .coypu file with the scheduled values COYPU computes for them, the input and reference of the Karto schedule tests
import argparse
import json
import sys
import zipfile
from pathlib import Path


# Parse command line arguments of the fixture builder
def parseArguments():
    parser = argparse.ArgumentParser(description="Build the scheduled time fixture of a .coypu file")
    parser.add_argument("--coypu", required=True, help="path to a COYPU source checkout")
    parser.add_argument("--source", required=True, help=".coypu archive")
    parser.add_argument("--output", required=True, help="target JSON path")
    return parser.parse_args()


def main():
    arguments = parseArguments()
    sys.path.insert(0, str(Path(arguments.coypu).resolve()))
    scheduleRules = __import__("schedule_rules")
    with zipfile.ZipFile(arguments.source, "r") as archive:
        payload = json.loads(archive.read("project.json").decode("utf-8"))
    scheduleSettings = payload["vehicleConfiguration"]["settingsData"].get("scheduleSettings")

    cells = []
    for cell in payload["calculationCache"]["dataStorage"]["scenarioMatrix"]["cells"]:
        if cell["status"] != "ok":
            continue
        scheduled = scheduleRules.scheduleCell(cell, scheduleSettings)
        cells.append({
            "key": f"{cell['profileKey']}|{cell['vehicleIndex']}|{cell['patternKey']}|{cell['direction']}",
            "patternKey": cell["patternKey"],
            "sections": [{"rawRunS": section["rawRunS"], "dwellAtToS": section["dwellAtToS"],
                          "lengthKm": section["lengthKm"]} for section in cell["sections"]],
            "expected": {key: scheduled[key] for key in ("scheduledOriginDestS", "scheduledLegsS", "scheduledDwellsS",
                                                         "scheduledRunningS", "isLegRoundingRelaxed")},
        })

    fixture = {"source": Path(arguments.source).name, "scheduleSettings": scheduleSettings, "cells": cells}
    Path(arguments.output).write_text(json.dumps(fixture, ensure_ascii=False) + "\n", encoding="utf-8")
    print(f"wrote {arguments.output}: {len(cells)} cells")


if __name__ == "__main__":
    main()
