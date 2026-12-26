/** Reads ESRI shapefiles, the format Natural Earth is published in. */
import { readFileSync } from 'node:fs'

/**
 * Every feature of a shapefile: its attributes (from the .dbf) and its rings of [longitude, latitude] points (from
 * the .shp), closed by repeating the first point.
 */
export function readFeatures(pathWithoutExtension) {
   const records = parseDbfRecords(readFileSync(`${pathWithoutExtension}.dbf`))
   const shapes = parseShapeRecords(readFileSync(`${pathWithoutExtension}.shp`))
   if (records.length !== shapes.length) {
      throw new Error(
         `${pathWithoutExtension}: ${records.length} .dbf records but ${shapes.length} .shp records.`,
      )
   }
   return records.map((record, index) => ({ record, rings: shapes[index] }))
}

function parseDbfFields(data) {
   const fields = []
   for (let offset = 32; data[offset] !== 13; offset += 32) {
      fields.push({
         name: data
            .subarray(offset, offset + 11)
            .toString('ascii')
            .split('\0')[0]
            .trim(),
         length: data[offset + 16],
      })
   }
   return fields
}

function parseDbfRecords(data) {
   const fields = parseDbfFields(data)
   const headerLength = data.readUInt16LE(8)
   const recordLength = data.readUInt16LE(10)
   const recordCount = data.readUInt32LE(4)
   const records = []

   for (let i = 0, offset = headerLength; i < recordCount; i++, offset += recordLength) {
      let fieldOffset = offset + 1
      const record = {}
      for (const field of fields) {
         record[field.name] = data
            .subarray(fieldOffset, fieldOffset + field.length)
            .toString('utf8')
            .split('\0')[0]
            .trim()
         fieldOffset += field.length
      }
      records.push(record)
   }
   return records
}

function parseShapeRecords(data) {
   const records = []
   for (let offset = 100; offset < data.length;) {
      const contentLength = data.readInt32BE(offset + 4) * 2
      const bodyOffset = offset + 8
      const shapeType = data.readInt32LE(bodyOffset)
      if (shapeType !== 5) {
         throw new Error(`Expected polygon shapefile records, found shape type ${shapeType}.`)
      }

      const partCount = data.readInt32LE(bodyOffset + 36)
      const pointCount = data.readInt32LE(bodyOffset + 40)
      const partsOffset = bodyOffset + 44
      const pointsOffset = partsOffset + partCount * 4
      const partStarts = Array.from({ length: partCount }, (_, index) =>
         data.readInt32LE(partsOffset + index * 4),
      )
      const points = Array.from({ length: pointCount }, (_, index) => {
         const pointOffset = pointsOffset + index * 16
         return [data.readDoubleLE(pointOffset), data.readDoubleLE(pointOffset + 8)]
      })

      records.push(
         partStarts.map((start, index) => points.slice(start, partStarts[index + 1] ?? pointCount)),
      )
      offset += 8 + contentLength
   }
   return records
}
