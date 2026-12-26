import { SEA_MAP_GEOMETRIES } from '@features/data/country-boundaries'
import { collect, get, getAll, query, render, tap } from '@test-helpers'
import { SeaMarker } from './sea-marker'

const [ADRIATIC] = SEA_MAP_GEOMETRIES
const { marker, label, wrongLabel } = ADRIATIC
/** Screen pixels per map unit at which the marker, 30 px wide, just fits inside the Adriatic Sea. */
const MARKER_FITS = 1 / marker.fitScale

describe('SeaMarker', () => {
   it('should show an unguessed sea as an unnamed marker that asks for a guess when tapped', async () => {
      // Arrange
      const fixture = await render(SeaMarker, { geometry: ADRIATIC, pixelsPerUnit: 10 })
      const requests = collect(fixture.componentInstance.guessRequested)

      // Act
      await tap(fixture, fixture.nativeElement)

      // Assert
      expect(query(fixture, '[appSeaIcon]')).not.toBeNull()
      expect(fixture.nativeElement.textContent).toBe('')
      expect(requests).toHaveLength(1)
   })

   it('should not ask for a second guess', async () => {
      // Arrange
      const inputs = { geometry: ADRIATIC, pixelsPerUnit: 10, answer: 'black' }
      const fixture = await render(SeaMarker, inputs)
      const requests = collect(fixture.componentInstance.guessRequested)

      // Act
      await tap(fixture, fixture.nativeElement)

      // Assert
      expect(requests).toHaveLength(0)
   })

   it('should show nothing while the marker does not fit inside the sea', async () => {
      // Act
      const tooSmall = await render(SeaMarker, {
         geometry: ADRIATIC,
         pixelsPerUnit: MARKER_FITS * 0.99,
      })
      const largeEnough = await render(SeaMarker, {
         geometry: ADRIATIC,
         pixelsPerUnit: MARKER_FITS * 1.01,
      })

      // Assert
      expect(query(tooSmall, '.marker-disc')).toBeNull()
      expect(query(largeEnough, '.marker-disc')).not.toBeNull()
   })

   it('should keep the marker at one size on screen, at its spot in the sea', async () => {
      // Act
      const fixture = await render(SeaMarker, { geometry: ADRIATIC, pixelsPerUnit: 8 })

      // Assert
      expect(fixture.nativeElement.getAttribute('transform')).toBe(
         `translate(${marker.x} ${marker.y}) scale(${1 / 8})`,
      )
   })

   it.each([
      ['a check mark', 'adriatic', '[appCheckIcon]', 'answer-correct'],
      ['a cross', 'black', '[appCrossIcon]', 'answer-wrong'],
   ])('should show %s until its name fits', async (_, answer, icon, colour) => {
      // Act
      const fixture = await render(SeaMarker, {
         geometry: ADRIATIC,
         answer,
         pixelsPerUnit: MARKER_FITS * 1.01,
      })

      // Assert
      expect(getAll(fixture, '.marker-icon')).toEqual([get(fixture, icon)])
      expect(query(fixture, '.sea-name')).toBeNull()
      expect(fixture.nativeElement.className).toBe(`guessed ${colour}`)
   })

   it.each([
      ['adriatic', label, 'Adriatic Sea', 'answer-correct'],
      ['black', wrongLabel, '×Adriatic Sea', 'answer-wrong'],
   ])(
      'should show its name once that fits, after guessing %s',
      async (answer, spot, text, colour) => {
         // Act
         const fixture = await render(SeaMarker, { geometry: ADRIATIC, answer, pixelsPerUnit: 10 })

         // Assert
         const lines = getAll(fixture, '.sea-name').map((line) => line.textContent)
         expect(lines.join(' ')).toBe(text)
         expect(query(fixture, '.marker-disc')).toBeNull()
         expect(fixture.nativeElement.getAttribute('transform')).toContain(
            `translate(${spot.x} ${spot.y})`,
         )
         expect(fixture.nativeElement.className).toBe(`guessed ${colour}`)
      },
   )

   it('should put one cross before a wrong name, with some space after it', async () => {
      // Act
      const fixture = await render(SeaMarker, {
         geometry: ADRIATIC,
         answer: 'black',
         pixelsPerUnit: 10,
      })

      // Assert
      const spaceBefore = getAll(fixture, 'tspan').map((text) => text.getAttribute('dx'))
      expect(getAll(fixture, '.sea-cross')).toHaveLength(1)
      expect(spaceBefore).toEqual([null, '3', null])
   })

   it('should centre a name of two lines on its spot', async () => {
      // Act
      const fixture = await render(SeaMarker, {
         geometry: ADRIATIC,
         answer: 'adriatic',
         pixelsPerUnit: 10,
      })

      // Assert
      const [first, second] = getAll(fixture, '.sea-name').map((line) =>
         Number(line.getAttribute('y')),
      )
      expect(second - first).toBe(16)
      expect((first + second) / 2).toBeCloseTo(4.7)
   })

   it('should stand out while it is the active sea', async () => {
      // Act
      const fixture = await render(SeaMarker, {
         geometry: ADRIATIC,
         pixelsPerUnit: 10,
         active: true,
      })

      // Assert
      expect(fixture.nativeElement.className).toBe('active')
   })
})
