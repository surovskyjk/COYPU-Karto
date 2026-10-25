# Extracts Czech rivers and motorways from a public Overture Maps release (OpenStreetMap data, ODbL) for npm run basemap
import argparse
import json
import re
import sys
import urllib.parse
import urllib.request
from concurrent.futures import ThreadPoolExecutor

import fsspec
import pyarrow.compute as pc
import pyarrow.parquet as pq
from shapely import wkb
from shapely.geometry import mapping

BUCKET = "https://overturemaps-us-west-2.s3.us-west-2.amazonaws.com"
CZECH_BOX = (12.0, 48.5, 18.95, 51.12)


# Parse command line arguments of the extractor
def parseArguments():
    parser = argparse.ArgumentParser(description="Extract Czech rivers and motorways from Overture Maps")
    parser.add_argument("--release", required=True, help="Overture release, for example 2026-10-21.0")
    parser.add_argument("--rivers", required=True, help="output GeoJSON of named river centre lines")
    parser.add_argument("--motorways", required=True, help="output GeoJSON of motorway carriageways")
    return parser.parse_args()


# Every parquet key below a prefix of the public bucket
def listKeys(prefix):
    keys = []
    token = None
    while True:
        query = f"list-type=2&prefix={urllib.parse.quote(prefix)}"
        if token:
            query += f"&continuation-token={urllib.parse.quote(token)}"
        text = urllib.request.urlopen(f"{BUCKET}/?{query}", timeout=60).read().decode("utf-8")
        keys += re.findall(r"<Key>([^<]+\.parquet)</Key>", text)
        match = re.search(r"<NextContinuationToken>([^<]+)</NextContinuationToken>", text)
        if not match:
            return keys
        token = match.group(1)


# Row groups of one file whose bounding box statistics overlap Czechia
def overlappingRowGroups(meta):
    names = [meta.row_group(0).column(index).path_in_schema for index in range(meta.num_columns)]
    positions = {name: names.index(name) for name in ("bbox.xmin", "bbox.xmax", "bbox.ymin", "bbox.ymax")}
    selected = []
    for groupIndex in range(meta.num_row_groups):
        group = meta.row_group(groupIndex)
        stats = {name: group.column(index).statistics for name, index in positions.items()}
        if any(stat is None or not stat.has_min_max for stat in stats.values()):
            selected.append(groupIndex)
        elif (stats["bbox.xmin"].min <= CZECH_BOX[2] and stats["bbox.xmax"].max >= CZECH_BOX[0]
              and stats["bbox.ymin"].min <= CZECH_BOX[3] and stats["bbox.ymax"].max >= CZECH_BOX[1]):
            selected.append(groupIndex)
    return selected


# Rows of a table whose bounding box overlaps Czechia
def insideBox(table):
    box = table.column("bbox")
    alongX = pc.and_(pc.less_equal(pc.struct_field(box, "xmin"), CZECH_BOX[2]), pc.greater_equal(pc.struct_field(box, "xmax"), CZECH_BOX[0]))
    alongY = pc.and_(pc.less_equal(pc.struct_field(box, "ymin"), CZECH_BOX[3]), pc.greater_equal(pc.struct_field(box, "ymax"), CZECH_BOX[1]))
    return pc.and_(alongX, alongY)


# Line features of one parquet file passing a row filter, read with HTTP range requests only where Czechia lies
def extractFile(key, columns, rowFilter, describe):
    fileSystem = fsspec.filesystem("http", client_kwargs={"trust_env": True})
    features = []
    with fileSystem.open(f"{BUCKET}/{key}", block_size=4 << 20) as handle:
        parquetFile = pq.ParquetFile(handle)
        for groupIndex in overlappingRowGroups(parquetFile.metadata):
            table = parquetFile.read_row_group(groupIndex, columns=columns)
            table = table.filter(pc.and_(insideBox(table), rowFilter(table)))
            for row in table.to_pylist():
                geometry = wkb.loads(row["geometry"])
                if geometry.geom_type in ("LineString", "MultiLineString"):
                    features.append({"type": "Feature", "properties": describe(row), "geometry": mapping(geometry)})
    print(f"{key.rsplit('/', 1)[-1]}: {len(features)} features", file=sys.stderr, flush=True)
    return features


# Write the features of every file of one Overture type into one GeoJSON file
def extractType(prefix, columns, rowFilter, describe, outputPath):
    keys = listKeys(prefix)
    with ThreadPoolExecutor(max_workers=8) as pool:
        results = list(pool.map(lambda key: extractFile(key, columns, rowFilter, describe), keys))
    features = [feature for result in results for feature in result]
    with open(outputPath, "w", encoding="utf-8") as handle:
        json.dump({"type": "FeatureCollection", "features": features}, handle, ensure_ascii=False)
    print(f"wrote {outputPath}: {len(features)} features", file=sys.stderr, flush=True)


# Named river centre lines of the water theme
def riverFilter(table):
    return pc.equal(table.column("class"), "river")


# Properties kept of a river line
def riverDescribe(row):
    return {"name": (row["names"] or {}).get("primary") or ""}


# Motorway carriageways of the road network, slip roads excluded
def motorwayFilter(table):
    isMotorway = pc.and_(pc.equal(table.column("subtype"), "road"), pc.equal(table.column("class"), "motorway"))
    isLink = pc.fill_null(pc.equal(table.column("subclass"), "link"), False)
    return pc.and_(isMotorway, pc.invert(isLink))


# Czech motorway number such as D1 from the route references of a segment
def motorwayDescribe(row):
    refs = " ".join(route.get("ref") or "" for route in (row.get("routes") or []))
    match = re.search(r"\bD ?(\d+)\b", refs)
    return {"ref": f"D{match.group(1)}" if match else "", "name": (row["names"] or {}).get("primary") or ""}


def main():
    arguments = parseArguments()
    release = f"release/{arguments.release}"
    extractType(f"{release}/theme=base/type=water/", ["names", "class", "geometry", "bbox"], riverFilter, riverDescribe, arguments.rivers)
    extractType(f"{release}/theme=transportation/type=segment/", ["names", "subtype", "class", "subclass", "routes", "geometry", "bbox"],
                motorwayFilter, motorwayDescribe, arguments.motorways)


if __name__ == "__main__":
    main()
