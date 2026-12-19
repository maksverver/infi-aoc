// Parses a text file into a grid object with keys 'height', 'width' and 'rows'.
//
// For example, parsegrid("/.\n\\+\n") returns:
//
//  { height: 2, width: 2, rows: ["/.", "+\\" ]}
//
// The parser currently ensures that the grid is rectangular, that the height is
// even, and that all characters are one of '.', '+', '/' and '\', but not that
// the grid is square.
//
export function parseGrid(text) {
    const rows = text.split('\n').map(s => s.trim()).filter(s => s);
    const height = rows.length;
    if (height === 0) {
        throw new Error('Height must be nonzero');
    }
    if (height % 2 !== 0) {
        throw new Error('Height must be even');
    }
    const width = rows[0].length;
    if (width === 0) {
        throw new Error('Width must be nonzero');
    }
    for (let i = 0; i < height; ++i) {
        const row = rows[i];
        if (row.length !== width) {
            throw new Error(`Line ${i + 1} has incorrect length`);
        }
        for (let j = 0; j < width; ++j) {
            const ch = row[j];
            if ('.+/\\'.indexOf(ch) == -1) {
                throw new Error(`Invalid character on line ${i + 1} column ${j + 1}`);
            }
        }
    }
    return { height, width, rows };
}
