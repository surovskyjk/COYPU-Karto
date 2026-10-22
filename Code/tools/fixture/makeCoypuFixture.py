# Builds a format v2 .coypu test fixture with a Karto dataset from a COYPU format v1 archive
import argparse
import copy
import json
import sys
import zipfile
from pathlib import Path


# Parse command line arguments of the fixture builder
def parseArguments():
    parser = argparse.ArgumentParser(description="Build a COYPU v2 fixture with karto/dataset.json")
    parser.add_argument("--coypu", required=True, help="path to a COYPU source checkout")
    parser.add_argument("--source", required=True, help="COYPU format v1 .coypu archive")
    parser.add_argument("--meta", required=True, help="JSON with line metadata and stop attributes")
    parser.add_argument("--output", required=True, help="target .coypu path")
    return parser.parse_args()


# Load the headless COYPU modules from the given checkout
def importCoypu(coypuPath):
    sys.path.insert(0, str(Path(coypuPath).resolve()))
    modules = {}
    for moduleName in ("project_file", "stops_model", "scenario_matrix", "karto_export",
                       "vehicle_catalog", "profile_state", "schedule_rules"):
        modules[moduleName] = __import__(moduleName)
    return modules


# Recreate the data storage dictionary the COYPU main window would hold after opening a project
def buildDataStorage(modules, payload):
    projectFile = modules["project_file"]
    stopsModel = modules["stops_model"]
    payload = projectFile.migrateProjectPayload(payload)
    settingsData = projectFile.decodeValue(payload["vehicleConfiguration"]["settingsData"])
    settingsData = projectFile.upgradeSettingsData(settingsData)
    landXml = projectFile.decodeValue(payload["alignmentsData"]["landXml"])
    cache = payload.get("calculationCache", {})
    landXml.update(projectFile.decodeValue(cache.get("landXmlDerived", {})))
    dataStorage = {"settingsData": settingsData, "LandXML": landXml}
    for keyName, value in projectFile.decodeValue(cache.get("dataStorage", {})).items():
        if keyName not in projectFile.RAW_DATA_STORAGE_KEYS:
            dataStorage[keyName] = value
    stopsData = payload.get("stopsData", {})
    settingsData["stopRecords"] = projectFile.decodeValue(stopsData.get("stopRecords", []))
    stopsModel.ensureStopSettings(settingsData)
    return payload, dataStorage


# Apply municipality, population and manual pattern flags from the metadata file to the stop records
def applyStopAttributes(modules, settingsData, stopAttributes):
    stopsModel = modules["stops_model"]
    records = settingsData["stopRecords"]
    for record in records:
        attributes = stopAttributes.get(record["stopName"], {})
        record["municipalityName"] = attributes.get("municipalityName", record["stopName"])
        record["population"] = attributes.get("population")
        if "stopInEx" in attributes:
            record["stopInEx"] = bool(attributes["stopInEx"])
            record["stopInExIsManual"] = True
    threshold = settingsData.get("spPopulationThreshold", stopsModel.DEFAULT_SP_POPULATION_THRESHOLD)
    stopsModel.applyPatternRules(records, threshold, True)
    stopsModel.syncTrainStops(settingsData)


# Replace the project vehicles with the baseline trio from the COYPU vehicle catalog
def applyBaselineTrio(modules, settingsData):
    catalog = modules["vehicle_catalog"].VehicleCatalog()
    catalog.scanCatalog()
    vehicles = []
    for vehicleName in settingsData.get("baselineVehicleNames", []):
        catalogVehicle = catalog.vehicleByName(vehicleName)
        if catalogVehicle is None:
            raise SystemExit(f"vehicle missing from the COYPU catalog: {vehicleName}")
        vehicles.append(catalogVehicle.toVehicleSettings())
    settingsData["vehicles"] = vehicles


# Run the full scenario matrix over every tier with data, every vehicle and every pattern
def runMatrix(modules, dataStorage):
    scenarioMatrix = modules["scenario_matrix"]
    profileState = modules["profile_state"]
    stopsModel = modules["stops_model"]
    profileKeys = [key for key in profileState.PROFILE_KEYS if profileState.hasProfileData(dataStorage, key)]
    vehicleCount = len(scenarioMatrix.matrixVehicles(dataStorage["settingsData"]))
    job = scenarioMatrix.buildMatrixJob(dataStorage, profileKeys, list(range(vehicleCount)),
                                        list(stopsModel.PATTERN_KEYS))
    matrix = scenarioMatrix.runScenarioMatrix(job, lambda done, total: print(f"pass {done}/{total}"))
    dataStorage[scenarioMatrix.MATRIX_STORAGE_KEY] = matrix
    return matrix


# Write the v2 archive with the migrated payload, the original assets and the Karto dataset
def writeArchive(modules, sourcePath, outputPath, payload, dataStorage, metadata):
    projectFile = modules["project_file"]
    kartoExport = modules["karto_export"]
    stopsModel = modules["stops_model"]
    settingsData = dataStorage["settingsData"]
    payload = copy.deepcopy(payload)
    payload["formatVersion"] = projectFile.PROJECT_FORMAT_VERSION
    payload["projectMetadata"].update(metadata)
    payload["stopsData"]["stopRecords"] = projectFile.encodeValue(settingsData["stopRecords"])
    payload["stopsData"]["trainStops"] = projectFile.encodeValue(settingsData.get("trainStops", []))
    payload["stopsData"]["activeStopPattern"] = settingsData.get("activeStopPattern", stopsModel.DEFAULT_ACTIVE_PATTERN)
    payload["vehicleConfiguration"]["settingsData"] = projectFile.encodeValue(settingsData)
    payload["vehicleConfiguration"]["vehicleCount"] = len(settingsData["vehicles"])
    cacheStorage = payload["calculationCache"]["dataStorage"]
    cacheStorage["scenarioMatrix"] = projectFile.encodeValue(dataStorage["scenarioMatrix"])
    payload["kartoDataset"] = {"entryName": kartoExport.KARTO_ENTRY_NAME,
                               "schemaVersion": kartoExport.KARTO_SCHEMA_VERSION}
    epsgInput = payload.get("viewportState", {}).get("epsgInput", "EPSG:5514")
    dataset = kartoExport.buildKartoDataset(dataStorage, payload["projectMetadata"], epsgInput)
    with zipfile.ZipFile(sourcePath, "r") as sourceArchive:
        assetNames = [name for name in sourceArchive.namelist() if name.startswith("assets/")]
        assets = {name: sourceArchive.read(name) for name in assetNames}
    with zipfile.ZipFile(outputPath, "w", zipfile.ZIP_DEFLATED) as archive:
        archive.writestr(projectFile.PROJECT_JSON_NAME, json.dumps(payload, indent=2, ensure_ascii=False))
        for assetName, assetBytes in assets.items():
            archive.writestr(assetName, assetBytes)
        archive.writestr(kartoExport.KARTO_ENTRY_NAME, kartoExport.serializeKartoDataset(dataset))
    return dataset


def main():
    arguments = parseArguments()
    modules = importCoypu(arguments.coypu)
    metaFile = json.loads(Path(arguments.meta).read_text(encoding="utf-8"))
    with zipfile.ZipFile(arguments.source, "r") as archive:
        sourcePayload = json.loads(archive.read("project.json").decode("utf-8"))
    payload, dataStorage = buildDataStorage(modules, sourcePayload)
    applyBaselineTrio(modules, dataStorage["settingsData"])
    applyStopAttributes(modules, dataStorage["settingsData"], metaFile.get("stops", {}))
    runMatrix(modules, dataStorage)
    dataset = writeArchive(modules, arguments.source, arguments.output, payload, dataStorage, metaFile["line"])
    okCount = sum(1 for scenario in dataset["travelTimes"]["scenarios"] if scenario["status"] == "ok")
    print(f"wrote {arguments.output}: {len(dataset['travelTimes']['scenarios'])} scenarios, {okCount} ok")


if __name__ == "__main__":
    main()
