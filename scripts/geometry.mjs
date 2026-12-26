/** Plane geometry on rings: closed outlines given as a list of [x, y] points. */

/** The box around the points. */
export function boundingBox(points) {
   const xs = points.map(([x]) => x)
   const ys = points.map(([, y]) => y)
   const x = Math.min(...xs)
   const y = Math.min(...ys)
   return { x, y, width: Math.max(...xs) - x, height: Math.max(...ys) - y }
}

export function ringArea(points) {
   let area = 0
   for (let index = 0; index < points.length; index++) {
      const current = points[index]
      const next = points[(index + 1) % points.length]
      area += current[0] * next[1] - next[0] * current[1]
   }
   return Math.abs(area / 2)
}

/** One pass of Sutherland–Hodgman clipping: keeps the part of the outline on the inside of one edge. */
function clipAt(points, isInside, intersection) {
   const output = []
   for (let index = 0; index < points.length; index++) {
      const current = points[index]
      const previous = points[(index + points.length - 1) % points.length]
      const currentInside = isInside(current)
      const previousInside = isInside(previous)
      if (currentInside) {
         if (!previousInside) {
            output.push(intersection(previous, current))
         }
         output.push(current)
      } else if (previousInside) {
         output.push(intersection(previous, current))
      }
   }
   return output
}

/** The part of the ring inside the bounds, or an empty list when nothing is left. */
export function clipRing(ring, clipBounds) {
   let points = ring.slice(0, -1)
   const verticalIntersection = (x) => (start, end) => {
      const t = (x - start[0]) / (end[0] - start[0])
      return [x, start[1] + t * (end[1] - start[1])]
   }
   const horizontalIntersection = (y) => (start, end) => {
      const t = (y - start[1]) / (end[1] - start[1])
      return [start[0] + t * (end[0] - start[0]), y]
   }

   points = clipAt(points, ([x]) => x >= clipBounds.west, verticalIntersection(clipBounds.west))
   points = clipAt(points, ([x]) => x <= clipBounds.east, verticalIntersection(clipBounds.east))
   points = clipAt(
      points,
      ([, y]) => y >= clipBounds.south,
      horizontalIntersection(clipBounds.south),
   )
   points = clipAt(
      points,
      ([, y]) => y <= clipBounds.north,
      horizontalIntersection(clipBounds.north),
   )
   return points.length >= 3 ? [...points, points[0]] : []
}

function squaredDistanceToSegment(point, start, end) {
   const dx = end[0] - start[0]
   const dy = end[1] - start[1]
   if (dx === 0 && dy === 0) {
      return (point[0] - start[0]) ** 2 + (point[1] - start[1]) ** 2
   }
   const ratio = Math.max(
      0,
      Math.min(1, ((point[0] - start[0]) * dx + (point[1] - start[1]) * dy) / (dx * dx + dy * dy)),
   )
   const x = start[0] + ratio * dx
   const y = start[1] + ratio * dy
   return (point[0] - x) ** 2 + (point[1] - y) ** 2
}

/** Douglas–Peucker: drops the points that lie within `tolerance` of the simplified line. */
function simplifyOpenLine(points, tolerance) {
   const keep = new Uint8Array(points.length)
   keep[0] = 1
   keep[points.length - 1] = 1
   const stack = [[0, points.length - 1]]
   const toleranceSquared = tolerance * tolerance

   while (stack.length > 0) {
      const [startIndex, endIndex] = stack.pop()
      let greatestDistance = toleranceSquared
      let greatestIndex = -1
      for (let index = startIndex + 1; index < endIndex; index++) {
         const distance = squaredDistanceToSegment(
            points[index],
            points[startIndex],
            points[endIndex],
         )
         if (distance > greatestDistance) {
            greatestDistance = distance
            greatestIndex = index
         }
      }
      if (greatestIndex > 0) {
         keep[greatestIndex] = 1
         stack.push([startIndex, greatestIndex], [greatestIndex, endIndex])
      }
   }

   return points.filter((_, index) => keep[index] === 1)
}

/** Simplifies a ring as two lines, split at the point farthest from its first one. */
export function simplifyClosedRing(points, tolerance) {
   const openRing = points.slice(0, -1)
   let pivotIndex = 1
   let farthestDistance = 0
   for (let index = 1; index < openRing.length; index++) {
      const dx = openRing[index][0] - openRing[0][0]
      const dy = openRing[index][1] - openRing[0][1]
      const distance = dx * dx + dy * dy
      if (distance > farthestDistance) {
         farthestDistance = distance
         pivotIndex = index
      }
   }

   const firstHalf = simplifyOpenLine(openRing.slice(0, pivotIndex + 1), tolerance)
   const secondHalf = simplifyOpenLine([...openRing.slice(pivotIndex), openRing[0]], tolerance)
   const result = [...firstHalf.slice(0, -1), ...secondHalf.slice(0, -1)]
   return result.length >= 3 ? result : openRing
}

/**
 * Joins areas that share borders into one, so they are drawn without a seam. Neighbours in Natural Earth trace a
 * shared border through the same points in opposite directions, so those edges cancel out and the rest are chained
 * back into rings.
 * e.g. Kazakhstan with a hole for Baykonur Cosmodrome, and Baykonur Cosmodrome => Kazakhstan without the hole
 */
export function dissolve(rings) {
   const edgesOf = (ring) => ring.slice(1).map((end, index) => [ring[index], end])
   const edgeKeys = new Set(rings.flatMap(edgesOf).map(([start, end]) => `${start};${end}`))
   const isShared = ([start, end]) => edgeKeys.has(`${end};${start}`)
   const hasNeighbour = (ring) => edgesOf(ring).some(isShared)
   const result = rings.filter((ring) => !hasNeighbour(ring))

   const outerEdges = rings
      .filter(hasNeighbour)
      .flatMap(edgesOf)
      .filter((edge) => !isShared(edge))
   const edgesByStart = Map.groupBy(outerEdges, ([start]) => `${start}`)
   for (const edges of edgesByStart.values()) {
      while (edges.length > 0) {
         const ring = [edges[0][0]]
         for (let edge = edges.pop(); edge; edge = edgesByStart.get(`${edge[1]}`)?.pop()) {
            ring.push(edge[1])
         }
         if (`${ring[0]}` !== `${ring.at(-1)}`) {
            throw new Error(`Dissolving left an open ring at ${ring.at(-1)}.`)
         }
         result.push(ring)
      }
   }
   return result
}

/** Self-check: two unit squares side by side become one 2 × 1 rectangle. */
const checkDissolve = dissolve([
   [
      [0, 0],
      [0, 1],
      [1, 1],
      [1, 0],
      [0, 0],
   ],
   [
      [1, 0],
      [1, 1],
      [2, 1],
      [2, 0],
      [1, 0],
   ],
])
if (checkDissolve.length !== 1 || ringArea(checkDissolve[0].slice(1)) !== 2) {
   throw new Error(`dissolve self-check failed: ${JSON.stringify(checkDissolve)}`)
}
