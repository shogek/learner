# Country Learning Game Requirements

## Authority and status

This document is the product source of truth for the country learning game. When implementation details or tests disagree with a confirmed requirement here, update the code or tests to match this document. Do not treat behavior that exists only in code as a product requirement.

Requirements below capture the workflow currently described. Items under **Open decisions** are unresolved; they must be decided here before implementation or tests rely on a particular answer. When a decision is made, update the applicable requirements and remove the resolved item.

## Product goal

Provide a game for learning countries and facts about each country. The game teaches country names, flags and sea names using the catalogs below. Presidents are a possible future fact, not part of the current version's gameplay.

The experience is designed primarily for mobile phones. Tablets and desktop computers are supported as well.

## Core concepts

- **Country**: one entry in the active country catalog, with a stable identity, map shape, and learnable facts.
- **Learning fact**: a fact about a country that can be presented as a question category and answered, such as its name or flag.
- **Country attempt**: the guesses submitted for the active learning facts of one country.
- **Completed country**: a country for which an attempt has been submitted and its result is saved in browser `localStorage`.
- **Correct answer**: the catalog value for a learning fact associated with the selected country.
- **Completed sea**: a sea whose name the player has guessed, rightly or wrongly. The guess is saved in browser `localStorage`.

## Active country catalog

The current release uses the 89-country catalog requested for the game: Europe and all of Asia.

- Afghanistan
- Albania
- Andorra
- Armenia
- Austria
- Azerbaijan
- Bahrain
- Bangladesh
- Belarus
- Belgium
- Bhutan
- Bosnia and Herzegovina
- Brunei
- Bulgaria
- Cambodia
- China
- Croatia
- Cyprus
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
- India
- Indonesia
- Iran
- Iraq
- Ireland
- Israel
- Italy
- Japan
- Jordan
- Kazakhstan
- Kosovo
- Kuwait
- Kyrgyzstan
- Laos
- Latvia
- Lebanon
- Lithuania
- Luxembourg
- Malaysia
- Maldives
- Moldova
- Mongolia
- Montenegro
- Myanmar
- Nepal
- Netherlands
- North Korea
- North Macedonia
- Norway
- Oman
- Pakistan
- Palestine
- Philippines
- Poland
- Portugal
- Qatar
- Romania
- Russia
- Saudi Arabia
- Serbia
- Singapore
- Slovakia
- Slovenia
- South Korea
- Spain
- Sri Lanka
- Sweden
- Switzerland
- Syria
- Taiwan
- Tajikistan
- Thailand
- Timor-Leste
- Türkiye
- Turkmenistan
- Ukraine
- United Arab Emirates
- United Kingdom
- Uzbekistan
- Vietnam
- Yemen

This catalog is the current learning scope and the single source for map targets, flags, and country-name pickers. Russia and Kazakhstan are included as transcontinental countries. Taiwan, Palestine and Kosovo are included as countries. Hong Kong and Macao are part of China. Other territories, the microstates Liechtenstein, Malta, Monaco, San Marino and Vatican City, and countries outside Europe and Asia are not included. They are still drawn on the map as plain gray land, so the map has no gaps there; they cannot be selected. Only the five microstates are labeled with their names; the rest is drawn without names or borders between its countries.

## Sea catalog

The game has 29 seas, each with an English and a Lithuanian name:

- Adriatic Sea (Adrijos jūra)
- Aegean Sea (Egėjo jūra)
- Andaman Sea (Andamanų jūra)
- Arabian Sea (Arabijos jūra)
- Baltic Sea (Baltijos jūra)
- Banda Sea (Bandos jūra)
- Barents Sea (Barenco jūra)
- Bay of Bengal (Bengalijos įlanka)
- Black Sea (Juodoji jūra)
- Caspian Sea (Kaspijos jūra)
- Celebes Sea (Sulavesio jūra)
- East China Sea (Rytų Kinijos jūra)
- Ionian Sea (Jonijos jūra)
- Irish Sea (Airijos jūra)
- Java Sea (Javos jūra)
- Mediterranean Sea (Viduržemio jūra)
- North Sea (Šiaurės jūra)
- Norwegian Sea (Norvegijos jūra)
- Persian Gulf (Persijos įlanka)
- Philippine Sea (Filipinų jūra)
- Red Sea (Raudonoji jūra)
- Sea of Azov (Azovo jūra)
- Sea of Japan (Japonijos jūra)
- Sea of Okhotsk (Ochotsko jūra)
- South China Sea (Pietų Kinijos jūra)
- Sulu Sea (Sulu jūra)
- Tyrrhenian Sea (Tirėnų jūra)
- White Sea (Baltoji jūra)
- Yellow Sea (Geltonoji jūra)

## Map data

The country outlines use Natural Earth's 1:10m Admin-0 Countries data, version 5.1.1. The selected-country geometry is bundled with the app, so the map does not need a network connection to load. Natural Earth data is public domain and uses its default de-facto border representation, so Kashmir is split along the line of control, with the Siachen Glacier as gray land. There are two exceptions: Crimea is drawn as part of Ukraine, and Cyprus is drawn as one country. The map uses the Mercator projection, so countries keep their shapes but look larger the further north they are. Its bounds cover the listed countries from Iceland through Japan and south to Indonesia; Russia is clipped at the northern and eastern map edges. Natural Earth stores Åland and the Baikonur Cosmodrome separately; the map draws them as part of Finland and Kazakhstan. [map-data.md](map-data.md) describes how the map data is built.

## Requirements

### Map and country selection

1. On opening the game, show a map of the active country catalog with country borders visible. Borders keep the same on-screen width at every zoom level.
2. Before a country is completed, do not show its name or flag on the map.
3. The initial view fits all active country shapes. The player can zoom with pinch gestures on touch devices or by scrolling with a mouse wheel or trackpad, where scrolling further zooms further, and pan by dragging. Zoom is bounded between the full-map view and a 12-unit view width. A drag that starts on a country pans the map and does not select the country. Reloading returns to the full-map view.
4. The player can tap an incomplete country to select it. The map centers on the whole country, islands and exclaves included, as far as the map's edges allow. It keeps the current zoom, except from further out than the country's selection zoom (for example from the full map): then it zooms in to that. At the selection zoom the country's largest landmass fills about half the view, or more where its label needs that to have its usual size (requirement 9), so the player sees the right flag and name right after the guess. If the whole country would not fit on screen with at least 32 px to spare on each side, it zooms out just far enough that it does; on smaller phones this leaves the Philippines too small for its label. The map glides there in about half a second, zooming out on the way to a far country so the player sees where the two lie; dragging, pinching or scrolling stops the glide and takes over. The selected country is highlighted in blue. The Maldives' islands are too small to tap, so a dashed outline marks the area around them, and tapping anywhere in it selects the country. Tapping the selected country again unselects it without moving the map.
5. Selecting an incomplete country shows its two answer cards: flag and country name. Selecting a different incomplete country, or unselecting the country, discards the choices made so far.
6. Completed countries cannot be selected. Tapping one opens a small dialog, not full-screen, that shows its flag and name and, under them, the flag and the name the player chose, colored as on the map (requirement 9). The chosen flag has no name beside it, because its country may still be incomplete. Escape or tapping outside the dialog closes it.
7. A progress pill above the map shows the percentage of all countries and seas that are complete, rounded to a whole number. Tapping it opens a small dialog, not full-screen, that shows how many countries and how many seas are complete out of their totals, each with a progress bar, and the number of correct and incorrect guesses so far for flags, country names and seas. Escape or tapping outside the dialog closes it.
8. The answer area below the map is always visible. It keeps the same height until the game is finished, so the map does not change size during a guess. With no country selected it shows **TAP A COUNTRY OR SEA**, without the sea once every sea is complete; once every country is complete it shows **TAP A SEA TO FINISH**, and once every sea is complete too it is empty. Under either message it says “or tap here for a random one”, and tapping the area picks at random from all incomplete countries and unguessed seas. A picked country is selected as in requirement 4. A picked sea is zoomed in to and its marker outlined, ready to tap.
9. Once completed, a country shows its correct flag and correct name on the map. Each sits on a light green background for a correct guess, or a light red one with a dashed border for an incorrect one. The country shape is tinted green when both guesses were correct, orange when only one was, and red when both were incorrect. Right after the guess the new color shows first, then the flag, then the name; a correct one bounces in and an incorrect one only fades in. Results saved earlier appear without this. The label sits where a label of its shape has the most room inside the country and is as large as that room allows, so it grows on screen as the player zooms in, up to three times its usual size, but never extends beyond the country's borders. A label that would be too small to read is hidden until the player zooms in. The usual text size is about 8 px on a phone and at most 12 px, so a tablet or desktop shows more labels instead of larger ones. Countries too small for a phone's usual label even at maximum zoom (Andorra, Bahrain, the Maldives and Singapore) show, on every screen, a label that extends over their borders, only once zoomed in to the country's selection zoom (requirement 4); it has the usual size there and grows as the player zooms in further, up to three times its usual size. The names of the gray microstates outside the game follow the same rule.

### Guessing a flag and name

10. An unanswered flag card shows a gray flag placeholder. Tapping it opens a full-screen flag picker.
11. Flags are shown as emoji derived from each country's two-letter country code. Where the device has no flag emoji, as on Windows, the game loads a font with the flags. The flag picker shows the flags of the offered countries (requirement 13a) in a grid, four per row, without visible country names, in a new random order each time it opens. Choosing a flag closes the picker and fills the flag card with that flag only, without its country name.
12. An unanswered name card shows a gray box placeholder. Tapping it opens a full-screen country-name picker.
13. The name picker shows the names of the offered countries (requirement 13a) in a single list, each English name with its Lithuanian name under it in smaller gray text, sorted by the English name. Lithuanian names appear only in the pickers; the map and the answer cards use the English names. A search field above the list stays visible while the list scrolls; it narrows the list to those offered countries whose English or Lithuanian name contains the typed text, ignoring case and accents, and says so when nothing matches. A few countries are also found by another common name, such as Holland, Turkey or UK. Every change to the search scrolls the list back to its top. The search is empty each time the picker opens and does not take focus. Choosing a name closes the picker and fills the name card with that choice.
    - **13a. Offered countries.** In hard mode (requirement 29) both country pickers offer every country in the active catalog. Otherwise both offer the same countries: the selected country and other incomplete countries, as many as fill the flag picker without scrolling, but at least 28 (seven rows) and at most 40 (ten rows). The number is set by the window height when the game loads. Those that share a land border with it come first, then those whose borders are nearest to its center on the map. Guessed countries are skipped, so the pickers reach further out instead; once no more than that many countries are incomplete, they offer all of them. The set stays the same however often the pickers are opened for a country, so comparing them does not reveal the answer.
14. Pickers slide up from the bottom of the screen when they open and back down when they close. They scroll when the options do not fit the screen. Besides choosing an option, a picker closes with its close button or with Escape. Closing without choosing keeps the previous choice.
15. A **Submit** button is always shown below the cards. It is disabled and gray until both a flag and a name have been selected.
16. On submit, evaluate the flag and name independently against the selected country's correct answers, mark the country completed in `localStorage`, and close the answer cards. The result is then shown on the map as described in requirement 9; the guesses themselves are shown only when the player taps the country (requirement 6).
17. Completing a country removes that country's correct flag and correct name from the pickers for later attempts, regardless of what the player guessed. In hard mode they stay in the pickers, grayed out, and cannot be chosen. The **Keep guessed answers** setting changes both (requirement 30). An incorrect guess does not consume the guessed option. For example, if the player guesses Belgium while answering for Germany, Germany's flag and name are no longer offered after submission; Belgium's flag and name can still be offered until Belgium is completed.

### Guessing a sea

- **Marker.** An unguessed sea shows a round white marker with a wave icon, 30 px wide at every zoom level. It appears once the player has zoomed in far enough for it to fit inside the sea. On a phone, almost no marker shows at the full-map view.
- **Picker.** Tapping the marker opens a full-screen sea picker that works like the name picker (requirements 13 and 14), except that it always lists every sea.
- **Guess.** Choosing a name is the guess: it is saved right away, with no **Submit** button. The map then shows the sea's correct English name in place of the marker, lettered straight onto the water in italics like on a printed map, on one or two lines. It is blue for a correct guess, or dark red with a cross before it for an incorrect one. Its text is 13 to 21 px. While the sea is too small on screen for that, the marker stays, with a check mark or a cross instead of the wave icon.
- **Guessed seas** cannot be guessed again, and their names stay in the list but cannot be chosen for other seas, unless **Keep guessed answers** is on (requirement 30). A wrong guess does not use up the guessed name.

### Completion and restart

18. When every country and every sea is completed, show falling confetti and a completion card. They are not shown again after a reload.
19. The completion card reports the number of correct and incorrect flag guesses and the number of correct and incorrect name guesses, and the number of correct and incorrect sea guesses.
20. Tapping or clicking outside the completion card, or pressing Escape, dismisses it.
21. While every country and sea is complete, keep a **Restart** button visible at the bottom of the screen, including after a reload. It opens the same dialog as the restart pill (requirement 23).
22. Restart clears only this game's saved progress from `localStorage` and returns the game to an uncompleted state so the player can play again. If the browser blocks `localStorage`, the game works without saving progress.
23. A restart pill showing a circular arrow sits next to the progress pill and is disabled while no country or sea is complete. Tapping it opens a small confirmation dialog, not full-screen, asking whether to start over. **Start over** restarts the game as in requirement 22; **Cancel**, Escape, or tapping outside the dialog dismisses it without changes. After at least one wrong guess the dialog also offers **Retry only the wrong ones**, which makes every country and sea with a wrong guess incomplete again and keeps the others.

### Mobile and accessibility

24. Prioritize a phone-sized viewport: the map, cards, pickers, completion card, and restart action must fit and remain operable without requiring a desktop layout. On a phone held sideways, the answer area and the **Restart** button are beside the map instead of below it.
25. The game is played by touch or with a mouse. It does not have to work with a keyboard or a screen reader. Feedback must not rely on color alone: a dashed border marks an incorrect country answer and a cross an incorrect sea guess. When the device is set to reduce motion, the map moves, pickers open and close, and results appear at once.

### Settings

26. A settings pill showing a cog sits to the left of the progress pill. Tapping it opens a small dialog, not full-screen, with the theme as three radio buttons, **Light**, **Dark** and **System**, and two checkboxes, **Hard mode** and **Keep guessed answers**. A choice applies at once and leaves the dialog open; Escape or tapping outside the dialog closes it.
27. **System** is the default theme. It follows the device's setting, also when that changes while the game is open.
28. The dark theme covers the whole game, the map included. Colors named elsewhere in this document are those of the light theme; the dark theme uses darker or lighter shades of them that stay as easy to tell apart.
29. **Hard mode** is off by default. While it is on, the country pickers offer every country instead of only the nearby ones (requirement 13a). It can be changed at any time, also while a country is selected; the answers already chosen for that country stay. It does not change the sea picker or the score.
30. **Keep guessed answers** is off by default. While it is on, guessed countries and seas stay in the pickers as wrong answers that can be chosen, so the last ones cannot be found by elimination. The pickers then also stop skipping guessed countries when they look for the nearby ones (requirement 13a). It can be changed at any time, like hard mode.

### Learning facts

31. The game includes only country name and flag as learning facts about countries, and names of seas. It does not display or quiz presidents.

## State and persistence

- A submitted attempt records the chosen flag and chosen name, so the map can show the result after a reload.
- Incomplete card selections do not count as completion.
- A guessed sea records the chosen name. Progress saved before the game had seas still loads, with every sea unguessed.
- The settings are saved in browser `localStorage`, separately from the progress, so Restart keeps them. If the browser blocks `localStorage`, they last until the page is closed.
- Restart clears saved game progress and makes every country and sea available for a new attempt.

The precise storage schema and key names are implementation details unless they affect user-visible persistence or reset behavior.

## Open decisions

These points are not sufficiently specified to produce a complete, unambiguous implementation contract.

1. **Future fact data.** Define sources, update cadence, and offline behavior for any learning-fact categories added after the initial country names and flags.

## Acceptance summary

A player must be able to start with an unlabeled map of the active catalog, zoom and select countries on a phone, submit one flag and one name for each country, see independent correctness feedback on the map, and retain completed results across reloads. Completing a country reserves its correct name and flag for that country; wrong guesses remain available for their own countries. The player can also name each sea on the map. Once all countries and seas are complete, the player sees aggregate flag, name and sea results, can dismiss the completion card, and can restart the game or retry only the wrong guesses. The active catalog is the 89-country list above. The game quizzes only country names, flags and sea names.
