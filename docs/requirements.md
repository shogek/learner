# Country Learning Game Requirements

## Authority and status

This document is the product source of truth for the country learning game. When implementation details or tests disagree with a confirmed requirement here, update the code or tests to match this document. Do not treat behavior that exists only in code as a product requirement.

Requirements below capture the workflow currently described. Items under **Open decisions** are unresolved; they must be decided here before implementation or tests rely on a particular answer. When a decision is made, update the applicable requirements and remove the resolved item.

## Product goal

Provide a game for learning countries and facts about each country. The first version teaches country names and flags using the active catalog below. The architecture must allow more learning facts and countries to be added in the future; presidents are a possible future fact, not part of the first version's gameplay.

The experience is designed primarily for mobile phones. It must remain usable on larger screens as well.

## Core concepts

- **Country**: one entry in the active country catalog, with a stable identity, map shape, and learnable facts.
- **Learning fact**: a fact about a country that can be presented as a question category and answered, such as its name or flag.
- **Country attempt**: the guesses submitted for the active learning facts of one country.
- **Completed country**: a country for which an attempt has been submitted and its result is saved in browser `localStorage`.
- **Correct answer**: the catalog value for a learning fact associated with the selected country.

## Active country catalog

The current release uses the 49-country catalog requested for the game:

- Albania
- Andorra
- Armenia
- Austria
- Azerbaijan
- Belarus
- Belgium
- Bosnia and Herzegovina
- Bulgaria
- Croatia
- Czechia (Czech Republic)
- Denmark
- Estonia
- Finland
- France
- Georgia
- Germany
- Greece
- Hungary
- Iceland
- Ireland
- Italy
- Kazakhstan
- Latvia
- Liechtenstein
- Lithuania
- Luxembourg
- Malta
- Moldova
- Monaco
- Montenegro
- Netherlands
- North Macedonia
- Norway
- Poland
- Portugal
- Romania
- Russia
- San Marino
- Serbia
- Slovakia
- Slovenia
- Spain
- Sweden
- Switzerland
- Türkiye
- Ukraine
- United Kingdom
- Vatican City (Holy See)

This catalog is the current learning scope and the single source for map targets, flags, and country-name pickers. Russia and Kazakhstan are included as transcontinental countries. Kosovo and territories are not included.

## Map data

The country outlines use Natural Earth's 1:10m Admin-0 Countries data, version 5.1.1. The selected-country geometry is bundled with the app, so the map does not need a network connection to load. Natural Earth data is public domain and uses its default de-facto border representation. The map bounds cover the listed countries from Iceland through Kazakhstan; Russia is clipped at the eastern map edge.

## Requirements

### Map and country selection

1. On opening the game, show a map of the active country catalog with country borders visible.
2. Before a country is completed, do not show its name or flag on the map.
3. On touch devices, the map must support pinch gestures to zoom in and out so the player can inspect and select individual countries in the active catalog.
4. The player can tap a country on the map to select it.
5. Selecting an incomplete country opens its two answer cards: flag and country name.
6. Once completed, a country is shown on the map with its flag and name. Each displayed answer has its own result background: light green for a correct guess and light red for an incorrect guess.

### Guessing a flag and name

7. An unanswered flag card shows a gray flag placeholder. Tapping it opens a full-screen flag picker.
8. The flag card and flag picker show each country's flag emoji, derived from its two-letter country code. The flag picker shows countries in the active catalog in a grid. Choosing a flag closes the picker and fills the flag card with that choice.
9. An unanswered name card shows a gray box placeholder. Tapping it opens a full-screen country-name picker.
10.   The name picker shows country names for the countries in the active catalog in a grid, sorted alphabetically. Choosing a name closes the picker and fills the name card with that choice.
11.   A **Submit** button is shown below the cards only after both a flag and a name have been selected.
12.   On submit, evaluate the flag and name independently against the selected country's correct answers.
13.   Show a green checkmark beside each correct answer. Show a red cross beside each incorrect answer and show that field's correct answer below it.
14.   After the result has been shown, dismiss the answer cards and mark the country completed in `localStorage`.
15.   Completing a country makes that country's correct flag and correct name unavailable in their respective pickers for later attempts, regardless of what the player guessed. An incorrect guess does not consume the guessed option. For example, if the player guesses Belgium while answering for Germany, Germany's flag and name become unavailable after submission; Belgium's flag and name remain available until Belgium is completed.

### Completion and restart

16. When every country in the active catalog is completed, show falling confetti and a completion card.
17. The completion card reports the number of correct and incorrect flag guesses and the number of correct and incorrect name guesses.
18. Tapping or clicking outside the completion card dismisses it.
19. After the whole map has been completed, keep a **Restart** button visible at the bottom of the screen.
20. Restart clears the game's saved progress from `localStorage` and returns the game to an uncompleted state so the player can play again.

### Mobile and accessibility

21. Prioritize a phone-sized viewport: the map, cards, pickers, completion card, and restart action must fit and remain operable without requiring a desktop layout.
22. Interactive map controls, picker options, submission, dismissal, and restart must be usable with keyboard and assistive technology as well as touch. Feedback must not rely on color alone; checkmarks, crosses, and text must communicate correctness.

### Extensible learning facts

23. Represent country facts and attempt results so new learning fact categories can be added without changing a country's stable identity, map shape, or duplicating the full selection, submission, feedback, persistence, and completion flow.
24. The first version includes only country name and flag as learning facts. It does not display or quiz presidents.
25. The answer selection, correctness feedback, and completion summary must work per learning fact, so future categories can report their own correct and incorrect totals.
26. The country catalog and map behavior must not depend on the application being limited to Europe. The active catalog can expand to include countries from additional regions without redesigning the core game flow.

## State and persistence

- A submitted attempt records the chosen flag, chosen name, correctness of each choice, and completed status so the map can show the result after navigation or reload.
- Incomplete card selections do not count as completion.
- Restart clears saved game progress and makes every country available for a new attempt.

The precise storage schema and key names are implementation details unless they affect user-visible persistence or reset behavior.

## Open decisions

These points are not sufficiently specified to produce a complete, unambiguous implementation contract.

### Blocking product decisions

### Interaction and persistence details

2. **Feedback timing.** The result must be shown and the cards must then disappear, but the duration and dismissal trigger are unspecified. Define how long the player has to read the result, and whether they can dismiss it or move to another country immediately.
3. **Changing selection mid-attempt.** Define whether tapping a different country while cards or a picker are open saves, discards, or preserves the current selections. Define what happens when the player taps an already completed country.
4. **Picker dismissal and layout.** The selection action closes each picker, but other dismissal methods are unspecified. Define close button, Escape/back behavior, outside-tap behavior, scrolling, and the ordering of flags.
5. **Map navigation.** The initial view fits all active country shapes. The player can pinch or use the mouse wheel to zoom, and drag to pan. Zoom is bounded between the full-map fit and a 12-unit view width. Tapping an incomplete country centers and zooms to it; tapping the progress pill selects and centers the first incomplete country in alphabetical order. Reloading returns to the full-map view.
6. **Completion-card replay behavior.** Define whether the completion card and confetti reappear after reload once all countries are already complete, and whether it is shown only once per completed run.
7. **Restart scope.** “Clears the localStorage” could mean all origin storage or only this game's progress. Define the intended scope. The requirements above use the narrower, user-facing meaning of clearing game progress.
8. **Future fact data.** Define sources, update cadence, and offline behavior for any learning-fact categories added after the initial country names and flags.

## Acceptance summary

A player must be able to start with an unlabeled map of the active catalog, zoom and select countries on a phone, submit one flag and one name for each country, see independent correctness feedback, and retain completed results across reloads. Completing a country reserves its correct name and flag for that country; wrong guesses remain available for their own countries. Once all catalog countries are complete, the player sees aggregate flag and name results, can dismiss the completion card, and can restart the game. The active catalog is the 49-country list above. The architecture supports future learning fact categories and additional country catalogs, while the first version quizzes only names and flags.
