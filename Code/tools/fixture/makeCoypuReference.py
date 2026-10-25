# Writes the travel times COYPU itself shows for a .coypu file, the reference the Karto unit tests compare against
import argparse
import csv
import io
import json
import sys
import zipfile
from pathlib import Path

import numpy as np


# Parse command line arguments of the reference builder
def parseArguments():
    parser = argparse.ArgumentParser(description="Build the COYPU travel time reference of a .coypu file")
    parser.add_argument("--coypu", required=True, help="path to a COYPU source checkout")
    parser.add_argument("--source", required=True, help=".coypu archive")
    parser.add_argument("--output", required=True, help="target JSON path")
    return parser.parse_args()


# Rebuild numpy arrays from the markers COYPU writes, without importing its Qt based project module
def decodeValue(value):
    if isinstance(value, dict):
        if value.get("__ndarray__"):
            return np.array(value.get("values", []), dtype=np.dtype(value.get("dtype", "float64")))
        return {key: decodeValue(item) for key, item in value.items()}
    if isinstance(value, list):
        return [decodeValue(item) for item in value]
    return value


# Data storage of the opened project as the COYPU main window holds it for the statistics and the matrix panel
def loadDataStorage(sourcePath):
    with zipfile.ZipFile(sourcePath, "r") as archive:
        payload = json.loads(archive.read("project.json").decode("utf-8"))
    settingsData = decodeValue(payload["vehicleConfiguration"]["settingsData"])
    stopsData = payload.get("stopsData", {})
    settingsData["trainStops"] = decodeValue(stopsData.get("trainStops", []))
    if "activeStopPattern" in stopsData:
        settingsData["activeStopPattern"] = stopsData["activeStopPattern"]
    dataStorage = decodeValue(payload["calculationCache"]["dataStorage"])
    dataStorage["settingsData"] = settingsData
    return dataStorage


# Columns of the COYPU scenario matrix CSV (scenario_matrix.CSV_COLUMNS), whose module needs Qt and is therefore mirrored here
CSV_COLUMNS = ("scenarioId", "profileKey", "vehicleIndex", "vehicleName", "patternKey", "direction",
               "directionLabel", "status", "rawTotalRunS", "rawOriginDestS", "rawRunningS",
               "dwellTotalS", "scheduledOriginDestS", "fromStopId", "toStopId", "fromStationingKm",
               "toStationingKm", "lengthKm", "rawRunS", "scheduledRunS", "dwellAtToS")


# CSV text COYPU exports for the scenarios of a Karto dataset (scenario_matrix.scenariosToCsv)
def scenariosToCsv(scenarios):
    buffer = io.StringIO()
    writer = csv.writer(buffer, lineterminator="\n")
    writer.writerow(CSV_COLUMNS)
    cellColumns = CSV_COLUMNS[:CSV_COLUMNS.index("fromStopId")]
    sectionColumns = CSV_COLUMNS[CSV_COLUMNS.index("fromStopId"):]
    for scenario in scenarios or []:
        cellValues = ["" if scenario.get(column) is None else scenario.get(column) for column in cellColumns]
        for section in scenario.get("sections") or [{}]:
            writer.writerow(cellValues + ["" if section.get(column) is None else section.get(column) for column in sectionColumns])
    return buffer.getvalue()


# Stored dataset scenarios with the scheduled values the checkout computes from the project cells, like its CSV export (karto_export.buildScenario)
def rescheduled(scenarios, dataStorage, scheduleRules, scheduleSettings):
    cells = {(str(cell["profileKey"]), cell["vehicleIndex"], cell["patternKey"], cell["direction"]): cell
             for cell in (dataStorage.get("scenarioMatrix") or {}).get("cells", [])}
    result = []
    for scenario in scenarios:
        cell = cells[(str(scenario["profileKey"]), scenario["vehicleIndex"], scenario["patternKey"], scenario["direction"])]
        scheduled = scheduleRules.scheduleCell(cell, scheduleSettings)
        legs = scheduled["scheduledLegsS"] if scheduled else [None] * len(scenario["sections"])
        result.append(dict(scenario, scheduledOriginDestS=roundOrNone(scheduled["scheduledOriginDestS"] if scheduled else None),
                           sections=[dict(section, scheduledRunS=roundOrNone(leg))
                                     for section, leg in zip(scenario["sections"], legs)]))
    return result


# Value rounded to the tenths of a second the Karto dataset keeps (karto_export.roundOrNone)
def roundOrNone(value):
    return None if value is None else round(float(value), 1)


# Text of a duration exactly as COYPU shows it, None stays None
def shown(batchMetrics, seconds):
    return None if seconds is None else batchMetrics.formatDuration(seconds)


# Text of a speed in km/h exactly as the COYPU statistics show it, None stays None
def shownSpeed(speedKmh):
    return None if speedKmh is None else f"{speedKmh:.0f}"


def main():
    arguments = parseArguments()
    sys.path.insert(0, str(Path(arguments.coypu).resolve()))
    batchMetrics = __import__("batch_metrics")
    scheduleRules = __import__("schedule_rules")
    dataStorage = loadDataStorage(arguments.source)
    scheduleSettings = dataStorage["settingsData"].get("scheduleSettings")

    matrix = []
    for cell in (dataStorage.get("scenarioMatrix") or {}).get("cells", []):
        scheduled = scheduleRules.scheduleCell(cell, scheduleSettings)
        matrix.append({
            "key": f"{cell['profileKey']}|{cell['vehicleIndex']}|{cell['patternKey']}|{cell['direction']}",
            "status": cell["status"],
            "rawOriginDest": shown(batchMetrics, cell.get("rawOriginDestS")) if cell["status"] == "ok" else None,
            "scheduledOriginDest": shown(batchMetrics, scheduled["scheduledOriginDestS"]) if scheduled else None,
            "rawLegs": [shown(batchMetrics, section["rawRunS"]) for section in cell["sections"]],
            "scheduledLegs": [shown(batchMetrics, value) for value in scheduled["scheduledLegsS"]] if scheduled else [],
            "scheduledDwells": [shown(batchMetrics, value) for value in scheduled["scheduledDwellsS"]] if scheduled else [],
            "isRelaxed": bool(scheduled["isLegRoundingRelaxed"]) if scheduled else False,
            "maxSpeeds": [shownSpeed(section.get("maxSpeedKmh")) for section in cell["sections"]],
        })

    classical = []
    for vehicleIndex in range(int(dataStorage.get("num_vehicles", 1) or 1)):
        totalTime, originDestTime, legs = batchMetrics.computeTravelTimeSections(dataStorage, vehicleIndex)
        scheduled = scheduleRules.scheduleFromStorage(dataStorage, vehicleIndex)
        stationsM = dataStorage.get(f"kinematicsStationM_{vehicleIndex}")
        speedsMs = dataStorage.get(f"kinematicsSpeedM_{vehicleIndex}")
        orderedStops = batchMetrics.orderStopsForRun(batchMetrics.stopsList(dataStorage), stationsM)
        runLegs = batchMetrics.computeTravelTimeSectionDetails(
            stationsM, dataStorage.get(f"kinematicsTimeS_{vehicleIndex}"), orderedStops)["legs"]
        classical.append({
            "vehicleIndex": vehicleIndex,
            "total": shown(batchMetrics, totalTime),
            "originDest": shown(batchMetrics, originDestTime),
            "scheduledOriginDest": shown(batchMetrics, scheduled["scheduledOriginDestS"]) if scheduled else None,
            "legs": [{"label": label, "travelTime": shown(batchMetrics, value)} for label, value in legs],
            "scheduledLegs": [shown(batchMetrics, value) for value in scheduled["scheduledLegsS"]] if scheduled else [],
            "scheduledDwells": [shown(batchMetrics, value) for value in scheduled["scheduledDwellsS"]] if scheduled else [],
            "maxSpeeds": [shownSpeed(batchMetrics.legMaxSpeedKmh(stationsM, speedsMs, leg["fromStationKm"], leg["toStationKm"]))
                          for leg in runLegs],
        })

    with zipfile.ZipFile(arguments.source, "r") as archive:
        dataset = json.loads(archive.read("karto/dataset.json").decode("utf-8"))
    reference = {"source": Path(arguments.source).name, "matrix": matrix, "classical": classical,
                 "matrixCsv": scenariosToCsv(rescheduled(dataset["travelTimes"]["scenarios"], dataStorage,
                                                         scheduleRules, scheduleSettings))}
    Path(arguments.output).write_text(json.dumps(reference, ensure_ascii=False, indent=1) + "\n", encoding="utf-8")
    print(f"wrote {arguments.output}: {len(matrix)} matrix cells, {len(classical)} classical runs")


if __name__ == "__main__":
    main()
