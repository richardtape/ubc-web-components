const prose = document.querySelector('ubc-prose')

// Set known only for a source that your app found itself. Set checked only when your server found the quotation in it.
prose.sources = [{ id: 'week3', title: 'Week 3: Ice and light', known: true, places: [{ page: '14' }] }]

// This text is in the script only for the example. In your app, it comes from your server.
prose.text = `# Ice reflects sunlight

Fresh snow sends back *most* of the light that falls on it. Open water keeps it.[^week3] The notes for [week 3](/notes/3) say more.

| Surface | Light that it sends back |
|---|---|
| Fresh snow | 80 to 90% |
| Open water | 6% |

This address is not in \`links\`, so it is words: [a report](https://example.com/report).`
