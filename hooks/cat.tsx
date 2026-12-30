import type { ClientModule } from 'claude-code'

// Freddy himself, all of him in one piece, so that a click anywhere on him pets
// him. The status line takes no presses and a drawing there ends at its last row,
// so he floats over the footer from the cell beside the prompt instead.
type Piece = [text: string, color: string]

const Cat: ClientModule<{ rows: Piece[][]; solidFrom: number }> = ({ rows, solidFrom }, surface) => {
  const { Box, Text } = surface.elements
  surface.onPointer(e => {
    if (e.type === 'down' && e.button !== 'right') surface.post('pet')
  })
  // A blank cell lets a click through to what is under it, and a no-break space is
  // not blank: his belly counts as him. The air over his head stays clear.
  return (
    <Box flexDirection="column">
      {rows.map((row, n) => (
        <Text>
          {row.map(([text, color]) => (
            <Text color={color}>{n < solidFrom ? text : text.replace(/ /g, '\u00a0')}</Text>
          ))}
        </Text>
      ))}
    </Box>
  )
}

export default Cat
