# Country Learning Game Requirements

## Authority and status

This document is the product source of truth for the country learning game. When implementation details or tests disagree with a confirmed requirement here, update the code or tests to match this document. Do not treat behavior that exists only in code as a product requirement.

Requirements below capture the workflow currently described. Items under **Open decisions** are unresolved; they must be decided here before implementation or tests rely on a particular answer. When a decision is made, update the applicable requirements and remove the resolved item.

## Product goal

Provide a game for learning countries and facts about each country. The first version teaches country names and flags using the active catalog below. Presidents are a possible future fact, not part of the first version's gameplay.

The experience is designed primarily for mobile phones. It must remain usable on larger screens as well.

## Core concepts

- **Country**: one entry in the active country catalog, with a stable identity, map shape, and learnable facts.
- **Learning fact**: a fact about a country that can be presented as a question category and answered, such as its name or flag.
- **Country attempt**: the guesses submitted for the active learning facts of one country.
- **Completed country**: a country for which an attempt has been submitted and its result is saved in browser `localStorage`.
- **Correct answer**: the catalog value for a learning fact associated with the selected country.

## Active country catalog

The current release uses the 45-country catalog requested for the game:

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
- Czech Republic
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
- Kosovo
- Latvia
- Lithuania
- Luxembourg
- Moldova
- Montenegro
- Netherlands
- North Macedonia
- Norway
- Poland
- Portugal
- Romania
- Russia
- Serbia
- Slovakia
- Slovenia
- Spain
- Sweden
- Switzerland
- Türkiye
- Ukraine
- United Kingdom

This catalog is the current learning scope and the single source for map targets, flags, and country-name pickers. Russia and Kazakhstan are included as transcontinental countries. Territories and the microstates Liechtenstein, Malta, Monaco, San Marino and Vatican City are not included. They are still drawn on the map as plain gray land labeled with their names, so the map has no gaps there; they cannot be selected.

## Map data

The country outlines use Natural Earth's 1:10m Admin-0 Countries data, version 5.1.1. The selected-country geometry is bundled with the app, so the map does not need a network connection to load. Natural Earth data is public domain and uses its default de-facto border representation, except that Crimea is drawn as part of Ukraine. The map bounds cover the listed countries from Iceland through Kazakhstan; Russia is clipped at the eastern map edge. Natural Earth stores Åland and the Baikonur Cosmodrome separately; the map draws them as part of Finland and Kazakhstan. [map-data.md](map-data.md) describes how the map data is built.

## Requirements

### Map and country selection

1. On opening the game, show a map of the active country catalog with country borders visible. Borders keep the same on-screen width at every zoom level.
2. Before a country is completed, do not show its name or flag on the map.
3. The initial view fits all active country shapes. The player can zoom with pinch gestures on touch devices or with the mouse wheel, and pan by dragging. Zoom is bounded between the full-map view and a 12-unit view width. A drag that starts on a country pans the map and does not select the country. Reloading returns to the full-map view.
4. The player can tap an incomplete country to select it. The map centers on the whole country, islands and exclaves included, as far as the map's edges allow. It keeps the current zoom, except from further out than the country's selection zoom, where its largest landmass fills about half the view (for example from the full map): then it zooms in to that. If the whole country would not fit on screen with at least 32 px to spare on each side, it zooms out just far enough that it does. The selected country is highlighted in blue.
5. Selecting an incomplete country shows its two answer cards: flag and country name. Selecting a different incomplete country discards the choices made so far.
6. Completed countries cannot be selected or reached with the keyboard. Assistive technology announces their result instead.
7. A progress pill above the map shows how many countries are complete out of the total. Tapping it selects the first incomplete country in alphabetical order, as in requirement 4. It is disabled once every country is complete.
8. The answer area below the map is always visible. With no country selected it shows **TAP A COUNTRY TO BEGIN**; once every country is complete it is empty.
9. Once completed, a country shows its correct flag and correct name on the map. Each sits on a light green background for a correct guess, or a light red one with a dashed border for an incorrect one. The country shape is tinted green when the name guess was correct and red when it was incorrect. The label sits where a label of its shape has the most room inside the country and is as large as that room allows, so it grows on screen as the player zooms in, up to three times its usual size, but never extends beyond the country's borders. A label that would be too small to read is hidden until the player zooms in. Countries too small for a label of the usual size even at maximum zoom (Andorra) show a label that extends over their borders, only once zoomed in to the country's selection zoom (requirement 4); it has the usual size there and grows as the player zooms in further, up to three times its usual size. The names of the gray microstates outside the game follow the same rule.

### Guessing a flag and name

10. An unanswered flag card shows a gray flag placeholder. Tapping it opens a full-screen flag picker.
11. Flags are shown as emoji derived from each country's two-letter country code. The flag picker shows every country in the active catalog in a grid, four per row, without visible country names, in a new random order each time it opens. Choosing a flag closes the picker and fills the flag card with that flag only, without its country name.
12. An unanswered name card shows a gray box placeholder. Tapping it opens a full-screen country-name picker.
13. The name picker shows the names of every country in the active catalog in a single list, sorted alphabetically. A search field above the list stays visible while the list scrolls; it narrows the list to names containing the typed text, ignoring case and accents, and says so when nothing matches. The search is empty each time the picker opens and does not take focus. Choosing a name closes the picker and fills the name card with that choice.
14. Pickers scroll when the options do not fit the screen. Besides choosing an option, a picker closes with its close button or with Escape. Closing without choosing keeps the previous choice.
15. A **Submit** button is shown below the cards only after both a flag and a name have been selected.
16. On submit, evaluate the flag and name independently against the selected country's correct answers, mark the country completed in `localStorage`, and close the answer cards. The result is then shown on the map as described in requirement 9; the guesses themselves are not shown again.
17. Completing a country makes that country's correct flag and correct name unavailable in their respective pickers for later attempts, regardless of what the player guessed. Unavailable options stay in the grid but cannot be chosen. An incorrect guess does not consume the guessed option. For example, if the player guesses Belgium while answering for Germany, Germany's flag and name become unavailable after submission; Belgium's flag and name remain available until Belgium is completed.

### Completion and restart

18. When the last country in the active catalog is completed, show falling confetti and a completion card. They are not shown again after a reload.
19. The completion card reports the number of correct and incorrect flag guesses and the number of correct and incorrect name guesses.
20. Tapping or clicking outside the completion card, or pressing Escape, dismisses it.
21. While every country is complete, keep a **Restart** button visible at the bottom of the screen, including after a reload.
22. Restart clears only this game's saved progress from `localStorage` and returns the game to an uncompleted state so the player can play again.
23. A restart pill showing a circular arrow sits next to the progress pill and is disabled while no country is complete. Tapping it opens a small confirmation dialog, not full-screen, asking whether to start over. **Start over** restarts the game as in requirement 22; **Cancel**, Escape, or tapping outside the dialog dismisses it without changes.

### Mobile and accessibility

24. Prioritize a phone-sized viewport: the map, cards, pickers, completion card, and restart action must fit and remain operable without requiring a desktop layout.
25. Interactive map controls, picker options, submission, dismissal, and restart must be usable with keyboard and assistive technology as well as touch. Feedback must not rely on color alone: a dashed border marks an incorrect answer, and text communicates correctness to assistive technology.

### Learning facts

26. The first version includes only country name and flag as learning facts. It does not display or quiz presidents.

## State and persistence

- A submitted attempt records the chosen flag and chosen name, so the map can show the result after a reload.
- Incomplete card selections do not count as completion.
- Restart clears saved game progress and makes every country available for a new attempt.

The precise storage schema and key names are implementation details unless they affect user-visible persistence or reset behavior.

## Open decisions

These points are not sufficiently specified to produce a complete, unambiguous implementation contract.

1. **Future fact data.** Define sources, update cadence, and offline behavior for any learning-fact categories added after the initial country names and flags.

## Acceptance summary

A player must be able to start with an unlabeled map of the active catalog, zoom and select countries on a phone, submit one flag and one name for each country, see independent correctness feedback on the map, and retain completed results across reloads. Completing a country reserves its correct name and flag for that country; wrong guesses remain available for their own countries. Once all catalog countries are complete, the player sees aggregate flag and name results, can dismiss the completion card, and can restart the game. The active catalog is the 45-country list above. The first version quizzes only names and flags.
