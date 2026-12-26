import { choice, choiceNames, collect, get, getAll, render, search, tap } from '../../test-helpers'
import { getCountry } from '../features/data/country-options'
import { NameList } from './name-list'

const OPTIONS = [getCountry('EE'), getCountry('LV'), getCountry('LT')]

function renderList(inputs: Readonly<Record<string, unknown>> = {}) {
   return render(NameList, { options: OPTIONS, noMatchText: 'No country matches', ...inputs })
}

describe('NameList', () => {
   it('should list each name with the Lithuanian one underneath, in the given order', async () => {
      // Act
      const fixture = await renderList()

      // Assert
      expect(choiceNames(fixture)).toEqual(['Estonia', 'Latvia', 'Lithuania'])
      expect(choice(fixture, 'Lithuania').querySelector('.translation')?.textContent).toBe(
         'Lietuva',
      )
   })

   it('should report the chosen option', async () => {
      // Arrange
      const fixture = await renderList()
      const chosen = collect(fixture.componentInstance.chosen)

      // Act
      await tap(fixture, choice(fixture, 'Latvia'))

      // Assert
      expect(chosen).toEqual([getCountry('LV')])
   })

   it('should disable only the unavailable options', async () => {
      // Act
      const fixture = await renderList({ unavailable: new Set(['LV']) })

      // Assert
      expect(getAll(fixture, ':disabled')).toEqual([choice(fixture, 'Latvia')])
   })

   it('should highlight only the option chosen before', async () => {
      // Act
      const fixture = await renderList({ selected: getCountry('LV') })

      // Assert
      expect(getAll(fixture, '.is-selected')).toEqual([choice(fixture, 'Latvia')])
   })

   it('should narrow the list while the player types, and go back to its top', async () => {
      // Arrange
      const fixture = await renderList()
      const list = get(fixture, '.picker-grid')
      list.scrollTop = 500

      // Act
      await search(fixture, 'li')

      // Assert
      expect(choiceNames(fixture)).toEqual(['Lithuania'])
      expect(list.scrollTop).toBe(0)
   })

   it('should say so when nothing matches', async () => {
      // Arrange
      const fixture = await renderList()

      // Act
      await search(fixture, ' atlantis ')

      // Assert
      expect(choiceNames(fixture)).toEqual([])
      expect(get(fixture, '.picker-empty').textContent).toBe('No country matches “atlantis”.')
   })
})
