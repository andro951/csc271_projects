# Deck Entry Objects

A `DeckEntry` represents one card entry in an imported Scryfall deck. It stores the card's name for the preview and image description, the quantity to count how many copies are in the deck, and the image URL to display the right printing. `getLabel()` returns the name and quantity together so users can see how many copies of a card they imported. The loader creates a separate `DeckEntry` for each included card entry.

## Object Model

These are two example entries from the same deck. The image URLs are abbreviated for readability.

```text
+----------------------------------+  +----------------------------------+
| solRing (DeckEntry)              |  | forest (DeckEntry)               |
+----------------------------------+  +----------------------------------+
| Properties                       |  | Properties                       |
| name     = Sol Ring              |  | name     = Forest                |
| quantity = 2                     |  | quantity = 4                     |
| imageUrl = .../sol-ring.jpg      |  | imageUrl = .../forest.jpg        |
+----------------------------------+  +----------------------------------+
| Method                           |  | Method                           |
| getLabel() returns Sol Ring (2x) |  | getLabel() returns Forest (4x)   |
+----------------------------------+  +----------------------------------+
```

## AI Assistance

I used Codex to identify the existing card objects as a fit for the constructor requirement, add `DeckEntry` to the deck loader, and connect its properties and label method to the preview. Codex also drafted this write-up and diagram and checked the object behavior in the browser.

[Assignment 12 chat transcript](../../assignments/assignment12/richards_ai_documentation.md)
