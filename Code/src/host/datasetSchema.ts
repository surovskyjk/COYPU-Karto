// Zod schema of karto/dataset.json written by COYPU format v2 (karto_export.py, schema version 1)
import { z } from "zod";

export const supportedSchemaVersion = 1;

const nullableNumber = z.number().nullable();

const centerlineSchema = z.object({
  sampleSpacingM: z.number(),
  stationingKm: z.array(nullableNumber),
  lat: z.array(nullableNumber),
  lon: z.array(nullableNumber),
  easting: z.array(nullableNumber).optional(),
  northing: z.array(nullableNumber).optional(),
});

const stopSchema = z.object({
  stopId: z.string(),
  stopName: z.string(),
  stationingKm: nullableNumber,
  activeStationingKm: nullableNumber,
  dwellTimeS: nullableNumber,
  municipalityName: z.string().nullable().optional(),
  population: z.number().nullable().optional(),
  stopInOs: z.boolean(),
  stopInSp: z.boolean(),
  stopInEx: z.boolean(),
  lat: nullableNumber,
  lon: nullableNumber,
});

const sectionSchema = z.object({
  fromStopId: z.string(),
  toStopId: z.string(),
  fromStationingKm: nullableNumber,
  toStationingKm: nullableNumber,
  lengthKm: nullableNumber,
  rawRunS: nullableNumber,
  scheduledRunS: nullableNumber,
  dwellAtToS: nullableNumber,
  scheduledDwellAtToS: nullableNumber.optional(),
  maxSpeedKmh: nullableNumber.optional(),
});

const scenarioSchema = z.object({
  scenarioId: z.string(),
  profileKey: z.string(),
  vehicleIndex: z.number(),
  vehicleName: z.string(),
  patternKey: z.string(),
  direction: z.string(),
  directionLabel: z.string().nullable().optional(),
  originStopId: z.string().nullable(),
  destinationStopId: z.string().nullable(),
  status: z.string(),
  rawTotalRunS: nullableNumber.optional(),
  rawOriginDestS: nullableNumber,
  scheduledOriginDestS: nullableNumber,
  isLegRoundingRelaxed: z.boolean().optional(),
  sections: z.array(sectionSchema),
});

const marginSchema = z.object({
  percent: z.number(),
  minutesPer100Km: z.number(),
  fixedMinutes: z.number(),
});

const scheduleSettingsSchema = z.object({
  recoveryMargins: z.record(z.string(), marginSchema),
  roundingStepMin: z.number(),
  roundingMode: z.string(),
});

export const kartoDatasetSchema = z.object({
  schemaVersion: z.number(),
  generatedAt: z.string(),
  application: z.object({ name: z.string(), version: z.string() }),
  line: z.object({
    lineNumber: z.string(),
    lineName: z.string(),
    lineCategory: z.unknown().optional(),
    lineCategoryLabel: z.unknown().optional(),
    lineCategoryName: z.unknown().optional(),
    customLineCategory: z.unknown().optional(),
    lineCategoryColor: z.unknown().optional(),
    projectTitle: z.string().optional(),
    lengthKm: nullableNumber,
    chainageStartKm: nullableNumber,
    chainageEndKm: nullableNumber,
  }),
  crs: z.object({ source: z.string(), geographic: z.string() }),
  centerline: centerlineSchema,
  stops: z.array(stopSchema),
  stopPatterns: z.record(z.string(), z.object({ stopIds: z.array(z.string()) })),
  vehicles: z.array(z.object({ vehicleIndex: z.number(), vehicleName: z.string() })),
  travelTimes: z.object({
    status: z.string(),
    evaluatedAt: z.string().nullable(),
    scheduleSettings: scheduleSettingsSchema.nullable().optional(),
    scenarios: z.array(scenarioSchema),
  }),
});

export type KartoDataset = z.infer<typeof kartoDatasetSchema>;
export type KartoStop = z.infer<typeof stopSchema>;
export type KartoScenario = z.infer<typeof scenarioSchema>;
